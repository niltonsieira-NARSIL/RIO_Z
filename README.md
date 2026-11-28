# RIO Z – 2023

Mesa de RPG de sobrevivência zumbi no Rio de Janeiro. O app roda como **aplicação web do Google Apps Script**: os jogadores entram pelo link, fazem login, cuidam da ficha, rolam dados e exploram o mapa. Os dados ficam numa planilha do Google Sheets e as imagens numa pasta do Google Drive, ambas criadas automaticamente pelo script.

## Estrutura do repositório

```
RIO_Z/
├── src/                  ← tudo que vai para o Apps Script (é a "rootDir" do clasp)
│   ├── appsscript.json   ← manifesto (fuso horário, runtime, configuração da web app)
│   ├── Codigo.gs         ← backend: login, fichas, mapa, logs, planilha e Drive
│   ├── Index.html        ← página principal (estrutura das telas)
│   ├── Estilo.html       ← CSS da página (tema visual)
│   ├── Js1.html          ← JS do cliente: chamada à API, ficha, inventário, imagens
│   ├── Js2.html          ← JS do cliente: ferramentas do mestre, mapa, iniciativa, veículos, gerador de cenas
│   ├── Js3.html          ← JS do cliente: música, login/telas, rolagem de dados, painel do mestre
│   ├── Painel.html       ← aba "Painel" do mestre: cartões dos personagens, rolagens rápidas, narração
│   ├── PainelMestre.gs   ← backend do painel e da Tela de Transmissão
│   ├── Transmissao.html  ← Tela de Transmissão (a janela que você compartilha no Discord)
│   └── Discord.gs        ← envio de rolagens e narrações para canais do Discord (webhooks)
├── docs/
│   ├── estrutura.md      ← como o código conversa entre si e onde adicionar coisas novas
│   └── discord.md        ← como jogar pelo Discord: painel, Tela de Transmissão e webhooks
├── .clasp.json.example   ← modelo de configuração do clasp (copie para .clasp.json)
├── .gitignore
└── README.md
```

Como o Apps Script não tem "import", os arquivos HTML são encaixados dentro do `Index.html` pela função `incluir_('NomeDoArquivo')` do `Codigo.gs`. Para criar um arquivo novo (por exemplo `PainelMestre.html`), basta criá-lo em `src/` e adicionar `<?!= incluir_('PainelMestre') ?>` no `Index.html`.

> Mantenha os arquivos **direto em `src/`**, sem subpastas. O clasp transforma subpastas em nomes como `pasta/Arquivo`, e aí o `incluir_('Arquivo')` deixa de encontrar o arquivo.

## Configuração inicial (uma vez só)

### 1. Instalar as ferramentas

1. Instale o [Git](https://git-scm.com/downloads).
2. Instale o [Node.js](https://nodejs.org/) (versão LTS). Ele traz o `npm`.
3. Instale o clasp, a ferramenta do Google que copia código entre o seu computador e o Apps Script:
   ```bash
   npm install -g @google/clasp
   ```
4. Ative a API do Apps Script na sua conta: abra <https://script.google.com/home/usersettings> e ligue a opção **Google Apps Script API**.
5. Faça login no clasp (abre o navegador):
   ```bash
   clasp login
   ```

### 2. Baixar o repositório

```bash
git clone https://github.com/niltonsieira-NARSIL/RIO_Z.git
cd RIO_Z
```

### 3. Ligar a pasta ao seu projeto do Apps Script

1. Abra o projeto no editor do Apps Script, vá em **Configurações do projeto** (ícone de engrenagem) e copie o **ID do script**.
2. Copie o arquivo de exemplo e cole o ID dentro dele:
   ```bash
   cp .clasp.json.example .clasp.json
   ```
   Edite `.clasp.json` e troque `COLE_AQUI_O_ID_DO_SCRIPT` pelo ID copiado.

O `.clasp.json` fica fora do Git (está no `.gitignore`), porque cada pessoa pode apontar para um projeto diferente, por exemplo um projeto de testes.

### 4. Conferir o manifesto antes do primeiro envio

O `src/appsscript.json` deste repositório foi montado à mão (fuso `America/Sao_Paulo`, web app executando como você e acessível a qualquer pessoa com o link). Antes do primeiro `clasp push`, compare com o manifesto real do seu projeto:

1. No editor do Apps Script, em **Configurações do projeto**, marque **Mostrar arquivo de manifesto "appsscript.json" no editor**.
2. Abra o `appsscript.json` que apareceu na lista de arquivos e copie o conteúdo para `src/appsscript.json` aqui.
3. Faça um commit dessa alteração (veja abaixo).

Assim nada muda nas permissões nem no acesso dos jogadores.

> **Atenção no primeiro envio:** o `clasp push` substitui todos os arquivos do projeto online pelos da pasta `src/`. O arquivo antigo `Código.gs` vira `Codigo.gs` e o CSS passa a morar em `Estilo.html`. Se você editou algo direto no editor online e ainda não trouxe para cá, copie antes de enviar.

## Dia a dia

### Enviar o código para o Apps Script

```bash
clasp push          # envia src/ para o projeto online
clasp open          # abre o editor no navegador (opcional)
```

O `clasp push` atualiza o código do projeto, mas **não** atualiza o link que os seus amigos usam. Para isso:

- **Testar antes:** no editor, **Implantar → Testar implantações** dá um link `/dev` que sempre mostra o código mais recente (só você acessa).
- **Publicar para os jogadores:** **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**. O link continua o mesmo.

Pelo terminal, o equivalente é `clasp deployments` (lista as implantações) e `clasp deploy -i ID_DA_IMPLANTACAO -d "descrição"`.

### Trazer alterações feitas no editor online

Se você mexeu direto no navegador, traga para o computador antes de continuar:

```bash
clasp pull
```

Depois confira com `git status` e `git diff` o que mudou, e faça o commit.

## Git para iniciantes

O Git guarda o histórico de todas as versões do código. O GitHub é onde esse histórico fica guardado online.

| Comando | O que faz |
|---|---|
| `git status` | mostra o que mudou desde o último commit |
| `git diff` | mostra as linhas alteradas |
| `git add arquivo` ou `git add .` | marca as mudanças para entrar no próximo commit |
| `git commit -m "mensagem"` | salva um "ponto de restauração" com uma descrição |
| `git push` | envia seus commits para o GitHub |
| `git pull` | baixa commits novos do GitHub |
| `git log --oneline` | lista o histórico |

### Fluxo recomendado

1. Atualize a sua cópia: `git checkout main` e `git pull`.
2. Crie um **branch** (uma linha de trabalho separada) para a mudança:
   ```bash
   git checkout -b painel-mestre
   ```
3. Edite os arquivos em `src/`, teste com `clasp push` + link `/dev`.
4. Salve e envie:
   ```bash
   git add .
   git commit -m "Adiciona rolagem rápida no painel do mestre"
   git push -u origin painel-mestre
   ```
5. No GitHub, abra um **Pull Request** do seu branch para `main`, revise as mudanças e clique em **Merge**.
6. Volte para o `main` (`git checkout main && git pull`) e publique uma nova versão da web app.

Dicas:
- Faça commits pequenos e com mensagens que expliquem o *porquê*.
- O que está no `main` deve ser sempre o que funciona. Experimentos ficam em branches.
- Nunca coloque senhas, tokens ou IDs privados no código. O ID da planilha já fica nas *Propriedades do script* (`LOG_SS_ID`), fora do repositório.
