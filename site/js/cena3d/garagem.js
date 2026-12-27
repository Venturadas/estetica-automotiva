/* ==========================================================================
   GARAGEM 3D — junta tudo: baixa os carros, recebe as escolhas da tela e anima.

   A tela só usa três funções daqui (veja docs/time/escopo.md):
     aplicar(estado)   muda cor, película, rodas...
     focar(categoria)  leva a câmera até a parte
     fotografar()      copia a cena para um <canvas>

   Quem faz o quê: cabine.js (sala e piso), pintura.js (tinta), materiais.js (vidro, plástico),
   rodas.js, ocupante.js, camera.js e acabamento.js (qualidade por aparelho).
   ========================================================================== */
import {
  ACESFilmicToneMapping, Group, Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, WebGLRenderer, HalfFloatType,
} from "../../vendor/three/three.js";
import { Acabamento } from "./acabamento.js";
import { criarCabine } from "./cabine.js";
import { criarCamera } from "./camera.js";
import { criarMateriais, opacidadeDaPelicula } from "./materiais.js";
import { carregarModelo } from "./modelos.js";
import { criarOcupante } from "./ocupante.js";
import { criarPintura } from "./pintura.js";
import { criarRodas } from "./rodas.js";

/* Medidas de cada carro, em metros. As mesmas de ferramentas/carros/modelar.py. */
const ponto = (x, y, z) => new Vector3(x, y, z);
const CARROS = {
  suv: {
    frente: 0.83, tras: -3.37, largura: 0.88, altura: 1.6, entreEixos: 2.65, raio: 0.335, bitola: 0.765,
    cabine: [-0.62, -3.15], cabeca: ponto(-0.36, 1.16, -1.62),
    motorista: { quadril: ponto(0.36, 0.69, -1.52), volante: ponto(0.36, 0.985, -0.98), tamanho: 0.94 },
    passageiro: { quadril: ponto(0.36, 0.65, -2.46), tamanho: 0.88 },
  },
  picape: {
    frente: 0.80, tras: -3.66, largura: 0.865, altura: 1.6, entreEixos: 2.74, raio: 0.325, bitola: 0.75,
    cabine: [-0.55, -2.28], cabeca: ponto(-0.36, 1.16, -1.50),
    motorista: { quadril: ponto(0.36, 0.69, -1.40), volante: ponto(0.36, 0.985, -0.90), tamanho: 0.94 },
    passageiro: { quadril: ponto(0.36, 0.65, -1.86), tamanho: 0.88 },
  },
  hatch: {
    frente: 0.82, tras: -3.19, largura: 0.86, altura: 1.48, entreEixos: 2.55, raio: 0.310, bitola: 0.745,
    cabine: [-0.62, -2.90], cabeca: ponto(-0.36, 1.065, -1.64),
    motorista: { quadril: ponto(0.36, 0.595, -1.54), volante: ponto(0.36, 0.890, -1.00), tamanho: 0.92 },
    passageiro: { quadril: ponto(0.36, 0.555, -2.22), tamanho: 0.84 },
  },
  seda: {
    frente: 0.90, tras: -3.68, largura: 0.88, altura: 1.46, entreEixos: 2.70, raio: 0.322, bitola: 0.765,
    cabine: [-0.70, -3.00], cabeca: ponto(-0.36, 1.055, -1.72),
    motorista: { quadril: ponto(0.36, 0.585, -1.62), volante: ponto(0.36, 0.880, -1.08), tamanho: 0.92 },
    passageiro: { quadril: ponto(0.36, 0.545, -2.44), tamanho: 0.82 },
  },
  popular: {
    frente: 0.70, tras: -2.84, largura: 0.81, altura: 1.52, entreEixos: 2.31, raio: 0.292, bitola: 0.697,
    cabine: [-0.52, -2.55], cabeca: ponto(-0.36, 1.10, -1.46),
    motorista: { quadril: ponto(0.36, 0.63, -1.36), volante: ponto(0.36, 0.925, -0.83), tamanho: 0.92 },
    passageiro: { quadril: ponto(0.36, 0.59, -1.96), tamanho: 0.84 },
  },
};

const DENTRO = new Set(["interior", "banco", "volante", "tela"]);

const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const suave = (t) => t * t * (3 - 2 * t);

