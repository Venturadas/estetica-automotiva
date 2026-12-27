/* A FOTO DO CARRO e tudo o que foi mudado nela. Não conhece botões: a tela (js/site/simulador.js)
   manda os pedidos e desenha o resultado.

   Camadas, de baixo para cima: foto original → consertos → pintura → película.
   Pintura e película são "máscaras" (quais pontos mudam), por isso dá para trocar a cor
   depois sem marcar o carro de novo. Nada disso sai do aparelho. */
import { escurecer, pintar } from "./cores.js";
import { espalhar, marcarPontos, prepararMapa, taparBuracos } from "./selecionar.js";

const LADO_MAXIMO = 1280;       // px: nítido na tela e leve para calcular no celular
const VOLTAS = 10;              // quantas vezes dá para desfazer
const TOQUE = 32, PINCEL = 60;  // tolerância de cada um até parar numa borda

function novoCanvas(L, A) {
  const tela = document.createElement("canvas");
  tela.width = L; tela.height = A;
  return tela;
}

export class Foto {
  #base; #mapa; #mascaras; #historico = []; #ajudante; #falhar;
  cor; pelicula;

  /** imagem: <img> já carregada */
  constructor(imagem) {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    this.L = Math.round(imagem.naturalWidth * escala);
    this.A = Math.round(imagem.naturalHeight * escala);
    this.antes = novoCanvas(this.L, this.A);
    this.depois = novoCanvas(this.L, this.A);
    const c = this.antes.getContext("2d", { willReadFrequently: true });
    c.drawImage(imagem, 0, 0, this.L, this.A);
    this.#base = c.getImageData(0, 0, this.L, this.A).data;
    this.#mapa = prepararMapa(this.#base, this.L, this.A);
    this.#mascaras = { pintura: new Uint8Array(this.L * this.A), insulfilm: new Uint8Array(this.L * this.A) };
    this.compor();
  }

