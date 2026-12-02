# Mesa Virtual de RPG

Mesa virtual (table top) em JavaScript: mapa, props, montarias, tokens e notas em camadas, com imagens, GIFs e vídeos.
O host guarda os arquivos numa pasta do próprio HD. O servidor só repassa mensagens, não guarda nada.

## Arquivos
```
vtt/
├─ server.js          servidor Node (Express + WebSocket)
├─ package.json       dependências (express, ws)
├─ render.yaml        configuração opcional para o Render
├─ .gitignore
└─ public/
   └─ index.html      a mesa inteira (tela, menu, camadas, tokens)
```

## Abrir no Visual Studio / VS Code
1. Instale o Node.js 18 ou mais novo (nodejs.org).
2. Abra a pasta `vtt` (VS Code: Arquivo > Abrir Pasta. Visual Studio 2022: Arquivo > Abrir > Pasta).
3. Abra o terminal na pasta e rode:
   ```
   npm install
   npm start
   ```
4. Abra `http://localhost:4321` no **Chrome ou Edge**. Quem abre assim é o **host**.
   Abrir o `index.html` direto do arquivo NÃO funciona (falta o servidor).

## Como usar
- Primeira vez: o site pede o seu nome e uma **pasta** para guardar tudo.
  O Chrome não aceita Downloads, Documentos ou Desktop em si: crie uma pasta dentro (ex.: `Downloads/MesaRPG`).
  Nas próximas vezes, toque em "Reabrir pasta".
- **☰ Menu > Imagens**: escolha a camada, envie arquivos e toque numa miniatura para colocar no mapa.
- Toque num item no mapa: aparece uma barra para trocar a camada, travar (🔒), diminuir, aumentar, girar e apagar.
  Só o host muda camada, tamanho e trava mapas.
- Tokens têm barra de vida embaixo. Toque na barra ou nos "⋯" para editar vida, vida máxima, vida extra, magia e CA.
- **🔗 Convite**: gera o link `?sala=CODIGO` para os jogadores. Eles entram como players (movem tokens e editam o status).
- Canto inferior direito: lista de quem está na sala (👑 é o host).
- Arrastar o fundo move a mesa. Roda do mouse ou gesto de pinça dá zoom.

## Onde ficam os arquivos (pasta do host)
```
MesaRPG/
├─ cena.json      posições, camadas, travas e status de tudo no mapa
├─ sala.json      código da sala e chave do host (o link de convite não muda)
├─ mapas/  props/  montarias/  tokens/  notas/
│    └─ imagens/  gifs/  videos/
```
- Ao trocar a camada de um item, o arquivo muda de subpasta.
- Não renomeie os arquivos (`codigo~nome.ext`): é por esse nome que o site os reconhece.
- Celular ou navegador sem escolha de pasta: o site usa o armazenamento do navegador (pode ser apagado e tem limite).
  Para ter tudo no HD, o host deve usar Chrome ou Edge no computador.

## Como os jogadores entram

### A) Mesma rede Wi-Fi
1. `npm start`. O terminal mostra `Jogadores na mesma rede Wi-Fi: http://192.168.x.x:4321`.
2. Abra a mesa em `http://localhost:4321`, clique em 🔗 Convite e cole esse endereço quando o site perguntar.
3. Se o Windows perguntar sobre o firewall, permita o Node.js.

### B) Radmin VPN (só Windows)
1. Crie a rede no Radmin e peça para todos entrarem nela.
2. `npm start`. O terminal deve mostrar um endereço `http://26.x.x.x:4321` (ou veja o seu IP no Radmin).
3. Abra por `localhost`, clique em 🔗 Convite e cole o endereço do Radmin.
4. Se não conectar, libere o Node.js no firewall também para redes públicas.
5. Celular/tablet não entram por aqui (o Radmin é para Windows).

### C) Túnel (jogadores em qualquer lugar, usando seu PC)
1. `npm start` e, em outro terminal, rode um túnel como o `cloudflared tunnel --url http://localhost:4321`
   (veja as instruções do próprio Cloudflare). Ele dá um endereço `https://….trycloudflare.com`.
2. Abra a mesa por **esse endereço** (não por localhost). O 🔗 Convite já gera o link certo.
3. O endereço muda a cada vez que o túnel é iniciado.

### D) Render (site sempre no ar)
1. Suba a pasta `vtt` num repositório do GitHub (o `.gitignore` já ignora `node_modules`).
2. No Render: New > Web Service > escolha o repositório.
   Build Command: `npm install` · Start Command: `npm start` (o `render.yaml` já traz isso).
3. Abra o endereço `.onrender.com` como host (Chrome/Edge) e use 🔗 Convite.
4. No plano gratuito o servidor "dorme" quando fica parado, e o primeiro acesso demora. A sala se refaz quando o host reconecta.
5. Não precisa de MongoDB nem de variáveis de ambiente.

## Em todos os casos
- O PC do host precisa ficar ligado, com a aba da mesa aberta: é ele que envia as imagens aos jogadores.
- Os arquivos vão direto do host para o jogador (WebRTC). Se a conexão direta falhar, passam pelo servidor.
- **Modo leve** (botão ⚡ no canto superior direito dos jogadores): liga sozinho em aparelho fraco ou com lentidão.
  O PC do host envia imagens reduzidas, e GIFs e vídeos chegam parados.
- Para o host escolher pasta, abra por `localhost` ou por um endereço `https`. Por `http://192.168…` o Chrome bloqueia.

## Problemas comuns
- "Sala não encontrada": o host não abriu a mesa ainda, ou o servidor reiniciou. Peça para o host abrir e gerar o convite de novo.
- Imagens não aparecem para o jogador: o host precisa estar com a aba aberta. Espere alguns segundos.
- Não deixa escolher a pasta: use uma subpasta nova (não Downloads/Documentos/Desktop em si) e o Chrome ou Edge.
- Porta ocupada: feche o outro programa ou rode `PORT=5000 npm start` (no PowerShell: `$env:PORT=5000; npm start`).
