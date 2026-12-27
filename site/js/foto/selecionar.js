/* A SELEÇÃO: descobre que parte da foto é a mesma peça do carro.
   Um toque sai do ponto tocado e se espalha até encontrar uma borda (fresta, vidro, roda).
   O pincel usa a mesma conta, só que preso a um círculo: por isso não borra para fora. */

/** Prepara a foto: metade do tamanho e um pouco borrada, para o brilho e o ruído não atrapalharem.
    Cada ponto vira luz + duas medidas de cor. */
export function prepararMapa(dados, L, A) {
  const l = L >> 1, a = A >> 1, cru = new Float32Array(l * a * 3), cor = new Float32Array(l * a * 3);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
    let r = 0, g = 0, b = 0;
    for (const i of [(2 * y * L + 2 * x) * 4, (2 * y * L + 2 * x + 1) * 4, ((2 * y + 1) * L + 2 * x) * 4, ((2 * y + 1) * L + 2 * x + 1) * 4]) { r += dados[i]; g += dados[i + 1]; b += dados[i + 2]; }
    const j = (y * l + x) * 3;
    cru[j] = (0.3 * r + 0.59 * g + 0.11 * b) / 4; // luz
    cru[j + 1] = (r - g) / 4;
    cru[j + 2] = (g - b) / 4;
  }
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) for (let c = 0; c < 3; c++) {
    let soma = 0, n = 0;
    for (let v = Math.max(0, y - 1); v <= Math.min(a - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(l - 1, x + 1); u++) { soma += cru[(v * l + u) * 3 + c]; n++; }
    cor[(y * l + x) * 3 + c] = soma / n;
  }
  return { cor, L: l, A: a, foto: { L, A } };
}

/** Espalha a partir de (x, y), em pontos da foto. raio: limite do pincel, ou Infinity no toque.
    limite: quanta diferença aceita somar no caminho. Devolve os pontos do mapa alcançados. */
export function espalhar({ cor, L, A }, x, y, raio, limite) {
  const cx = Math.min(L - 1, x >> 1), cy = Math.min(A - 1, y >> 1), r = raio / 2, inicio = cy * L + cx;
  // A cor de partida é a média em volta do toque, para um reflexo pequeno não enganar
  const alvo = [0, 0, 0];
  let n = 0;
  for (let v = Math.max(0, cy - 2); v <= Math.min(A - 1, cy + 2); v++) for (let u = Math.max(0, cx - 2); u <= Math.min(L - 1, cx + 2); u++, n++) for (let c = 0; c < 3; c++) alvo[c] += cor[(v * L + u) * 3 + c];
  for (let c = 0; c < 3; c++) alvo[c] /= n;

  // Filas por custo: sempre anda primeiro pelo caminho mais liso
  const custo = new Map([[inicio, 0]]), filas = Array.from({ length: limite + 1 }, () => []), prontos = [];
  filas[0].push(inicio);
  const feito = new Uint8Array(L * A);
  for (let k = 0; k <= limite; k++) for (let i; (i = filas[k].pop()) !== undefined;) {
    if (feito[i]) continue;
    feito[i] = 1;
    prontos.push(i);
    const px = i % L, py = i / L | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = px + dx, v = py + dy, j = v * L + u;
      if (u < 0 || v < 0 || u >= L || v >= A || feito[j] || (u - cx) ** 2 + (v - cy) ** 2 > r * r) continue;
      const degrau = Math.abs(cor[j * 3] - cor[i * 3]) + 2 * Math.abs(cor[j * 3 + 1] - cor[i * 3 + 1]) + 2 * Math.abs(cor[j * 3 + 2] - cor[i * 3 + 2]);
      const luz = Math.abs(Math.log((cor[j * 3] + 12) / (alvo[0] + 12))), tom = Math.abs(cor[j * 3 + 1] - alvo[1]) + Math.abs(cor[j * 3 + 2] - alvo[2]);
      // Degrau pequeno é curva da lataria; um pouco de sombra e brilho passa, outra cor não
      const passo = Math.max(0, degrau - 2.5) * 2 + Math.max(0, luz - 0.35) * 6 + Math.max(0, tom - 18) * 0.5;
      const total = Math.ceil(k + passo);
      if (total <= limite && total < (custo.get(j) ?? Infinity)) { custo.set(j, total); filas[total].push(j); }
    }
  }
  return prontos;
}

/** Junta à peça os buraquinhos cercados por ela: reflexo, risco, emblema. */
export function taparBuracos({ L, A }, pontos) {
  const dentro = new Uint8Array(L * A), visto = new Uint8Array(L * A), limite = L * A * 0.002;
  for (const i of pontos) dentro[i] = 1;
  for (const comeco of pontos) for (const vizinho of [comeco + 1, comeco + L]) {
    if (vizinho >= L * A || dentro[vizinho] || visto[vizinho]) continue;
    const buraco = [vizinho];
    visto[vizinho] = 1;
    let aberto = false;
    for (let n = 0; n < buraco.length; n++) {
      const x = buraco[n] % L, y = buraco[n] / L | 0;
      if (x === 0 || y === 0 || x === L - 1 || y === A - 1) { aberto = true; continue; }
      for (const j of [buraco[n] - 1, buraco[n] + 1, buraco[n] - L, buraco[n] + L]) if (!dentro[j] && !visto[j]) { visto[j] = 1; buraco.push(j); }
    }
    if (!aberto && buraco.length < limite) pontos.push(...buraco);
  }
  return pontos;
}

/** Marca (ou apaga) na máscara da foto os pontos alcançados. valor: 255 pinta, 0 apaga. */
export function marcarPontos(mascara, { L, foto }, pontos, valor) {
  for (const i of pontos) {
    const x = (i % L) * 2, y = (i / L | 0) * 2;
    for (let v = y; v < Math.min(foto.A, y + 2); v++) for (let u = x; u < Math.min(foto.L, x + 2); u++) mascara[v * foto.L + u] = valor;
  }
}
