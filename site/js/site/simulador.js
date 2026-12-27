/* Simulador de reparo: os botões e o dedo em cima da foto do carro da pessoa.
   Quem mexe nas cores e conserta é js/foto/foto.js, baixado só quando alguém escolhe uma foto.

   Um dedo marca (toque pega a peça inteira, arrastar é pincel). Dois dedos aproximam. */
import * as amostra from "./amostras.js";
import { CORES, PELICULAS } from "./catalogo.js";
import { criar, criarSvg, porId } from "./dom.js";
import { juntarFoto } from "./fotos.js";
import { irPara } from "./telas.js";

const ponta = (raio) => criarSvg("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }, [criarSvg("circle", { cx: 24, cy: 24, r: raio * 1.1, fill: "currentColor" })]);
const PONTAS = [{ valor: 5, nome: "Fino" }, { valor: 10, nome: "Médio" }, { valor: 17, nome: "Grosso" }]; // raio, em px da tela

const PARTES = [
  { id: "reparo", nome: "Reparo", campo: "ponta", opcoes: PONTAS, amostrar: (o) => ponta(o.valor), dica: "Passe o dedo em cima do risco ou amassado e solte." },
  { id: "pintura", nome: "Pintura", campo: "cor", opcoes: CORES, amostrar: (o) => amostra.tinta(o.valor, "metalico"), dica: "Toque em cada peça da lataria. Arraste o dedo para completar o que faltou." },
  { id: "insulfilm", nome: "Insulfilm", campo: "pelicula", opcoes: PELICULAS.filter((p) => p.valor < 100), amostrar: (o) => amostra.vidro(o.valor), dica: "Toque em cada vidro. Na frente, a lei exige pelo menos 70% de luz." },
];
const ALCA = 22;   // metade da alça do comparar: ela não chega na beirada da tela
const PINCEL = 16; // raio do pincel de pintura e de insulfilm, em px da tela

const palco = porId("simulador-palco"), tela = porId("simulador-canvas"), area = porId("simulador-area"), painel = porId("simulador-painel");
const abas = porId("simulador-abas"), opcoes = porId("simulador-opcoes"), ferramentas = porId("simulador-modo");
const recado = porId("simulador-recado"), divisa = porId("simulador-divisa"), botaoComparar = porId("simulador-comparar"), botaoDesfazer = porId("simulador-desfazer"), botaoLevar = porId("simulador-levar");

const escolhas = { ponta: PONTAS[1].valor, cor: CORES.find((c) => c.nome === "Azul").valor, pelicula: 20 };
const vista = { escala: 1, x: 0, y: 0, minima: 1 }; // onde a foto está na tela, em px
let foto = null, parte = PARTES[0], apagando = false, ocupado = false, ligado = false;

/* --- Desenho -------------------------------------------------------------------- */

let quadro = 0;
const redesenhar = () => { quadro ||= requestAnimationFrame(desenhar); };

function desenhar() {
  quadro = 0;
  if (!foto || palco.hidden) return;
  const nitidez = Math.min(devicePixelRatio, 2), { clientWidth: L, clientHeight: A } = palco;
  if (tela.width !== Math.round(L * nitidez) || tela.height !== Math.round(A * nitidez)) { tela.width = L * nitidez; tela.height = A * nitidez; }
  const c = tela.getContext("2d"), l = foto.L * vista.escala, a = foto.A * vista.escala;
  c.setTransform(nitidez, 0, 0, nitidez, 0, 0);
  c.clearRect(0, 0, L, A);
  c.drawImage(foto.depois, vista.x, vista.y, l, a);

  if (!divisa.hidden) { // comparar: do lado esquerdo da linha aparece a foto original
    const x = ALCA + (L - 2 * ALCA) * divisa.value / 100;
    c.save(); c.beginPath(); c.rect(0, 0, x, A); c.clip();
    c.drawImage(foto.antes, vista.x, vista.y, l, a);
    c.restore();
    const topo = Math.max(vista.y, area.offsetTop), pe = Math.min(vista.y + a, A);
    c.fillStyle = "#fff"; c.fillRect(x - 1.5, topo, 3, pe - topo);
    c.font = '700 15px "Saira", system-ui, sans-serif'; c.textBaseline = "middle";
    for (const [nome, lado] of [["Antes", -1], ["Depois", 1]]) { // as plaquinhas andam junto com a linha
      const largura = c.measureText(nome).width + 18, onde = lado < 0 ? x - largura - 8 : x + 8;
      c.fillStyle = "rgb(20 22 43 / 0.88)"; c.fillRect(onde, topo + 8, largura, 28);
      c.fillStyle = "#fff"; c.fillText(nome, onde + 9, topo + 23);
    }
  }
  if (traco) { // o risco do dedo, na cor da fita crepe
    c.strokeStyle = "rgb(246 184 28 / 0.6)"; c.lineWidth = escolhas.ponta * 2; c.lineCap = c.lineJoin = "round";
    c.beginPath();
    traco.forEach((p, n) => c[n ? "lineTo" : "moveTo"](p.x * vista.escala + vista.x, p.y * vista.escala + vista.y + (n ? 0.01 : 0)));
    c.stroke();
  }
}

/* Encaixa a foto no espaço que nenhum botão cobre */
function encaixar() {
  const { offsetLeft: x, offsetTop: y, offsetWidth: l, offsetHeight: a } = area;
  vista.minima = vista.escala = Math.min(l / foto.L, a / foto.A);
  vista.x = x + (l - foto.L * vista.escala) / 2;
  vista.y = y + (a - foto.A * vista.escala) / 2;
  Object.assign(divisa.style, { top: `${y}px`, height: `${a}px` }); // a alça do comparar fica no meio da foto
  redesenhar();
}

/* Aproxima mantendo o ponto (x, y) da tela no lugar. A foto nunca foge do palco. */
function aproximar(fator, x, y, dx = 0, dy = 0) {
  const nova = Math.max(vista.minima, Math.min(vista.minima * 8, vista.escala * fator)), f = nova / vista.escala;
  vista.x = x - (x - vista.x) * f + dx;
  vista.y = y - (y - vista.y) * f + dy;
  vista.escala = nova;
  if (nova === vista.minima) { encaixar(); return; }
  const prender = (v, tamanho, palcoTodo) => Math.min(palcoTodo / 2, Math.max(palcoTodo / 2 - tamanho, v));
  vista.x = prender(vista.x, foto.L * nova, palco.clientWidth);
  vista.y = prender(vista.y, foto.A * nova, palco.clientHeight);
  redesenhar();
}

/* --- Dedo e mouse ------------------------------------------------------------------ */

const dedos = new Map();
let traco = null, gesto = null; // gesto: o que o dedo está fazendo agora

function lugar(evento) {
  const caixa = palco.getBoundingClientRect(), x = evento.clientX - caixa.left, y = evento.clientY - caixa.top;
  return { x, y, foto: { x: Math.round((x - vista.x) / vista.escala), y: Math.round((y - vista.y) / vista.escala) } };
}
const naFoto = ({ foto: p }) => p.x >= 0 && p.y >= 0 && p.x < foto.L && p.y < foto.A;

/* Recalcular a foto toda custa caro: durante o arrasto, só quando o aparelho dá conta */
let proxima = 0;
function atualizar(agora = false) {
  if (!agora && performance.now() < proxima) return;
  const inicio = performance.now();
  foto.compor();
  proxima = performance.now() + (performance.now() - inicio) * 2;
  redesenhar();
}

function pincelar(p) {
  // Liga os pontos: o dedo rápido pula, e ficariam buracos no caminho
  const raio = PINCEL / vista.escala, passos = Math.max(1, Math.ceil(Math.hypot(p.x - gesto.ultimo.x, p.y - gesto.ultimo.y) / (raio * 0.6)));
  for (let n = 1; n <= passos; n++) {
    const x = Math.round(gesto.ultimo.x + (p.x - gesto.ultimo.x) * n / passos), y = Math.round(gesto.ultimo.y + (p.y - gesto.ultimo.y) * n / passos);
    if (x >= 0 && y >= 0 && x < foto.L && y < foto.A) foto.pincelar(parte.id, x, y, raio, !apagando);
  }
  gesto.ultimo = p;
  atualizar();
}

function aoTocar(evento) {
  if (!foto || ocupado || !divisa.hidden || evento.button) return;
  dedos.set(evento.pointerId, evento);
  tela.setPointerCapture(evento.pointerId);
  if (dedos.size === 2) { // o segundo dedo cancela a marcação e vira zoom
    if (gesto?.arrastou && parte.id !== "reparo") foto.desfazer();
    traco = null; gesto = { zoom: true };
    redesenhar();
    return;
  }
  const p = lugar(evento);
  if (dedos.size > 2 || !naFoto(p)) return;
  gesto = { inicio: p, ultimo: p.foto, arrastou: false };
  if (parte.id === "reparo") { traco = [p.foto]; redesenhar(); }
}

function aoMover(evento) {
  if (!dedos.has(evento.pointerId) || !gesto) return;
  if (gesto.zoom) {
    if (dedos.size < 2) return;
    const medir = () => { const [a, b] = [...dedos.values()].map(lugar); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    const antes = medir();
    dedos.set(evento.pointerId, evento);
    const depois = medir();
    aproximar(depois.d / antes.d, antes.x, antes.y, depois.x - antes.x, depois.y - antes.y);
    return;
  }
  const p = lugar(evento);
  if (traco) { traco.push(p.foto); redesenhar(); return; }
  if (!gesto.arrastou) {
    if (Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < 9) return; // mão tremendo num toque
    gesto.arrastou = true;
    foto.guardar(parte.id);
  }
  pincelar(p.foto);
}

async function aoSoltar(evento) {
  if (!dedos.delete(evento.pointerId)) return;
  const feito = gesto, riscado = traco;
  if (dedos.size) return;
  gesto = traco = null;
  if (!feito || feito.zoom || evento.type === "pointercancel") { redesenhar(); return; }
  if (riscado) { await consertar(riscado); return; }
  if (!feito.arrastou) {
    foto.guardar(parte.id);
    foto.marcarPeca(parte.id, feito.inicio.foto.x, feito.inicio.foto.y, !apagando);
  }
  atualizar(true);
  marcarBotoes();
}

async function consertar(pontos) {
  const daVez = foto; // a pessoa pode trocar de foto durante a conta
  ocupado = true;
  avisar("Consertando…");
  try {
    await daVez.consertar(pontos, Math.max(3, escolhas.ponta / vista.escala));
    if (foto === daVez) avisar("");
  } catch (erro) {
    if (foto !== daVez) return;
    console.error("O conserto não terminou:", erro);
    avisar("Não deu para consertar aqui. Tente marcar uma área menor.");
  } finally {
    if (foto === daVez) { ocupado = false; redesenhar(); marcarBotoes(); }
  }
}

/* --- Botões -------------------------------------------------------------------------- */

function avisar(texto) { recado.textContent = texto; recado.hidden = !texto; }

function marcarBotoes() {
  botaoDesfazer.disabled = botaoLevar.disabled = !foto?.mudou;
  [...ferramentas.children].forEach((botao, n) => botao.setAttribute("aria-pressed", String(Boolean(n) === apagando)));
  [...opcoes.children].forEach((botao, n) => {
    const atual = parte.opcoes[n].valor === escolhas[parte.campo];
    botao.setAttribute("aria-checked", String(atual));
    if (atual) opcoes.scrollTo(botao.offsetLeft - (opcoes.clientWidth - botao.offsetWidth) / 2, botao.offsetTop - (opcoes.clientHeight - botao.offsetHeight) / 2);
  });
}

function comparar(ligar) {
  divisa.hidden = !ligar;
  if (ligar) divisa.value = 50;
  botaoComparar.setAttribute("aria-pressed", String(ligar));
  redesenhar();
}

function abrirParte(nova) {
  parte = nova;
  apagando = false;
  comparar(false);
  [...abas.children].forEach((aba, n) => aba.setAttribute("aria-selected", String(PARTES[n] === nova)));
  porId("simulador-nome").textContent = nova.id === "reparo" ? "Pincel" : nova.nome;
  porId("simulador-dica").textContent = nova.dica;
  ferramentas.hidden = nova.id === "reparo"; // conserto não se apaga: se desfaz
  opcoes.replaceChildren(...nova.opcoes.map((opcao) => {
    const botao = criar("button", { type: "button", classe: "opcao", filhos: [
      criar("span", { classe: "opcao__amostra", filhos: [nova.amostrar(opcao)] }),
      criar("span", { classe: "opcao__nome", texto: opcao.nome }),
    ] });
    botao.setAttribute("role", "radio");
    botao.addEventListener("click", () => {
      escolhas[nova.campo] = opcao.valor;
      if (nova.campo !== "ponta") { foto[nova.campo] = opcao.valor; atualizar(true); }
      marcarBotoes();
    });
    return botao;
  }));
  marcarBotoes();
}

/* --- A foto ---------------------------------------------------------------------------- */

async function abrirFoto(endereco) {
  avisar("Abrindo a foto…");
  try {
    const { Foto } = await import("../foto/foto.js");
    const imagem = new Image();
    imagem.src = endereco;
    await imagem.decode();
    fecharFoto();
    foto = new Foto(imagem);
    foto.cor = escolhas.cor;
    foto.pelicula = escolhas.pelicula;
  } catch (erro) {
    console.error("A foto não abriu:", erro);
    avisar("Esta foto não abriu. Tente outra.");
    return;
  }
  palco.classList.add("com-foto");
  porId("simulador-inicio").hidden = true;
  tela.hidden = porId("simulador-botoes").hidden = painel.hidden = false;
  abrirParte(PARTES[0]);
  encaixar();
  avisar("Aproxime com dois dedos para marcar melhor");
  setTimeout(() => { if (recado.textContent.startsWith("Aproxime")) avisar(""); }, 3500);
}

function fecharFoto() {
  foto?.fechar();
  foto = null;
  ocupado = false;
  comparar(false);
  avisar("");
  palco.classList.remove("com-foto");
  porId("simulador-inicio").hidden = false;
  tela.hidden = porId("simulador-botoes").hidden = painel.hidden = true;
}

async function levar() {
  botaoLevar.disabled = true;
  try {
    juntarFoto(await foto.montagem());
    irPara("orcamento");
  } finally {
    marcarBotoes();
  }
}

/** Liga tudo na primeira vez que a pessoa abre o simulador. */
export function abrirSimulador() {
  if (ligado) return;
  ligado = true;

  abas.replaceChildren(...PARTES.map((p) => {
    const aba = criar("button", { type: "button", texto: p.nome });
    aba.setAttribute("role", "tab");
    aba.setAttribute("aria-controls", "simulador-menu");
    aba.addEventListener("click", () => abrirParte(p));
    return aba;
  }));
  for (const campo of palco.querySelectorAll("input[type=file]")) campo.addEventListener("change", async () => {
    const [arquivo] = campo.files;
    campo.value = ""; // permite escolher a mesma foto de novo
    if (!arquivo) return;
    const endereco = URL.createObjectURL(arquivo);
    await abrirFoto(endereco);
    URL.revokeObjectURL(endereco);
  });
  porId("simulador-exemplo").addEventListener("click", () => abrirFoto("imagens/trabalho-saveiro.webp"));
  porId("simulador-trocar").addEventListener("click", fecharFoto);
  botaoComparar.addEventListener("click", () => comparar(divisa.hidden));
  divisa.addEventListener("input", redesenhar);
  botaoDesfazer.addEventListener("click", () => { if (!ocupado) { foto.desfazer(); redesenhar(); marcarBotoes(); } });
  [...ferramentas.children].forEach((botao, n) => botao.addEventListener("click", () => { apagando = n === 1; marcarBotoes(); }));
  botaoLevar.addEventListener("click", levar);

  tela.addEventListener("pointerdown", aoTocar);
  tela.addEventListener("pointermove", aoMover);
  tela.addEventListener("pointerup", aoSoltar);
  tela.addEventListener("pointercancel", aoSoltar);
  tela.addEventListener("wheel", (evento) => {
    evento.preventDefault();
    const p = lugar(evento);
    aproximar(Math.exp(-evento.deltaY * 0.0015), p.x, p.y);
  }, { passive: false });
  new ResizeObserver(() => { if (foto && !palco.hidden) encaixar(); }).observe(palco);
}
