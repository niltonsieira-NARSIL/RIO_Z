# Jogando pelo Discord

A sessão acontece no canal de voz do Discord. O app continua sendo onde os dados são rolados e o mapa é controlado. Você usa duas janelas:

| Janela | Quem vê | Para quê |
|---|---|---|
| **Painel** (aba do app, só para o mestre) | só você | rolar por qualquer personagem, ajustar Medo e Depressão, iniciativa, teste em grupo, narrar |
| **Tela de Transmissão** | todo mundo, pelo compartilhamento de tela | mapa com a névoa dos jogadores, rolagens em destaque, narração, iniciativa e estado do grupo |

O mapa é diferente para cada um: você vê tudo (zumbis ocultos, áreas escuras), os jogadores só veem o que está iluminado. Por isso **nunca compartilhe a tela inteira nem a janela do app**. Compartilhe só a janela "RIO Z - Transmissão".

## Antes da sessão

1. Entre no app como mestre e abra a aba **Painel**.
2. Clique em **Abrir tela**. Abre uma janela nova com a Tela de Transmissão. Se o navegador bloquear, use o link que aparece logo abaixo.
3. Deixe essa janela em tela cheia (F11) ou num segundo monitor.
4. No Discord, entre no canal de voz, clique em **Compartilhar tela** e escolha **a janela "RIO Z - Transmissão"**.
5. No Painel, o indicador "Tela de Transmissão no ar" fica verde quando a janela está funcionando.

O link da tela vale por 6 horas. Ele só mostra o que os jogadores já podem ver e não deixa rolar nem mexer em nada, então não tem problema se aparecer na transmissão.

## Durante a sessão

- **Rolagem rápida:** cada cartão de personagem tem botões com as ações mais comuns já com o número de dados calculado (atributo + habilidade − penalidades de Medo, necessidades graves e ferimentos). Para outras ações use **Outra ação…**. Carga, vícios e veículo só entram no cálculo completo de "Rolar como", na aba Jogo.
- **Dificuldade:** fica "da ação" por padrão; escolha um número para forçar outra.
- **Rolagem secreta:** marque a caixa antes de rolar. Ela não aparece na Tela de Transmissão nem no #rolagens, só no canal secreto do mestre.
- **Iniciativa de todos:** limpa a ordem e rola para todos os jogadores. NPCs e zumbis entram pelo botão **Iniciativa** do cartão.
- **Teste em grupo:** escolha a ação ao lado do botão e diga quantos sucessos o grupo precisa. Lembre de liberar as rolagens para os jogadores.
- **Narrar:** o texto aparece em destaque na Tela de Transmissão e vai para o #narração.
- O mapa continua sendo controlado pela aba **Jogo**, como antes. A Tela de Transmissão acompanha os tokens dos jogadores sozinha.

## Trilha sonora no Discord

1. Na aba **Jogo → Música**, toque uma trilha do Spotify (como antes). Ela aparece também na Tela de Transmissão, no alto da coluna da direita.
2. Na janela da Tela de Transmissão, clique em **play** uma vez. Para tocar a faixa inteira, esse navegador precisa estar logado no Spotify (Premium); sem login, o Spotify toca só prévias de 30 segundos.
3. No Discord, ao compartilhar a janela, deixe o **som da transmissão ligado**. A música vai junto com a imagem para todo mundo.
4. Quando você troca a trilha no app, a Tela troca sozinha, mas precisa de um novo clique em play.

Se a música sair alta demais em relação à voz, abaixe o volume no próprio player da Tela.

## Ligar o Discord (webhooks)

Cada canal do Discord recebe um tipo de registro do jogo:

| Canal | Propriedade do script | O que chega |
|---|---|---|
| #rolagens | `DISCORD_ROLAGENS` | rolagens e testes de depressão |
| #narração | `DISCORD_NARRACAO` | narrações do mestre (como "A Voz no Rádio") |
| #rolagens-secretas | `DISCORD_SECRETAS` | rolagens secretas (deixe esse canal visível só para o cargo Mestre) |
| #log-do-sistema | `DISCORD_LOG` | eventos do sistema e o resumo quando você marca o fim da sessão |

Mensagens do chat e salvamento de fichas não são enviados.

Para cada canal:

1. No Discord, clique na engrenagem do canal → **Integrações** → **Webhooks** → **Novo webhook** → **Copiar URL do webhook**.
2. No app, aba **Painel** → **Integração com o Discord**, cole a URL no canal certo e clique em **Salvar**.
3. Clique em **Enviar teste** para conferir.

As URLs ficam guardadas nas **Propriedades do script** do Apps Script, nunca no código nem no GitHub. Quem tem a URL de um webhook consegue postar naquele canal, então não compartilhe. Se vazar, apague o webhook no Discord e crie outro.

**Primeira vez:** o Apps Script vai pedir uma autorização nova ("Conectar a um serviço externo"), porque agora o script envia dados para o Discord. Abra o editor, rode a função `verificarPlanilha` uma vez e aceite. Depois publique uma nova versão da implantação.
