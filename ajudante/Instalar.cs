// Instalar, atualizar e remover: só no usuário atual, sem administrador. Os caminhos são fixos; nada vem da página.
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Instalar
{
    const string Nome = "goroseitv-ajudante.exe";

    static string Destino { get { return Path.Combine(Config.Pasta, Nome); } }

    public static bool NoLugar()
    {
        return string.Equals(Path.GetFullPath(Application.ExecutablePath), Path.GetFullPath(Destino), StringComparison.OrdinalIgnoreCase);
    }

    public static EventWaitHandle PedidoDeSaida()
    {
        return new EventWaitHandle(false, EventResetMode.AutoReset, Config.Marca + "-sair");
    }

    static void PedirSaida()
    {
        EventWaitHandle pedido;
        if (!EventWaitHandle.TryOpenExisting(Config.Marca + "-sair", out pedido)) return;
        using (pedido) pedido.Set();
    }

    // Grava a cópia, registra e a abre. Lança se não der.
    public static void Copiar()
    {
        PedirSaida(); // a versão antiga sai e solta o arquivo
        Directory.CreateDirectory(Config.Pasta);
        for (int vez = 1; ; vez++)
        {
            try
            {
                File.Copy(Application.ExecutablePath, Destino, true);
                break;
            }
            catch (IOException) { if (vez == 50) throw; }
            catch (UnauthorizedAccessException) { if (vez == 50) throw; }
            Thread.Sleep(100);
        }
        string comando = "\"" + Destino + "\"" + Config.Argumentos;
        using (var chave = Registry.CurrentUser.CreateSubKey(Config.ChaveAbrir))
            chave.SetValue("goroseitv", comando);
        using (var chave = Registry.CurrentUser.CreateSubKey(Config.ChaveRemover))
        {
            chave.SetValue("DisplayName", "goroseitv (ajudante de som)");
            chave.SetValue("DisplayVersion", "1.0");
            chave.SetValue("DisplayIcon", Destino);
            chave.SetValue("Publisher", "goroseitv");
            chave.SetValue("InstallLocation", Config.Pasta);
            chave.SetValue("UninstallString", comando + " --remover");
            chave.SetValue("NoModify", 1, RegistryValueKind.DWord);
            chave.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
        Process.Start(new ProcessStartInfo(Destino, Config.Argumentos) { UseShellExecute = false }).Dispose();
    }

    public static void Remover()
    {
        PedirSaida();
        using (var aberto = new Mutex(false, Config.Marca))
        {
            bool livre;
            try { livre = aberto.WaitOne(5000); }
            catch (AbandonedMutexException) { livre = true; }
            if (livre) aberto.ReleaseMutex();
        }
        using (var chave = Registry.CurrentUser.OpenSubKey(Config.ChaveAbrir, true))
            if (chave != null) chave.DeleteValue("goroseitv", false);
        Registry.CurrentUser.DeleteSubKeyTree(Config.ChaveRemover, false);
        // Quem remove costuma ser o próprio arquivo instalado: o Prompt apaga depois que ele sai.
        // Só o arquivo que copiamos, e a pasta apenas se ficar vazia.
        string sistema = Environment.SystemDirectory;
        string apagar = "ping -n 3 127.0.0.1 >nul & del /f /q \"" + Destino + "\" & rmdir \"" + Config.Pasta + "\"";
        Process.Start(new ProcessStartInfo(Path.Combine(sistema, "cmd.exe"), "/d /s /c \"" + apagar + "\"")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = sistema
        }).Dispose();
    }
}
