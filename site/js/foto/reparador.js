/* Roda o conserto numa linha de trabalho separada (Web Worker): a conta leva de meio segundo a
   alguns segundos, e a tela não pode travar enquanto isso. */
import { acharFrestas, redesenhar } from "./frestas.js";
import { preencher } from "./preencher.js";
import { protegerPecas } from "./proteger.js";

const LADO_MAXIMO = 460; // área maior que isso é resolvida reduzida, para não demorar no celular

function consertar(dados, marcado, L, A) {
  const pecas = protegerPecas(dados, marcado, L, A);
  const frestas = acharFrestas(dados, marcado, L, A);
  preencher(dados, marcado, pecas, L, A);
  redesenhar(frestas, dados, marcado, L, A);
}

/* Reduz f vezes, conserta e amplia só a parte marcada */
function consertarReduzido(dados, marcado, L, A, f) {
  const l = Math.floor(L / f), a = Math.floor(A / f), menor = new Uint8ClampedArray(l * a * 4), marca = new Uint8Array(l * a);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
    const soma = [0, 0, 0];
    for (let v = 0; v < f; v++) for (let u = 0; u < f; u++) {
      const i = (y * f + v) * L + x * f + u;
      if (marcado[i]) marca[y * l + x] = 1;
      for (let c = 0; c < 3; c++) soma[c] += dados[i * 4 + c];
    }
    for (let c = 0; c < 3; c++) menor[(y * l + x) * 4 + c] = soma[c] / (f * f);
  }
  consertar(menor, marca, l, a); // também tira de "marca" as peças protegidas
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x;
    if (!marcado[i] || !marca[Math.min(a - 1, y / f | 0) * l + Math.min(l - 1, x / f | 0)]) continue;
    // Mistura os quatro pontos mais próximos, para não aparecer quadradinho
    const px = Math.max(0, Math.min(l - 1.001, (x + 0.5) / f - 0.5)), py = Math.max(0, Math.min(a - 1.001, (y + 0.5) / f - 0.5));
    const u = px | 0, v = py | 0, fx = px - u, fy = py - v;
    for (let c = 0; c < 3; c++) {
      const em = (dx, dy) => menor[((v + dy) * l + u + dx) * 4 + c];
      dados[i * 4 + c] = (em(0, 0) * (1 - fx) + em(1, 0) * fx) * (1 - fy) + (em(0, 1) * (1 - fx) + em(1, 1) * fx) * fy;
    }
  }
}

addEventListener("message", ({ data: { dados, marcado, L, A } }) => {
  const f = Math.ceil(Math.max(L, A) / LADO_MAXIMO);
  if (f > 1) consertarReduzido(dados, marcado, L, A, f); else consertar(dados, marcado, L, A);
  postMessage(dados, [dados.buffer]);
});
