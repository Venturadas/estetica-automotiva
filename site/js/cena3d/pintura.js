/* ==========================================================================
   PINTURA — o material da lataria.

   Trocar a cor não é um corte seco: uma faixa de luz corre o carro da frente para
   trás e, por onde ela passa, a tinta nova aparece. Para isso o material guarda DUAS
   pinturas (a velha e a nova) e uma posição, `uFaixa`, que separa uma da outra.

   O three.js já sabe desenhar tinta com verniz (MeshPhysicalMaterial). Aqui só
   encaixamos alguns trechos no programa que roda na placa de vídeo (shader).
   ========================================================================== */
import { Color, MeshPhysicalMaterial, Vector4 } from "../../vendor/three/three.js";

/* metal, aspereza, verniz, brilho dos flocos */
const ACABAMENTOS = {
  metalico: [0.62, 0.36, 1, 1],
  solido: [0, 0.42, 1, 0],
  perolizado: [0.35, 0.34, 1, 0.5],
  fosco: [0.25, 0.58, 0, 0],
};

const DECLARACOES = /* glsl */`
  varying vec3 vNoCarro;
  uniform vec3 uCorVelha, uCorNova;
  uniform vec4 uTintaVelha, uTintaNova;   // metal, aspereza, verniz, flocos
  uniform vec2 uPerola, uDano;            // x = velha, y = nova
  uniform float uFaixa, uLuzDaFaixa;
  uniform vec2 uCabine;                   // onde a cabine começa e termina (z)

  float sorte(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float nuvem(vec3 p) { // manchas suaves, sem repetição visível
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(sorte(i), sorte(i + vec3(1,0,0)), f.x), mix(sorte(i + vec3(0,1,0)), sorte(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(sorte(i + vec3(0,0,1)), sorte(i + vec3(1,0,1)), f.x), mix(sorte(i + vec3(0,1,1)), sorte(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // Um amassado: covinha de raio r. Devolve a inclinação da chapa naquele ponto (y, z)
  vec2 covinha(vec2 p, vec2 centro, float r, float fundo) {
    vec2 d = (p - centro) / r;
    return d * exp(-dot(d, d)) * 2.0 * fundo / r;
  }
  // Um risco: linha fina entre a e b
  float risco(vec2 p, vec2 a, vec2 b, float grossura) {
    vec2 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    p.y += 0.0016 * sin(p.x * 31.0 + a.x * 9.0); // a mão de quem riscou treme um pouco
    float d = length(p - a - ab * t), borda = fwidth(d) + 0.0006;
    return (1.0 - smoothstep(grossura, grossura + borda, d)) * smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.8, t);
  }
`;

