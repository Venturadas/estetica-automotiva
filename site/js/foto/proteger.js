/* O dedo é grosso e passa por cima do pneu, do vidro ou da caixa de roda. Isto tira da área
   marcada o que claramente é outra peça, para o conserto mexer só na lataria.

   Outra peça = cor bem diferente da chapa em volta E que continua para fora da marca. O risco e
   o amassado também são diferentes, mas ficam inteiros dentro dela, por isso não são protegidos.

   Devolve onde estão essas peças: o conserto também não pode copiar delas. */
export function protegerPecas(dados, marcado, L, A) {
  const luz = (i) => 0.3 * dados[i * 4] + 0.59 * dados[i * 4 + 1] + 0.11 * dados[i * 4 + 2];

  // A cor da chapa: o valor do meio numa faixa logo depois da marca
  const faixa = [];
  for (let y = 0; y < A; y += 2) for (let x = 0; x < L; x += 2) {
    if (marcado[y * L + x]) continue;
    const perto = [[12, 0], [-12, 0], [0, 12], [0, -12]].some(([u, v]) => x + u >= 0 && x + u < L && y + v >= 0 && y + v < A && marcado[(y + v) * L + x + u]);
    if (perto) faixa.push(y * L + x);
  }
  const pecas = new Uint8Array(L * A);
  if (!faixa.length) return pecas;
  const meio = (medida) => faixa.map(medida).sort((a, b) => a - b)[faixa.length >> 1];
  const chapa = { luz: meio(luz), rg: meio((i) => dados[i * 4] - dados[i * 4 + 1]), gb: meio((i) => dados[i * 4 + 1] - dados[i * 4 + 2]) };

  // 0 = chapa, 1 = mais claro ou de outra cor, 2 = mais escuro
  const outra = new Uint8Array(L * A);
  for (let i = 0; i < L * A; i++) {
    const tom = Math.abs(dados[i * 4] - dados[i * 4 + 1] - chapa.rg) + Math.abs(dados[i * 4 + 1] - dados[i * 4 + 2] - chapa.gb);
    const claridade = Math.log((luz(i) + 12) / (chapa.luz + 12));
    outra[i] = claridade < -0.6 ? 2 : claridade > 0.6 || tom > 45 ? 1 : 0;
  }
  // Só conta o que é largo: fresta e risco são finos e somem neste aperto de 7 x 7
  const larga = new Uint8Array(L * A);
  for (let y = 3; y < A - 3; y++) for (let x = 3; x < L - 3; x++) {
    let tudo = outra[y * L + x];
    for (let v = -3; v <= 3 && tudo; v++) for (let u = -3; u <= 3; u++) if (outra[(y + v) * L + x + u] !== tudo) { tudo = 0; break; }
    larga[y * L + x] = tudo;
  }

  // Junta por pedaços. Pedaço com bastante área fora da marca é peça; o resto é dano
  const visto = new Uint8Array(L * A);
  for (let comeco = 0; comeco < L * A; comeco++) {
    if (!larga[comeco] || visto[comeco]) continue;
    const pedaco = [comeco];
    visto[comeco] = 1;
    let fora = 0;
    for (let n = 0; n < pedaco.length; n++) {
      const i = pedaco[n];
      if (!marcado[i]) fora++;
      for (const j of [i - 1, i + 1, i - L, i + L]) if (larga[j] === larga[comeco] && !visto[j]) { visto[j] = 1; pedaco.push(j); }
    }
    if (fora < 150) continue;
    for (const i of pedaco) for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) pecas[i + v * L + u] = 1; // devolve o que o aperto tirou
  }

  // Se quase tudo o que a pessoa marcou seria protegido, ela quis mesmo mexer ali: obedece
  let area = 0, protegida = 0;
  for (let i = 0; i < L * A; i++) if (marcado[i]) { area++; protegida += pecas[i]; }
  if (protegida > area * 0.6) return pecas.fill(0);
  for (let i = 0; i < L * A; i++) if (pecas[i]) marcado[i] = 0;
  return pecas;
}
