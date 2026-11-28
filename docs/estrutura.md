# Como o código está organizado

## Visão geral

```
Navegador (jogador/mestre)                       Google Apps Script
┌──────────────────────────────┐               ┌───────────────────────────┐
│ Index.html                   │  google.script │ Codigo.gs                 │
│  ├─ Estilo.html (CSS)        │  .run.api(...) │  doGet()  → monta a página│
│  ├─ Js1.html                 │ ─────────────► │  api(act, token, args)    │
│  ├─ Js2.html                 │ ◄───────────── │   └─ switch por "act"     │
│  └─ Js3.html                 │    JSON        │  planilha (Sheets) + Drive│
└──────────────────────────────┘               └───────────────────────────┘
```

- `doGet()` em `Codigo.gs` renderiza `Index.html` como template. Cada `<?!= incluir_('X') ?>` cola ali o conteúdo de `X.html`.
- Todo o tráfego cliente → servidor passa por uma única função, `api(act, t, a)` no backend, chamada pela função `api()` do `Js1.html`. `act` é o nome da ação, `t` é o token de sessão e `a` são os argumentos.
- Os três arquivos `Js*.html` são blocos `<script>` comuns, carregados em ordem (Js1, Js2, Js3). Funções e constantes de um ficam visíveis nos outros.

## Banco de dados

A planilha é criada na primeira execução e o ID fica na propriedade do script `LOG_SS_ID`. Abas:

| Aba | Conteúdo |
|---|---|
| `Usuarios` | login, hash e salt da senha, papel (jogador/mestre) |
| `LogLogin` | entradas e saídas |
| `LogMovimentacao` | rolagens, ações e eventos da sessão |
| `Fichas` | fichas de personagem e NPCs (JSON na coluna `Dados`) |
| `Mapa` | estado do mapa (chave/valor) |

As imagens vão para a pasta `RIO Z - Imagens` no Drive. Para criar/validar a planilha manualmente, rode `verificarPlanilha()` no editor.

## Onde adicionar coisas novas

- **Nova ação no servidor:** adicione um `case 'minhaAcao':` dentro de `api()` em `Codigo.gs` e chame `api('minhaAcao', {...})` no cliente.
- **Nova tela ou painel:** crie um arquivo próprio em `src/` com o `<script>` dele e inclua no fim do `Index.html`, depois do `Js3` (como foi feito com `Painel.html`). Assim o código novo não se mistura com os arquivos antigos. Não use o mesmo nome para um `.gs` e um `.html` (o Apps Script não aceita), por isso o backend do painel é `PainelMestre.gs` e o cliente é `Painel.html`.
- **Ações de servidor do painel:** ficam em `apiPainel_()` no `PainelMestre.gs`, chamada pelo fim do `api()`. Novas ações só do mestre podem ir lá.
- **Estilo:** regras novas em `Estilo.html`, ou um bloco `<style>` no próprio arquivo da tela (como em `Painel.html`).
- **Discord:** `Discord.gs` envia cada registro do `logMov_()` para um webhook conforme o tipo. As URLs ficam nas Propriedades do script, nunca no código. Detalhes em [discord.md](discord.md).

## Tela de Transmissão

`doGet(e)` em `Codigo.gs` verifica o parâmetro `?tela=`. Com ele, a página servida é `Transmissao.html` em vez do `Index.html`. A tela chama `api('tela', token, ...)`, que só aceita o token gerado pelo botão **Abrir tela** do painel (`telaLink`). Esse token é só de leitura e devolve o mapa filtrado por `mapaVis_()` (a mesma visão dos jogadores), o chat sem rolagens secretas e o estado do grupo sem infecções.
