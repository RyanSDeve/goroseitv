// Prova 1.2: quem está na frente. Só pergunta ao Windows; não abre processo, não lê memória, não envia nada.
// Uso: frente teste | monitores
//      frente ver --cliente <exe> --partida <exe> [--segundos n]   uma linha a cada mudança e o custo no fim
//      frente medir --segundos n                                   só o custo, calculando tudo para qualquer janela
//      frente observar <arquivo> [--segundos n]                    anota processos da Riot; o resto vira "outra"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

struct Ret {
  public int X, Y, W, H;
  public Ret(int x, int y, int w, int h) { X = x; Y = y; W = w; H = h; }
  public bool Cruza(Ret o) { return W > 0 && H > 0 && o.W > 0 && o.H > 0 && X < o.X + o.W && o.X < X + W && Y < o.Y + o.H && o.Y < Y + H; }
}

struct Acima {
  public Ret R; public bool Visivel, Oculta, Minimizada, Transparente, MesmoProcesso;
}

static class Regra {
  static readonly string[] Riot = { "LeagueClient.exe", "LeagueClientUx.exe", "LeagueClientUxRender.exe", "League of Legends.exe", "Riot Client.exe", "RiotClientServices.exe", "RiotClientUx.exe", "RiotClientUxRender.exe", "RiotClientCrashHandler.exe" };
  public static bool DaRiot(string exe) { foreach (var n in Riot) if (string.Equals(n, exe, StringComparison.OrdinalIgnoreCase)) return true; return false; }
  public static string Quem(string exe, string cliente, string partida) {
    if (string.Equals(exe, cliente, StringComparison.OrdinalIgnoreCase)) return "cliente";
    if (string.Equals(exe, partida, StringComparison.OrdinalIgnoreCase)) return "partida";
    return "outra";
  }
  public static bool Coberta(Ret alvo, IEnumerable<Acima> acima) {
    foreach (var j in acima) if (j.Visivel && !j.Oculta && !j.Minimizada && !j.Transparente && !j.MesmoProcesso && j.R.Cruza(alvo)) return true;
    return false;
  }
  // O que vai para o arquivo: de programa que não é da Riot, só a palavra "outra".
  public static string Linha(string exe, string classe, Ret r, int mw, int mh, int monitor, bool coberta) {
    if (!DaRiot(exe)) return "outra";
    return exe + " classe=" + classe + " janela=" + r.W + "x" + r.H + "+" + r.X + "+" + r.Y + " tela=" + mw + "x" + mh + " monitor=" + monitor + (coberta ? " coberta" : "");
  }
  public static string Arvore(IDictionary<int, KeyValuePair<int, string>> processos) {
    var linhas = new List<string>();
    foreach (var p in processos) {
      if (!DaRiot(p.Value.Value)) continue;
      KeyValuePair<int, string> pai;
      var doPai = processos.TryGetValue(p.Value.Key, out pai) && DaRiot(pai.Value) ? pai.Value + "(" + p.Value.Key + ")" : "outra";
      linhas.Add(p.Value.Value + "(" + p.Key + ") pai=" + doPai);
    }
    linhas.Sort(StringComparer.Ordinal);
    return string.Join("; ", linhas.ToArray());
  }
}

