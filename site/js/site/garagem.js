/* Garagem 3D: o menu para montar o carro, na lógica dos menus de oficina de GTA.
   Aqui estão só os botões e o "estado" (tudo o que foi escolhido). Quem desenha o carro é
   js/cena3d/garagem.js, que recebe cada mudança por cena.aplicar({...}). */
import { ACABAMENTOS, ALTURAS, AROS, CARROS, CORES, CORES_RODA, ESTADO_INICIAL, PELICULAS, PELICULAS_FRENTE, PNEUS, REPAROS, RODAS } from "./catalogo.js";
import * as amostra from "./amostras.js";
import { guardarCarro } from "./carro-montado.js";
import { aproveitarEscolhas } from "./orcamento.js";
import { criar, porId } from "./dom.js";
import { fimDaTroca, irPara, telaAberta } from "./telas.js";

const LEI = "Para-brisa e portas da frente: a lei exige pelo menos 70% de luz.";
const DO_ACABAMENTO = {
  metalico: "Metálico: partículas de metal na tinta, que brilham no sol.",
  solido: "Sólido: cor cheia, sem partícula.",
  perolizado: "Perolizado: o tom muda conforme a luz bate.",
  fosco: "Fosco: sem brilho nenhum.",
};

/* Cada categoria tem um ou mais grupos, e cada grupo muda um campo do estado.
   amostrar(item, estado): o desenhinho; descrever(item): a frase da caixa de baixo. */
const CATEGORIAS = [
  { id: "carro", nome: "Carro", grupos: [
    { campo: "carro", nome: "Carro", opcoes: CARROS, amostrar: (o) => amostra.carro(o.valor), descrever: (o) => `${o.nome}. ${o.detalhe}.` },
  ] },
  { id: "pintura", nome: "Pintura", grupos: [
    { campo: "cor", nome: "Cor", opcoes: CORES, amostrar: (o, e) => amostra.tinta(o.valor, e.acabamento), descrever: (o) => `${o.nome}. O tom muda um pouco de uma tela para outra.` },
    { campo: "acabamento", nome: "Acabamento", opcoes: ACABAMENTOS, amostrar: (o, e) => amostra.tinta(e.cor, o.valor), descrever: (o) => DO_ACABAMENTO[o.valor] ?? o.nome },
  ] },
  { id: "insulfilm", nome: "Insulfilm", grupos: [
    { campo: "pelicula", nome: "Atrás", opcoes: PELICULAS, amostrar: (o) => amostra.vidro(o.valor), descrever: (o) => `${passaLuz(o)} ${LEI}` },
    { campo: "peliculaFrente", nome: "Frente", opcoes: PELICULAS_FRENTE, amostrar: (o) => amostra.vidro(o.valor), descrever: (o) => `${passaLuz(o)} ${LEI}` },
  ] },
  { id: "rodas", nome: "Rodas", grupos: [
    { campo: "roda", nome: "Modelo", opcoes: RODAS, amostrar: (o, e) => amostra.roda({ modelo: o.valor, cor: e.corRoda }), descrever: (o) => `Roda ${o.nome.toLowerCase()}.` },
    { campo: "corRoda", nome: "Cor", opcoes: CORES_RODA, amostrar: (o, e) => amostra.roda({ modelo: e.roda, cor: o.valor }), descrever: (o) => `Roda ${o.nome.toLowerCase()}.` },
    { campo: "aro", nome: "Aro", opcoes: AROS, amostrar: (o, e) => amostra.roda({ modelo: e.roda, cor: e.corRoda, aro: o.valor - 4 + (o.valor - 16) }), descrever: (o) => `${o.nome}. Quanto maior o aro, mais fino fica o pneu.` },
    { campo: "pneu", nome: "Pneu", opcoes: PNEUS, amostrar: (o, e) => amostra.roda({ modelo: e.roda, cor: e.corRoda, aro: 13, pneu: o.valor }), descrever: (o) => (o.valor === "liso" ? "Lateral toda preta." : `Pneu com ${o.nome.toLowerCase()} na lateral.`) },
  ] },
  { id: "altura", nome: "Altura", grupos: [
    { campo: "altura", nome: "Altura", opcoes: ALTURAS, amostrar: (o, e) => amostra.carro(e.carro, (o.valor + 90) / 18), descrever: (o) => (o.valor ? `${o.nome}: ${Math.abs(o.valor)} mm mais baixo que o original.` : "Altura original de fábrica.") },
  ] },
  { id: "reparo", nome: "Reparo", grupos: [
    { campo: "reparo", nome: "Reparo", opcoes: REPAROS, amostrar: (o) => amostra.lataria(o.valor), descrever: (o) => (o.valor === "antes" ? "Amassado, riscos e pintura queimada de sol. Toque em Depois." : "Funilaria, pintura e polimento feitos.") },
  ] },
];
function passaLuz(o) { return o.valor === 100 ? "Vidro sem película." : `${o.nome} deixa passar ${o.valor}% da luz.`; }

