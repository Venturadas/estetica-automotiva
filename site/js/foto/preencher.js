/* O CONSERTO: apaga a área marcada e a refaz copiando pedacinhos da lataria em volta.

   Não é inteligência artificial e nada sai do celular. A técnica se chama "PatchMatch":
   1. A foto é encolhida várias vezes. Na menor, a área marcada vira uma mancha pequena, fácil de adivinhar.
   2. Para cada ponto da área, procura no resto da foto o quadradinho mais parecido e copia dele.
   3. Volta a crescer a foto, refinando a cada tamanho. Assim vincos e frestas continuam retos.
   4. No fim, acerta a luz para a emenda sumir. */

const R = 3; // o quadradinho comparado tem 7 x 7 pontos

/* Preenche os pontos marcados com uma transição suave entre as bordas.
   canais: quantos números por ponto. Vai refinando do bloco grande ao pequeno. */
function membrana(valores, marcado, L, A, canais) {
  const pontos = [];
  for (let i = 0; i < L * A; i++) if (marcado[i]) pontos.push(i);
  if (!pontos.length) return;
  if (L > 8 && A > 8) {
    // Resolve antes numa versão com metade do tamanho e usa como ponto de partida
    const l = (L + 1) >> 1, a = (A + 1) >> 1;
    const menor = new Float32Array(l * a * canais), peso = new Float32Array(l * a), falta = new Uint8Array(l * a);
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      const i = y * L + x, j = (y >> 1) * l + (x >> 1);
      if (marcado[i]) continue;
      peso[j]++;
      for (let c = 0; c < canais; c++) menor[j * canais + c] += valores[i * canais + c];
    }
    for (let j = 0; j < l * a; j++) {
      if (!peso[j]) { falta[j] = 1; continue; }
      for (let c = 0; c < canais; c++) menor[j * canais + c] /= peso[j];
    }
    membrana(menor, falta, l, a, canais);
    for (const i of pontos) {
      const j = ((i / L | 0) >> 1) * l + ((i % L) >> 1);
      for (let c = 0; c < canais; c++) valores[i * canais + c] = menor[j * canais + c];
    }
  }
  // Cada ponto vira a média dos vizinhos, algumas vezes
  for (let vez = 0; vez < 24; vez++) for (const i of pontos) {
    const x = i % L, y = i / L | 0;
    for (let c = 0; c < canais; c++) {
      let soma = 0, n = 0;
      if (x > 0) { soma += valores[(i - 1) * canais + c]; n++; }
      if (x < L - 1) { soma += valores[(i + 1) * canais + c]; n++; }
      if (y > 0) { soma += valores[(i - L) * canais + c]; n++; }
      if (y < A - 1) { soma += valores[(i + L) * canais + c]; n++; }
      valores[i * canais + c] = soma / n;
    }
  }
}

/* Metade do tamanho. Ponto marcado não entra na conta, para o amassado não "vazar" */
function encolher({ cor, marcado, pecas, L, A }) {
  const l = L >> 1, a = A >> 1, menor = { cor: new Float32Array(l * a * 3), marcado: new Uint8Array(l * a), pecas: new Uint8Array(l * a), L: l, A: a };
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
    const j = y * l + x;
    let n = 0;
    for (const i of [2 * y * L + 2 * x, 2 * y * L + 2 * x + 1, (2 * y + 1) * L + 2 * x, (2 * y + 1) * L + 2 * x + 1]) {
      if (pecas[i]) menor.pecas[j] = 1;
      if (marcado[i]) { menor.marcado[j] = 1; continue; }
      n++;
      for (let c = 0; c < 3; c++) menor.cor[j * 3 + c] += cor[i * 3 + c];
    }
    if (n) for (let c = 0; c < 3; c++) menor.cor[j * 3 + c] /= n;
  }
  return menor;
}

