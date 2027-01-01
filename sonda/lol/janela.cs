// Janela de prova (prova-cliente.exe, prova-partida.exe, prova-cima.exe). Obedece a linhas na entrada:
// frente | tecla alttab|win|wintab|solta | aviso | sair. Nunca usa nome de executável da Riot.
// Uso: janela <x> <y> <largura> <altura> <cor> [cima]
using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

class Janela : Form {
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr j);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern void keybd_event(byte tecla, byte scan, int flags, IntPtr extra);

  bool cima;
  protected override bool ShowWithoutActivation { get { return true; } }
  // A de cima nunca ganha o foco (WS_EX_NOACTIVATE).
  protected override CreateParams CreateParams { get { var p = base.CreateParams; if (cima) p.ExStyle |= 0x08000000; return p; } }

  static long Agora() { return Stopwatch.GetTimestamp() * 1000 / Stopwatch.Frequency; }
  static void Baixa(byte t) { keybd_event(t, 0, 0, IntPtr.Zero); }
  static void Sobe(byte t) { keybd_event(t, 0, 2, IntPtr.Zero); }

  void Ordem(string linha) {
    if (linha == "frente") {
      // Um toque no Alt libera o pedido de foco, que o Windows nega a quem está atrás.
      Baixa(0x12); Sobe(0x12);
      Console.WriteLine("t=" + Agora() + " pediu");
      SetForegroundWindow(Handle);
    } else if (linha == "tecla alttab") { Baixa(0x12); Baixa(0x09); Sobe(0x09); }
    else if (linha == "tecla win") { Baixa(0x5B); Sobe(0x5B); }
    else if (linha == "tecla wintab") { Baixa(0x5B); Baixa(0x09); Sobe(0x09); Sobe(0x5B); }
    else if (linha == "tecla solta") { Baixa(0x1B); Sobe(0x1B); Sobe(0x12); }
    else if (linha == "aviso") {
      var n = new NotifyIcon { Icon = SystemIcons.Information, Visible = true };
      n.ShowBalloonTip(3000, "prova", "aviso de prova", ToolTipIcon.Info);
      var some = new System.Windows.Forms.Timer { Interval = 8000 }; some.Tick += delegate { some.Stop(); n.Dispose(); }; some.Start();
    } else if (linha == "sair") Close();
    Console.Out.Flush();
  }

  [STAThread] static void Main(string[] a) {
    SetProcessDpiAwarenessContext(new IntPtr(-4));
    var j = new Janela { cima = a.Length > 5, FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.Manual, AutoScaleMode = AutoScaleMode.None, BackColor = Color.FromName(a[4]) };
    j.Bounds = new Rectangle(int.Parse(a[0]), int.Parse(a[1]), int.Parse(a[2]), int.Parse(a[3]));
    j.TopMost = j.cima;
    j.Shown += delegate {
      var leitor = new Thread(() => {
        string linha;
        while ((linha = Console.ReadLine()) != null) { var l = linha; j.BeginInvoke((Action)(() => j.Ordem(l))); }
        j.BeginInvoke((Action)(() => j.Close()));
      });
      leitor.IsBackground = true;
      leitor.Start();
      Console.WriteLine("pronta");
      Console.Out.Flush();
    };
    Application.Run(j);
  }
}
