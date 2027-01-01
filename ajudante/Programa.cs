// O ajudante de som do goroseitv (ÁREA CRÍTICA, RN-06). Um ícone perto do relógio e uma porta só nesta máquina.
// Não grava arquivo, não registra nada, não acessa a internet.
using System;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("goroseitv (ajudante de som)")]
[assembly: AssemblyProduct("goroseitv")]
[assembly: AssemblyVersion("1.0.0.0")]

// A origem vai dentro do programa. Só a compilação de prova aceita outra coisa de fora.
static class Config
{
#if PROVA
    public static int Porta;
    public static string Origem;
    public static string[] Discord = new string[0]; // os nomes que fazem as vezes do Discord

    public static bool Ler(string[] args)
    {
        for (int i = 0; i + 1 < args.Length; i += 2)
        {
            if (args[i] == "--porta") int.TryParse(args[i + 1], out Porta);
            else if (args[i] == "--origem") Origem = args[i + 1];
            else if (args[i] == "--discord") Discord = args[i + 1].Split(',');
        }
        return Porta > 0 && Origem != null;
    }
#else
    public const int Porta = 47613;
#if LOCAL
    public const string Origem = "http://127.0.0.1:8787";
#else
    public const string Origem = "https://goroseitv.pages.dev";
#endif
    public static bool Ler(string[] args) { return true; }
#endif
}

static class Programa
{
    const string Nome = "goroseitv";

    static void Dizer(string linha)
    {
#if PROVA
        Console.WriteLine(linha);
#endif
    }

    [STAThread]
    static int Main(string[] args)
    {
        if (!Config.Ler(args)) return 1;
        Application.EnableVisualStyles();
        var porta = new Porta();
        using (var icone = new NotifyIcon())
        using (var menu = new ContextMenuStrip())
        {
            icone.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            icone.Text = "Parado";
            var estado = menu.Items.Add(icone.Text);
            estado.Enabled = false;
            menu.Items.Add("Sair", null, delegate { Application.Exit(); });
            icone.ContextMenuStrip = menu;
            icone.Visible = true;

            if (!porta.Abrir())
            {
                Dizer("porta ocupada");
#if !PROVA
                icone.ShowBalloonTip(5000, Nome, "Outro programa está usando a porta do ajudante. Ele vai fechar.", ToolTipIcon.Warning);
                var espera = new Timer { Interval = 6000 };
                espera.Tick += delegate { Application.Exit(); };
                espera.Start();
                Application.Run();
#endif
                icone.Visible = false;
                return 2;
            }

            var relogio = new Timer { Interval = 300 };
            relogio.Tick += delegate
            {
                // O ícone mostra quando há som saindo.
                string agora = Sessao.Mandando ? "Mandando som para o goroseitv" : "Parado";
                if (icone.Text != agora) icone.Text = estado.Text = agora;
            };
            relogio.Start();
            Dizer("pronto");
            Application.Run();
            porta.Fechar();
            icone.Visible = false;
        }
        return 0;
    }
}
