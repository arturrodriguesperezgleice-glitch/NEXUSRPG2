# Mesa Virtual de RPG (só o VTT)

Mapa em camadas (mapa, props, montarias, tokens, notas), imagens/GIFs/vídeos, nuvem de guerra, portas, luz, desenho, régua, permissões, co-mestre e modo leve.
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
Abra `http://localhost:4321` no Chrome ou Edge. Escolha **👑 Sou Host** e digite a senha do mestre (sem configurar nada, a senha é `nexus123`; troque com a variável `VTT_HOST_PASS`).
No PowerShell: `$env:VTT_HOST_PASS="minhasenha"; npm start`.

## Entrar na mesa
- **Mestre**: 👑 Sou Host + senha. Na primeira vez escolha uma pasta (subpasta nova, ex.: `Downloads/MesaRPG`; o Chrome não aceita Downloads/Documentos/Desktop em si).
- **Jogador**: 🎲 Sou Player + link de convite (ou só o código da sala). O mestre gera o link em **🔗 Convite**.
- Na aba **📋 Ficha** da janela do token (toque na barra de vida ou nos ⋯) você escreve nome, classe, origem e descrição. Fica salva no próprio token.

## Publicar no Render
1. Envie esta pasta para o GitHub (o `.gitignore` já ignora `node_modules`).
2. Render: **New > Blueprint** (usa o `render.yaml`) e informe o valor de `VTT_HOST_PASS`. Ou **New > Web Service** com Build `npm install`, Start `npm start` e a variável `VTT_HOST_PASS` em Environment.
3. Abra o endereço `.onrender.com` (já vem com HTTPS) e entre como Host. Use 🔗 Convite para chamar os jogadores.
4. No Render, sem `VTT_HOST_PASS` ninguém entra como mestre (de propósito, para a senha padrão não ficar pública).

## Cuidados
- No plano gratuito o servidor dorme depois de 15 min sem uso. Ao acordar, a sala se refaz quando o mestre reconecta (a cena fica na pasta do mestre).
- O PC do mestre precisa estar com a aba aberta: é ele que envia as imagens aos jogadores.
- A senha do mestre é uma só para o servidor inteiro; quem a souber entra como mestre em qualquer sala.
