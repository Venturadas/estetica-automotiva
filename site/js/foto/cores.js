/* A COR E A PELÍCULA na foto. A forma do carro está na luz de cada ponto: guardamos a luz
   (sombra, vinco, reflexo) e trocamos só a cor. */

const limitar = (v) => Math.max(0, Math.min(255, v));
const luzDe = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];

/* Suaviza a borda da máscara, para a emenda não ficar serrilhada */
function suavizar(mascara, L, A) {
  const saida = new Uint8Array(mascara.length);
  for (let y = 1; y < A - 1; y++) for (let x = 1; x < L - 1; x++) {
    const i = y * L + x;
    saida[i] = (4 * mascara[i] + 2 * (mascara[i - 1] + mascara[i + 1] + mascara[i - L] + mascara[i + L])
      + mascara[i - L - 1] + mascara[i - L + 1] + mascara[i + L - 1] + mascara[i + L + 1]) / 16;
  }
  return saida;
}

/* Para cada luz de 0 a 255, a cor pronta. A luz mais comum da peça vira a cor escolhida;
   o que é mais escuro vira sombra dela e o que é mais claro, brilho. */
function tabelaDaTinta(cor, comum) {
  const claridade = Math.min(1, 0.62 + comum / 290);                  // em foto escura, a tinta também escurece
  const tinta = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) * claridade);
  const luzTinta = 0.3 * tinta[0] + 0.59 * tinta[1] + 0.11 * tinta[2];
  const forca = Math.min(1, comum / 110 + 0.35);                      // carro preto: a sombra pesa menos
  const brilho = Math.min(1.5, (262 - luzTinta) / (262 - comum));
  return Array.from({ length: 256 }, (_, luz) => {
    if (luz <= comum) { const s = ((luz + 10) / (comum + 10)) ** forca; return tinta.map((t) => t * s); }
    const mais = (luz - comum) * brilho;
    return tinta.map((t) => limitar(t * (1 + mais / 400) + mais * 0.8));
  });
}

/** Troca a cor onde a máscara de pintura está marcada. */
export function pintar(dados, mascara, cor, L, A) {
  const contagem = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < L * A; i++) if (mascara[i]) { contagem[luzDe(dados, i * 4) | 0]++; total++; }
  if (!total) return;
  let comum = 0;
  for (let soma = 0; soma < total / 2; comum++) soma += contagem[comum];

  const tabela = tabelaDaTinta(cor, comum), borda = suavizar(mascara, L, A);
  for (let i = 0; i < L * A; i++) if (borda[i]) {
    const j = i * 4, nova = tabela[luzDe(dados, j) | 0], w = borda[i] / 255;
    for (let c = 0; c < 3; c++) dados[j + c] += (nova[c] - dados[j + c]) * w;
  }
}

/** Escurece os vidros marcados. valor: a luz que a película deixa passar (G20 = 20). */
export function escurecer(dados, mascara, valor, L, A) {
  const passa = (valor / 100) ** (1 / 2.2), borda = suavizar(mascara, L, A);
  for (let i = 0; i < L * A; i++) if (borda[i]) {
    const j = i * 4, w = borda[i] / 255;
    // Reflexo forte fica do lado de fora do vidro: a película quase não o apaga
    const reflexo = Math.max(0, Math.min(1, (luzDe(dados, j) - 120) / 120)) * 0.35;
    const fator = 1 - (1 - passa) * (1 - reflexo) * w;
    for (let c = 0; c < 3; c++) dados[j + c] *= fator;
  }
}
