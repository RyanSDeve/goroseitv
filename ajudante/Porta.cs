// A porta: WebSocket só em 127.0.0.1, só para a origem compilada, só para os textos exatos.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

enum Tipo { Janela, Tela, Lol, Parar }

class Pedido
{
    public Tipo Tipo;
    public uint Janela;

    static readonly Regex Numero = new Regex("^som janela ([1-9][0-9]{0,9})\\z");

    // Os quatro comandos, byte a byte. O resto é null.
    public static Pedido De(string texto)
    {
        if (texto == "som tela") return new Pedido { Tipo = Tipo.Tela };
        if (texto == "lol") return new Pedido { Tipo = Tipo.Lol };
        if (texto == "parar") return new Pedido { Tipo = Tipo.Parar };
        var achado = Numero.Match(texto);
        uint janela;
        if (!achado.Success || !uint.TryParse(achado.Groups[1].Value, out janela)) return null;
        return new Pedido { Tipo = Tipo.Janela, Janela = janela };
    }
}

class Ligacao
{
    const int MensagemMaxima = 64, RespostaMs = 1000;
    readonly Socket socket;
    readonly object envio = new object();
    volatile bool fechada;

    public Ligacao(Socket socket)
    {
        this.socket = socket;
        socket.SendTimeout = RespostaMs; // quem não recebe em 1 s é desligado
    }

    public void Texto(string texto) { Quadro(0x81, Encoding.UTF8.GetBytes(texto)); }

    public void Som(byte[] pcm) { if (pcm.Length <= 0xffff) Quadro(0x82, pcm); }

    void Quadro(byte tipo, byte[] dado)
    {
        int cabecalho = dado.Length < 126 ? 2 : 4;
        var quadro = new byte[cabecalho + dado.Length];
        quadro[0] = tipo;
        if (cabecalho == 2) quadro[1] = (byte)dado.Length;
        else
        {
            quadro[1] = 126;
            quadro[2] = (byte)(dado.Length >> 8);
            quadro[3] = (byte)dado.Length;
        }
        Buffer.BlockCopy(dado, 0, quadro, cabecalho, dado.Length);
        Cru(quadro);
    }

    public void Cru(byte[] bytes)
    {
        lock (envio)
        {
            if (fechada) return;
            try
            {
                for (int i = 0; i < bytes.Length; ) i += socket.Send(bytes, i, bytes.Length - i, SocketFlags.None);
            }
            catch (Exception) { Fechar(); }
        }
    }

    public void Fechar()
    {
        fechada = true;
        try { socket.Close(); }
        catch (Exception) { }
    }

    // Uma mensagem inteira, de texto, mascarada e de até 64 bytes. Qualquer outra coisa: null.
    public string Ler()
    {
        try
        {
            var primeiro = new byte[1];
            socket.ReceiveTimeout = 0; // parada entre mensagens é normal
            if (socket.Receive(primeiro) != 1 || primeiro[0] != 0x81) return null;
            var prazo = Stopwatch.StartNew(); // começou: o resto chega em 1 s
            var segundo = new byte[1];
            if (!Exato(segundo, prazo) || (segundo[0] & 0x80) == 0) return null;
            int tamanho = segundo[0] & 0x7f;
            if (tamanho > MensagemMaxima) return null;
            var resto = new byte[4 + tamanho];
            if (!Exato(resto, prazo)) return null;
            var texto = new char[tamanho];
            for (int i = 0; i < tamanho; i++) texto[i] = (char)(resto[4 + i] ^ resto[i % 4]);
            return new string(texto);
        }
        catch (SocketException) { return null; }
        catch (ObjectDisposedException) { return null; }
    }

    bool Exato(byte[] destino, Stopwatch prazo)
    {
        for (int i = 0; i < destino.Length; )
        {
            int resta = RespostaMs - (int)prazo.ElapsedMilliseconds;
            if (resta <= 0) return false;
            socket.ReceiveTimeout = resta;
            int lido = socket.Receive(destino, i, destino.Length - i, SocketFlags.None);
            if (lido == 0) return false;
            i += lido;
        }
        return true;
    }
}

class Porta
{
    const int CabecalhoMaximo = 8192, CabecalhoMs = 3000, EmEspera = 16;
    const string Recusa = "HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    readonly object trava = new object();
    TcpListener escuta;
    Ligacao atual;
    int chegando;

    // False: já há alguém na porta.
    public bool Abrir()
    {
        escuta = new TcpListener(IPAddress.Loopback, Config.Porta);
        escuta.ExclusiveAddressUse = true;
        try { escuta.Start(); }
        catch (SocketException) { return false; }
        new Thread(Aceitar) { IsBackground = true }.Start();
        return true;
    }