static class Teste {
  static int falhas;
  static void Igual(object achado, object esperado, string caso) { if (!Equals(achado, esperado)) { falhas++; Console.WriteLine("FALHOU " + caso + ": " + achado + " em vez de " + esperado); } }
  static Acima Janela(Ret r) { return new Acima { R = r, Visivel = true }; }
  public static int Roda() {
    Igual(Regra.Quem("PROVA-CLIENTE.EXE", "prova-cliente.exe", "prova-partida.exe"), "cliente", "nome sem diferença de caixa");
    Igual(Regra.Quem("prova-partida.exe", "prova-cliente.exe", "prova-partida.exe"), "partida", "partida");
    Igual(Regra.Quem("explorer.exe", "prova-cliente.exe", "prova-partida.exe"), "outra", "outra");
    Igual(Regra.Quem("", "prova-cliente.exe", "prova-partida.exe"), "outra", "processo sem nome");
    var alvo = new Ret(0, 0, 1280, 720);
    var por = Janela(new Ret(1200, 700, 400, 200));
    Igual(Regra.Coberta(alvo, new[] { por }), true, "janela por cima");
    Igual(Regra.Coberta(alvo, new[] { Janela(new Ret(1280, 0, 400, 720)) }), false, "encostada não cobre");
    Igual(Regra.Coberta(alvo, new[] { Janela(new Ret(100, 100, 0, 0)) }), false, "sem tamanho");
    var x = por; x.Oculta = true; Igual(Regra.Coberta(alvo, new[] { x }), false, "oculta pelo DWM");
    x = por; x.Visivel = false; Igual(Regra.Coberta(alvo, new[] { x }), false, "invisível");
    x = por; x.Minimizada = true; Igual(Regra.Coberta(alvo, new[] { x }), false, "minimizada");
    x = por; x.Transparente = true; Igual(Regra.Coberta(alvo, new[] { x }), false, "transparente por inteiro");
    x = por; x.MesmoProcesso = true; Igual(Regra.Coberta(alvo, new[] { x }), false, "janela do próprio programa");
    Igual(Regra.Linha("chrome.exe", "Classe", alvo, 1920, 1080, 0, true), "outra", "outro programa não deixa rastro");
    Igual(Regra.Linha("LeagueClientUx.exe", "RCLIENT", alvo, 1920, 1080, 0, false), "LeagueClientUx.exe classe=RCLIENT janela=1280x720+0+0 tela=1920x1080 monitor=0", "linha da Riot");
    var p = new Dictionary<int, KeyValuePair<int, string>> {
      { 1, new KeyValuePair<int, string>(0, "explorer.exe") }, { 2, new KeyValuePair<int, string>(1, "LeagueClient.exe") },
      { 3, new KeyValuePair<int, string>(2, "LeagueClientUx.exe") }, { 4, new KeyValuePair<int, string>(1, "segredo.exe") } };
    Igual(Regra.Arvore(p), "LeagueClient.exe(2) pai=outra; LeagueClientUx.exe(3) pai=LeagueClient.exe(2)", "árvore só da Riot");
    Console.WriteLine(falhas == 0 ? "testes da frente: ok" : "testes da frente: " + falhas + " falhas");
    return falhas == 0 ? 0 : 1;
  }
}

static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct MONITORINFOEX { public int cb; public RECT monitor, trabalho; public int flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string nome; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DISPLAY_DEVICE { public int cb; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string nome; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string texto; public int estado; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string id; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string chave; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct PROCESSENTRY32 { public int dwSize, cntUsage, th32ProcessID; public IntPtr th32DefaultHeapID; public int th32ModuleID, cntThreads, th32ParentProcessID, pcPriClassBase, dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile; }
  public delegate bool CadaJanela(IntPtr j, IntPtr p);
  public delegate bool CadaMonitor(IntPtr m, IntPtr dc, IntPtr r, IntPtr p);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr j, out int pid);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CadaJanela f, IntPtr p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr j);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr j);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr j, out RECT r);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] public static extern int GetWindowLong(IntPtr j, int i);
  [DllImport("user32.dll")] public static extern bool GetLayeredWindowAttributes(IntPtr j, out int cor, out byte alfa, out int flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr j, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr j, int flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX i);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr r, CadaMonitor f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplayDevices(string d, int i, ref DISPLAY_DEVICE dd, int flags);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("shcore.dll")] public static extern int GetDpiForMonitor(IntPtr m, int tipo, out int x, out int y);
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] public static extern int DwmRet(IntPtr j, int a, out RECT r, int n);
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] public static extern int DwmInt(IntPtr j, int a, out int v, int n);
  [DllImport("kernel32.dll")] public static extern IntPtr CreateToolhelp32Snapshot(int flags, int pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32FirstW")] public static extern bool Process32First(IntPtr s, ref PROCESSENTRY32 e);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32NextW")] public static extern bool Process32Next(IntPtr s, ref PROCESSENTRY32 e);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
  [DllImport("winmm.dll")] public static extern int timeBeginPeriod(int ms);

  public static Ret De(RECT r) { return new Ret(r.L, r.T, r.R - r.L, r.B - r.T); }
  // Retângulo real, sem a borda invisível.
  public static Ret Real(IntPtr j) { RECT r; if (DwmRet(j, 9, out r, 16) != 0) GetWindowRect(j, out r); return De(r); }
}