export async function criarGaragem(canvas, estadoInicial, areaLivre) {
  const renderizador = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 0.92;
  const acabamento = new Acabamento(renderizador);

  const estado = { ...estadoInicial };
  const materiais = criarMateriais();
  const [modeloFreio, modeloRoda, modeloMotorista, modeloPassageiro] = await Promise.all([
    carregarModelo("freio"), carregarModelo(`roda_${estado.roda}`), carregarModelo("motorista"), carregarModelo("passageiro"), carregarModelo(estado.carro),
    document.fonts?.load('800 60px "Saira"').catch(() => {}), // o letreiro e o pneu usam a fonte do site
  ]);

  const cena = new Scene();
  const cabine = criarCabine(renderizador);
  const pintura = criarPintura(estado.cor, estado.acabamento, estado.reparo);
  const rodas = criarRodas(modeloFreio, materiais);
  rodas.guardar(modeloRoda);
  const motorista = criarOcupante(modeloMotorista);
  const passageiro = criarOcupante(modeloPassageiro);
  const carroceria = new Group(); // desce com a suspensão; as rodas não
  cena.add(cabine.grupo, cabine.luminarias, rodas.grupo, carroceria);

  const visao = criarCamera(canvas, areaLivre, { aoMexer: () => acordar() });
  const { camera } = visao;
  camera.layers.enable(1);

  /* ---------- Animações com começo e fim ---------- */
  const andando = new Map();
  /* Leva um valor de onde está até o destino. Pedir de novo recomeça dali. */
  function animar(nome, duracao, passo, fim) {
    if (calmo.matches) { andando.delete(nome); passo(1); fim?.(); } else andando.set(nome, { t: 0, duracao, passo, fim });
    acordar();
  }
  const vivo = { altura: estado.altura, noite: estado.noite ? 1 : 0, giro: 0, esterco: 0, luz: 1 };
  function levar(campo, destino, duracao, aoMudar) {
    const origem = vivo[campo];
    animar(campo, duracao, (t) => { vivo[campo] = origem + (destino - origem) * suave(t); aoMudar?.(); });
  }

  /* ---------- Aplicar cada escolha ---------- */

  function iluminar() {
    const n = vivo.noite;
    cabine.anoitecer(n);
    const reflexo = n > 0.5 ? cabine.reflexos.noite : cabine.reflexos.dia;
    // Na troca do reflexo a sala está no ponto mais escuro, e o pulo não aparece
    const forca = (n > 0.5 ? 1.15 : 1.0) * (0.25 + 0.75 * Math.abs(n * 2 - 1)) * vivo.luz;
    const todos = [...Object.values(materiais), pintura.material];
    for (const pessoa of [modeloMotorista, modeloPassageiro]) pessoa.traverse((o) => o.isMesh && todos.push(o.material));
    for (const m of todos) {
      if (m.envMap !== reflexo) { m.envMap = reflexo; m.needsUpdate = m.envMap === null; }
      m.envMapIntensity = forca * (m.userData.luz ?? 1);
    }
    renderizador.toneMappingExposure = 0.92 * (0.15 + 0.85 * vivo.luz);
    materiais.led.emissiveIntensity = 1.4 + n * 5;
    materiais.projetor.emissiveIntensity = n * 4;
    materiais.lanterna.emissiveIntensity = 0.06 + n * 0.55;
    materiais.lanterna_led.emissiveIntensity = 1.2 + n * 3;
  }

  function escurecerVidros() {
    materiais.vidro_tras.opacity = opacidadeDaPelicula(estado.pelicula);
    materiais.vidro_frente.opacity = opacidadeDaPelicula(estado.peliculaFrente);
  }

  function apoiar() {
    const baixo = -vivo.altura / 90;
    carroceria.position.y = vivo.altura / 1000;
    rodas.posicionar({ giro: vivo.giro, esterco: vivo.esterco, baixo });
    cabine.uniformes.uAltura.value = 1 - baixo;
  }

  function vestirCarro(modelo) {
    const medidas = CARROS[estado.carro];
    modelo.traverse((o) => {
      if (!o.isMesh) return;
      const nome = o.userData.material ??= o.material.name;
      o.material = nome === "pintura" ? pintura.material : materiais[nome] ?? materiais.plastico;
      // Vidros por último: eles escurecem o que já foi desenhado atrás
      o.renderOrder = nome.includes("vidro") ? 2 : 0;
    });
    carroceria.clear();
    carroceria.add(modelo, modeloMotorista, modeloPassageiro);
    // Camada 1: o que está dentro do carro. O reflexo do piso não desenha, porque nem se vê
    carroceria.traverse((o) => { if (o.isMesh && (o.isSkinnedMesh || DENTRO.has(o.userData.material))) o.layers.set(1); });
    motorista.sentar(medidas.motorista);
    passageiro.sentar(medidas.passageiro);
    pintura.medirCabine(medidas.cabine);
    rodas.montar(medidas, estado);
    cabine.medirCarro(medidas);
    visao.medirCarro(medidas);
    apoiar();
  }

  /* Troca de carro: a luz da cabine cai, o outro carro entra e a luz volta */
  let vez = 0;
  async function trocarCarro() {
    const minha = ++vez;
    const pedido = carregarModelo(estado.carro);
    levar("luz", 0, 260, iluminar);
    const [modelo] = await Promise.all([pedido, carregarModelo(`roda_${estado.roda}`), new Promise((ok) => setTimeout(ok, calmo.matches ? 0 : 280))]);
    if (minha !== vez) return; // a pessoa já escolheu outro
    vestirCarro(modelo);
    levar("luz", 1, 420, iluminar);
  }

  /* Cada roda só baixa quando é escolhida */
  let vezDaRoda = 0;
  async function trocarRoda() {
    const minha = ++vezDaRoda;
    rodas.guardar(await carregarModelo(`roda_${estado.roda}`));
    if (minha !== vezDaRoda) return; // a pessoa já escolheu outra
    rodas.montar(CARROS[estado.carro], estado);
    const de = vivo.giro;
    animar("giro", 900, (t) => { vivo.giro = de + (1 - (1 - t) ** 3) * Math.PI * 1.2; });
  }

  function repintar() {
    pintura.preparar(estado);
    animar("pintura", 1150, (t) => pintura.mover(t));
  }

  function aplicar(mudancas) {
    const mudou = (...campos) => campos.some((c) => c in mudancas && mudancas[c] !== estado[c]);
    const [carro, tinta, vidro, roda, altura, noite, dentro] = [
      mudou("carro"), mudou("cor", "acabamento", "reparo"), mudou("pelicula", "peliculaFrente"),
      mudou("roda", "corRoda", "aro", "pneu"), mudou("altura"), mudou("noite"), mudou("dentro"),
    ];
    Object.assign(estado, mudancas);
    if (tinta) repintar();
    if (vidro) escurecerVidros();
    if (altura) levar("altura", estado.altura, 700);
    if (noite) levar("noite", estado.noite ? 1 : 0, 800, iluminar);
    if (dentro) visao.entrar(estado.dentro);
    acordar();
    return Promise.all([carro && trocarCarro(), roda && trocarRoda()]); // se um arquivo não baixar, a tela fica sabendo
  }

  function focar(categoria) {
    visao.focar(categoria);
    levar("esterco", categoria === "rodas" ? 0.30 : 0, 700);
    acordar();
  }

  /* ---------- Reflexo no piso: a cena vista de cabeça para baixo ---------- */
  const espelho = new PerspectiveCamera();
  const paraImagem = new Matrix4(), virar = new Matrix4().makeScale(1, -1, 1);
  const meio = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let imagem = null;
  cabine.uniformes.uMatrizEspelho.value = paraImagem;

  function desenharReflexo() {
    const lado = visao.dentro > 0.5 ? 0 : acabamento.reflexo;
    cabine.uniformes.uTemReflexo.value = lado ? 1 : 0;
    if (!lado) return;
    if (imagem?.width !== lado) { imagem?.dispose(); imagem = new WebGLRenderTarget(lado, lado, { type: HalfFloatType, samples: 0 }); }
    camera.updateMatrixWorld();
    // Mesma câmera, com o mundo espelhado em y. Espelhar inverte a frente das faces,
    // por isso a projeção também é espelhada: as duas inversões se cancelam.
    espelho.matrixAutoUpdate = false;
    espelho.matrixWorld.copy(virar).multiply(camera.matrixWorld).multiply(virar);
    espelho.matrixWorldInverse.copy(espelho.matrixWorld).invert();
    espelho.matrix.copy(espelho.matrixWorld);
    espelho.matrixWorldAutoUpdate = false;
    espelho.projectionMatrix.copy(camera.projectionMatrix).multiply(virar).premultiply(virar);
    espelho.projectionMatrixInverse.copy(espelho.projectionMatrix).invert();
    paraImagem.copy(meio).multiply(espelho.projectionMatrix).multiply(espelho.matrixWorldInverse);
    cabine.uniformes.uReflexo.value = null;
    cabine.grupo.visible = false;
    const tom = renderizador.toneMapping;
    renderizador.setClearColor(0x000000, 0);
    renderizador.setRenderTarget(imagem);
    renderizador.clear();
    renderizador.render(cena, espelho);
    renderizador.setRenderTarget(null);
    renderizador.toneMapping = tom;
    cabine.grupo.visible = true;
    cabine.uniformes.uReflexo.value = imagem.texture;
  }

  function desenhar() {
    apoiar();
    cabine.limparFrente(camera);
    desenharReflexo();
    renderizador.render(cena, camera);
  }

  /* ---------- Quadros: só desenha quando algo se mexe ---------- */
  let quadro = 0, antes = 0, visivel = true, quietos = 0;

  function rodar(agora) {
    quadro = 0;
    const intervalo = agora - antes;
    antes = agora;
    if (!document.documentElement.classList.contains("trocando")) {
      const segundos = Math.min(Math.max(intervalo, 1), 60) / 1000;
      for (const [nome, a] of andando) {
        a.t = Math.min(1, a.t + segundos * 1000 / a.duracao);
        a.passo(a.t);
        if (a.t === 1) { andando.delete(nome); a.fim?.(); }
      }
      const mexeu = visao.passo(segundos, calmo.matches);
      motorista.olhar(camera, segundos);
      passageiro.olhar(camera, segundos);
      if (acabamento.medir(intervalo)) acabamento.aplicarTamanho(canvas.clientWidth, canvas.clientHeight);
      desenhar();
      quietos = mexeu || andando.size ? 0 : quietos + 1;
      if (quietos > 40) return; // tudo parado (até a cabeça da motorista): economiza bateria
    }
    quadro = requestAnimationFrame(rodar);
  }
  function acordar() {
    quietos = 0;
    if (quadro || !visivel || document.hidden || !antes) return;
    antes = performance.now();
    quadro = requestAnimationFrame(rodar);
  }
  function redimensionar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    acabamento.aplicarTamanho(l, a);
    camera.aspect = l / a;
    visao.medirArea();
    visao.passo(0.001, calmo.matches);
    desenhar(); // mudar o tamanho apaga o canvas: redesenha já, para não piscar
    acordar();
  }

  /* ---------- Começo ---------- */
  vestirCarro(await carregarModelo(estado.carro));
  escurecerVidros();
  iluminar();
  visao.focar("carro", false);
  if (estado.dentro) visao.entrar(true);
  // Prepara os programas da placa de vídeo antes de mostrar, sem congelar a página: uma vez
  // para a tela e outra para a imagem do reflexo, que usa versões diferentes
  await renderizador.compileAsync(cena, camera);
  const ensaio = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  renderizador.setRenderTarget(ensaio);
  const reflexoPronto = renderizador.compileAsync(cena, camera);
  renderizador.setRenderTarget(null);
  await reflexoPronto;
  ensaio.dispose();
  antes = performance.now();
  redimensionar();

  const tamanhos = new ResizeObserver(redimensionar);
  tamanhos.observe(canvas);
  if (areaLivre) tamanhos.observe(areaLivre);
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel) acordar(); else { cancelAnimationFrame(quadro); quadro = 0; }
  }).observe(canvas);
  document.addEventListener("visibilitychange", acordar);
  acordar();

  return {
    aplicar, focar,
    /* O navegador apaga o canvas 3D no fim de cada quadro: copia logo depois de desenhar */
    fotografar() {
      desenhar();
      const copia = document.createElement("canvas");
      copia.width = canvas.width; copia.height = canvas.height;
      copia.getContext("2d").drawImage(canvas, 0, 0);
      return copia;
    },
  };
}