    public void Fechar()
    {
        escuta.Stop();
        lock (trava) { if (atual != null) atual.Fechar(); }
    }

    void Aceitar()
    {
        while (escuta.Server.IsBound)
        {
            try
            {
                var socket = escuta.AcceptSocket();
                if (Interlocked.Increment(ref chegando) > EmEspera)
                {
                    Interlocked.Decrement(ref chegando);
                    socket.Close();
                    continue;
                }
                new Thread(() => Atender(socket)) { IsBackground = true }.Start();
            }
            catch (Exception) { Thread.Sleep(100); }
        }
    }

    void Atender(Socket socket)
    {
        var ligacao = new Ligacao(socket);
        try
        {
            string aceite;
            try { aceite = Apresentar(socket); }
            finally { Interlocked.Decrement(ref chegando); }
            if (aceite == null)
            {
                ligacao.Cru(Encoding.ASCII.GetBytes(Recusa));
                return;
            }
            ligacao.Cru(Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + aceite + "\r\n\r\n"));
            // Uma ligação por vez; só quem passou pela porta derruba a anterior.
            lock (trava)
            {
                if (atual != null) atual.Fechar();
                atual = ligacao;
            }
            ligacao.Texto("{\"tipo\":\"ola\",\"versao\":1}");
            // Sem comando, nada é capturado; ao sair da ligação, a captura para.
            using (var sessao = new Sessao(ligacao))
            {
                for (string texto = ligacao.Ler(); texto != null; texto = ligacao.Ler())
                {
                    var pedido = Pedido.De(texto);
                    if (pedido == null) break;
                    sessao.Pedir(pedido);
                }
                ligacao.Fechar();
            }
        }
        catch (Exception) { } // uma ligação torta não derruba o programa
        finally { ligacao.Fechar(); }
    }

    // O valor de Sec-WebSocket-Accept, ou null para recusar.
    static string Apresentar(Socket socket)
    {
        var dados = new byte[CabecalhoMaximo];
        int n = 0;
        var relogio = Stopwatch.StartNew();
        while (n < 4 || dados[n - 4] != '\r' || dados[n - 3] != '\n' || dados[n - 2] != '\r' || dados[n - 1] != '\n')
        {
            int resta = CabecalhoMs - (int)relogio.ElapsedMilliseconds;
            if (resta <= 0 || n == dados.Length) return null;
            socket.ReceiveTimeout = resta;
            int lido = socket.Receive(dados, n, dados.Length - n, SocketFlags.None);
            if (lido == 0) return null;
            n += lido;
        }

        var linhas = Encoding.ASCII.GetString(dados, 0, n - 4).Split(new[] { "\r\n" }, StringSplitOptions.None);
        if (linhas[0] != "GET /v1 HTTP/1.1") return null;
        var campos = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (int i = 1; i < linhas.Length; i++)
        {
            int dois = linhas[i].IndexOf(':');
            if (dois <= 0) return null;
            string nome = linhas[i].Substring(0, dois);
            if (nome.IndexOf(' ') >= 0 || nome.IndexOf('\t') >= 0 || campos.ContainsKey(nome)) return null;
            campos.Add(nome, linhas[i].Substring(dois + 1).Trim(' ', '\t'));
        }

        // Host igual barra o site que aponta um domínio para 127.0.0.1; Origin igual, todos os outros sites.
        if (Campo(campos, "Host") != "127.0.0.1:" + Config.Porta) return null;
        if (Campo(campos, "Origin") != Config.Origem) return null;
        if (!string.Equals(Campo(campos, "Upgrade"), "websocket", StringComparison.OrdinalIgnoreCase)) return null;
        if (!Regex.IsMatch(Campo(campos, "Connection") ?? "", "(^|,)\\s*upgrade\\s*(,|$)", RegexOptions.IgnoreCase)) return null;
        if (Campo(campos, "Sec-WebSocket-Version") != "13") return null;
        string chave = Campo(campos, "Sec-WebSocket-Key");
        if (chave == null || !Regex.IsMatch(chave, "^[A-Za-z0-9+/]{22}==\\z")) return null;
        using (var sha = SHA1.Create())
            return Convert.ToBase64String(sha.ComputeHash(Encoding.ASCII.GetBytes(chave + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
    }

    static string Campo(Dictionary<string, string> campos, string nome)
    {
        string valor;
        return campos.TryGetValue(nome, out valor) ? valor : null;
    }
}