  get mudou() { return this.#historico.length > 0; }

  /** Refaz a imagem "depois" com todas as camadas */
  compor() {
    const imagem = new ImageData(new Uint8ClampedArray(this.#base), this.L, this.A);
    pintar(imagem.data, this.#mascaras.pintura, this.cor, this.L, this.A);
    escurecer(imagem.data, this.#mascaras.insulfilm, this.pelicula, this.L, this.A);
    this.depois.getContext("2d").putImageData(imagem, 0, 0);
  }

  /** Guarda como estava, para o Desfazer. parte: "reparo", "pintura" ou "insulfilm" */
  guardar(parte) {
    this.#historico.push({ parte, dados: parte === "reparo" ? this.#base : this.#mascaras[parte].slice() });
    if (this.#historico.length > VOLTAS) this.#historico.shift();
  }

  desfazer() {
    const { parte, dados } = this.#historico.pop();
    if (parte === "reparo") { this.#base = dados; this.#mapa = prepararMapa(dados, this.L, this.A); } else this.#mascaras[parte] = dados;
    this.compor();
  }

  /** Toque: marca a peça inteira que está debaixo do dedo. ligar = false apaga. */
  marcarPeca(parte, x, y, ligar) {
    const pontos = taparBuracos(this.#mapa, espalhar(this.#mapa, x, y, Infinity, TOQUE));
    marcarPontos(this.#mascaras[parte], this.#mapa, pontos, ligar ? 255 : 0);
  }

  /** Pincel: marca em volta do dedo sem passar das bordas. Ao apagar, limpa o círculo todo. */
  pincelar(parte, x, y, raio, ligar) {
    marcarPontos(this.#mascaras[parte], this.#mapa, espalhar(this.#mapa, x, y, raio, ligar ? PINCEL : 3000), ligar ? 255 : 0);
  }

  /** Conserta o que está debaixo do traço. pontos: [{ x, y }]; raio do pincel, na foto. */
  async consertar(pontos, raio) {
    // Trabalha só no pedaço em volta do traço: precisa de lataria boa por perto para copiar
    const xs = pontos.map((p) => p.x), ys = pontos.map((p) => p.y);
    const x0 = Math.min(...xs) - raio, x1 = Math.max(...xs) + raio, y0 = Math.min(...ys) - raio, y1 = Math.max(...ys) + raio;
    const folga = Math.max(60, 0.6 * Math.max(x1 - x0, y1 - y0));
    const X = Math.max(0, Math.floor(x0 - folga)), Y = Math.max(0, Math.floor(y0 - folga));
    const L = Math.min(this.L, Math.ceil(x1 + folga)) - X, A = Math.min(this.A, Math.ceil(y1 + folga)) - Y;

    // O traço vira máscara desenhando com o próprio canvas
    const c = novoCanvas(L, A).getContext("2d");
    c.lineWidth = raio * 2; c.lineCap = c.lineJoin = "round";
    c.translate(-X, -Y);
    c.beginPath();
    c.moveTo(pontos[0].x, pontos[0].y);
    for (const p of pontos) c.lineTo(p.x, p.y + 0.01); // o 0,01 faz um toque parado também desenhar
    c.stroke();
    const traco = c.getImageData(0, 0, L, A).data;

    const dados = new Uint8ClampedArray(L * A * 4), marcado = new Uint8Array(L * A), nova = new Uint8ClampedArray(this.#base);
    for (let y = 0; y < A; y++) {
      const linha = ((y + Y) * this.L + X) * 4;
      dados.set(this.#base.subarray(linha, linha + L * 4), y * L * 4);
      for (let x = 0; x < L; x++) marcado[y * L + x] = traco[(y * L + x) * 4 + 3] > 60 ? 1 : 0;
    }
    const pronto = await this.#calcular({ dados, marcado, L, A });
    for (let y = 0; y < A; y++) nova.set(pronto.subarray(y * L * 4, (y + 1) * L * 4), ((y + Y) * this.L + X) * 4);

    this.guardar("reparo");
    this.#base = nova;
    this.#mapa = prepararMapa(nova, this.L, this.A);
    this.compor();
  }

  #calcular(pedido) {
    this.#ajudante ??= new Worker(new URL("./reparador.js", import.meta.url), { type: "module" });
    return new Promise((pronto, falhou) => {
      this.#falhar = falhou;
      this.#ajudante.onmessage = ({ data }) => pronto(data);
      this.#ajudante.onerror = () => { this.fechar(); };
      this.#ajudante.postMessage(pedido, [pedido.dados.buffer, pedido.marcado.buffer]);
    });
  }

  /** Solta a memória do ajudante. Um conserto pela metade é cancelado. */
  fechar() {
    this.#ajudante?.terminate();
    this.#ajudante = null;
    this.#falhar?.(new Error("O conserto parou no meio"));
  }

  /** Antes e depois numa imagem só, para mandar à oficina */
  async montagem() {
    const deitada = this.L > this.A, faixa = Math.round(Math.max(this.L, this.A) * 0.055), vao = 8;
    const tela = novoCanvas(deitada ? this.L : this.L * 2 + vao, deitada ? (this.A + faixa) * 2 + vao : this.A + faixa);
    const c = tela.getContext("2d");
    await document.fonts.ready;
    c.fillStyle = "#14162b"; c.fillRect(0, 0, tela.width, tela.height);
    c.fillStyle = "#fff"; c.textBaseline = "middle"; c.font = `700 ${Math.round(faixa * 0.55)}px "Saira", system-ui, sans-serif`;
    [[this.antes, "Antes"], [this.depois, "Depois (simulação)"]].forEach(([foto, nome], n) => {
      const x = deitada ? 0 : n * (this.L + vao), y = deitada ? n * (this.A + faixa + vao) : 0;
      c.fillText(nome, x + faixa * 0.4, y + faixa / 2);
      c.drawImage(foto, x, y + faixa);
    });
    const dados = await new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.86));
    return new File([dados], "antes-e-depois.jpg", { type: "image/jpeg" });
  }
}
