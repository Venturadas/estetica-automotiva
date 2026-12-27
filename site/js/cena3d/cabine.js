/* ==========================================================================
   CABINE — a sala em volta do carro: paredes, luzes, piso de epóxi e letreiro.

   Carro brilhante é um espelho: o que se vê na lataria é a sala. Por isso existe uma
   segunda sala, só de luzes, que é "fotografada" para todos os lados e vira o reflexo
   (PMREM). Uma foto com a cabine acesa e outra apagada.
   ========================================================================== */
import {
  BackSide, BoxGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry,
  SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector4,
} from "../../vendor/three/three.js";

/* ---------- A sala que só aparece no reflexo ---------- */

function fotografarSala(gerador, noite) {
  const sala = new Scene();
  const caixa = (cor, forca, [l, a, p], [x, y, z]) => {
    const m = new Mesh(new BoxGeometry(l, a, p), new MeshBasicMaterial({ color: new Color(cor).multiplyScalar(forca) }));
    m.position.set(x, y, z);
    sala.add(m);
    return m;
  };
  const paredes = caixa(noite ? "#1a2050" : "#8e97a6", noite ? 1.1 : 0.62, [16, 7, 18], [0, 3, 0]);
  paredes.material.side = BackSide;
  caixa(noite ? "#12162e" : "#b9bfc8", noite ? 0.9 : 0.55, [16, 0.1, 18], [0, -0.45, 0]);
  if (noite) {
    // Poucas luzes e bem marcadas: contorno azul por cima, vermelho atrás, amarelo na lateral
    for (const x of [-2.6, 0, 2.6]) caixa("#b9caff", 13, [0.32, 0.05, 13], [x, 5.4, 0]);
    caixa("#ff2a30", 13, [9, 1.0, 0.05], [0, 2.6, -8.7]);
    caixa("#ffc55a", 8, [0.05, 0.30, 14], [7.8, 1.5, 0]);
    caixa("#dfe6ff", 5, [0.05, 1.5, 7], [7.8, 3.6, 3]);
    caixa("#5f7dff", 9, [0.05, 0.40, 14], [-7.8, 1.6, 0]);
    caixa("#dfe6ff", 6, [5, 1.4, 0.05], [2, 3.2, 8.7]);
  } else {
    // Réguas compridas no teto: são elas que desenham os fios de luz no capô e na lateral
    for (const x of [-3.6, -1.2, 1.2, 3.6]) caixa("#ffffff", 15, [0.42, 0.05, 13], [x, 5.6, 0]);
    for (const s of [-1, 1]) {
      caixa("#ffffff", 5.5, [0.05, 0.5, 14], [s * 7.8, 3.4, 0]);
      caixa("#f3f7ff", 3.2, [0.05, 0.22, 14], [s * 7.8, 1.5, 0]);
      for (const x of [-4.5, 0, 4.5]) caixa("#ffffff", 4, [1.6, 3.4, 0.05], [x, 2.6, s * 8.8]);
    }
  }
  const foto = gerador.fromScene(sala, 0.012, 0.1, 60).texture;
  sala.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return foto;
}

/* ---------- Letreiro na parede do fundo ---------- */

function criarLetreiro() {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  tela.width = 2048; tela.height = 512;
  // Placa azul-marinho com letra branca, como a da fachada
  c.fillStyle = "#14162b"; c.beginPath(); c.roundRect(0, 0, 2048, 512, 26); c.fill();
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#fff"; c.lineWidth = 15;
  // A silhueta da placa da oficina, num traço só
  c.beginPath();
  c.moveTo(330, 236);
  c.bezierCurveTo(480, 160, 640, 165, 800, 158);
  c.bezierCurveTo(960, 60, 1130, 40, 1290, 78);
  c.bezierCurveTo(1400, 105, 1470, 140, 1530, 158);
  c.bezierCurveTo(1620, 166, 1680, 190, 1706, 226);
  c.stroke();
  c.font = '800 200px "Saira", sans-serif';
  if ("fontStretch" in c) c.fontStretch = "expanded";
  c.textBaseline = "alphabetic";
  const a = c.measureText("EXPRESSO ").width, total = a + c.measureText("CAR").width;
  const k = Math.min(1, 1840 / total), x = 1024 - (total * k) / 2;
  c.save(); c.translate(x, 420); c.scale(k, 1);
  c.fillStyle = "#fff"; c.fillText("EXPRESSO", 0, 0);
  c.fillStyle = "#ff2f38"; c.fillText("CAR", a, 0);
  c.restore();
  const t = new CanvasTexture(tela);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(6.4, 1.6), new MeshBasicMaterial({ map: t, transparent: true }));
  m.position.set(0, 2.75, -8.4);
  return m;
}

