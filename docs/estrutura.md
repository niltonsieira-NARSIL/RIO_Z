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
- **Nova tela ou painel (ex.: painel do mestre melhorado):** crie um arquivo próprio em `src/`, por exemplo `PainelMestre.html` com o `<script>` dele, e inclua no fim do `Index.html`, depois do `Js3`. Assim o código novo não se mistura com os arquivos antigos.
- **Estilo:** regras novas em `Estilo.html`, ou um `EstiloMestre.html` separado incluído no `<head>`.
- **Integração com Discord (futuro):** um arquivo `Discord.gs` em `src/` com as funções de envio (por exemplo via webhook com `UrlFetchApp`). Guarde a URL do webhook nas Propriedades do script, nunca no código.
