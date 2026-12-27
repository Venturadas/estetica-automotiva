/* AS FRESTAS: a linha da porta, do capô e os vincos são finos demais para o preenchimento, que
   os apagaria. Aqui cada linha que entra na área marcada é ligada à sua continuação do outro
   lado. acharFrestas olha a foto antes do conserto; redesenhar põe as linhas de volta depois. */

const LADO = 4;       // pontos de cada lado da linha que são copiados
const CONTRASTE = 8;  // diferença mínima (de 0 a 255) para contar como linha
const PASSOS = 7, PASSO = 4; // segue a linha por uns 28 pontos para fora: risco curto não é fresta

/* O que sobra da foto quando se tira a média em volta: só as linhas e as quinas */
function detalhes(dados, marcado, L, A) {
  const raio = 6, detalhe = new Float32Array(L * A * 3), T = L + 1;
  const soma = new Float64Array(T * (A + 1) * 4); // tabela de somas: a média sai rápido em qualquer tamanho
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, livre = marcado[i] ? 0 : 1;
    for (let c = 0; c < 4; c++) {
      const v = livre * (c < 3 ? dados[i * 4 + c] : 1);
      soma[((y + 1) * T + x + 1) * 4 + c] = v + soma[(y * T + x + 1) * 4 + c] + soma[((y + 1) * T + x) * 4 + c] - soma[(y * T + x) * 4 + c];
    }
  }
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x;
    if (marcado[i]) continue;
    const x0 = Math.max(0, x - raio), x1 = Math.min(L, x + raio + 1), y0 = Math.max(0, y - raio), y1 = Math.min(A, y + raio + 1);
    const total = (c) => soma[(y1 * T + x1) * 4 + c] - soma[(y0 * T + x1) * 4 + c] - soma[(y1 * T + x0) * 4 + c] + soma[(y0 * T + x0) * 4 + c];
    const n = total(3);
    for (let c = 0; c < 3; c++) detalhe[i * 3 + c] = dados[i * 4 + c] - total(c) / n;
  }
  return detalhe;
}

/* De -1 a 1: o quanto as duas pontas têm o mesmo desenho e a mesma força. Evita ligar a fresta da
   porta com a borda do pneu, por exemplo. O perfil da outra ponta foi medido ao contrário. */
function semelhanca(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let k = 0; k < a.length; k++) { const v = b[(2 * LADO - (k / 3 | 0)) * 3 + k % 3]; ab += a[k] * v; aa += a[k] ** 2; bb += v ** 2; }
  return 2 * ab / (aa + bb);
}

/** Devolve as linhas que atravessam a área marcada: [{ de, para }], cada ponta com posição,
    direção (para dentro) e o perfil de cor copiado de fora. */
