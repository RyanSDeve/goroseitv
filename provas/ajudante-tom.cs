// Programa de prova: janela fora da área visível, sem roubar o foco, tocando um tom quase inaudível e baixo.
// Uso: <nome>.exe <hz> <segundos> [<filho.exe> <hz do filho>]
// Diz "janela <número>"; aceita "minimizar" e "voltar" na entrada, e fecha quando ela fecha.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

class Tom : Form
{
    [DllImport("winmm.dll")] static extern bool PlaySound(byte[] dados, IntPtr modulo, int flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr janela, int comando);

    // Guardado: se o coletor fechar a entrada do filho, ele acha que é para sair.
    static Process filho;

    protected override bool ShowWithoutActivation { get { return true; } }

    static byte[] Onda(int hz, int segundos)
    {
        int taxa = 48000, n = taxa * segundos, suave = taxa * 3 / 10;
        var m = new MemoryStream();
        var w = new BinaryWriter(m);
        w.Write(0x46464952); w.Write(36 + n * 2); w.Write(0x45564157); w.Write(0x20746D66); w.Write(16);
        w.Write((short)1); w.Write((short)1); w.Write(taxa); w.Write(taxa * 2); w.Write((short)2); w.Write((short)16);
        w.Write(0x61746164); w.Write(n * 2);
        for (int i = 0; i < n; i++)
            w.Write((short)(600 * Math.Min(1.0, Math.Min(i, n - i) / (double)suave) * Math.Sin(2 * Math.PI * hz * (double)i / taxa)));
        return m.ToArray();
    }

    [STAThread]
    static void Main(string[] a)
    {
        int hz = int.Parse(a[0]), segundos = int.Parse(a[1]);
        var janela = new Tom { Text = "prova", ShowInTaskbar = false, StartPosition = FormStartPosition.Manual, Location = new Point(-3000, -3000), Size = new Size(320, 180) };
        new Thread(() => PlaySound(Onda(hz, segundos), IntPtr.Zero, 0x4)) { IsBackground = true }.Start();
        if (a.Length == 4)
            filho = Process.Start(new ProcessStartInfo(a[2], a[3] + " " + segundos) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true });
        janela.Shown += delegate
        {
            IntPtr numero = janela.Handle;
            Console.WriteLine("janela " + numero.ToInt64());
            new Thread(() =>
            {
                for (string linha = Console.ReadLine(); linha != null; linha = Console.ReadLine())
                    ShowWindow(numero, linha == "minimizar" ? 7 : 4); // sem ativar
                Environment.Exit(0);
            }) { IsBackground = true }.Start();
        };
        var fim = new System.Windows.Forms.Timer { Interval = segundos * 1000 };
        fim.Tick += delegate { Application.Exit(); };
        fim.Start();
        Application.Run(janela);
    }
}