export function criarPintura(cor, acabamento, reparo) {
  const uniformes = {
    uCorVelha: { value: new Color(cor) }, uCorNova: { value: new Color(cor) },
    uTintaVelha: { value: new Vector4() }, uTintaNova: { value: new Vector4() },
    uPerola: { value: { x: 0, y: 0 } }, uDano: { value: { x: 0, y: 0 } },
    uFaixa: { value: -10 }, uLuzDaFaixa: { value: 0 }, uCabine: { value: { x: 0, y: 0 } },
  };
  const material = new MeshPhysicalMaterial({ color: "#fff", metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.03 });

  material.onBeforeCompile = (programa) => {
    Object.assign(programa.uniforms, uniformes);
    programa.vertexShader = programa.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vNoCarro;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvNoCarro = (modelMatrix * vec4(position, 1.0)).xyz;");

    programa.fragmentShader = programa.fragmentShader
      .replace("#include <common>", `#include <common>\n${DECLARACOES}`)
      // 1. Qual das duas pinturas vale neste ponto, e a cor dela
      .replace("#include <color_fragment>", /* glsl */`
        float nova = smoothstep(uFaixa - 0.015, uFaixa + 0.015, vNoCarro.z);
        vec4 tinta = mix(uTintaVelha, uTintaNova, nova);
        float dano = mix(uDano.x, uDano.y, nova);
        float perola = mix(uPerola.x, uPerola.y, nova);
        diffuseColor.rgb = mix(uCorVelha, uCorNova, nova);

        // Queimado de sol: o verniz some em manchas no capô e no teto
        float porCima = smoothstep(0.55, 0.9, normalize(cross(dFdx(vNoCarro), dFdy(vNoCarro))).y);
        float queimado = dano * porCima * smoothstep(0.36, 0.58, nuvem(vNoCarro * vec3(3.2, 1.0, 2.6)) * 0.7 + nuvem(vNoCarro * 9.0) * 0.3);
        float fosca = dano * 0.55; // o resto da pintura também perdeu o brilho
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), vec3(0.55), 0.55), queimado * 0.75);

        // Riscos e amassados: só na lateral do motorista
        float lateral = dano * step(0.55, vNoCarro.x);
        float riscado = 0.0;
        riscado = max(riscado, risco(vNoCarro.zy, vec2(-0.50, 0.742), vec2(-1.86, 0.676), 0.0030));
        riscado = max(riscado, risco(vNoCarro.zy, vec2(-0.63, 0.716), vec2(-1.55, 0.690), 0.0014));
        riscado = max(riscado, risco(vNoCarro.zy, vec2(-0.94, 0.742), vec2(-1.74, 0.700), 0.0011));
        riscado = max(riscado, risco(vNoCarro.zy, vec2(-1.18, 0.688), vec2(-2.02, 0.648), 0.0018));
        riscado *= lateral;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.63, 0.65), riscado);

        // Por dentro o teto e as colunas são forrados: é forro onde a chapa olha para o meio da cabine
        vec3 paraDentro = vec3(0.0, 0.95, clamp(vNoCarro.z, uCabine.y + 0.5, uCabine.x - 0.6)) - vNoCarro;
        vec3 chapa = normalize(cross(dFdx(vNoCarro), dFdy(vNoCarro)));
        float forro = step(0.80, vNoCarro.y) * step(vNoCarro.z, uCabine.x) * step(uCabine.y, vNoCarro.z) * step(0.0, dot(chapa, paraDentro));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.165, 0.18), forro);
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(tinta.y + queimado * 0.5 + riscado * 0.4 + fosca * 0.25 + forro, 0.0, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = tinta.x * (1.0 - queimado) * (1.0 - riscado) * (1.0 - forro);")
      // 2. A chapa amassada muda a direção para onde ela reflete a luz
      .replace("#include <normal_fragment_maps>", /* glsl */`#include <normal_fragment_maps>
        vec2 torta = covinha(vNoCarro.zy, vec2(-1.02, 0.70), 0.17, 0.052) + covinha(vNoCarro.zy, vec2(-1.30, 0.60), 0.10, 0.026)
                   + covinha(vNoCarro.zy, vec2(-0.78, 0.60), 0.085, 0.020) + covinha(vNoCarro.zy, vec2(-1.92, 0.68), 0.12, 0.030);
        vec3 tortaNaTela = (viewMatrix * vec4(0.0, torta.y, torta.x, 0.0)).xyz * lateral;
        normal = normalize(normal - tortaNaTela);

        // Flocos de alumínio da tinta metálica: só de perto, senão viram chuvisco
        vec3 grao = vNoCarro * 1100.0;
        float perto = 1.0 - smoothstep(0.35, 1.1, length(fwidth(grao)));
        vec3 celula = floor(grao);
        normal = normalize(normal + (vec3(sorte(celula), sorte(celula + 7.1), sorte(celula + 13.7)) - 0.5) * 0.30 * tinta.w * perto);
      `)
      .replace("#include <clearcoat_normal_fragment_begin>", "#include <clearcoat_normal_fragment_begin>\nclearcoatNormal = normalize(clearcoatNormal - tortaNaTela);")
      .replace("#include <lights_physical_fragment>", /* glsl */`
        // Perolizado: a cor vira conforme o ângulo de quem olha
        float deLado = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.gbr * 0.7 + vec3(0.10, 0.12, 0.22), perola * deLado);
        #include <lights_physical_fragment>
        material.clearcoat = tinta.z * (1.0 - queimado) * (1.0 - riscado) * (1.0 - forro);
        material.clearcoatRoughness = max(material.clearcoatRoughness, fosca * 0.35);
      `)
      // 3. A faixa de luz que "pinta" o carro
      .replace("#include <emissivemap_fragment>", /* glsl */`#include <emissivemap_fragment>
        float naFaixa = exp(-pow((vNoCarro.z - uFaixa) / 0.05, 2.0));
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.5) * naFaixa * uLuzDaFaixa * 3.0;
      `);
  };

  function escrever(lado, alvo) {
    const eixo = lado === "Nova" ? "y" : "x";
    uniformes[`uCor${lado}`].value.set(alvo.cor);
    uniformes[`uTinta${lado}`].value.set(...ACABAMENTOS[alvo.acabamento]);
    uniformes.uPerola.value[eixo] = alvo.acabamento === "perolizado" ? 1 : 0;
    uniformes.uDano.value[eixo] = alvo.reparo === "antes" ? 1 : 0;
  }
  let atual = { cor, acabamento, reparo };
  escrever("Velha", atual);
  escrever("Nova", atual);

  return {
    material,
    medirCabine([frente, tras]) { uniformes.uCabine.value = { x: frente, y: tras }; },
    /* Prepara a tinta nova; quem anima é mover() */
    preparar(alvo) {
      escrever("Velha", atual);
      atual = { ...alvo };
      escrever("Nova", atual);
      uniformes.uFaixa.value = 1.1;
    },
    /* avanco: 0 = nada pintado, 1 = carro inteiro */
    mover(avanco) {
      uniformes.uFaixa.value = 1.0 - avanco * 4.9; // da ponta do para-choque até depois da traseira
      uniformes.uLuzDaFaixa.value = avanco > 0 && avanco < 1 ? 1 : 0;
    },
  };
}
