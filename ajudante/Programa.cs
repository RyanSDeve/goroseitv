// O ajudante de som do goroseitv (ÁREA CRÍTICA, RN-06). Um ícone perto do relógio e uma porta só nesta máquina.
// Não grava arquivo, não registra nada, não acessa a internet.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Timer = System.Windows.Forms.Timer;

[assembly: AssemblyTitle("goroseitv (ajudante de som)")]
[assembly: AssemblyProduct("goroseitv")]
[assembly: AssemblyVersion("1.0.0.0")]

// A origem vai dentro do programa. Só a compilação de prova aceita outra coisa de fora.
static class Config
{
#if PROVA
    public static int Porta;
    public static string Origem, Pasta, Chave;
    public static string[] Discord = new string[0]; // os nomes que fazem as vezes do Discord
    public static string Argumentos = ""; // repassados à cópia instalada

    // A prova só instala em pasta temporária e em chave própria; sem as duas, o programa nem começa.
    public static bool Ler(string[] args)
    {
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == "--remover") continue;
            if (i + 1 >= args.Length) return false;
            string nome = args[i], valor = args[++i];
            Argumentos += " \"" + nome + "\" \"" + valor + "\"";
            if (nome == "--porta") int.TryParse(valor, out Porta);
            else if (nome == "--origem") Origem = valor;
            else if (nome == "--discord") Discord = valor.Split(',');
            else if (nome == "--pasta") Pasta = Path.GetFullPath(valor);
            else if (nome == "--chave") Chave = valor;
        }
        return Porta > 0 && Origem != null && Pasta != null && Chave != null
            && Pasta.StartsWith(Path.GetFullPath(Path.GetTempPath()), StringComparison.OrdinalIgnoreCase)
            && Chave.StartsWith("Software\\goroseitv-prova-", StringComparison.Ordinal);
    }

    public static string ChaveAbrir { get { return Chave + "\\Run"; } }
    public static string ChaveRemover { get { return Chave + "\\Uninstall"; } }
    public static string Marca { get { return "Local\\" + Chave.Replace('\\', '-'); } }
#else
    public const int Porta = 47613;
#if LOCAL
    public const string Origem = "http://127.0.0.1:8787";
#else
    public const string Origem = "https://goroseitv.pages.dev";
#endif
    public const string Argumentos = "";
    public const string ChaveAbrir = @"Software\Microsoft\Windows\CurrentVersion\Run";
    public const string ChaveRemover = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\goroseitv";
    public const string Marca = @"Local\goroseitv-ajudante";
    public static readonly string Pasta = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "goroseitv");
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

    // Aberto de qualquer outro lugar, o arquivo se instala e abre a cópia.
    static int Instalando()
    {
        try
        {
            Instalar.Copiar();
            return 0;
        }
        catch (Exception erro)
        {
            Dizer("não instalou: " + erro.Message);
#if !PROVA
            MessageBox.Show("Não deu para instalar o ajudante. Se ele já está aberto, saia pelo ícone perto do relógio e abra este arquivo de novo. Sem ele, a transmissão sai sem som.", Nome);
#endif
            return 3;
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        if (!Config.Ler(args)) return 1;
        Application.EnableVisualStyles();
        if (Array.IndexOf(args, "--remover") >= 0)
        {
            Instalar.Remover();
            return 0;
        }
        if (!Instalar.NoLugar()) return Instalando();
        bool unico;
        using (var aberto = new Mutex(true, Config.Marca, out unico))
        using (var sair = Instalar.PedidoDeSaida())
            return unico ? Rodar(sair) : 0;
    }

    static int Rodar(EventWaitHandle sair)
    {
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
                if (sair.WaitOne(0)) Application.Exit(); // versão nova chegando, ou remoção
                // O ícone mostra quando há som saindo.
                string agora = Sessao.Mandando ? "Mandando som para o goroseitv" : "Parado";
                if (icone.Text != agora) icone.Text = estado.Text = agora;
            };
            relogio.Start();
            Dizer("pronto");
#if PROVA
            File.WriteAllText(Config.Pasta + ".pronto", Process.GetCurrentProcess().Id.ToString());
#endif
            Application.Run();
            porta.Fechar();
            icone.Visible = false;
        }
        return 0;
    }
}
