// O som (RN-06): a captura por processo do Windows (Process Loopback) e o que cada comando pede dela.
// PCM 16 bits, 48 kHz, estéreo, direto para a ligação. Na dúvida, sem som; nunca tudo.
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IFim { void ActivateCompleted(IOp op); }

[ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IOp { void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }

[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICliente
{
    [PreserveSig] int Initialize(int modo, uint marcas, long duracao, long periodo, IntPtr formato, IntPtr sessao);
    [PreserveSig] int GetBufferSize(out uint n);
    [PreserveSig] int GetStreamLatency(out long l);
    [PreserveSig] int GetCurrentPadding(out uint n);
    [PreserveSig] int IsFormatSupported(int modo, IntPtr formato, out IntPtr perto);
    [PreserveSig] int GetMixFormat(out IntPtr formato);
    [PreserveSig] int GetDevicePeriod(out long a, out long b);
    [PreserveSig] int Start();
    [PreserveSig] int Stop();
    [PreserveSig] int Reset();
    [PreserveSig] int SetEventHandle(IntPtr h);
    [PreserveSig] int GetService([In] ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}

[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICaptura
{
    [PreserveSig] int GetBuffer(out IntPtr dados, out uint n, out uint marcas, out long a, out long b);
    [PreserveSig] int ReleaseBuffer(uint n);
    [PreserveSig] int GetNextPacketSize(out uint n);
}

[ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAgil { }

class Fim : IFim, IAgil
{
    public readonly ManualResetEvent Pronto = new ManualResetEvent(false);
    public void ActivateCompleted(IOp op) { Pronto.Set(); }
}

// Uma captura, na própria linha de execução: incluir (ou excluir) a árvore de um processo.
class Captura
{
    public const int Incluir = 0, Excluir = 1;
    static int ativas;
    public static bool Mandando { get { return Thread.VolatileRead(ref ativas) > 0; } }

    [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = false)]
    static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string dispositivo, [In, MarshalAs(UnmanagedType.LPStruct)] Guid iid, IntPtr parametros, IFim fim, out IOp op);

    readonly int pid, modo;
    readonly Action aoLigar, aoFalhar;
    readonly Action<byte[]> aoSom;
    readonly AutoResetEvent chegou = new AutoResetEvent(false);
    readonly Thread linha;
    volatile bool parar;

    public Captura(int pid, int modo, Action aoLigar, Action<byte[]> aoSom, Action aoFalhar)
    {
        this.pid = pid;
        this.modo = modo;
        this.aoLigar = aoLigar;
        this.aoSom = aoSom;
        this.aoFalhar = aoFalhar;
        linha = new Thread(Rodar) { IsBackground = true };
        linha.Start();
    }

    // Quando volta, nada mais sai desta captura.
    public void Parar()
    {
        parar = true;
        chegou.Set();
        linha.Join();
    }

    static void Conferir(int hr)
    {
        if (hr < 0) throw new Exception("áudio 0x" + hr.ToString("X"));
    }

    ICliente Ativar()
    {
        // AUDIOCLIENT_ACTIVATION_PARAMS dentro de um PROPVARIANT do tipo BLOB (64 bits).
        IntPtr parametros = Marshal.AllocHGlobal(12);
        Marshal.WriteInt32(parametros, 0, 1);
        Marshal.WriteInt32(parametros, 4, pid);
        Marshal.WriteInt32(parametros, 8, modo);
        IntPtr variante = Marshal.AllocHGlobal(24);
        for (int i = 0; i < 24; i++) Marshal.WriteByte(variante, i, 0);
        Marshal.WriteInt16(variante, 0, 65);
        Marshal.WriteInt32(variante, 8, 12);
        Marshal.WriteIntPtr(variante, 16, parametros);
        var fim = new Fim();
        IOp op;
        ActivateAudioInterfaceAsync("VAD\\Process_Loopback", typeof(ICliente).GUID, variante, fim, out op);
        // Sem resposta, a memória fica: o Windows ainda pode lê-la.
        if (!fim.Pronto.WaitOne(4000)) throw new Exception("áudio sem resposta");
        Marshal.FreeHGlobal(variante);
        Marshal.FreeHGlobal(parametros);
        int hr;
        object cliente;
        op.GetActivateResult(out hr, out cliente);
        Conferir(hr);
        return (ICliente)cliente;
    }

    static void Iniciar(ICliente cliente)
    {
        // WAVEFORMATEX: PCM, 2 canais, 48000 Hz, 16 bits.
        IntPtr formato = Marshal.AllocHGlobal(18);
        try
        {
            Marshal.WriteInt16(formato, 0, 1);
            Marshal.WriteInt16(formato, 2, 2);
            Marshal.WriteInt32(formato, 4, 48000);
            Marshal.WriteInt32(formato, 8, 192000);
            Marshal.WriteInt16(formato, 12, 4);
            Marshal.WriteInt16(formato, 14, 16);
            Marshal.WriteInt16(formato, 16, 0);
            // Compartilhado, em laço de retorno, avisando por evento.
            Conferir(cliente.Initialize(0, 0x20000 | 0x40000, 200000, 0, formato, IntPtr.Zero));
        }
        finally { Marshal.FreeHGlobal(formato); }
    }

    void Rodar()
    {
        ICliente cliente = null;
        bool contada = false;
        try
        {
            cliente = Ativar();
            Iniciar(cliente);
            Conferir(cliente.SetEventHandle(chegou.SafeWaitHandle.DangerousGetHandle()));
            object servico;
            Guid iid = typeof(ICaptura).GUID;
            Conferir(cliente.GetService(ref iid, out servico));
            var captura = (ICaptura)servico;
            Conferir(cliente.Start());
            if (parar) return;
            Interlocked.Increment(ref ativas);
            contada = true;
            aoLigar();
            while (!parar)
            {
                chegou.WaitOne(200);
                while (!parar)
                {
                    uint n, marcas;
                    IntPtr dados;
                    long a, b;
                    Conferir(captura.GetNextPacketSize(out n));
                    if (n == 0) break;
                    Conferir(captura.GetBuffer(out dados, out n, out marcas, out a, out b));
                    var pcm = new byte[n * 4];
                    if ((marcas & 2) == 0) Marshal.Copy(dados, pcm, 0, pcm.Length); // 2: silêncio
                    Conferir(captura.ReleaseBuffer(n));
                    if (n > 0) aoSom(pcm);
                }
            }
        }
        catch (Exception)
        {
            if (!parar) aoFalhar(); // Windows sem a captura por processo, ou a captura morreu
        }
        finally
        {
            if (contada) Interlocked.Decrement(ref ativas);
            if (cliente != null)
            {
                cliente.Stop();
                Marshal.ReleaseComObject(cliente);
            }
        }
    }
}

// Uma sessão por ligação. Tudo passa por uma fila e uma linha só: nunca há duas capturas desta ligação.
class Sessao : IDisposable
{
    const int PassoMs = 200, ConferirMs = 2000;

    public static bool Mandando { get { return Captura.Mandando; } }

    readonly Ligacao ligacao;
    readonly BlockingCollection<Pedido> pedidos = new BlockingCollection<Pedido>(16);
    readonly Thread linha;
    readonly Stopwatch conferido = new Stopwatch();

    Pedido atual; // o que se está atendendo; null se não há o que vigiar
    Captura captura;
    int dono, programa; // da janela escolhida
    bool? minimizada;
    string raizes; // os Discords abertos na última conferência

    public Sessao(Ligacao ligacao)
    {
        this.ligacao = ligacao;
        linha = new Thread(Rodar) { IsBackground = true };
        linha.Start();
    }

    // Quem manda comandos sem parar enche a fila e é desligado.
    public void Pedir(Pedido pedido)
    {
        if (!pedidos.TryAdd(pedido)) ligacao.Fechar();
    }

    public void Dispose()
    {
        pedidos.CompleteAdding();
        linha.Join();
    }

    void Rodar()
    {
        try
        {
            while (!pedidos.IsCompleted)
            {
                Pedido pedido;
                if (pedidos.TryTake(out pedido, PassoMs)) Atender(pedido);
                Vigiar();
            }
        }
        catch (Exception) { ligacao.Fechar(); }
        finally { Soltar(); }
    }

    void Estado(string estado) { ligacao.Texto("{\"tipo\":\"som\",\"estado\":\"" + estado + "\"}"); }

    void Soltar()
    {
        if (captura != null) captura.Parar();
        captura = null;
    }

    void Desistir(string estado)
    {
        Soltar();
        atual = null;
        Estado(estado);
    }

    void Capturar(int pid, int modo)
    {
        captura = new Captura(pid, modo, () => Estado("ligado"), ligacao.Som, () => Estado("recusado"));
    }

    void Atender(Pedido pedido)
    {
        Soltar();
        atual = null;
        minimizada = null;
        if (pedido.Tipo == Tipo.Parar) Estado("parado");
        else if (pedido.Tipo == Tipo.Lol) Estado("recusado"); // o Modo LoL ainda não existe
        else if (pedido.Tipo == Tipo.Tela)
        {
            atual = pedido;
            raizes = null;
            ConferirDiscord();
        }
        else
        {
            var janela = new IntPtr((long)pedido.Janela);
            var todos = Processos.Todos();
            int escolhido = todos != null && Processos.IsWindow(janela) ? Processos.Programa(janela, todos) : 0;
            if (escolhido == 0 || !Processos.PodeOuvir(todos, escolhido))
            {
                Estado("recusado");
                return;
            }
            atual = pedido;
            dono = Processos.Dono(janela);
            programa = escolhido;
            conferido.Restart();
            Capturar(programa, Captura.Incluir);
        }
    }

    // Tela inteira: tudo menos o Discord. Se ele abriu, fechou ou reabriu, a captura é refeita.
    void ConferirDiscord()
    {
        conferido.Restart();
        var todos = Processos.Todos();
        var abertos = todos == null ? null : Processos.RaizesDoDiscord(todos);
        string agora = abertos == null ? "?" : string.Join(",", abertos);
        if (agora == raizes) return;
        raizes = agora;
        Soltar();
        // O Windows só exclui um: com dois Discords (ou sem saber), nada.
        if (abertos == null || abertos.Count > 1) Estado("recusado");
        // Sem Discord, exclui o próprio ajudante, que não toca nada.
        else Capturar(abertos.Count == 1 ? abertos[0] : Process.GetCurrentProcess().Id, Captura.Excluir);
    }

    void Vigiar()
    {
        if (atual == null) return;
        bool conferir = conferido.ElapsedMilliseconds >= ConferirMs;
        if (atual.Tipo == Tipo.Tela)
        {
            if (conferir) ConferirDiscord();
            return;
        }
        var janela = new IntPtr((long)atual.Janela);
        if (!Processos.IsWindow(janela) || Processos.Dono(janela) != dono)
        {
            Desistir("parado"); // a janela fechou
            return;
        }
        bool agora = Processos.IsIconic(janela);
        if (agora != minimizada)
        {
            minimizada = agora;
            ligacao.Texto("{\"tipo\":\"janela\",\"minimizada\":" + (agora ? "true" : "false") + "}");
        }
        if (!conferir) return;
        conferido.Restart();
        var todos = Processos.Todos();
        if (todos == null || !Processos.PodeOuvir(todos, programa)) Desistir("recusado");
    }
}