const palco = porId("garagem-palco"), abas = porId("garagem-abas"), grupos = porId("garagem-grupos"), opcoes = porId("garagem-opcoes");
const botaoDentro = porId("garagem-dentro"), botaoLuz = porId("garagem-luz"), tentar = porId("garagem-tentar");

const estado = { ...ESTADO_INICIAL };
let categoria = CATEGORIAS[0], grupo = categoria.grupos[0];
const mexidos = new Set(); // campos que a pessoa escolheu de propósito: o orçamento marca só o serviço deles
let cena = null, carregando = false, tentativas = 0;

/* Muda o estado e avisa o 3D. Antes de o 3D chegar, a escolha fica guardada. */
function aplicar(mudancas) {
  Object.assign(estado, mudancas);
  cena?.aplicar(mudancas);
}

/* --- O menu ------------------------------------------------------------------- */

/* Rola só a fila de opções até o item, sem mexer na página */
function trazer(caixa, item) {
  caixa.scrollTo({
    left: item.offsetLeft - (caixa.clientWidth - item.offsetWidth) / 2,
    top: item.offsetTop - (caixa.clientHeight - item.offsetHeight) / 2,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

const posicao = () => grupo.opcoes.findIndex((o) => o.valor === estado[grupo.campo]);

/* Marca a opção atual, a contagem ("2/6") e a descrição */
function marcarOpcao(focar = false) {
  const atual = posicao();
  [...opcoes.children].forEach((botao, i) => {
    botao.setAttribute("aria-checked", String(i === atual));
    botao.tabIndex = i === atual ? 0 : -1; // o Tab para numa opção só; as setas andam entre elas
  });
  const botao = opcoes.children[atual];
  trazer(opcoes, botao);
  if (focar) botao.focus({ preventScroll: true });
  porId("garagem-conta").textContent = `${atual + 1}/${grupo.opcoes.length}`;
  porId("garagem-descricao").textContent = grupo.descrever(grupo.opcoes[atual]);
}

function escolher(indice, focar) {
  const { valor } = grupo.opcoes[indice];
  mexidos.add(grupo.campo);
  if (valor !== estado[grupo.campo]) aplicar({ [grupo.campo]: valor });
  marcarOpcao(focar);
}

function abrirGrupo(novo, focar = false) {
  grupo = novo;
  [...grupos.children].forEach((botao, i) => botao.setAttribute("aria-pressed", String(categoria.grupos[i] === grupo)));
  porId("garagem-nome").textContent = grupo.nome === categoria.nome ? categoria.nome : `${categoria.nome}: ${grupo.nome.toLowerCase()}`;
  opcoes.replaceChildren(...grupo.opcoes.map((opcao, i) => {
    const botao = criar("button", { type: "button", classe: "opcao", filhos: [
      criar("span", { classe: "opcao__amostra", filhos: [grupo.amostrar(opcao, estado)] }),
      criar("span", { classe: "opcao__nome", texto: opcao.nome }),
    ] });
    botao.setAttribute("role", "radio");
    botao.addEventListener("click", () => escolher(i));
    return botao;
  }));
  opcoes.scrollTo({ left: 0, top: 0, behavior: "instant" });
  marcarOpcao(focar);
}

function mostrarDentro(dentro) {
  if (estado.dentro !== dentro) aplicar({ dentro });
  botaoDentro.setAttribute("aria-pressed", String(dentro));
  botaoDentro.textContent = dentro ? "Ver de fora" : "Ver de dentro";
}

function abrirCategoria(nova, focar = false) {
  // Dentro do carro e carro batido só fazem sentido na própria categoria
  if (nova.id !== "insulfilm") mostrarDentro(false);
  if (nova.id !== "reparo" && estado.reparo !== "depois") aplicar({ reparo: "depois" });
  categoria = nova;
  botaoDentro.hidden = nova.id !== "insulfilm";
  porId("garagem").dataset.categoria = nova.id;

  [...abas.children].forEach((aba, i) => {
    const atual = CATEGORIAS[i] === nova;
    aba.setAttribute("aria-selected", String(atual));
    aba.tabIndex = atual ? 0 : -1;
    if (atual) trazer(abas, aba);
  });
  grupos.replaceChildren(...nova.grupos.map((g) => {
    const botao = criar("button", { type: "button", texto: g.nome });
    botao.addEventListener("click", () => abrirGrupo(g));
    return botao;
  }));
  grupos.hidden = nova.grupos.length < 2;
  abrirGrupo(nova.grupos[0], focar);
  cena?.focar(nova.id);
}

/* Cima e baixo escolhem e já aplicam; no fim da lista, passam ao próximo grupo.
   Os lados trocam a categoria. Vale na tela inteira, como no jogo. */
function usarSetas(evento) {
  const passo = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[evento.key];
  if (!passo || telaAberta() !== "garagem" || evento.ctrlKey || evento.metaKey || evento.altKey) return;
  evento.preventDefault();
  const volta = (lista, item) => lista[(lista.indexOf(item) + passo + lista.length) % lista.length];
  if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") {
    const naAba = abas.contains(document.activeElement);
    abrirCategoria(volta(CATEGORIAS, categoria), !naAba);
    if (naAba) abas.querySelector("[aria-selected=true]").focus({ preventScroll: true });
    return;
  }
  const indice = posicao() + passo;
  if (indice >= 0 && indice < grupo.opcoes.length) escolher(indice, true);
  else abrirGrupo(volta(categoria.grupos, grupo), true);
}

/* --- O 3D --------------------------------------------------------------------- */

/* O arquivo do 3D é pesado: guardamos a promessa para não baixar duas vezes */
let modulo = null;
const baixarModulo = () => {
  // Alguns navegadores guardam a falha de um import; mudar o endereço obriga a tentar de novo
  modulo ??= import(`../cena3d/garagem.js${tentativas ? `?tentativa=${tentativas}` : ""}`);
  return modulo;
};

/** Adianta só o download, quando o Início já carregou e a rede está livre */
export function adiantarGaragem() {
  if (carregando || cena) return;
  baixarModulo().catch(() => { modulo = null; }); // sem recado: ao abrir a tela, tenta de novo
}

const temWebgl = () => Boolean(document.createElement("canvas").getContext("webgl2"));

async function carregarCena() {
  if (cena || carregando) return;
  carregando = true;
  const recado = porId("garagem-recado");
  recado.textContent = "Trazendo o carro para a cabine…";
  tentar.hidden = true;
  palco.classList.remove("falhou");
  const demora = setTimeout(() => { recado.textContent = "Ainda trazendo o carro. A internet está lenta."; }, 12000);

  try {
    const { criarGaragem } = await baixarModulo();
    cena = await criarGaragem(porId("garagem-canvas"), { ...estado }, porId("garagem-area"));
  } catch (erro) {
    console.error("A garagem 3D não abriu:", erro);
    modulo = null;
    tentativas++;
    recado.textContent = temWebgl()
      ? "O carro 3D não carregou. Confira a internet."
      : "Este navegador não mostra 3D. Você ainda pode escolher aqui e pedir o orçamento.";
    tentar.hidden = false;
    palco.classList.add("falhou");
    return;
  } finally {
    clearTimeout(demora);
    carregando = false;
  }

  cena.aplicar({ ...estado }); // a pessoa pode ter mexido no menu enquanto carregava
  cena.focar(categoria.id);
  palco.classList.add("pronto");
  porId("garagem-botoes").hidden = porId("garagem-dica").hidden = false;
  palco.addEventListener("pointerdown", () => { porId("garagem-dica").hidden = true; }, { once: true });
}

function tentarDeNovo() {
  // Um canvas em que o 3D falhou no meio não serve mais: entra um limpo no lugar
  const velho = porId("garagem-canvas");
  velho.replaceWith(velho.cloneNode());
  carregarCena();
}

/* A cena cobre a tela toda; o print leva só a parte que o painel não cobre */
function recortarFoto() {
  const foto = cena.fotografar();
  const inteiro = porId("garagem-canvas").getBoundingClientRect(), livre = porId("garagem-area").getBoundingClientRect();
  const escala = foto.width / inteiro.width;
  const recorte = criar("canvas", { width: Math.round(livre.width * escala), height: Math.round(livre.height * escala) });
  recorte.getContext("2d").drawImage(foto, Math.round((inteiro.left - livre.left) * escala), Math.round((inteiro.top - livre.top) * escala));
  return recorte;
}

async function pedirAssim({ currentTarget: botao }) {
  botao.disabled = true;
  try {
    let foto = null;
    try { foto = cena && recortarFoto(); } catch (erro) { console.error("O 3D não deixou fotografar:", erro); }
    await guardarCarro(estado, foto);
    aproveitarEscolhas(CARROS.find((c) => c.valor === estado.carro), mexidos);
  } finally {
    botao.disabled = false;
  }
  irPara("orcamento");
}

/* --- Entrada -------------------------------------------------------------------- */

/** Abre a tela já numa categoria, com alguma escolha feita (usado pela tela Serviços) */
export function abrirNaGaragem(id, mudancas = {}) {
  Object.keys(mudancas).forEach((campo) => mexidos.add(campo));
  aplicar(mudancas);
  abrirCategoria(CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[0]);
  irPara("garagem");
}

export function ligarGaragem() {
  abas.replaceChildren(...CATEGORIAS.map((c) => {
    const aba = criar("button", { type: "button", texto: c.nome });
    aba.setAttribute("role", "tab");
    aba.setAttribute("aria-controls", "garagem-menu");
    aba.addEventListener("click", () => abrirCategoria(c));
    return aba;
  }));
  abrirCategoria(categoria);

  document.addEventListener("keydown", usarSetas);
  tentar.addEventListener("click", tentarDeNovo);
  porId("garagem-pedir").addEventListener("click", pedirAssim);
  botaoDentro.addEventListener("click", () => mostrarDentro(!estado.dentro));
  botaoLuz.addEventListener("click", () => {
    aplicar({ noite: !estado.noite });
    botaoLuz.setAttribute("aria-pressed", String(estado.noite));
    botaoLuz.textContent = estado.noite ? "Acender a luz" : "Apagar a luz";
  });

  // O 3D só começa quando a pessoa abre esta tela, e depois do deslize para não engasgar
  new IntersectionObserver(([entrada], observador) => {
    if (!entrada.isIntersecting) return;
    observador.disconnect();
    marcarOpcao(); // com a tela escondida não dava para rolar a fila até a opção
    fimDaTroca().then(() => { if (telaAberta() === "garagem") carregarCena(); else observador.observe(palco); });
  }).observe(palco);
}
