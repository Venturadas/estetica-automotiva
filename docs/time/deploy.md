# Deploy

Vercel, projeto `estetica-automotiva`, ligado a este repositório.

- **Pasta publicada:** `site` (Root Directory). Sem build. Se for trocada pela raiz, o `site/vercel.json` deixa de valer e o
  site perde os cabeçalhos de segurança.
- **Branch `main`:** publica em produção. **Outras branches:** cada push cria uma prévia.
- **Endereço de produção:** https://estetica-automotiva-ashen.vercel.app
- **Domínio próprio:** quando houver, trocar o endereço da imagem em `og:image`, no `site/index.html`.
- **Voltar atrás:** na Vercel, abrir a publicação anterior e escolher "Promote to Production".
- **Variáveis e segredos:** nenhum.

A primeira publicação do projeto saiu desta branch e foi para produção sozinha: é regra da Vercel para projeto novo.
