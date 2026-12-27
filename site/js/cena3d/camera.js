/* ==========================================================================
   CÂMERA — gira em volta do carro com o dedo ou o mouse e passeia até cada parte.

   O enquadramento é calculado: a câmera se afasta só o necessário para a parte caber
   na área livre da tela (a que o menu não cobre), em qualquer formato de celular.
   ========================================================================== */
import { PerspectiveCamera, Vector3 } from "../../vendor/three/three.js";

const GRAU = Math.PI / 180;
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/* giro: 0 = de frente, 90 = lado do motorista, 180 = traseira. caixa: o que precisa
   aparecer, em metros (meia largura, meia altura, meio comprimento). */
const VISTAS = {
  carro: { giro: 38, alto: 9, alvo: [0, 0.70, null], caixa: [0.86, 0.68, null] },
  pintura: { giro: 52, alto: 13, alvo: [0, 0.68, null], caixa: [0.86, 0.66, null] },
  insulfilm: { giro: 66, alto: 8, alvo: [0.3, 1.0, -1.15], caixa: [0.55, 0.52, 1.25] },
  rodas: { giro: 58, alto: 4, alvo: [0.70, 0.40, -0.10], caixa: [0.25, 0.42, 0.62] },
  altura: { giro: 80, alto: 3, alvo: [0, 0.66, null], caixa: [0.80, 0.66, null] },
  reparo: { giro: 62, alto: 9, alvo: [0.5, 0.72, -0.95], caixa: [0.35, 0.55, 1.25] },
};