/* ---------- Paredes e piso ---------- */

const PAREDE = {
  vertexShader: /* glsl */`varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    varying vec3 vP;
    uniform float uNoite;
    void main() {
      float alto = normalize(vP).y;
      vec3 dia = mix(vec3(0.42, 0.465, 0.53), vec3(0.62, 0.66, 0.72), smoothstep(-0.02, 0.12, alto));
      dia = mix(dia, vec3(0.30, 0.34, 0.41), smoothstep(0.12, 0.60, alto));
      vec3 noite = mix(vec3(0.012, 0.014, 0.034), vec3(0.030, 0.034, 0.085), smoothstep(-0.02, 0.12, alto));
      noite = mix(noite, vec3(0.006, 0.007, 0.018), smoothstep(0.15, 0.6, alto));
      gl_FragColor = vec4(mix(dia, noite, uNoite), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const PISO = {
  vertexShader: /* glsl */`
    varying vec3 vP; varying vec4 vEspelho; uniform mat4 uMatrizEspelho;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.0);
      vP = p.xyz; vEspelho = uMatrizEspelho * p;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vP; varying vec4 vEspelho;
    uniform sampler2D uReflexo; uniform float uTemReflexo, uNoite, uAltura, uFarol, uFreio;
    uniform vec4 uCarro;      // meio comprimento, meia largura, centro z, bitola
    uniform vec2 uEixos;      // z das rodas da frente e de trás

    float caixa(vec2 p, vec2 m, float r) { vec2 d = abs(p) - m + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }

    void main() {
      vec2 p = vP.xz, c = p - vec2(0.0, uCarro.z);
      float longe = length(c);
      vec3 cor = mix(vec3(0.42, 0.465, 0.53), vec3(0.012, 0.014, 0.034), uNoite);
      float poca = exp(-longe * longe * 0.030); // a luz cai mais em volta do carro
      cor = mix(cor, mix(vec3(0.80, 0.825, 0.86), vec3(0.045, 0.050, 0.095), uNoite), poca);

      // Faixa amarela pintada no piso, com cantos abertos, como uma vaga de oficina
      float linha = abs(caixa(c, vec2(1.75, uCarro.x + 0.62), 0.05)) - 0.035;
      float canto = step(1.05, abs(c.x)) * step(uCarro.x - 0.35, abs(c.y));
      float aa = fwidth(linha) + 0.001;
      float tinta = (1.0 - smoothstep(0.0, aa, linha)) * canto;
      cor = mix(cor, mix(vec3(0.93, 0.62, 0.07), vec3(0.30, 0.19, 0.02), uNoite), tinta * 0.92);

      // Sombra: não precisa de luz de verdade, a forma do carro já diz onde ela cai
      float d = caixa(c, uCarro.yx * vec2(0.93, 0.97), 0.35);
      float perto = 1.0 - uAltura; // carro baixo, sombra mais fechada
      float sombra = 0.62 * (1.0 - smoothstep(-0.55, 0.42, d)) + 0.30 * (1.0 - smoothstep(-0.75, 0.0, d)) + 0.10 * perto * (1.0 - smoothstep(-0.2, 0.1, d));
      for (int i = 0; i < 4; i++) {
        vec2 roda = vec2(i < 2 ? uCarro.w : -uCarro.w, (i == 0 || i == 2) ? uEixos.x : uEixos.y);
        sombra = max(sombra, 0.97 * (1.0 - smoothstep(0.0, 0.16, caixa(p - roda, vec2(0.10, 0.10), 0.05))));
      }
      cor *= 1.0 - min(sombra, 0.97);

      // Reflexo do carro no epóxi, borrado conforme se afasta
      if (uTemReflexo > 0.5) {
        vec2 uv = vEspelho.xy / vEspelho.w;
        vec4 r = vec4(0.0);
        for (int i = 0; i < 9; i++) {
          float a = float(i) * 2.4, k = sqrt(float(i) / 9.0) * 0.011;
          r += texture2D(uReflexo, uv + vec2(cos(a) * 0.6, sin(a)) * k);
        }
        r /= 9.0;
        float rasante = pow(1.0 - abs(normalize(cameraPosition - vP).y), 2.0);
        cor = mix(cor, r.rgb / max(r.a, 0.001), r.a * mix(0.16, 0.46, rasante) * mix(1.0, 1.15, uNoite));
      }

      // Faróis e lanternas acesos clareiam o chão na frente e atrás
      float frente = uCarro.z + uCarro.x, tras = uCarro.z - uCarro.x;
      for (int i = 0; i < 2; i++) {
        float x = i == 0 ? 0.62 : -0.62, z = p.y - frente;
        float facho = exp(-pow((p.x - x) / (0.30 + max(z, 0.0) * 0.34), 2.0)) * smoothstep(-0.05, 0.9, z) * exp(-max(z, 0.0) * 0.42);
        cor += vec3(0.85, 0.92, 1.0) * facho * 0.55 * uFarol;
      }
      float zt = tras - p.y;
      cor += vec3(1.0, 0.05, 0.03) * exp(-pow(p.x / 1.0, 2.0)) * smoothstep(-0.1, 0.3, zt) * exp(-max(zt, 0.0) * 1.5) * 0.35 * uFreio;

      cor = mix(cor, mix(vec3(0.42, 0.465, 0.53), vec3(0.012, 0.014, 0.034), uNoite), smoothstep(6.0, 15.0, longe));
      gl_FragColor = vec4(cor, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function criarCabine(renderizador) {
  const gerador = new PMREMGenerator(renderizador);
  const reflexos = { dia: fotografarSala(gerador, false), noite: fotografarSala(gerador, true) };
  gerador.dispose();

  const noite = { value: 0 };
  const parede = new Mesh(new SphereGeometry(30, 32, 24), new ShaderMaterial({ ...PAREDE, uniforms: { uNoite: noite }, side: BackSide, depthWrite: false }));
  parede.renderOrder = -2;

  const uniformes = {
    uNoite: noite, uReflexo: { value: null }, uTemReflexo: { value: 0 }, uMatrizEspelho: { value: null },
    uCarro: { value: new Vector4(2.1, 0.88, -1.27, 0.765) }, uEixos: { value: new Vector2(0, -2.65) },
    uAltura: { value: 1 }, uFarol: { value: 0.25 }, uFreio: { value: 0.2 },
  };
  const piso = new Mesh(new PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new ShaderMaterial({ ...PISO, uniforms: uniformes }));
  piso.renderOrder = -1;

  // Réguas de luz em pé, em volta da sala, como as de uma cabine de pintura. À noite cada
  // lado acende de uma cor. Ficam fora do "grupo" para também aparecerem no reflexo do piso.
  const luminarias = new Group(), brilhos = [];
  const regua = new BoxGeometry(0.16, 3.6, 0.05);
  for (let i = 0; i < 16; i++) {
    const angulo = ((i + 0.5) / 16) * Math.PI * 2;
    if (Math.abs(angulo - Math.PI) < 0.5) continue; // o letreiro fica livre
    const luz = new Mesh(regua, new MeshBasicMaterial());
    luz.position.set(Math.sin(angulo) * 9.5, 2.5, Math.cos(angulo) * 9.5 - 1.3);
    luz.rotation.y = angulo;
    luminarias.add(luz);
    brilhos.push({ cor: luz.material.color, noite: new Color(luz.position.x > 0 ? "#ffb52e" : "#4a6bff").multiplyScalar(1.6) });
  }
  const letreiro = criarLetreiro();
  const grupo = new Group();
  grupo.add(parede, piso, letreiro);

  const acesa = new Color("#ffffff").multiplyScalar(2.2);
  return {
    grupo, luminarias, reflexos, uniformes,
    /* n: 0 = cabine acesa, 1 = apagada */
    anoitecer(n) {
      noite.value = n;
      for (const { cor, noite: apagada } of brilhos) cor.lerpColors(acesa, apagada, n);
      letreiro.material.color.setScalar(0.85 + n * 0.75); // à noite a placa acende
      uniformes.uFarol.value = 0.10 + n * 0.9;
      uniformes.uFreio.value = 0.05 + n * 0.95;
    },
    /* No celular em pé a câmera fica longe, atrás das réguas: some com as que tapariam o carro */
    limparFrente({ position: camera }) {
      for (const luz of luminarias.children) luz.visible = luz.position.x * camera.x + luz.position.z * camera.z < 0 || camera.length() < 7;
    },
    medirCarro({ frente, tras, largura, entreEixos, bitola }) {
      uniformes.uCarro.value.set((frente - tras) / 2, largura, (frente + tras) / 2, bitola);
      uniformes.uEixos.value.set(0, -entreEixos);
    },
  };
}
