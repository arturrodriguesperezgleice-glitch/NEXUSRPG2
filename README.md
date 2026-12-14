# Mesa Virtual de RPG (só o VTT)

Cenas (vários mapas ao mesmo tempo, com jogadores em cenas diferentes), mapa em camadas (mapa, props, montarias, tokens, notas), imagens/GIFs/vídeos, nuvem de guerra, portas, luz, desenho, régua, permissões, co-mestre e modo leve.
O mestre guarda os arquivos na própria pasta do PC. O servidor só repassa mensagens e não guarda nada. Não usa banco de dados nem outro site.

```
vtt-render/
├─ server.js           site + WebSocket (Express + ws)
├─ package.json
├─ render.yaml         configuração do Render
├─ .gitignore
└─ public/index.html   a mesa inteira
```

## Rodar no PC
```
npm install
npm start
```
Abra `http://localhost:4321` no Chrome ou Edge. Escolha **👑 Sou Host** e crie a senha do mestre: na primeira vez que a sala é aberta, a senha digitada no site passa a ser a senha do host dessa sala. Não precisa configurar nada no servidor.

## Entrar na mesa
- **Mestre**: 👑 Sou Host + senha (a da primeira vez vira a senha da sala; depois é só repetir). Na primeira vez escolha uma pasta (subpasta nova, ex.: `Downloads/MesaRPG`; o Chrome não aceita Downloads/Documentos/Desktop em si).
- **Jogador**: 🎲 Sou Player + link de convite (ou só o código da sala). O mestre gera o link em **🔗 Convite**.
- **↔ Espelhar (flip)**: ao tocar num item, o botão ↔ da barra (ou a tecla **F**) vira a imagem de lado. Vale para jogadores nos tokens que podem mover.
- **Clique pelo contorno**: a parte transparente de uma imagem não pega mais o clique; só o desenho conta. O token de um jogador deixa de ficar preso atrás do bloco vazio de outro. A seleção também mostra o contorno da imagem, não um retângulo. Vídeos e imagens ainda carregando continuam valendo pelo bloco inteiro.
- Na aba **📋 Ficha** da janela do token (toque na barra de vida ou nos ⋯) você escreve nome, classe, origem e descrição. Fica salva no próprio token.

## Pessoas e pastas
Quem entra (mestre ou jogador) informa **nome e e-mail**. Cada pessoa ganha a própria pasta dentro da pasta da mesa:
```
MesaRPG/
├─ cena.json  sala.json
└─ pessoas/
   ├─ Mestre/   perfil.json  tokens/imagens/…  mapas/…  props/…
   └─ Fulano/   perfil.json  tokens/imagens/…  tokens/gifs/…  efeitos/audios/…
```
- O `perfil.json` guarda nome, e-mail, primeira e última entrada. O e-mail fica só no HD do mestre: o servidor apenas o repassa ao mestre (e esquece ao desconectar) e os outros jogadores não o veem. Passe o mouse no nome da pessoa na lista de presentes para ver o e-mail. O e-mail não é confirmado (ninguém precisa clicar em link).
- Arquivos que um jogador envia (imagens, GIFs, vídeos, músicas e efeitos) vão para a pasta dele. Os do mestre vão para a pasta do mestre.
- A pessoa é reconhecida pelo **e-mail**: mesmo e-mail, mesma pasta, mesmo se mudar o nome. Mesmo nome com e-mail diferente vira `Nome (2)`.
- Na biblioteca de imagens aparecem filtros por pessoa. Arquivos de versões antigas, que estão direto em `mapas/`, `tokens/` etc., continuam aparecendo em “Geral”.
- Sem pasta (Firefox, Safari, celular), a mesma organização vale dentro do armazenamento do navegador.

## Cenas
No menu, **🎬 Cenas**. Cada cena é um mapa separado, e cada jogador só vê a cena em que está.
- **Criar**: escolha um mapa da biblioteca (só aparecem mapas), envie um mapa novo ou crie uma cena com mapa vazio. Dê um nome se quiser.
- **Mandar jogadores**: em *Jogadores*, escolha a cena de cada um. Ou use **👥 Todos para cá** na cena. Quem está em outra cena não vê nem ouve o que acontece nela (tokens, desenhos, nuvem, régua, música e teleportes são de cada cena).
- **Ver**: o mestre escolhe qual cena está olhando, sem tirar ninguém de lugar. Mesmo vendo a Cena 1, ele continua atendendo os jogadores da Cena 2 (mover token, desenhar etc.).
- **🚪 Entrada**: cena onde entram os jogadores novos. Quem cai e volta com o mesmo nome retorna para a própria cena.
- Permissões, co-mestres e ajuda comunitária valem para a mesa inteira. As imagens da biblioteca são as mesmas para todas as cenas.
- Todas as cenas ficam salvas no `cena.json` da pasta do mestre (um arquivo antigo abre como "Cena 1").

## Publicar no Render
1. Envie esta pasta para o GitHub (o `.gitignore` já ignora `node_modules`).
2. Render: **New > Blueprint** (usa o `render.yaml`). Ou **New > Web Service** com Build `npm install` e Start `npm start`. Nenhuma variável de ambiente é necessária.
3. Abra o endereço `.onrender.com` (já vem com HTTPS) e entre como Host, criando sua senha. Use 🔗 Convite para chamar os jogadores.

