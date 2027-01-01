# goroseitv

Site de link fixo para o grupo transmitir e assistir jogos, sem conta e sem criar sala. No começo da sessão e depois de toda compactação, leia `docs/ESTADO.md`. Se o dono disser só `continue` ou responder ao que estava pendente, mude o status para `TRABALHANDO` e siga do próximo passo, sem esperar outro `continue`. Se a resposta não resolver a pendência, mantenha `ESPERANDO_DONO` e pergunte de novo.

Leia por seção: `docs/PROJETO.md` (o que construir), `design/DESIGN.md` (visual), `design/telas.md`, `docs/fontes.md`, `docs/depois.md`.
O processo é o da skill `projeto-do-zero`: ao retomar, leia em `~/.claude/skills/projeto-do-zero/fases/` só o arquivo da fase indicada no `ESTADO.md`.

## Comandos

- `npm run check`: tipos, lint, fronteiras e testes
- `npm run build`: monta o site em `dist/site`
- `npm run dev`: site local em http://127.0.0.1:8787
- `npm run provas`: testes com o servidor local
- `npm run build:demo`: monta o modo demo em `dist/demo`
- `npm run demo`: quatro pessoas numa página, sem internet

## Código

- TypeScript, sem framework. Cloudflare no plano grátis.
- `src/regras/`: lógica de negócio, sem banco, rede nem interface (o `check` cobra).
- `sonda/`: prova descartável. Não é base do app nem entra no `check`.

## Status (1ª linha do ESTADO.md)

`TRABALHANDO` segue · `ESPERANDO_DONO` precisa do dono, pergunte · `PAUSA` fim de fase, sugerir `/clear` · `CONCLUIDO` só com todos os critérios marcados

## Regras

- Lógica de negócio não importa banco, rede nem interface.
- Teste antes do código. Nunca enfraquecer um teste para passar.
- Fim de fase, ou antes de publicar: se tocou numa área crítica do `PROJETO.md`, pare para a revisão externa (fase 5, passo 7).
- Nunca commitar nem mostrar segredos, banco, logs ou dados de terceiros.

## Decisões do dono (prevalecem)

- Commit: uma linha curta de resumo, sem descrição e sem `Co-Authored-By`.
- Sem cobrança: nada que peça cartão.
- GitHub público: push no fim de cada fase, nunca forçado. Antes de cada push, rodar `segredos.mjs` e conferir que não há dado pessoal, endereço da sonda nem captura de terceiros.
