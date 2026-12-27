/* ==========================================================================
   RODAS — monta as quatro rodas: pneu, roda, disco e pinça de freio.

   O diâmetro de fora do pneu nunca muda (é assim que se faz de verdade, para o
   velocímetro continuar certo). Aro maior = roda maior e pneu com perfil mais fino.
   ========================================================================== */
import { CanvasTexture, Group, LatheGeometry, Mesh, SRGBColorSpace, Vector2 } from "../../vendor/three/three.js";
import { corDaFace } from "./materiais.js";

const LARGURA = 0.212;            // do pneu, em metros
const raioDoAro = (aro) => aro * 0.0127 + 0.009; // polegadas de diâmetro para metros de raio

/* Perfil do pneu cortado ao meio, da borda de dentro até a de fora. O torno (Lathe)
   gira esse desenho. Os três sulcos da banda entram no próprio perfil. */
function criarPneu(raioFora, aro) {
  const dentro = raioDoAro(aro) - 0.004, m = LARGURA / 2, lateral = raioFora - dentro;
  const flanco = [[-m * 0.84, 0], [-m * 0.97, lateral * 0.16], [-m * 1.0, lateral * 0.45], [-m * 0.97, lateral * 0.74], [-m * 0.88, lateral * 0.93], [-m * 0.78, lateral * 0.985]];
  const banda = [[-0.62, 0], [-0.40, 0.002]];
  for (const x of [-0.36, 0, 0.36]) banda.push([x - 0.045, 0.002], [x - 0.035, -0.008], [x + 0.035, -0.008], [x + 0.045, 0.002]);
  banda.push([0.62, 0]);
  const pontos = [
    ...flanco.map(([x, r]) => [x, dentro + r]),
    ...banda.map(([x, r]) => [x * m, raioFora - 0.002 + r]),
    ...flanco.toReversed().map(([x, r]) => [-x, dentro + r]),
  ];
  // O comprimento acumulado vira a coordenada da textura: as letras não esticam
  const g = new LatheGeometry(pontos.map(([x, r]) => new Vector2(r, x)), 72);
  const n = pontos.length, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i)); // o torno dá a volta ao contrário: sem isto a letra sai espelhada
    const [x, r] = pontos[i % n];
    // v: 0 a 1 do aro até a banda, só no lado de fora (x positivo)
    uv.setY(i, x > 0 ? Math.min(1, (r - dentro) / lateral) : 0.02);
  }
  g.rotateZ(-Math.PI / 2); // o torno gira em volta de y; a roda, em volta de x
  return g;
}

/* Lateral do pneu: lisa, com letras brancas ou com faixa. */
function texturaDoPneu(tipo) {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  tela.width = 2048; tela.height = 128;
  c.fillStyle = "#141517"; c.fillRect(0, 0, 2048, 128);
  c.fillStyle = "#1c1d20"; c.fillRect(0, 22, 2048, 3); c.fillRect(0, 100, 2048, 3);
  if (tipo === "faixa") { c.fillStyle = "#e9e9e6"; c.fillRect(0, 52, 2048, 26); }
  if (tipo === "letras") {
    c.fillStyle = "#f1f1ee"; c.font = '800 62px "Saira", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
    for (const x of [512, 1536]) c.fillText("EXPRESSO CAR", x, 64, 760);
  }
  const t = new CanvasTexture(tela);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* freio: modelo com o disco e a pinça, iguais em todas as rodas */
export function criarRodas(freio, materiais) {
  const pecas = {};
  const guardar = (modelo) => modelo.traverse((o) => { if (o.isMesh) pecas[o.name] = o; });
  guardar(freio);
  const texturas = {};
  const grupo = new Group();

  /* lado: +1 = motorista. O lado do passageiro é a mesma roda, girada meia volta. */
  const rodas = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([lado, eixo]) => {
    const cubo = new Group(), gira = new Group(), fixo = new Group();
    cubo.add(gira, fixo);
    grupo.add(cubo);
    for (const nome of ["freio_disco", "freio_pinca"]) {
      const malha = pecas[nome].clone();
      malha.material = materiais[nome.replace("freio_", "")];
      (nome === "freio_disco" ? gira : fixo).add(malha);
    }
    const pneu = new Mesh(undefined, materiais.pneu);
    const aro = new Group();
    gira.add(pneu, aro);
    return { cubo, gira, pneu, aro, lado, eixo };
  });

  let medidas, geometria;
  return {
    grupo,
    guardar, // recebe o modelo de uma roda que acabou de baixar
    /* carro: { entreEixos, raio, bitola } */
    montar(carro, { roda, aro, pneu, corRoda }) {
      medidas = carro;
      geometria?.dispose();
      geometria = criarPneu(carro.raio, aro);
      materiais.pneu.map = texturas[pneu] ??= texturaDoPneu(pneu);
      materiais.pneu.needsUpdate = true;
      materiais.roda.color.set(corRoda);
      // "Turbina" é diamantada, como a da Saveiro: face polida e fundo na cor escolhida
      materiais.roda_face.color.copy(roda === "turbina" ? corDaFace("#c9ccd1") : corDaFace(corRoda));
      const escuro = materiais.roda.color.getHSL({}).l < 0.03;
      materiais.roda.metalness = escuro ? 0.3 : 0.85;

      const raio = raioDoAro(aro);
      for (const r of rodas) {
        r.pneu.geometry = geometria;
        r.aro.clear();
        for (const parte of ["corpo", "face", "parafusos"]) {
          const malha = pecas[`${roda}_${parte}`].clone();
          malha.material = materiais[{ corpo: "roda", face: "roda_face", parafusos: "metal" }[parte]];
          r.aro.add(malha);
        }
        // O tambor acompanha a largura do pneu; o desenho cresce com o aro
        r.aro.scale.set(0.2, raio, raio);
        r.aro.position.x = LARGURA / 2 - 0.018 * 1.9;
      }
    },
    /* giro: quanto rodou; esterco: ângulo das rodas da frente; baixo: 0 a 1 (carro no chão) */
    posicionar({ giro = 0, esterco = 0, baixo = 0 }) {
      if (!medidas) return;
      for (const { cubo, gira, lado, eixo } of rodas) {
        cubo.position.set(lado * (medidas.bitola - baixo * 0.03), medidas.raio, -eixo * medidas.entreEixos);
        // Carro rebaixado: a roda deita um pouco para dentro (cambagem)
        cubo.rotation.set(0, (lado < 0 ? Math.PI : 0) + (eixo ? 0 : esterco), lado * baixo * 0.055 * (lado < 0 ? -1 : 1), "YXZ");
        gira.rotation.x = giro * lado;
      }
    },
  };
}