export function acharFrestas(dados, marcado, L, A) {
  const detalhe = detalhes(dados, marcado, L, A);
  const livre = (x, y) => x >= 0 && y >= 0 && x < L && y < A && !marcado[(y | 0) * L + (x | 0)];
  const luz = (x, y) => { const i = (Math.round(y) * L + Math.round(x)) * 3; return (detalhe[i] + detalhe[i + 1] + detalhe[i + 2]) / 3; };

  // Contorno: pontos livres logo depois da borda da área marcada
  const borda = [];
  for (let y = LADO + 1; y < A - LADO - 1; y++) for (let x = LADO + 1; x < L - LADO - 1; x++) {
    if (marcado[y * L + x]) continue;
    let perto = false, colado = false;
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (marcado[(y + v) * L + x + u]) { perto = true; if (Math.abs(u) < 3 && Math.abs(v) < 3) colado = true; }
    if (perto && !colado) borda.push({ x, y, forca: Math.abs(luz(x, y)) });
  }

  const pontas = [];
  for (const p of borda.sort((a, b) => b.forca - a.forca)) {
    if (p.forca < CONTRASTE || pontas.length > 24) break;
    if (pontas.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 6)) continue; // já tem uma linha ali

    // Para que lado a linha corre: a direção em que a foto muda menos
    let xx = 0, yy = 0, xy = 0;
    for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) {
      const x = p.x + u, y = p.y + v;
      if (!livre(x - 1, y) || !livre(x + 1, y) || !livre(x, y - 1) || !livre(x, y + 1)) continue;
      const gx = luz(x + 1, y) - luz(x - 1, y), gy = luz(x, y + 1) - luz(x, y - 1);
      xx += gx * gx; yy += gy * gy; xy += gx * gy;
    }
    if (Math.hypot(xx - yy, 2 * xy) < 0.5 * (xx + yy)) continue; // textura, não linha
    const angulo = Math.atan2(2 * xy, xx - yy) / 2 + Math.PI / 2;
    let dx = Math.cos(angulo), dy = Math.sin(angulo);
    if (livre(p.x + dx * 7, p.y + dy * 7)) { dx = -dx; dy = -dy; }
    if (livre(p.x + dx * 7, p.y + dy * 7)) continue; // passa de raspão, não entra

    // Segue a linha para fora, corrigindo a mira, e tira a média do perfil
    const perfil = new Float32Array((2 * LADO + 1) * 3), sinal = Math.sign(luz(p.x, p.y));
    let x = p.x, y = p.y, achou = 0;
    for (let n = 0; n < PASSOS; n++) {
      let melhor = -Infinity, desvio = 0;
      for (let s = -2; s <= 2; s++) {
        const u = x - dy * s, v = y + dx * s;
        if (livre(u, v) && luz(u, v) * sinal > melhor) { melhor = luz(u, v) * sinal; desvio = s; }
      }
      x -= dy * desvio; y += dx * desvio;
      if (melhor > p.forca * 0.35) {
        achou++;
        for (let s = -LADO; s <= LADO; s++) {
          const u = Math.round(x - dy * s), v = Math.round(y + dx * s);
          if (livre(u, v)) for (let c = 0; c < 3; c++) perfil[(s + LADO) * 3 + c] += detalhe[(v * L + u) * 3 + c];
        }
      }
      x -= dx * PASSO; y -= dy * PASSO;
    }
    if (achou < PASSOS - 1) continue;
    // A direção medida na linha inteira é mais firme que a do pedacinho
    const longe = Math.hypot(p.x - x, p.y - y);
    pontas.push({ x: p.x, y: p.y, dx: (p.x - x) / longe, dy: (p.y - y) / longe, sinal, forca: p.forca, perfil: perfil.map((v) => v / achou) });
  }

  // Casa as pontas: uma tem de apontar para a outra
  const pares = [];
  for (let i = 0; i < pontas.length; i++) for (let j = i + 1; j < pontas.length; j++) {
    const a = pontas[i], b = pontas[j], d = Math.hypot(b.x - a.x, b.y - a.y);
    const miraA = ((b.x - a.x) * a.dx + (b.y - a.y) * a.dy) / d, miraB = ((a.x - b.x) * b.dx + (a.y - b.y) * b.dy) / d;
    if (a.sinal !== b.sinal || miraA < 0.93 || miraB < 0.93 || semelhanca(a.perfil, b.perfil) < 0.7) continue;
    pares.push({ de: a, para: b, erro: 2 - miraA - miraB + 0.15 * Math.abs(Math.log(a.forca / b.forca)) });
  }
  const usadas = new Set();
  return pares.sort((a, b) => a.erro - b.erro).filter(({ de, para }) => {
    if (usadas.has(de) || usadas.has(para)) return false;
    usadas.add(de).add(para);
    return true;
  });
}

/** Põe as linhas de volta, numa curva macia de uma ponta à outra. */
export function redesenhar(frestas, dados, marcado, L, A) {
  for (const { de, para } of frestas) {
    const d = Math.hypot(para.x - de.x, para.y - de.y), n = Math.ceil(d * 2);
    const feito = new Map(); // ponto da foto → o quanto está perto da linha, para não somar duas vezes
    for (let k = 0; k <= n; k++) {
      const t = k / n, h1 = t * t * (3 - 2 * t), h2 = t * (1 - t) ** 2 * d, h3 = t * t * (1 - t) * d;
      const x = de.x + (para.x - de.x) * h1 + de.dx * h2 + para.dx * h3;
      const y = de.y + (para.y - de.y) * h1 + de.dy * h2 + para.dy * h3;
      const q = 6 * t * (1 - t), r = (1 - t) * (1 - 3 * t) * d, w = t * (2 - 3 * t) * d;
      let tx = (para.x - de.x) * q + de.dx * r + para.dx * w, ty = (para.y - de.y) * q + de.dy * r + para.dy * w;
      const tamanho = Math.hypot(tx, ty) || 1;
      tx /= tamanho; ty /= tamanho;
      for (let v = Math.floor(y - LADO); v <= y + LADO + 1; v++) for (let u = Math.floor(x - LADO); u <= x + LADO + 1; u++) {
        if (u < 0 || v < 0 || u >= L || v >= A || !marcado[v * L + u]) continue;
        const aoLongo = Math.abs((u - x) * tx + (v - y) * ty), s = -(u - x) * ty + (v - y) * tx, i = v * L + u;
        if (Math.abs(s) > LADO || aoLongo > (feito.get(i)?.aoLongo ?? 1)) continue;
        feito.set(i, { aoLongo, s, t });
      }
    }
    for (const [i, { s, t }] of feito) {
      const a = Math.min(2 * LADO - 1, Math.floor(s + LADO)), f = s + LADO - a;
      for (let c = 0; c < 3; c++) {
        const valor = (ponta, lado) => { // o perfil da outra ponta foi medido no sentido contrário
          const k = lado > 0 ? a : 2 * LADO - a, m = lado > 0 ? a + 1 : 2 * LADO - a - 1;
          return ponta.perfil[k * 3 + c] * (1 - f) + ponta.perfil[m * 3 + c] * f;
        };
        dados[i * 4 + c] += valor(de, 1) * (1 - t) + valor(para, -1) * t;
      }
    }
  }
}
