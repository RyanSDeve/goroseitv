// Prova 1.3: uma captura pela árvore do pai pega o filho que nasce depois? Quanto dura o buraco ao trocar?
// Só mede tons; não grava nada. Os tons são acima do que se ouve (20,5 a 21,5 kHz), baixos e com subida e descida suaves.
// Uso: som            roda a prova
//      som tom <hz> <segundos> | som pai <hz> <hz do filho> <segundos>   (processos de prova)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Media;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFim { void ActivateCompleted(IOp op); }
[ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IOp { void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICliente {
  [PreserveSig] int Initialize(int modo, uint flags, long dur, long per, IntPtr fmt, IntPtr sessao); [PreserveSig] int GetBufferSize(out uint n); [PreserveSig] int GetStreamLatency(out long l); [PreserveSig] int GetCurrentPadding(out uint n);
  [PreserveSig] int IsFormatSupported(int m, IntPtr f, out IntPtr c); [PreserveSig] int GetMixFormat(out IntPtr f); [PreserveSig] int GetDevicePeriod(out long a, out long b); [PreserveSig] int Start(); [PreserveSig] int Stop(); [PreserveSig] int Reset();
  [PreserveSig] int SetEventHandle(IntPtr h); [PreserveSig] int GetService([In] ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICaptura { [PreserveSig] int GetBuffer(out IntPtr d, out uint n, out uint fl, out long a, out long b); [PreserveSig] int ReleaseBuffer(uint n); [PreserveSig] int GetNextPacketSize(out uint n); }
[ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAgil { }
class Fim : IFim, IAgil { public ManualResetEvent ok = new ManualResetEvent(false); public void ActivateCompleted(IOp op) { ok.Set(); } }

// Captura o som da árvore de um processo (Process Loopback, incluir).
class Captura : IDisposable {
  [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = false)] static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string dev, [In, MarshalAs(UnmanagedType.LPStruct)] Guid iid, IntPtr par, IFim h, out IOp op);
  static void Ok(int hr) { if (hr != 0) throw new Exception("áudio 0x" + hr.ToString("X")); }
  ICliente c; ICaptura k; AutoResetEvent ev = new AutoResetEvent(false);
  public Captura(int pid) {
    IntPtr par = Marshal.AllocHGlobal(12); Marshal.WriteInt32(par, 0, 1); Marshal.WriteInt32(par, 4, pid); Marshal.WriteInt32(par, 8, 0);
    IntPtr pv = Marshal.AllocHGlobal(24); for (int i = 0; i < 24; i++) Marshal.WriteByte(pv, i, 0); Marshal.WriteInt16(pv, 0, 65); Marshal.WriteInt32(pv, 8, 12); Marshal.WriteIntPtr(pv, 16, par);
    var h = new Fim(); IOp op; ActivateAudioInterfaceAsync("VAD\\Process_Loopback", typeof(ICliente).GUID, pv, h, out op); if (!h.ok.WaitOne(4000)) throw new Exception("áudio sem resposta");
    int hr; object o; op.GetActivateResult(out hr, out o); Ok(hr); c = (ICliente)o;
    IntPtr f = Marshal.AllocHGlobal(18); Marshal.WriteInt16(f, 0, 1); Marshal.WriteInt16(f, 2, 2); Marshal.WriteInt32(f, 4, 48000); Marshal.WriteInt32(f, 8, 192000); Marshal.WriteInt16(f, 12, 4); Marshal.WriteInt16(f, 14, 16); Marshal.WriteInt16(f, 16, 0);
    Ok(c.Initialize(0, 0x20000 | 0x40000, 200000, 0, f, IntPtr.Zero));
    c.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle()); object s; Guid g = typeof(ICaptura).GUID; Ok(c.GetService(ref g, out s)); k = (ICaptura)s; Ok(c.Start());
  }
  // Espera um pouco e junta o que chegou (só o canal esquerdo).
  public void Le(List<float> x) {
    ev.WaitOne(20); uint n;
    while (k.GetNextPacketSize(out n) == 0 && n > 0) {
      IntPtr d; uint fl; long a, b; if (k.GetBuffer(out d, out n, out fl, out a, out b) != 0) break;
      for (int i = 0; i < n; i++) x.Add((fl & 2) != 0 ? 0 : Marshal.ReadInt16(d, i * 4) / 32768f);
      k.ReleaseBuffer(n);
    }
  }
  public void Dispose() { c.Stop(); Marshal.ReleaseComObject(k); Marshal.ReleaseComObject(c); }
}

static class P {
  const int PAI = 20500, FILHO = 21000, OUTRO = 21500;
  static int falhas;
  [DllImport("winmm.dll")] static extern bool PlaySound(byte[] dados, IntPtr modulo, int flags);

  static byte[] Tom(int hz, int segundos) {
    int r = 48000, n = r * segundos, suave = r * 3 / 10; var m = new MemoryStream(); var w = new BinaryWriter(m);
    w.Write(0x46464952); w.Write(36 + n * 2); w.Write(0x45564157); w.Write(0x20746D66); w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(r); w.Write(r * 2); w.Write((short)2); w.Write((short)16); w.Write(0x61746164); w.Write(n * 2);
    for (int i = 0; i < n; i++) w.Write((short)(600 * Math.Min(1.0, Math.Min(i, n - i) / (double)suave) * Math.Sin(2 * Math.PI * hz * (double)i / r)));
    return m.ToArray();
  }
  static void Toca(int hz, int segundos) { var som = Tom(hz, segundos); PlaySound(som, IntPtr.Zero, 0x4); } // SND_MEMORY, espera acabar

  static double Db(List<float> x, int f) {
    int n = x.Count; if (n == 0) return -140;
    double c = 2 * Math.Cos(2 * Math.PI * f / 48000), a = 0, b = 0;
    for (int i = 0; i < n; i++) { double t = x[i] * (0.5 - 0.5 * Math.Cos(2 * Math.PI * i / n)) + c * a - b; b = a; a = t; }
    return 10 * Math.Log10((a * a + b * b - c * a * b) * 16 / ((double)n * n) + 1e-14);
  }

  static List<float> Ouve(Captura c, int ms) { var x = new List<float>(); var t = Stopwatch.StartNew(); while (t.ElapsedMilliseconds < ms) c.Le(x); return x; }
  static void Confere(bool ok, string caso) { Console.WriteLine((ok ? "ok     " : "FALHOU ") + caso); if (!ok) falhas++; }
  static string Niveis(List<float> x) { return string.Format("pai {0:0} dB, filho {1:0} dB, outro programa {2:0} dB ({3} ms)", Db(x, PAI), Db(x, FILHO), Db(x, OUTRO), x.Count / 48); }

  static Process Solta(string argumentos) {
    return Process.Start(new ProcessStartInfo(Process.GetCurrentProcess().MainModule.FileName, argumentos) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true });
  }

  static void FilhoNovo() {
    var pai = Solta("pai " + PAI + " " + FILHO + " 8"); var outro = Solta("tom " + OUTRO + " 14"); Process filho = null;
    Thread.Sleep(1000);
    using (var c = new Captura(pai.Id)) {
      Ouve(c, 300);
      var antes = Ouve(c, 1000); Console.WriteLine("antes do filho:  " + Niveis(antes));
      Confere(Db(antes, PAI) > -60 && Db(antes, FILHO) < -80 && Db(antes, OUTRO) < -80, "antes: só o pai");
      pai.StandardInput.WriteLine("filho");
      int pid = int.Parse(pai.StandardOutput.ReadLine()); filho = Process.GetProcessById(pid);
      Ouve(c, 800);
      var depois = Ouve(c, 1000); Console.WriteLine("com o filho:     " + Niveis(depois));
      Confere(Db(depois, PAI) > -60 && Db(depois, FILHO) > -60 && Db(depois, OUTRO) < -80, "a mesma captura pega o filho aberto depois, sem o outro programa");
      pai.WaitForExit();
      Ouve(c, 300);
      var orfao = Ouve(c, 1000); Console.WriteLine("pai já fechado:  " + Niveis(orfao));
      Console.WriteLine("       (informação) o filho " + (Db(orfao, FILHO) > -60 ? "continua" : "NÃO continua") + " na captura depois que o pai fecha");
    }
    if (filho != null) filho.WaitForExit();
    outro.WaitForExit();
  }

  // Pior caso: desliga uma captura e só então liga a outra. Buraco: do último pacote de uma ao primeiro som da outra.
  static void Troca() {
    var um = Solta("tom " + PAI + " 25"); var dois = Solta("tom " + FILHO + " 25");
    Thread.Sleep(1000);
    var buracos = new List<double>(); bool limpo = true; var relogio = Stopwatch.StartNew();
    var atual = new Captura(um.Id); Ouve(atual, 500);
    for (int i = 0; i < 10; i++) {
      var x = new List<float>(); while (x.Count == 0) atual.Le(x);
      double ultimo = relogio.Elapsed.TotalMilliseconds;
      atual.Dispose();
      atual = new Captura(i % 2 == 0 ? dois.Id : um.Id);
      var y = new List<float>(); bool soou = false; var limite = Stopwatch.StartNew();
      while (!soou && limite.ElapsedMilliseconds < 2000) { y.Clear(); atual.Le(y); foreach (var v in y) if (Math.Abs(v) > 0.005f) { soou = true; break; } }
      buracos.Add(soou ? relogio.Elapsed.TotalMilliseconds - ultimo : 2000);
      var som = Ouve(atual, 400);
      limpo &= Db(som, i % 2 == 0 ? FILHO : PAI) > -60 && Db(som, i % 2 == 0 ? PAI : FILHO) < -80;
    }
    atual.Dispose();
    buracos.Sort();
    Console.WriteLine(string.Format("buraco em 10 trocas: mediana {0:0} ms, maior {1:0} ms", (buracos[4] + buracos[5]) / 2, buracos[9]));
    Confere(limpo, "depois da troca, só o processo novo");
    Confere(buracos[9] <= 300, "buraco de até 300 ms");
    um.WaitForExit(); dois.WaitForExit();
  }

  [MTAThread] static int Main(string[] a) {
    if (a.Length == 3 && a[0] == "tom") { Toca(int.Parse(a[1]), int.Parse(a[2])); return 0; }
    if (a.Length == 4 && a[0] == "pai") {
      var toca = new Thread(() => Toca(int.Parse(a[1]), int.Parse(a[3]))); toca.Start();
      if (Console.ReadLine() == "filho") { var f = Process.Start(new ProcessStartInfo(Process.GetCurrentProcess().MainModule.FileName, "tom " + a[2] + " 9") { UseShellExecute = false, CreateNoWindow = true }); Console.WriteLine(f.Id); Console.Out.Flush(); }
      toca.Join(); return 0;
    }
    Console.OutputEncoding = new System.Text.UTF8Encoding(false);
    FilhoNovo();
    Troca();
    Console.WriteLine(falhas == 0 ? "PASSOU" : "NÃO PASSOU: " + falhas);
    return falhas == 0 ? 0 : 1;
  }
}
