/* O carro que a pessoa montou na garagem e quer levar para o orçamento: o print da cena e
   a lista de escolhas. Fica só na memória da página, até enviar, remover ou fechar o site. */
import { ACABAMENTOS, ALTURAS, CARROS, CORES, CORES_RODA, PELICULAS, PELICULAS_FRENTE, PNEUS, RODAS } from "./catalogo.js";
import { criar, porId } from "./dom.js";

let montado = null; // { linhas: [[rótulo, valor]], print: File ou null, endereco }
export const carroMontado = () => montado;

const nomeEm = (lista, valor) => lista.find((item) => item.valor === valor).nome;
const minuscula = (texto) => texto.toLocaleLowerCase("pt-BR");

/* As escolhas em palavras. Luz da cabine e antes/depois são só demonstração: ficam de fora. */
function resumir(e) {
  const pelicula = (lista, valor) => (valor === 100 ? "sem película" : nomeEm(lista, valor));
  const pneu = { liso: "pneu preto", letras: "pneu com letra branca", faixa: "pneu com faixa branca" }[e.pneu] ?? `pneu ${minuscula(nomeEm(PNEUS, e.pneu))}`;
  return [
    ["Carro", nomeEm(CARROS, e.carro)],
    ["Pintura", `${nomeEm(CORES, e.cor)}, ${minuscula(nomeEm(ACABAMENTOS, e.acabamento))}`],
    ["Insulfilm", `Atrás: ${pelicula(PELICULAS, e.pelicula)}. Frente: ${pelicula(PELICULAS_FRENTE, e.peliculaFrente)}`],
    ["Rodas", `${nomeEm(RODAS, e.roda)}, cor ${minuscula(nomeEm(CORES_RODA, e.corRoda))}, aro ${e.aro}, ${pneu}`],
    ["Altura", e.altura ? `${nomeEm(ALTURAS, e.altura)} (${Math.abs(e.altura)} mm mais baixo)` : "Original"],
  ];
}

/* Quebra um texto em linhas que cabem na largura */
function quebrar(c, texto, largura) {
  const linhas = [""];
  for (const palavra of texto.split(" ")) {
    const junto = `${linhas.at(-1)} ${palavra}`.trim();
    if (c.measureText(junto).width <= largura) linhas[linhas.length - 1] = junto;
    else linhas.push(palavra);
  }
  return linhas;
}

/* O print: a cena como está na tela e, embaixo, a lista do que foi escolhido */
async function montarPrint(foto, linhas) {
  await document.fonts.ready; // sem a letra pronta, o canvas usaria a do sistema
  const L = 1080, margem = 56, entrelinha = 42, coluna = 210;
  const alto = Math.round(Math.min(L, Math.max(L * 0.56, L * foto.height / foto.width)));
  const tela = criar("canvas", { width: L, height: 10 }), c = tela.getContext("2d");
  const letra = (peso, tamanho) => { c.font = `${peso} ${tamanho}px "Saira", system-ui, sans-serif`; };
  letra(400, 30);
  const textos = linhas.map(([rotulo, valor]) => [rotulo, quebrar(c, valor, L - 2 * margem - coluna)]);
  const total = textos.reduce((soma, [, partes]) => soma + partes.length, 0);
  tela.height = alto + 130 + total * entrelinha + 40; // mudar o tamanho limpa o canvas

  c.fillStyle = "#14162b"; c.fillRect(0, 0, L, tela.height);
  // Preenche a faixa de cima cortando a sobra, sem esticar
  const escala = Math.max(L / foto.width, alto / foto.height), [l, a] = [foto.width * escala, foto.height * escala];
  c.save(); c.beginPath(); c.rect(0, 0, L, alto); c.clip();
  c.drawImage(foto, (L - l) / 2, (alto - a) / 2, l, a);
  c.restore();

  c.textBaseline = "alphabetic"; c.fillStyle = "#fff";
  letra(800, 44); c.fillText("Meu carro na Expresso Car", margem, alto + 80);
  let y = alto + 142;
  for (const [rotulo, partes] of textos) {
    c.fillStyle = "#f6b81c"; letra(600, 30); c.fillText(rotulo, margem, y);
    c.fillStyle = "#fff"; letra(400, 30);
    for (const parte of partes) { c.fillText(parte, margem + coluna, y); y += entrelinha; }
  }
  const dados = await new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.88));
  return new File([dados], "meu-carro-3d.jpg", { type: "image/jpeg" });
}

function remover() {
  if (montado?.endereco) URL.revokeObjectURL(montado.endereco);
  montado = null;
  porId("montado").hidden = true;
  porId("sem-montado").hidden = false;
}

function mostrar() {
  const { linhas, endereco } = montado;
  const lista = criar("dl", { filhos: linhas.flatMap(([rotulo, valor]) => [criar("dt", { texto: rotulo }), criar("dd", { texto: valor })]) });
  const tirar = criar("button", { type: "button", classe: "montado__tirar", texto: "Tirar do pedido" });
  tirar.addEventListener("click", () => { remover(); porId("f-marca").focus(); });
  const caixa = porId("montado");
  caixa.replaceChildren(...[
    criar("i", { classe: "fita" }),
    endereco && criar("img", { src: endereco, alt: "Seu carro montado no 3D" }),
    criar("div", { classe: "montado__dados", filhos: [criar("h3", { texto: "Vai junto no pedido" }), lista, tirar] }),
  ].filter(Boolean));
  caixa.hidden = false;
  porId("sem-montado").hidden = true;
}

/** Guarda as escolhas. foto: canvas com a cena, ou null quando o aparelho não mostrou o 3D. */
export async function guardarCarro(estado, foto) {
  remover();
  const linhas = resumir(estado);
  let print = null;
  try {
    print = foto && await montarPrint(foto, linhas);
  } catch (erro) {
    console.error("O print do carro não saiu; o pedido segue só com o texto:", erro);
  }
  montado = { linhas, print, endereco: print && URL.createObjectURL(print) };
  mostrar();
}
