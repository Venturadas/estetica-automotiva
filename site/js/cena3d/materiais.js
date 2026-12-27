/* ==========================================================================
   MATERIAIS — do que cada peça do carro é feita. O nome é o mesmo que vem no
   arquivo .glb (veja ferramentas/carros/modelar.py).
   ========================================================================== */
import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "../../vendor/three/three.js";

/* PELÍCULA: vidro com insulfilm de verdade filtra a luz, não é "um preto meio
   transparente". A conta de cada ponto é: reflexo + (o que está atrás x luz que passa).
   Por isso o reflexo continua forte no G5 e o motorista vai sumindo aos poucos. */
function criarVidro() {
  const vidro = new MeshPhysicalMaterial({
    color: "#000", roughness: 0.02, metalness: 0, specularIntensity: 1, ior: 1.6,
    transparent: true, premultipliedAlpha: true, depthWrite: false,
  });
  // Sem esta troca, o three.js apagaria o reflexo junto com a transparência
  vidro.onBeforeCompile = (programa) => {
    programa.fragmentShader = programa.fragmentShader.replace("#include <premultiplied_alpha_fragment>", "");
  };
  return vidro;
}

/* 1 = nada na frente; o vidro limpo já segura um pouquinho de luz */
export const opacidadeDaPelicula = (luz) => 1 - Math.pow(luz / 100, 0.92) * 0.94;

export function criarMateriais() {
  const comum = (o) => new MeshStandardMaterial(o);
  const m = {
    preto_brilhante: new MeshPhysicalMaterial({ color: "#060608", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04 }),
    plastico: comum({ color: "#17181b", roughness: 0.62 }),
    vao: comum({ color: "#030304", roughness: 1 }),
    vidro_frente: criarVidro(),
    vidro_tras: criarVidro(),
    farol_vidro: criarVidro(),
    led: comum({ color: "#fff", emissive: "#eaf2ff", emissiveIntensity: 1.6, roughness: 0.4 }),
    projetor: comum({ color: "#cfd8e4", metalness: 0.9, roughness: 0.08, emissive: "#dfeaff", emissiveIntensity: 0 }),
    lanterna: new MeshPhysicalMaterial({ color: "#4a0206", roughness: 0.16, clearcoat: 1, emissive: "#ff1208", emissiveIntensity: 0.06 }),
    lanterna_led: comum({ color: "#3a0000", emissive: "#ff1a0c", emissiveIntensity: 1.4 }),
    metal: comum({ color: "#c3c7cd", metalness: 1, roughness: 0.28 }),
    espelho: comum({ color: "#e8edf2", metalness: 1, roughness: 0.03 }),
    placa: comum({ color: "#eceef0", roughness: 0.5 }),
    interior: comum({ color: "#2a2c31", roughness: 0.75 }),
    banco: comum({ color: "#4a4d55", roughness: 0.8 }),
    volante: comum({ color: "#101114", roughness: 0.5 }),
    tela: comum({ color: "#0a0d14", emissive: "#2f5fb8", emissiveIntensity: 0.5, roughness: 0.2 }),
    roda: comum({ color: "#c9ccd1", metalness: 0.85, roughness: 0.3 }),
    roda_face: comum({ color: "#c9ccd1", metalness: 1, roughness: 0.2 }),
    disco: comum({ color: "#8d9096", metalness: 1, roughness: 0.35 }),
    pinca: comum({ color: "#c8141e", metalness: 0.1, roughness: 0.4 }),
    pneu: comum({ color: "#fff", roughness: 0.86 }),
  };
  m.farol_vidro.opacity = 0.08;
  // Dentro do carro chega menos luz do que fora
  for (const nome of ["interior", "banco", "volante"]) m[nome].userData.luz = 0.55;
  m.vao.userData.luz = 0.25;
  // O vidro reflete menos do que devia, de propósito: aqui o que importa é ver quem está dentro
  for (const nome of ["vidro_frente", "vidro_tras"]) m[nome].userData.luz = 0.5;
  return m;
}

/* Rodas escuras ganham a face um pouco mais clara, para o desenho aparecer */
export function corDaFace(cor) {
  const c = new Color(cor), hsl = {};
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s, Math.min(1, hsl.l + (hsl.l < 0.2 ? 0.05 : 0.08)));
}
