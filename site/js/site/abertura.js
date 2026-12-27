/* Vídeo da abertura. A foto de fundo já está no HTML e aparece na hora; o vídeo entra por
   cima dela só quando está rodando. Se faltar, falhar ou não puder tocar, fica a foto. */
import { porId } from "./dom.js";

const fundo = porId("abertura"), video = porId("abertura-video"), botao = porId("abertura-pausa");

/* Quem pediu menos movimento ou economia de dados decide se quer ver o vídeo */
const pedeCalma = () => matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData === true;

let querVer = false; // a vontade da pessoa; o vídeo também para sozinho fora da tela

function atualizarBotao() {
  botao.textContent = querVer ? "Pausar vídeo" : "Tocar vídeo";
  botao.classList.toggle("tocando", querVer);
}

async function tocar() {
  try {
    await video.play();
  } catch (motivo) {
    // AbortError: outra tela foi aberta no meio. Qualquer outro: o aparelho não deixou
    // começar sozinho (bateria fraca, por exemplo), e então o botão oferece o play.
    if (motivo.name !== "AbortError") { querVer = false; atualizarBotao(); }
  }
}

export function ligarAbertura({ video: endereco, videoCapa }) {
  if (!endereco) return;
  if (videoCapa) {
    // A capa é o primeiro quadro do vídeo: com ela pronta, a passagem para o vídeo não pisca
    const capa = new Image();
    capa.onload = () => { video.poster = videoCapa; fundo.classList.add("com-video"); };
    capa.src = videoCapa;
  }
  video.addEventListener("playing", () => fundo.classList.add("com-video"), { once: true });
  video.addEventListener("error", () => { video.hidden = botao.hidden = true; fundo.classList.remove("com-video"); });
  video.src = endereco;
  video.hidden = botao.hidden = false;

  querVer = !pedeCalma();
  atualizarBotao();
  botao.addEventListener("click", () => {
    querVer = !querVer;
    atualizarBotao();
    if (querVer) tocar(); else video.pause();
  });

  // Só gasta bateria com o vídeo à vista
  new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) video.pause();
    else if (querVer) tocar();
  }).observe(fundo);
}