static class Programa {
  static Dictionary<int, KeyValuePair<int, string>> processos = new Dictionary<int, KeyValuePair<int, string>>();
  static void Fotografa() {
    processos = new Dictionary<int, KeyValuePair<int, string>>();
    var s = Win.CreateToolhelp32Snapshot(2, 0);
    var e = new Win.PROCESSENTRY32(); e.dwSize = Marshal.SizeOf(typeof(Win.PROCESSENTRY32));
    for (bool ha = Win.Process32First(s, ref e); ha; ha = Win.Process32Next(s, ref e)) processos[e.th32ProcessID] = new KeyValuePair<int, string>(e.th32ParentProcessID, e.szExeFile);
    Win.CloseHandle(s);
  }

  static List<IntPtr> Monitores() {
    var l = new List<IntPtr>();
    Win.EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr m, IntPtr dc, IntPtr r, IntPtr p) { l.Add(m); return true; }, IntPtr.Zero);
    return l;
  }
  static Win.MONITORINFOEX Info(IntPtr m) { var i = new Win.MONITORINFOEX(); i.cb = Marshal.SizeOf(typeof(Win.MONITORINFOEX)); Win.GetMonitorInfo(m, ref i); return i; }

  class Olhar { public string Exe = "", Classe = ""; public Ret R; public int Mw, Mh, Monitor; public bool Coberta; }

  static int ultimoPid = -1;
  static Olhar Olha(Predicate<string> interessa) {
    var o = new Olhar();
    var j = Win.GetForegroundWindow();
    if (j == IntPtr.Zero) return o;
    int pid; Win.GetWindowThreadProcessId(j, out pid);
    if (pid != ultimoPid || !processos.ContainsKey(pid)) { Fotografa(); ultimoPid = pid; }
    KeyValuePair<int, string> eu;
    if (processos.TryGetValue(pid, out eu)) o.Exe = eu.Value;
    if (!interessa(o.Exe)) return o;
    var classe = new StringBuilder(128); Win.GetClassName(j, classe, 128); o.Classe = classe.ToString();
    var m = Win.MonitorFromWindow(j, 2); var tela = Win.De(Info(m).monitor);
    var real = Win.Real(j);
    o.R = new Ret(real.X - tela.X, real.Y - tela.Y, real.W, real.H);
    o.Mw = tela.W; o.Mh = tela.H; o.Monitor = Monitores().IndexOf(m);
    var acima = new List<Acima>();
    // EnumWindows vai de cima para baixo: o que vier antes da janela da frente está por cima dela.
    Win.EnumWindows(delegate(IntPtr w, IntPtr p) {
      if (w == j) return false;
      if (!Win.IsWindowVisible(w)) return true;
      int dele; Win.GetWindowThreadProcessId(w, out dele);
      int oculta; if (Win.DwmInt(w, 14, out oculta, 4) != 0) oculta = 0;
      int cor, flags; byte alfa; int estilo = Win.GetWindowLong(w, -20);
      bool transparente = (estilo & 0x80000) != 0 && Win.GetLayeredWindowAttributes(w, out cor, out alfa, out flags) && (flags & 2) != 0 && alfa == 0;
      acima.Add(new Acima { R = Win.Real(w), Visivel = true, Oculta = oculta != 0, Minimizada = Win.IsIconic(w), Transparente = transparente, MesmoProcesso = dele == pid });
      return true;
    }, IntPtr.Zero);
    o.Coberta = Regra.Coberta(real, acima);
    return o;
  }

  static long Agora() { return Stopwatch.GetTimestamp() * 1000 / Stopwatch.Frequency; }

  // Repete a cada 16 ms por `segundos` (0: até ser encerrado) e diz o custo.
  static void Repete(int segundos, Action passo) {
    Win.timeBeginPeriod(1);
    var eu = Process.GetCurrentProcess();
    var antes = eu.TotalProcessorTime; var relogio = Stopwatch.StartNew(); int voltas = 0; long ultima = 0, maior = 0;
    while (segundos == 0 || relogio.ElapsedMilliseconds < segundos * 1000L) {
      long t = relogio.ElapsedMilliseconds; if (voltas > 0 && t - ultima > maior) maior = t - ultima; ultima = t;
      passo(); voltas++;
      Thread.Sleep(15);
    }
    eu.Refresh();
    double gasto = (eu.TotalProcessorTime - antes).TotalMilliseconds, total = relogio.Elapsed.TotalMilliseconds;
    Console.WriteLine(string.Format(CultureInfo.InvariantCulture, "custo: {0:0.00}% de um núcleo, {1:0.00}% do processador; volta média {2:0.0} ms, maior {3} ms", gasto * 100 / total, gasto * 100 / total / Environment.ProcessorCount, total / voltas, maior));
  }

  static string Opcao(string[] a, string nome, string padrao) { int i = Array.IndexOf(a, nome); return i >= 0 && i + 1 < a.Length ? a[i + 1] : padrao; }

  static int Main(string[] a) {
    Console.OutputEncoding = new UTF8Encoding(false);
    Win.SetProcessDpiAwarenessContext(new IntPtr(-4)); // por monitor
    var modo = a.Length > 0 ? a[0] : "";
    int segundos = int.Parse(Opcao(a, "--segundos", "0"));
    if (modo == "teste") return Teste.Roda();
    if (modo == "monitores") {
      var lista = Monitores();
      for (int i = 0; i < lista.Count; i++) {
        var info = Info(lista[i]); int x, y; Win.GetDpiForMonitor(lista[i], 0, out x, out y); var r = Win.De(info.monitor);
        int dispositivo = -1;
        var d = new Win.DISPLAY_DEVICE(); d.cb = Marshal.SizeOf(typeof(Win.DISPLAY_DEVICE));
        for (int n = 0; Win.EnumDisplayDevices(null, n, ref d, 0); n++) if (d.nome == info.nome) dispositivo = n;
        Console.WriteLine("monitor " + i + ": " + r.W + "x" + r.H + " em " + r.X + "," + r.Y + ", escala " + (x * 100 / 96) + "%, " + info.nome + ", índice de dispositivo " + dispositivo + ", HMONITOR " + lista[i].ToInt64() + ((info.flags & 1) != 0 ? ", principal" : ""));
      }
      return 0;
    }
    if (modo == "ver") {
      string cliente = Opcao(a, "--cliente", "LeagueClientUx.exe"), partida = Opcao(a, "--partida", "League of Legends.exe"), antes = null;
      Repete(segundos, delegate {
        var o = Olha(delegate(string exe) { return Regra.Quem(exe, cliente, partida) != "outra"; });
        var quem = Regra.Quem(o.Exe, cliente, partida);
        var agora = quem == "outra" ? "o=outra" : "o=" + quem + " x=" + o.R.X + " y=" + o.R.Y + " w=" + o.R.W + " h=" + o.R.H + " mw=" + o.Mw + " mh=" + o.Mh + " monitor=" + o.Monitor + " coberta=" + (o.Coberta ? 1 : 0);
        if (agora != antes) { Console.WriteLine("t=" + Agora() + " " + agora); Console.Out.Flush(); antes = agora; }
      });
      return 0;
    }
    if (modo == "medir") {
      Repete(segundos, delegate { Olha(delegate { return true; }); });
      return 0;
    }
    if (modo == "observar" && a.Length > 1) {
      string antes = null, arvore = null; long foto = 0;
      using (var f = new StreamWriter(a[1], true, new UTF8Encoding(false))) {
        f.AutoFlush = true;
        Repete(segundos, delegate {
          var o = Olha(Regra.DaRiot);
          var linha = Regra.Linha(o.Exe, o.Classe, o.R, o.Mw, o.Mh, o.Monitor, o.Coberta);
          if (linha != antes) { f.WriteLine(DateTime.Now.ToString("HH:mm:ss.fff") + " frente: " + linha); antes = linha; }
          if (Agora() - foto >= 1000) {
            foto = Agora(); Fotografa();
            var nova = Regra.Arvore(processos);
            if (nova != arvore) { f.WriteLine(DateTime.Now.ToString("HH:mm:ss.fff") + " processos: " + (nova == "" ? "nenhum da Riot" : nova)); arvore = nova; }
          }
        });
      }
      return 0;
    }
    Console.WriteLine("uso: frente teste | monitores | ver | medir | observar <arquivo>");
    return 2;
  }
}
