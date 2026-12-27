# Expresso Car Funilaria e Pintura

Site da oficina (Praia Grande, SP), com uma **garagem 3D**: a pessoa troca cor, insulfilm, rodas, pneu e altura do carro e
vê o antes e depois do reparo. Depois pede o orçamento pelo WhatsApp.
É HTML, CSS e JavaScript puros, sem servidor e sem build.

## Rodar no computador

```bash
cd site
python3 -m http.server 8080
```

Abra http://localhost:8080. Abrir o `index.html` com dois cliques não funciona: o navegador bloqueia os módulos.

## Onde mexer

| Quero mudar | Arquivo |
|---|---|
| Vídeo de abertura, WhatsApp, endereço, texto e fotos do "Sobre nós" | `site/conteudo/oficina.json` |
| Marcas e modelos do orçamento | `site/conteudo/veiculos.json` |
| Cores, películas, rodas e alturas da garagem | `site/js/site/catalogo.js` |
| Textos das telas | `site/index.html` |
| Cores e letras do site | `site/css/base.css` |

**Vídeo:** coloque o arquivo em `site/video/abertura.mp4` (sem som, até uns 4 MB), uma imagem dele em
`site/video/abertura.webp`, e escreva os dois caminhos em `video` e `videoCapa` no `oficina.json`. A mesma imagem vai no
`index.html`, dentro de `id="abertura"`: é ela que aparece antes de o vídeo começar.

**Sobre nós:** enquanto `sobre`, `fotoDono` e as duas últimas fotos de `ambiente` estiverem vazios, a tela mostra o convite
para o dono contar a história. Preencheu, o convite some.

**Trocou um arquivo e não mudou no celular?** O navegador guarda modelos, vídeo e fontes por uma hora. Depois disso busca o
novo sozinho.

## Como está organizado

```
site/
  index.html            as cinco telas
  css/                  base (cores e letras), site (telas), garagem (menu do 3D)
  js/site/              telas, menu da garagem, formulário e envio
  js/cena3d/            o 3D, um arquivo por assunto:
    garagem.js            junta tudo, recebe as escolhas e anima
    camera.js             giro com o dedo e enquadramento
    cabine.js             sala, luzes e piso com reflexo
    pintura.js            tinta, amassado e a faixa que "pinta" o carro
    materiais.js          vidro com película, plástico, metal
    rodas.js, ocupante.js, modelos.js, acabamento.js (qualidade por aparelho)
  modelos/              carros, rodas e pessoas (.glb)
ferramentas/            só para gerar os modelos 3D; o site não usa
docs/time/              combinados do time de agentes
```

## Refazer os modelos 3D

Os cinco carros (hatch, sedã, SUV, picape e compacto) são desenho nosso, feitos em código e **inspirados** em carros
comuns no Brasil. Não são cópias nem têm marca.

```bash
cd ferramentas && npm install && pip install manifold3d scikit-image trimesh numpy
cd carros && python modelar.py suv suv.glb && python rodas.py . && cd ..
node otimizar.mjs carros/suv.glb ../site/modelos/suv.glb 0.0007
node otimizar.mjs carros/roda_turbina.glb ../site/modelos/roda_turbina.glb 0.0004 --separadas   # e as outras rodas e o freio
# pessoas: python pessoas.py avatar.fbx texturas pessoa.glb && node pessoas.mjs pessoa.glb ../site/modelos/motorista.glb 0.6
```

## Créditos

- [three.js](https://threejs.org) e [meshoptimizer](https://github.com/zeux/meshoptimizer), licença MIT.
- Fonte [Saira](https://github.com/Omnibus-Type/Saira), licença SIL Open Font 1.1.
- Motorista e passageiro: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licença MIT
  (`site/modelos/LICENSE-rocketbox.txt`).
- Fotos e vídeo: Instagram da oficina (@expressocar_funilaria), com as placas borradas ou cortadas.
