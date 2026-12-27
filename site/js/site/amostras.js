/* Desenhinhos que aparecem em cada opção da garagem. São feitos aqui, em SVG ou CSS,
   para acompanhar o catálogo: cor nova na lista já ganha a amostra certa. */
import { criar, criarSvg } from "./dom.js";

const desenho = (...filhos) => criarSvg("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }, filhos);
const circulo = (r, atributos) => criarSvg("circle", { cx: 24, cy: 24, r, fill: "none", ...atributos });
const traco = (d, atributos) => criarSvg("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", ...atributos });

/* Chapa pintada: a cor vem do catálogo e o brilho, do acabamento (classes em garagem.css) */
export function tinta(cor, acabamento) {
  const chapa = criar("span", { classe: `tinta tinta--${acabamento}` });
  chapa.style.backgroundColor = cor;
  return chapa;
}

/* Raios de cada modelo: quantos são, a largura e o quanto a ponta entorta */
const RAIOS = {
  original: { quantos: 5, largura: 5, torto: 0, duplo: true },
  turbina: { quantos: 9, largura: 3.4, torto: 0.5 },
  raios: { quantos: 5, largura: 6, torto: 0 },
  palito: { quantos: 12, largura: 1.6, torto: 0 },
};

/** Roda vista de lado. aro = raio do metal no desenho; o pneu é o resto do círculo. */
export function roda({ modelo = "raios", cor = "#c9ccd1", aro = 15, pneu = "liso" }) {
  const partes = [circulo(22, { fill: "#07070a", stroke: "#8b93a7", "stroke-width": 1 })];
  const meio = (22 + aro) / 2;
  if (pneu === "letras") partes.push(circulo(meio, { stroke: "#fff", "stroke-width": 3, "stroke-dasharray": "5 3 7 3 4 13" }));
  if (pneu === "faixa") partes.push(circulo(meio, { stroke: "#fff", "stroke-width": 2.6 }));
  partes.push(circulo(aro, { stroke: cor, "stroke-width": 2 }));
  if (modelo === "fechada") partes.push(circulo(aro - 1, { fill: cor }), circulo(aro * 0.6, { stroke: "#07070a", "stroke-width": 1 }));
  else {
    const { quantos, largura, torto, duplo } = RAIOS[modelo] ?? RAIOS.raios;
    for (let i = 0; i < quantos; i++) {
      const giro = (i / quantos) * 2 * Math.PI - Math.PI / 2;
      for (const lado of duplo ? [-0.13, 0.13] : [0]) {
        const ponta = giro + torto + lado;
        partes.push(traco(`M24 24L${24 + aro * Math.cos(ponta)} ${24 + aro * Math.sin(ponta)}`, { stroke: cor, "stroke-width": duplo ? largura / 2 : largura, "stroke-linecap": "butt" }));
        if (torto) partes.at(-1).setAttribute("d", `M24 24Q${24 + aro * 0.6 * Math.cos(giro)} ${24 + aro * 0.6 * Math.sin(giro)} ${24 + aro * Math.cos(ponta)} ${24 + aro * Math.sin(ponta)}`);
      }
    }
  }
  partes.push(circulo(3, { fill: "#07070a", stroke: cor, "stroke-width": 1.4 }));
  return desenho(...partes);
}

/* Vidro com alguém atrás: quanto menos luz passa, mais a pessoa some */
export const vidro = (luz) => desenho(
  criarSvg("path", { d: "M3 40L10 12Q11 9 14 9H42Q45 9 45 12V40Z", fill: "#dbe6f1" }),
  criarSvg("path", { d: "M17 40C17 31 21 29 25 28C21 25 21 17 27 17C33 17 33 25 30 28C34 29 38 31 38 40Z", fill: "#6a7487" }),
  criarSvg("path", { d: "M3 40L10 12Q11 9 14 9H42Q45 9 45 12V40Z", fill: "#0a0b14", "fill-opacity": 1 - luz / 100 }),
  traco("M3 40L10 12Q11 9 14 9H42Q45 9 45 12V40Z", { stroke: "#8b93a7", "stroke-width": 1.5 }),
);

const LATERAIS = {
  hatch: "M2 32V25C2 23 3 22 4 21L9 13C10 11 11 10 13 10H26C29 10 31 11 33 13L38 20L45 22C46 23 46 24 46 26V32Z M10 19H21V13H13Z M24 19H34L29 13H24Z",
  seda: "M1 32V23C1 21 2 20 4 20H9L16 13C17 11 18 11 20 11H28C30 11 32 12 34 14L39 20L45 22C46 23 47 24 47 26V32Z M14 20H23V14H19Z M26 20H35L30 14H26Z",
  popular: "M5 32V22C5 20 5 19 6 18L8 10C9 8 10 7 12 7H26C28 7 30 8 32 10L37 18L42 20C43 21 44 22 44 24V32Z M10 17H20V10H12Z M23 17H33L28 10H23Z",
  suv: "M2 32V24C2 22 3 21 5 20L9 12C10 10 11 9 13 9H29C31 9 32 10 34 12L39 19L45 21C46 22 46 23 46 25V32Z M12 18H22V12H14Z M25 18H34L30 12H25Z",
  picape: "M2 32V21H17L18 12C18 10 19 9 21 9H28C30 9 31 10 33 12L38 19L45 21C46 22 46 23 46 25V32Z M21 18H34L30 12H22Z",
};
/** Carro de lado. sobe = distância entre a carroceria e as rodas */
export function carro(tipo, sobe = 0) {
  const lateral = criarSvg("path", { d: LATERAIS[tipo], fill: "currentColor", "fill-rule": "evenodd", transform: `translate(0 ${5 - sobe})` });
  const rodas = [12, 36].map((cx) => criarSvg("circle", { cx, cy: 37, r: 5, fill: "#07070a", stroke: "#8b93a7", "stroke-width": 2 }));
  return desenho(lateral, ...rodas);
}

/* Lataria amassada e lataria lisa */
export const lataria = (estado) => (estado === "antes"
  ? desenho(traco("M4 16H14L19 23L24 18L29 27L34 16H44", { stroke: "currentColor", "stroke-width": 3 }), traco("M10 34L20 31M26 36L38 33", { "stroke-width": 1.5 }))
  : desenho(traco("M4 20C14 15 34 15 44 20", { "stroke-width": 3 }), traco("M33 26V36M28 31H38M14 29V35M11 32H17", { "stroke-width": 1.8 })));