## Cuidados
- No plano gratuito o servidor dorme depois de 15 min sem uso. Ao acordar, a sala se refaz quando o mestre reconecta (a cena fica na pasta do mestre).
- O PC do mestre precisa estar com a aba aberta: é ele que envia as imagens aos jogadores.
- Cada sala tem a própria senha de host. O servidor guarda só um hash dela, na memória, e uma cópia desse hash (não a senha) fica no `sala.json` da pasta do mestre. Se o servidor reiniciar ou dormir, o host reenvia o hash e a senha continua valendo: não dá para trocá-la só reconectando. Para trocar a senha de propósito, apague o campo `ph` do `sala.json` (ou, sem pasta, `vttPh` do armazenamento do navegador) e entre com a nova.
- Se alguém com o código da sala chegar antes do host depois de o servidor reiniciar, o host assume de volta assim que reconecta (o hash do HD vale mais). Mesmo assim, só compartilhe o link de convite com quem você confia.

## Câmeras dos jogadores, laço e imagens adicionais
- **Câmeras no painel**: quando um jogador liga câmera, tela ou aba, a transmissão aparece no painel **📷 Câmera e tela** do mestre, com a imagem ao vivo, **fora do mapa**. Toque em **📌 Puxar para o mapa** quando quiser (ela entra no centro da tela, na camada escolhida no painel). Apagar o item (🗑) devolve a câmera ao painel; **⏹** encerra de vez. O preview no painel fica sem som; ao puxar, vale o áudio do item.
- **🔗 Laço**: selecione uma imagem e toque em 🔗 > **Juntar com outra imagem**, depois toque na outra. Mover uma move todas as do laço (só as que você pode mover). As imagens do mesmo laço ficam com contorno azul quando uma delas está selecionada. **Desfazer laço** solta a imagem.
- **Imagens adicionais**: em 🔗 > **Guardar imagem da biblioteca neste token** (mestre e co-mestres) você guarda várias imagens dentro de um token. Toque numa delas para trocar a imagem do token (ex.: transformação), sem criar outro token. Jogadores trocam entre as que o mestre guardou.

## Horário do dia, nuvem com memória, paredes e visão individual
- **🌙 Horário do dia** (menu, mestre e co-mestres): relógio de 0 a 24 h, atalhos (amanhecer, meio-dia, entardecer, noite), **escuridão máxima** e hora que anda sozinha (1 h por minuto, por 5 ou por 10). É um véu escuro por cena sobre o mapa, os props e as montarias, separado da nuvem de guerra: portas, nuvem e luz não mudam. Tokens continuam visíveis. A luz dos tokens clareia ao redor. Um relógio aparece na tela de todos (o mestre pode ocultá-lo).
- **🏠 Interiores** (barra da nuvem de guerra): marque as áreas de dentro; elas não escurecem com a noite. 🏚 tira o interior.
- **🧱 Paredes** (mesma barra): bloqueiam a luz e os tokens. 🪓 apaga a parede.
- **Memória da nuvem**: o que a luz já iluminou fica cinza (o mapa aparece escurecido) em vez de preto. Tokens e itens que se movem **não** aparecem nessas áreas, a não ser os do próprio jogador, os que têm luz na visão compartilhada e os itens marcados **“Visível na memória”** (em 🔗, para estátuas, paredes etc.). 🧠 apaga a memória da cena.
- **Visão compartilhada ou individual** (botão 👁 na barra da nuvem): na compartilhada, a luz de qualquer token com luz revela para todos e a memória é da cena; na individual, cada jogador revela só pela luz dos tokens dos quais é **dono** (em 🔗 > Dono do token; tokens enviados por um jogador já nascem com ele como dono).
- **Onde fica guardado** (nada no navegador): horário, interiores, paredes, tipo de visão e memória compartilhada vão no `cena.json`. A memória individual vai em `pessoas/<nome>/exploracao.json`, na pasta do mestre. Isso exige o mestre com a pasta aberta (Chrome/Edge no computador); sem pasta, a memória individual só vale durante a sessão.
- **Limites**: a memória compartilhada só cresce na cena que o mestre está olhando. A hora automática usa o relógio de cada aparelho, e pode haver diferença de segundos entre as pessoas.

## Portais: mover, entre cenas, invisíveis e inativos
- **Mover um portal**: toque no marcador do portal (🌀 A1, B1…). Se for um ponto com emoji, arraste para outro bloco da grade. O toque abre a lista de portais (Menu > 🌀 Teleporte) com o portal destacado; ali, **📍A** e **📍B** movem a ponta para outra imagem ou outro ponto do mapa. Marcadores que estão debaixo de um token não atrapalham o token.
- **Portal entre cenas**: na lista, escolha a cena de destino e toque em **➕ Portal para outra cena**. Marque o ponto A nesta cena; o mapa muda para a cena de destino e você marca o ponto B. Funciona nos dois sentidos. Quando um token entra, ele passa para a outra cena, e quem o moveu (e o dono do token) vai junto, com a câmera no novo lugar. Cada cena mostra e move a sua ponta (📍A); excluir apaga as duas pontas.
- **👁 / 🙈 Visível**: invisível, o portal some para os jogadores mas continua funcionando. O mestre e os co-mestres o veem esmaecido, com contorno tracejado. Portais invisíveis não são enviados aos jogadores.
- **⚡ / ⛔ Ativo**: inativo, o portal não teleporta ninguém. Se estiver visível, aparece cinza para os jogadores.
