/* Tela Serviços: os atalhos para a garagem e as tiras de película */
import { PELICULAS } from "./catalogo.js";
import { criar, porId } from "./dom.js";
import { abrirNaGaragem } from "./garagem.js";

export function ligarServicos() {
  // Uma tira por película, da mais clara à mais escura. A tela não mostra a luz em linha reta:
  // metade da luz não é metade do valor da cor. O expoente 1/2,2 (o "gama") faz essa conversão,
  // e assim a G50 escurece aqui o mesmo que escurece no vidro.
  porId("tiras").append(...PELICULAS.filter(({ valor }) => valor < 100).map(({ valor, nome }) => {
    const tira = criar("button", { type: "button", classe: "tira", filhos: [criar("span", { texto: nome })] });
    tira.style.setProperty("--escuro", 1 - (valor / 100) ** (1 / 2.2));
    tira.setAttribute("aria-label", `Ver o ${nome} no 3D: passam ${valor}% da luz`);
    tira.addEventListener("click", () => abrirNaGaragem("insulfilm", { pelicula: valor }));
    return tira;
  }));

  document.addEventListener("click", (evento) => {
    const atalho = evento.target.closest("[data-garagem]");
    if (!atalho || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    evento.preventDefault(); // a troca de tela acontece aqui, e não em telas.js
    const { garagem, carro } = atalho.dataset;
    // Reparo abre com o carro batido: a graça é ver ele ficar pronto
    abrirNaGaragem(garagem, { ...(garagem === "reparo" && { reparo: "antes" }), ...(carro && { carro }) });
  });
}
