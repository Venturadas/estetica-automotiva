# Escopo: site da Expresso Car

Landing page da **Expresso Car Funilaria e Pintura** (Praia Grande, SP). Mesmo esquema do site da marcenaria
(repositório `marcenaria`): telas que deslizam de lado, conteúdo em JSON, sem servidor, pedido pelo WhatsApp.
O destaque é a **Garagem 3D**: a pessoa personaliza um carro como nas oficinas de GTA.

**Stack:** HTML, CSS e JS puros (pedido do usuário), sem build. three.js em arquivo único em `site/vendor/three/three.js`.
**Público:** quase todo mundo chega pelo Instagram, no celular. Celular primeiro, sempre.

## Dados reais (não inventar outros)

- WhatsApp: (13) 99747-5360. Instagram: @expressocar_funilaria. Rua Acre, 21, Boqueirão, Praia Grande, SP.
- Serviços: funilaria, pintura expressa, martelinho de ouro, polimento, insulfilm e estética automotiva.
- Oficina credenciada (está na placa): MSIG, Itaú Seguros, Azul Seguros e Porto Seguro.
- Tem um segundo pátio, para funilaria, polimento, desmontagem e montagem.
- Projeto da Saveiro cinza: feito com a No Batente Suspensões.
- Não há: depoimentos, anos de mercado, quantidade de carros, preços, prazos, garantia, horário. Não escrever nada disso.

## Identidade

Ideia central: **a cabine de pintura**. Luz branca fria, piso de epóxi e **fita crepe amarela**, a mesma que contorna os
carros nas fotos deles. A fita é o único enfeite do site: marca o item escolhido e segura as fotos. Fora dela, tudo quieto.

| Nome | Cor | Uso |
|---|---|---|
| cabine | `#eef1f5` | fundo geral |
| branco | `#ffffff` | campos e painéis claros |
| marinho | `#14162b` | faixa forte, menu, painel da garagem, texto |
| vermelho | `#d9232e` | ação principal (o vermelho da placa) |
| fita | `#f6b81c` | item escolhido, fita crepe, foco |
| primer | `#5c6478` | texto secundário |

Fonte única: **Saira** variável (`site/fontes/saira.woff2`, peso 100 a 900, largura 50% a 125%). Títulos largos e pesados
(`font-stretch: 125%`, peso 800), como o letreiro; texto em largura normal.
Evitar: etiquetas em caixa alta acima de título, cartões todos iguais, sombra cinza padrão, "→" em botão, números 01/02/03
fora de sequência real, uma palavra colorida no meio do título, travessão em texto, animação de surgir em toda seção.
Textos curtos, em português do dia a dia, na voz da oficina ("a gente").

## Telas (cada uma é uma `.tela`, como na marcenaria)

1. **Início** `#inicio`: vídeo do reel em tela cheia (100svh), atrás do texto, mudo, em loop, `playsinline`.
2. **Garagem** `#garagem`: no topo, a pessoa escolhe entre **Foto do meu carro** (simulador de reparo, cor e insulfilm em
   cima da foto, sem IA e sem enviar nada) e **Carro 3D** (ver abaixo). O antes e depois da foto vai para o orçamento; as
   escolhas do 3D, não: foi pedido do dono.
3. **Serviços** `#servicos`: o que a oficina faz, com as fotos reais, cada serviço com atalho para vê-lo na garagem.
4. **Sobre** `#sobre`: reservada, com o mesmo convite da marcenaria para contar a história; foto do dono; fotos do
   ambiente (fachada e segundo pátio já existem); mapa do Google em Rua Acre, 21 com botões para traçar rota.
5. **Orçamento** `#orcamento`: nome completo, marca, modelo, ano, km rodados, revisão em dia, se já foi mexido antes,
   serviços desejados, seguro ou particular, observações, fotos. Vira mensagem no WhatsApp. Nada é gravado.

## Contrato entre a tela e o 3D

A tela (`site/js/site/`) só conhece `site/js/site/catalogo.js` e este módulo:

```js
// site/js/cena3d/garagem.js
export async function criarGaragem(canvas, estadoInicial, areaLivre) // areaLivre: elemento que marca a parte não coberta pelo menu; resolve quando o primeiro quadro está desenhado
// devolve:
{
  aplicar(estado),        // recebe o estado inteiro ou só o que mudou; anima a mudança
  focar(categoria),       // leva a câmera até a parte: "carro" | "pintura" | "insulfilm" | "rodas" | "altura" | "reparo"
  fotografar(),           // devolve um <canvas> com a cópia da cena
}
// estado:
{
  carro: "hatch" | "seda" | "suv" | "picape" | "popular",
  cor: "#rrggbb", acabamento: "metalico" | "solido" | "perolizado" | "fosco",
  pelicula: 100 | 70 | 50 | 35 | 20 | 5,        // quanta luz passa atrás; 100 = sem película
  peliculaFrente: 100 | 70,                     // para-brisa e portas da frente
  roda: "original" | "turbina" | "raios" | "palito" | "fechada", corRoda: "#rrggbb",
  aro: 16 | 17 | 18 | 19, pneu: "liso" | "letras" | "faixa",
  altura: 0 | -30 | -60 | -90,                  // milímetros em relação à original
  reparo: "antes" | "depois",                   // antes = amassado, riscado e queimado de sol
  noite: boolean, dentro: boolean,              // luz da cabine apagada; câmera no banco do passageiro
}
```

O canvas ocupa o contêiner inteiro. Arrastar gira o carro; pinça ou roda do mouse aproxima. O módulo 3D cuida sozinho de
redimensionar, pausar fora da tela e quando `<html>` tem a classe `trocando`.