/* Um tamanho da foto. mapa: de onde cada ponto copia, vindo do tamanho anterior (ou nada) */
function refinar(nivel, anterior, vezes) {
  const { cor, marcado, pecas, guia, L, A } = nivel;
  // Fonte boa: o quadradinho inteiro cabe na foto e não encosta na área marcada nem em outra peça
  const alvo = new Uint8Array(L * A), fonte = new Uint8Array(L * A).fill(1);
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x;
    if (x < R || y < R || x >= L - R || y >= A - R) fonte[i] = 0;
    if (!marcado[i] && !pecas[i]) continue;
    for (let v = Math.max(0, y - R); v <= Math.min(A - 1, y + R); v++) for (let u = Math.max(0, x - R); u <= Math.min(L - 1, x + R); u++) {
      fonte[v * L + u] = 0;
      if (marcado[i] && u >= R && v >= R && u < L - R && v < A - R) alvo[v * L + u] = 1;
    }
  }
  const alvos = [], fontes = [];
  for (let i = 0; i < L * A; i++) { if (alvo[i]) alvos.push(i); if (fonte[i]) fontes.push(i); }
  if (fontes.length < 30) return null; // não há lataria suficiente em volta para copiar

  const mapa = new Int32Array(L * A).fill(-1), erro = new Float32Array(L * A);

  /* Diferença entre dois quadradinhos; desiste cedo quando já passou do melhor */
  function comparar(p, q, limite) {
    let soma = 0;
    for (let v = -R; v <= R; v++) {
      let a = (p + v * L - R) * 3, b = (q + v * L - R) * 3;
      for (let k = 0; k < (2 * R + 1) * 3; k++, a++, b++) { const d = cor[a] - cor[b]; soma += d * d; }
      if (soma >= limite) return Infinity;
    }
    // Entre dois iguais, prefere o mais perto: a peça vizinha tem a mesma luz
    const dx = p % L - q % L, dy = (p / L | 0) - (q / L | 0);
    // E prefere a cor que a chapa teria ali: sem isto, um vão de ar podia ser copiado para a porta
    let longe = 0;
    for (let c = 0; c < 3; c++) longe += (guia[p * 3 + c] - cor[q * 3 + c]) ** 2;
    return soma + longe * 12 + (dx * dx + dy * dy) * 0.6 * (256 / Math.max(L, A)) ** 2;
  }
  const tentar = (p, q) => {
    if (q < 0 || q >= L * A || !fonte[q]) return;
    const e = comparar(p, q, erro[p]);
    if (e < erro[p]) { erro[p] = e; mapa[p] = q; }
  };

  if (anterior) {
    const { mapa: velho, L: l, A: a } = anterior;
    for (const p of alvos) {
      const x = p % L, y = p / L | 0, j = Math.min(a - 1, y >> 1) * l + Math.min(l - 1, x >> 1), q = velho[j];
      if (q >= 0) mapa[p] = Math.min(A - 1, (q / l | 0) * 2 + (y & 1)) * L + Math.min(L - 1, (q % l) * 2 + (x & 1));
    }
  }

  const soma = new Float32Array(L * A * 3), peso = new Float32Array(L * A);
  for (let vez = 0; vez < vezes; vez++) {
    for (const p of alvos) {
      if (mapa[p] < 0 || !fonte[mapa[p]]) mapa[p] = fontes[Math.random() * fontes.length | 0];
      erro[p] = Infinity;
      erro[p] = comparar(p, mapa[p], Infinity);
    }
    // Procura: o vizinho costuma saber o caminho; depois, chutes cada vez mais perto
    for (let passada = 0; passada < 4; passada++) {
      const ida = passada % 2 === 0, d = ida ? 1 : -1;
      for (let n = 0; n < alvos.length; n++) {
        const p = alvos[ida ? n : alvos.length - 1 - n];
        if (alvo[p - d] && mapa[p - d] >= 0) tentar(p, mapa[p - d] + d);
        if (alvo[p - d * L] && mapa[p - d * L] >= 0) tentar(p, mapa[p - d * L] + d * L);
        for (let raio = Math.max(L, A); raio >= 1; raio /= 2) {
          const x = (mapa[p] % L) + Math.round((Math.random() * 2 - 1) * raio), y = (mapa[p] / L | 0) + Math.round((Math.random() * 2 - 1) * raio);
          if (x >= 0 && y >= 0 && x < L && y < A) tentar(p, y * L + x);
        }
      }
    }
    // Votação: cada ponto é a média do que todos os quadradinhos em volta sugerem
    soma.fill(0); peso.fill(0);
    const suave = alvos.reduce((s, p) => s + erro[p], 0) / alvos.length + 1;
    for (const p of alvos) {
      const forca = Math.exp(-erro[p] / suave) + 1e-4, q = mapa[p];
      for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) {
        const a = p + v * L + u, b = q + v * L + u, w = forca / (1 + u * u + v * v);
        peso[a] += w;
        for (let c = 0; c < 3; c++) soma[a * 3 + c] += cor[b * 3 + c] * w;
      }
    }
    for (let i = 0; i < L * A; i++) if (marcado[i] && peso[i]) for (let c = 0; c < 3; c++) cor[i * 3 + c] = soma[i * 3 + c] / peso[i];
  }

  // Emenda: mede quanto a cópia erra na borda e espalha essa correção para dentro
  const correcao = new Float32Array(L * A * 3), dentro = new Uint8Array(L * A);
  for (let i = 0; i < L * A; i++) {
    if (marcado[i]) { dentro[i] = 1; continue; }
    if (peso[i]) for (let c = 0; c < 3; c++) correcao[i * 3 + c] = cor[i * 3 + c] - soma[i * 3 + c] / peso[i];
  }
  return { mapa, L, A, correcao, dentro };
}

