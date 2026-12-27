/* ==========================================================================
   ACABAMENTO — quanto capricho cada aparelho aguenta.

   A conta é por orçamento de pixels: num celular a cena é pequena e cabe a nitidez
   máxima; numa tela grande, um pouco menos. Se o aparelho não acompanha, desce um
   nível: primeiro menos pixels, depois sem o reflexo no piso.
   ========================================================================== */
const NIVEIS = [
  { pixels: 2.2e6, reflexo: 640 },
  { pixels: 1.5e6, reflexo: 384 },
  { pixels: 1.0e6, reflexo: 0 },
];
const LENTO = 40;   // ms por quadro: abaixo de 25 quadros por segundo
const AMOSTRA = 16; // quadros medidos antes de decidir

export class Acabamento {
  #nivel = 0; #tempos = [];

  constructor(renderizador) { this.renderizador = renderizador; }

  /** Lado da imagem do reflexo no piso; 0 = sem reflexo. */
  get reflexo() { return NIVEIS[this.#nivel].reflexo; }

  aplicarTamanho(largura, altura) {
    const { renderizador } = this, { domElement: tela } = renderizador;
    const desejada = Math.min(Math.max(devicePixelRatio || 1, 1.5), 3);
    const densidade = Math.min(desejada, Math.sqrt(NIVEIS[this.#nivel].pixels / (largura * altura)));
    if (tela.width === Math.floor(largura * densidade) && tela.height === Math.floor(altura * densidade)) return;
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(largura, altura, false);
  }

  /** Recebe o tempo entre dois quadros seguidos. Devolve true se desceu de nível. */
  medir(ms) {
    if (this.#nivel === NIVEIS.length - 1 || ms > 250) return false;
    this.#tempos.push(ms);
    if (this.#tempos.length < AMOSTRA) return false;
    const mediana = this.#tempos.sort((a, b) => a - b)[AMOSTRA >> 1]; // um engasgo isolado não conta
    this.#tempos = [];
    if (mediana <= LENTO) return false;
    this.#nivel++;
    return true;
  }
}
