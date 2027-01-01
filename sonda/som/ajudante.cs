// Prova: manda o som do PC, menos o de um processo, por WebSocket em 127.0.0.1. Não grava nada. Com /janela/<número> no endereço, manda só o som do programa dono da janela. Uso: ajudante <porta> <pid> <origem>
using System; using System.Net; using System.Net.Sockets; using System.Runtime.InteropServices; using System.Security.Cryptography; using System.Text; using System.Text.RegularExpressions; using System.Threading;
[ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFim { void ActivateCompleted(IOp op); }
[ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IOp { void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICliente {
  [PreserveSig] int Initialize(int modo, uint flags, long dur, long per, IntPtr fmt, IntPtr sessao); [PreserveSig] int GetBufferSize(out uint n); [PreserveSig] int GetStreamLatency(out long l); [PreserveSig] int GetCurrentPadding(out uint n);
  [PreserveSig] int IsFormatSupported(int m, IntPtr f, out IntPtr c); [PreserveSig] int GetMixFormat(out IntPtr f); [PreserveSig] int GetDevicePeriod(out long a, out long b); [PreserveSig] int Start(); [PreserveSig] int Stop(); [PreserveSig] int Reset();
  [PreserveSig] int SetEventHandle(IntPtr h); [PreserveSig] int GetService([In] ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICaptura { [PreserveSig] int GetBuffer(out IntPtr d, out uint n, out uint fl, out long a, out long b); [PreserveSig] int ReleaseBuffer(uint n); [PreserveSig] int GetNextPacketSize(out uint n); }
[ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAgil { }
class Fim : IFim, IAgil { public ManualResetEvent ok = new ManualResetEvent(false); public void ActivateCompleted(IOp op) { ok.Set(); } }
class P {
  [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = false)] static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string dev, [In, MarshalAs(UnmanagedType.LPStruct)] Guid iid, IntPtr par, IFim h, out IOp op);
  [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr janela, out int pid);
  static void Ok(int hr) { if (hr != 0) throw new Exception("áudio 0x" + hr.ToString("X")); }
  static void Manda(NetworkStream s, int pid, int modo) {
    IntPtr par = Marshal.AllocHGlobal(12); Marshal.WriteInt32(par, 0, 1); Marshal.WriteInt32(par, 4, pid); Marshal.WriteInt32(par, 8, modo);
    IntPtr pv = Marshal.AllocHGlobal(24); for (int i = 0; i < 24; i++) Marshal.WriteByte(pv, i, 0); Marshal.WriteInt16(pv, 0, 65); Marshal.WriteInt32(pv, 8, 12); Marshal.WriteIntPtr(pv, 16, par);
    var h = new Fim(); IOp op; ActivateAudioInterfaceAsync("VAD\\Process_Loopback", typeof(ICliente).GUID, pv, h, out op); if (!h.ok.WaitOne(4000)) throw new Exception("áudio sem resposta");
    int hr; object o; op.GetActivateResult(out hr, out o); Ok(hr); var c = (ICliente)o;
    IntPtr f = Marshal.AllocHGlobal(18); Marshal.WriteInt16(f, 0, 1); Marshal.WriteInt16(f, 2, 2); Marshal.WriteInt32(f, 4, 48000); Marshal.WriteInt32(f, 8, 192000); Marshal.WriteInt16(f, 12, 4); Marshal.WriteInt16(f, 14, 16); Marshal.WriteInt16(f, 16, 0);
    Ok(c.Initialize(0, 0x20000 | 0x40000, 200000, 0, f, IntPtr.Zero));
    var ev = new AutoResetEvent(false); c.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle()); object so; Guid g = typeof(ICaptura).GUID; Ok(c.GetService(ref g, out so)); var k = (ICaptura)so; c.Start();
    try {
      while (true) { ev.WaitOne(200); uint n; while (k.GetNextPacketSize(out n) == 0 && n > 0) { IntPtr d; uint fl; long a, b; if (k.GetBuffer(out d, out n, out fl, out a, out b) != 0) break;
        int tam = (int)n * 4; int cab = tam < 126 ? 2 : 4; var q = new byte[cab + tam]; q[0] = 0x82; if (cab == 2) q[1] = (byte)tam; else { q[1] = 126; q[2] = (byte)(tam >> 8); q[3] = (byte)tam; }
        if ((fl & 2) == 0) Marshal.Copy(d, q, cab, tam); k.ReleaseBuffer(n); s.Write(q, 0, q.Length); } }
    } finally { c.Stop(); }
  }
  [MTAThread] static void Main(string[] a) {
    var porta = new TcpListener(IPAddress.Loopback, int.Parse(a[0])); porta.Start(); Console.WriteLine("pronto");
    while (true) {
      using (var cli = porta.AcceptTcpClient()) {
        try {
          var s = cli.GetStream(); s.ReadTimeout = 3000; var cab = new StringBuilder();
          while (!cab.ToString().EndsWith("\r\n\r\n") && cab.Length < 8000) { int x = s.ReadByte(); if (x < 0) break; cab.Append((char)x); }
          var chave = Regex.Match(cab.ToString(), @"Sec-WebSocket-Key:\s*(\S+)", RegexOptions.IgnoreCase);
          var origem = Regex.Match(cab.ToString(), @"\nOrigin:\s*(\S+)", RegexOptions.IgnoreCase);
          if (!chave.Success || origem.Groups[1].Value != a[2]) { Console.WriteLine("recusado"); continue; }
          var aceite = Convert.ToBase64String(SHA1.Create().ComputeHash(Encoding.ASCII.GetBytes(chave.Groups[1].Value + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
          var r = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + aceite + "\r\n\r\n"); s.Write(r, 0, r.Length);
          var janela = Regex.Match(cab.ToString(), @"^GET /janela/(\d+) "); int pid = int.Parse(a[1]), modo = 1;
          if (janela.Success) { modo = 0; if (GetWindowThreadProcessId(new IntPtr(long.Parse(janela.Groups[1].Value)), out pid) == 0) { Console.WriteLine("janela não existe"); continue; } }
          Console.WriteLine("ligado, " + (modo == 0 ? "só o processo " : "tudo menos o processo ") + pid); Manda(s, pid, modo);
        } catch (Exception e) { Console.WriteLine(e.Message); }
      }
    }
  }
}
