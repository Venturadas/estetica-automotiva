/* ==========================================================================
   OCUPANTE — senta uma pessoa no banco e faz ela olhar para quem está vendo o carro.
   É ela que mostra o quanto cada película esconde. São dois: a motorista, com as mãos no
   volante, e o passageiro no banco de trás, onde a película pode ser mais escura.

   Os modelos (Microsoft Rocketbox) vêm em pé, de braços abertos. Em vez de guardar uma pose pronta, cada osso é
   apontado para onde deve ir: assim a mesma pessoa serve nos dois carros.
   ========================================================================== */
import { Quaternion, Vector3 } from "../../vendor/three/three.js";

const ATE = new Vector3(), A = new Vector3(), B = new Vector3(), Q = new Quaternion(), P = new Quaternion();
const mundo = (osso) => osso.getWorldPosition(new Vector3());

/* Gira o osso até que a ponta dele (o osso filho) fique na direção pedida */
function apontar(osso, ponta, direcao) {
  osso.updateWorldMatrix(true, true);
  A.copy(mundo(ponta)).sub(mundo(osso)).normalize();
  Q.setFromUnitVectors(A, B.copy(direcao).normalize());
  Q.multiply(osso.getWorldQuaternion(P));
  osso.quaternion.copy(osso.parent.getWorldQuaternion(P).invert().multiply(Q));
  osso.updateWorldMatrix(false, true);
}

/* Braço: acha onde fica o cotovelo para a mão chegar exatamente no alvo */
function alcancar(ombro, cotovelo, mao, alvo, paraOnde) {
  ombro.updateWorldMatrix(true, true);
  const o = mundo(ombro), a = o.distanceTo(mundo(cotovelo)), b = mundo(cotovelo).distanceTo(mundo(mao));
  const reta = alvo.clone().sub(o), d = Math.min(reta.length(), (a + b) * 0.995);
  reta.normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const lado = paraOnde.clone().addScaledVector(reta, -paraOnde.dot(reta)).normalize();
  const dobra = o.clone().addScaledVector(reta, x).addScaledVector(lado, h);
  apontar(ombro, cotovelo, dobra.clone().sub(o));
  apontar(cotovelo, mao, alvo.clone().sub(mundo(cotovelo)));
}

export function criarOcupante(modelo) {
  const ossos = {};
  modelo.traverse((o) => {
    if (o.isBone) ossos[o.name] = o;
    if (o.isMesh) {
      o.frustumCulled = false;
      o.material.roughness = 0.75;
      // Fios de cabelo soltos: ou aparece ou não. Meio transparente brigaria com o vidro na frente
      if (o.material.transparent) Object.assign(o.material, { transparent: false, depthWrite: true, alphaTest: 0.5 });
    }
  });
  const inicial = new Map(Object.values(ossos).map((o) => [o, [o.quaternion.clone(), o.scale.clone()]]));
  let repouso = null, olhar = { x: 0, y: 0 };

  return {
    objeto: modelo,
    /* quadril: onde senta; volante: centro do volante (sem ele, as mãos vão nos joelhos).
       Tudo em metros, no carro. */
    sentar({ quadril, volante, tamanho }) {
      for (const [osso, [giro, escala]] of inicial) { osso.quaternion.copy(giro); osso.scale.copy(escala); }
      modelo.scale.setScalar(tamanho);
      modelo.position.set(0, 0, 0);
      modelo.updateWorldMatrix(true, true);
      const raiz = modelo.parent ? modelo.parent.getWorldPosition(new Vector3()) : new Vector3();

      const v = (x, y, z) => new Vector3(x, y, z);
      apontar(ossos.Spine, ossos.Spine1, v(0, 1, -0.30));
      apontar(ossos.Spine1, ossos.Spine2, v(0, 1, -0.22));
      apontar(ossos.Neck, ossos.Head, v(0, 1, 0.16));
      const levarAte = quadril.clone().sub(mundo(ossos.Hips).sub(raiz)); // mede antes de mover
      modelo.position.copy(levarAte);
      modelo.updateWorldMatrix(true, true);

      for (const [lado, s] of [["Left", 1], ["Right", -1]]) {
        apontar(ossos[`${lado}UpLeg`], ossos[`${lado}Leg`], v(s * 0.16, 0.16, 1));
        apontar(ossos[`${lado}Leg`], ossos[`${lado}Foot`], v(0, -0.80, 0.62));
        apontar(ossos[`${lado}Foot`], ossos[`${lado}ToeBase`], v(0, -0.2, 1));
        const pega = volante
          ? raiz.clone().add(volante).add(v(s * 0.172, 0.055, -0.035))
          : mundo(ossos[`${lado}Leg`]).add(v(0, 0.09, -0.06));
        alcancar(ossos[`${lado}Arm`], ossos[`${lado}ForeArm`], ossos[`${lado}Hand`], pega, v(s * 0.7, -1, 0));
        apontar(ossos[`${lado}Hand`], ossos[`${lado}HandMiddle1`], volante ? v(-s * 0.25, 0.35, 0.9) : v(0, -0.3, 0.9));
        if (!volante) continue; // só quem dirige fecha os dedos
        for (const dedo of ["Index", "Middle", "Ring", "Pinky"]) for (const n of [2, 3]) {
          const osso = ossos[`${lado}Hand${dedo}${n}`], ponta = ossos[`${lado}Hand${dedo}${n + 1}`];
          if (osso && ponta) apontar(osso, ponta, n === 2 ? v(-s * 0.3, -0.7, 0.5) : v(-s * 0.2, -0.5, -0.8));
        }
      }
      repouso = ossos.Head.quaternion.clone();
    },
    /* Vira o rosto para a câmera, até onde um pescoço vira */
    olhar(camera, segundos) {
      if (!repouso) return;
      ATE.copy(camera.position).sub(mundo(ossos.Head));
      const alvoY = Math.max(-1.1, Math.min(1.1, Math.atan2(ATE.x, ATE.z)));
      const alvoX = Math.max(-0.25, Math.min(0.25, -Math.atan2(ATE.y, Math.hypot(ATE.x, ATE.z))));
      const passo = 1 - Math.exp(-segundos * 4);
      olhar.y += (alvoY - olhar.y) * passo;
      olhar.x += (alvoX - olhar.x) * passo;
      Q.setFromAxisAngle(A.set(0, 1, 0), olhar.y).multiply(P.setFromAxisAngle(B.set(1, 0, 0), olhar.x));
      const pai = ossos.Head.parent.getWorldQuaternion(new Quaternion());
      ossos.Head.quaternion.copy(pai.clone().invert().multiply(Q).multiply(pai).multiply(repouso));
    },
  };
}