/** Refaz a área marcada. dados: cores RGBA; marcado: 1 onde consertar;
    pecas: 1 onde é pneu, vidro ou outra peça, de onde não se copia. Muda os dados no lugar. */
export function preencher(dados, marcado, pecas, L, A) {
  const base = { cor: new Float32Array(L * A * 3), marcado, pecas, L, A };
  for (let i = 0; i < L * A; i++) for (let c = 0; c < 3; c++) base.cor[i * 3 + c] = dados[i * 4 + c];

  // Na conta, as outras peças somem: ficam da cor da chapa, para o preto do pneu não escurecer a emenda
  membrana(base.cor, marcado.map((m, i) => m | pecas[i]), L, A, 3);

  // Encolhe até a área marcada ficar com poucos pontos de espessura
  const niveis = [base];
  while (Math.min(niveis.at(-1).L, niveis.at(-1).A) > 44 && niveis.length < 6) niveis.push(encolher(niveis.at(-1)));

  let resultado = null;
  for (let n = niveis.length - 1; n >= 0; n--) {
    const nivel = niveis[n];
    nivel.guia = nivel.cor.slice();
    membrana(nivel.guia, nivel.marcado, nivel.L, nivel.A, 3);
    if (!resultado) nivel.cor.set(nivel.guia);
    else { // começa do que o tamanho anterior já descobriu
      const menor = niveis[n + 1];
      for (let i = 0; i < nivel.L * nivel.A; i++) if (nivel.marcado[i]) {
        const j = Math.min(menor.A - 1, (i / nivel.L | 0) >> 1) * menor.L + Math.min(menor.L - 1, (i % nivel.L) >> 1);
        for (let c = 0; c < 3; c++) nivel.cor[i * 3 + c] = menor.cor[j * 3 + c];
      }
    }
    resultado = refinar(nivel, resultado, n ? 6 : 2) ?? resultado;
  }

  if (resultado?.L === L) {
    membrana(resultado.correcao, resultado.dentro, L, A, 3);
    for (let i = 0; i < L * A; i++) if (marcado[i]) for (let c = 0; c < 3; c++) base.cor[i * 3 + c] += resultado.correcao[i * 3 + c];
  }
  for (let i = 0; i < L * A; i++) if (marcado[i]) for (let c = 0; c < 3; c++) dados[i * 4 + c] = base.cor[i * 3 + c];
}
