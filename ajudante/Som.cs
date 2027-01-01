// O que a ligação pede. A captura do som ainda não existe: tudo é recusado.
using System;

class Sessao : IDisposable
{
    public static bool Mandando { get { return false; } }

    readonly Ligacao ligacao;

    public Sessao(Ligacao ligacao) { this.ligacao = ligacao; }

    public void Pedir(Pedido pedido)
    {
        ligacao.Texto("{\"tipo\":\"som\",\"estado\":\"" + (pedido.Tipo == Tipo.Parar ? "parado" : "recusado") + "\"}");
    }

    public void Dispose() { }
}
