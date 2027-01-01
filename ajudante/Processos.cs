// De quem é a janela e onde está o Discord. Só pergunta ao Windows a lista de processos (número, pai e nome):
// não abre processo nenhum.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;

class Processo
{
    public int Pai;
    public string Nome;
}

static class Processos
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Entrada
    {
        public uint Tamanho, Uso, Pid;
        public IntPtr Monte;
        public uint Modulo, Linhas, Pai;
        public int Prioridade;
        public uint Marcas;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string Arquivo;
    }

    delegate bool Filha(IntPtr janela, IntPtr dado);

    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint marcas, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr foto, ref Entrada entrada);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr foto, ref Entrada entrada);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr janela);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr janela);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr janela, out int pid);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr janela, Filha cada, IntPtr dado);

#if PROVA
    static string[] Discord { get { return Config.Discord; } }
#else
    static readonly string[] Discord = { "discord.exe", "discordptb.exe", "discordcanary.exe" };
#endif

    // Null se o Windows não responder: quem chama fica sem som.
    public static Dictionary<int, Processo> Todos()
    {
        IntPtr foto = CreateToolhelp32Snapshot(2, 0); // só processos
        if (foto == new IntPtr(-1)) return null;
        try
        {
            var todos = new Dictionary<int, Processo>();
            var entrada = new Entrada { Tamanho = (uint)Marshal.SizeOf(typeof(Entrada)) };
            for (bool ha = Process32FirstW(foto, ref entrada); ha; ha = Process32NextW(foto, ref entrada))
                todos[(int)entrada.Pid] = new Processo { Pai = (int)entrada.Pai, Nome = entrada.Arquivo };
            return todos.Count > 0 ? todos : null;
        }
        finally { CloseHandle(foto); }
    }

    static bool EhDiscord(string nome)
    {
        foreach (string um in Discord)
            if (string.Equals(um, nome, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    // O processo principal de cada Discord aberto: aquele cujo pai não é um Discord.
    public static List<int> RaizesDoDiscord(Dictionary<int, Processo> todos)
    {
        var raizes = new List<int>();
        foreach (var um in todos)
        {
            Processo pai;
            if (EhDiscord(um.Value.Nome) && !(todos.TryGetValue(um.Value.Pai, out pai) && EhDiscord(pai.Nome))) raizes.Add(um.Key);
        }
        raizes.Sort();
        return raizes;
    }

    // Há um Discord neste processo ou abaixo dele?
    static bool TemDiscordNaArvore(Dictionary<int, Processo> todos, int raiz)
    {
        foreach (var um in todos)
        {
            if (!EhDiscord(um.Value.Nome)) continue;
            int pid = um.Key;
            Processo atual;
            // O limite protege de um número de pai reaproveitado que feche um círculo.
            for (int passo = 0; passo < 64; passo++)
            {
                if (pid == raiz) return true;
                if (!todos.TryGetValue(pid, out atual) || atual.Pai == pid) break;
                pid = atual.Pai;
            }
        }
        return false;
    }

    // Dá para incluir a árvore deste processo sem levar o que não é dele?
    public static bool PodeOuvir(Dictionary<int, Processo> todos, int pid)
    {
        Processo dono;
        if (!todos.TryGetValue(pid, out dono) || pid == Process.GetCurrentProcess().Id) return false;
        // A árvore do Explorer é quase tudo o que está aberto.
        if (string.Equals(dono.Nome, "explorer.exe", StringComparison.OrdinalIgnoreCase)) return false;
        return !TemDiscordNaArvore(todos, pid);
    }

    public static int Dono(IntPtr janela)
    {
        int pid;
        return GetWindowThreadProcessId(janela, out pid) == 0 ? 0 : pid;
    }

    // O programa que toca o som da janela. Aplicativo da loja mora numa janela filha, de outro processo.
    public static int Programa(IntPtr janela, Dictionary<int, Processo> todos)
    {
        int dono = Dono(janela);
        Processo processo;
        if (!todos.TryGetValue(dono, out processo)) return 0;
        if (!string.Equals(processo.Nome, "applicationframehost.exe", StringComparison.OrdinalIgnoreCase)) return dono;
        int dentro = 0;
        EnumChildWindows(janela, delegate(IntPtr filha, IntPtr dado)
        {
            int pid = Dono(filha);
            if (pid != 0 && pid != dono) dentro = pid;
            return dentro == 0;
        }, IntPtr.Zero);
        return dentro;
    }
}
