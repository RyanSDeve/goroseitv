// Prova: capturar o som do PC menos o de um processo. Só mede tons; não grava nada.
using System; using System.Diagnostics; using System.IO; using System.Media; using System.Runtime.InteropServices; using System.Threading;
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
  static void Tom(int f, int s) { int r = 48000, n = r; var m = new MemoryStream(); var w = new BinaryWriter(m); w.Write(0x46464952); w.Write(36 + n * 2); w.Write(0x45564157); w.Write(0x20746D66); w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(r); w.Write(r * 2); w.Write((short)2); w.Write((short)16); w.Write(0x61746164); w.Write(n * 2); for (int i = 0; i < n; i++) w.Write((short)(150 * Math.Sin(2 * Math.PI * f * i / r))); m.Position = 0; new SoundPlayer(m).PlayLooping(); Thread.Sleep(s * 1000); }
  static double Db(float[] x, int n, double f) { double c = 2 * Math.Cos(2 * Math.PI * f / 48000), a = 0, b = 0; for (int i = 0; i < n; i++) { double t = x[i] * (0.5 - 0.5 * Math.Cos(2 * Math.PI * i / n)) + c * a - b; b = a; a = t; } return 10 * Math.Log10((a * a + b * b - c * a * b) * 16 / ((double)n * n) + 1e-14); }
  static string Mede(int pid, int modo) {
    IntPtr par = Marshal.AllocHGlobal(12); Marshal.WriteInt32(par, 0, 1); Marshal.WriteInt32(par, 4, pid); Marshal.WriteInt32(par, 8, modo);
    IntPtr pv = Marshal.AllocHGlobal(24); for (int i = 0; i < 24; i++) Marshal.WriteByte(pv, i, 0); Marshal.WriteInt16(pv, 0, 65); Marshal.WriteInt32(pv, 8, 12); Marshal.WriteIntPtr(pv, 16, par);
    var h = new Fim(); IOp op; ActivateAudioInterfaceAsync("VAD\\Process_Loopback", typeof(ICliente).GUID, pv, h, out op); if (!h.ok.WaitOne(4000)) return "sem resposta";
    int hr; object o; op.GetActivateResult(out hr, out o); if (hr != 0) return "ativar 0x" + hr.ToString("X"); var c = (ICliente)o;
    IntPtr f = Marshal.AllocHGlobal(18); Marshal.WriteInt16(f, 0, 1); Marshal.WriteInt16(f, 2, 2); Marshal.WriteInt32(f, 4, 48000); Marshal.WriteInt32(f, 8, 192000); Marshal.WriteInt16(f, 12, 4); Marshal.WriteInt16(f, 14, 16); Marshal.WriteInt16(f, 16, 0);
    hr = c.Initialize(0, 0x20000 | 0x40000, 200000, 0, f, IntPtr.Zero); if (hr != 0) return "iniciar 0x" + hr.ToString("X");
    var ev = new AutoResetEvent(false); c.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle()); object s; Guid g = typeof(ICaptura).GUID; hr = c.GetService(ref g, out s); if (hr != 0) return "serviço 0x" + hr.ToString("X"); var k = (ICaptura)s; c.Start();
    var x = new float[96000]; int q = 0; var t = Stopwatch.StartNew();
    while (q < x.Length && t.ElapsedMilliseconds < 4000) { ev.WaitOne(200); uint n; while (k.GetNextPacketSize(out n) == 0 && n > 0) { IntPtr d; uint fl; long a, b; if (k.GetBuffer(out d, out n, out fl, out a, out b) != 0) break; for (int i = 0; i < n && q < x.Length; i++) x[q++] = (fl & 2) != 0 ? 0 : Marshal.ReadInt16(d, i * 4) / 32768f; k.ReleaseBuffer(n); } }
    c.Stop(); return string.Format("jogo(440 Hz) {0:0} dB, voz(880 Hz) {1:0} dB, fundo {2:0} dB, {3} amostras", Db(x, q, 440), Db(x, q, 880), Db(x, q, 1330), q); }
  [MTAThread] static void Main(string[] a) {
    if (a.Length == 2) { Tom(int.Parse(a[0]), int.Parse(a[1])); return; }
    string eu = Process.GetCurrentProcess().MainModule.FileName; var jogo = Process.Start(new ProcessStartInfo(eu, "440 14") { UseShellExecute = false, CreateNoWindow = true }); var voz = Process.Start(new ProcessStartInfo(eu, "880 14") { UseShellExecute = false, CreateNoWindow = true }); Thread.Sleep(1200);
    try { Console.OutputEncoding = System.Text.Encoding.UTF8; Console.WriteLine("tudo, com jogo e voz: " + Mede(Process.GetCurrentProcess().Id + 900000, 1)); Console.WriteLine("tudo MENOS a voz: " + Mede(voz.Id, 1)); Console.WriteLine("tudo MENOS o jogo: " + Mede(jogo.Id, 1)); Console.WriteLine("SÓ o jogo: " + Mede(jogo.Id, 0)); }
    finally { try { jogo.Kill(); } catch { } try { voz.Kill(); } catch { } } }
}