export function criarCamera(tela, areaLivre, { aoMexer }) {
  const camera = new PerspectiveCamera(30, 1, 0.05, 80);
  const agora = { giro: 20 * GRAU, alto: 14 * GRAU, zoom: 1, alvo: new Vector3(0, 0.7, -1.27), caixa: new Vector3(0.9, 0.7, 2.1) };
  const meta = { giro: agora.giro, alto: agora.alto, zoom: 1, alvo: agora.alvo.clone(), caixa: agora.caixa.clone() };
  let carro = { frente: 0.83, tras: -3.37, cabeca: new Vector3() };
  let dentro = 0, metaDentro = 0;               // 0 = fora, 1 = no banco
  const olhar = { giro: 0, alto: 0 }, metaOlhar = { giro: 0, alto: 0 };
  let categoria = "carro", tocou = false, vitrine = 0; // vitrine: quanto já girou sozinho
  const area = { x: 0.5, y: 0.5, l: 1, a: 1 };   // área livre, em frações da tela

  /* ---------- Dedo e mouse ---------- */
  const dedos = new Map();
  let abertura = 0, impulso = 0;
  tela.addEventListener("pointerdown", (e) => {
    tela.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    abertura = 0; impulso = 0;
    tocou = true;
    aoMexer();
  });
  tela.addEventListener("pointermove", (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const dx = e.clientX - antes.x, dy = e.clientY - antes.y;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 1) {
      if (metaDentro) {
        metaOlhar.giro += dx * 0.0045;
        metaOlhar.alto = limitar(metaOlhar.alto + dy * 0.0035, -0.6, 0.6);
      } else {
        impulso = -dx * 0.0062;
        meta.giro += impulso;
        meta.alto = limitar(meta.alto + dy * 0.004, 1 * GRAU, 62 * GRAU);
      }
    } else if (dedos.size === 2) {
      const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (abertura) meta.zoom = limitar(meta.zoom * (abertura / d), 0.45, 1.35);
      abertura = d;
    }
    aoMexer();
  });
  for (const fim of ["pointerup", "pointercancel"]) tela.addEventListener(fim, (e) => {
    dedos.delete(e.pointerId);
    abertura = 0;
    if (!dedos.size && !metaDentro) meta.giro += limitar(impulso * 9, -0.9, 0.9); // o giro continua um pouco
    impulso = 0;
    aoMexer();
  });
  tela.addEventListener("wheel", (e) => {
    e.preventDefault();
    tocou = true;
    meta.zoom = limitar(meta.zoom * Math.exp(e.deltaY * 0.0011), 0.45, 1.35);
    aoMexer();
  }, { passive: false });

  /* ---------- Enquadramento ---------- */

  function medirArea() {
    const t = tela.getBoundingClientRect(), l = (areaLivre ?? tela).getBoundingClientRect();
    if (!t.width || !l.width) return;
    area.l = l.width / t.width; area.a = l.height / t.height;
    area.x = (l.left + l.width / 2 - t.left) / t.width;
    area.y = (l.top + l.height / 2 - t.top) / t.height;
  }

  const direita = new Vector3(), cima = new Vector3(), olho = new Vector3();
  function distancia() {
    // Quanto a caixa ocupa para os lados e para cima, vista deste ângulo
    const { x, y, z } = agora.caixa, g = agora.giro, a = agora.alto;
    const meiaL = Math.abs(x * Math.cos(g)) + Math.abs(z * Math.sin(g));
    const fundo = Math.abs(x * Math.sin(g)) + Math.abs(z * Math.cos(g));
    const meiaA = y * Math.cos(a) + fundo * Math.sin(a);
    const tan = Math.tan(camera.fov * GRAU / 2);
    // "fundo": a ponta de perto parece maior, então conta mais longe
    return Math.max(meiaL / (tan * camera.aspect * area.l * 0.93), meiaA / (tan * area.a * 0.80)) + fundo * 0.80;
  }

  function posicionar() {
    const d = distancia() * agora.zoom;
    olho.set(Math.sin(agora.giro) * Math.cos(agora.alto), Math.sin(agora.alto), Math.cos(agora.giro) * Math.cos(agora.alto));
    camera.fov = 30 + dentro * (camera.aspect < 1 ? 56 : 42); // em pé, o celular precisa de mais ângulo
    camera.position.copy(agora.alvo).addScaledVector(olho, d);
    camera.position.y = Math.max(camera.position.y, 0.12);
    if (dentro > 0) {
      // Do banco do passageiro, olhando para onde a pessoa arrastar
      const banco = direita.copy(carro.cabeca);
      camera.position.lerp(banco, dentro);
      cima.set(Math.sin(olhar.giro) * Math.cos(olhar.alto), Math.sin(olhar.alto), Math.cos(olhar.giro) * Math.cos(olhar.alto)).add(banco);
      camera.lookAt(olho.copy(agora.alvo).lerp(cima, dentro));
    } else camera.lookAt(agora.alvo);
    // Desloca a imagem para o centro da área livre, sem entortar a perspectiva
    const k = 1 - dentro;
    const p = camera.aspect;
    camera.setViewOffset(p, 1, (0.5 - area.x) * k * p, (0.5 - area.y) * k, p, 1);
    camera.updateProjectionMatrix();
  }

  return {
    camera,
    get dentro() { return dentro; },
    medirCarro(c) { carro = c; this.focar(categoria, false); },
    medirArea,
    focar(nova, virar = true) {
      categoria = nova;
      const v = VISTAS[nova] ?? VISTAS.carro, meio = (carro.frente + carro.tras) / 2;
      meta.alvo.set(v.alvo[0], v.alvo[1], v.alvo[2] ?? meio);
      meta.caixa.set(v.caixa[0], v.caixa[1], v.caixa[2] ?? (carro.frente - carro.tras) / 2);
      if (!virar) return;
      // Vai pelo caminho mais curto, sem dar voltas
      const destino = v.giro * GRAU;
      meta.giro = agora.giro + Math.atan2(Math.sin(destino - agora.giro), Math.cos(destino - agora.giro));
      meta.alto = v.alto * GRAU;
      meta.zoom = 1;
    },
    entrar(sim) {
      metaDentro = sim ? 1 : 0;
      // Começa olhando para a motorista, com o vidro da frente e o de trás à vista
      if (sim) { metaOlhar.giro = olhar.giro = 1.82; metaOlhar.alto = olhar.alto = -0.02; }
    },
    /* Devolve true enquanto ainda há movimento */
    passo(segundos, calmo) {
      // Vitrine: no começo dá uma volta devagar. Um toque encerra; depois disso, só a pessoa gira
      const passeando = !tocou && !calmo && !metaDentro && categoria === "carro" && vitrine < Math.PI * 2;
      if (passeando) { vitrine += segundos * 0.16; meta.giro += segundos * 0.16; }
      const k = calmo ? 1 : 1 - Math.exp(-segundos * 5.2), rapido = calmo ? 1 : 1 - Math.exp(-segundos * 11);
      let falta = 0;
      const ir = (o, m, campo, passo) => { const d = m[campo] - o[campo]; falta = Math.max(falta, Math.abs(d)); o[campo] += d * passo; };
      const p = dedos.size ? rapido : k;
      ir(agora, meta, "giro", p); ir(agora, meta, "alto", p); ir(agora, meta, "zoom", rapido);
      for (const e of ["x", "y", "z"]) { ir(agora.alvo, meta.alvo, e, k); ir(agora.caixa, meta.caixa, e, k); }
      ir(olhar, metaOlhar, "giro", rapido); ir(olhar, metaOlhar, "alto", rapido);
      falta = Math.max(falta, Math.abs(metaDentro - dentro));
      dentro += (metaDentro - dentro) * k;
      if (Math.abs(metaDentro - dentro) < 0.002) dentro = metaDentro;
      posicionar();
      return falta > 0.0006 || passeando;
    },
  };
}
