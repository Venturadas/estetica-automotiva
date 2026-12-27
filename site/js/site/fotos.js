/* Fotos do orçamento. Nada é enviado a servidor nem salvo: as fotos ficam na memória
   da página só até a pessoa mandar a mensagem ou fechar o site. */
import { criar, porId } from "./dom.js";

const LIMITE = 8;
const LADO_MAXIMO = 1600; // px: nítido no WhatsApp e leve para enviar

/* Reduz a foto e passa para JPEG, que qualquer aparelho abre. */
async function reduzir(arquivo, numero) {
  const imagem = new Image();
  imagem.src = URL.createObjectURL(arquivo);
  try {
    await imagem.decode();
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    const tela = criar("canvas", { width: Math.round(imagem.naturalWidth * escala), height: Math.round(imagem.naturalHeight * escala) });
    tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
    const dados = await new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.85));
    return new File([dados], `foto-${numero}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(imagem.src);
  }
}

const campo = porId("f-fotos"), lista = porId("fotos"), aviso = porId("aviso-fotos");
const fotos = new Map(); // item da lista → arquivo pronto para enviar
let contador = 0;

export const fotosEscolhidas = () => [...fotos.values()];

function tirar(item) {
  URL.revokeObjectURL(item.querySelector("img").src);
  fotos.delete(item);
  item.remove();
  aviso.textContent = "";
}

function mostrar(arquivo) {
  const botao = criar("button", { type: "button", texto: "×" });
  botao.setAttribute("aria-label", `Remover ${arquivo.name}`);
  const item = criar("li", { filhos: [criar("img", { src: URL.createObjectURL(arquivo), alt: arquivo.name }), botao] });
  botao.addEventListener("click", () => { tirar(item); campo.focus(); });
  fotos.set(item, arquivo);
  lista.append(item);
}

/** Põe no pedido uma imagem criada pelo site (o antes e depois do simulador).
    Outra com o mesmo nome é trocada. Devolve false quando a lista já está cheia. */
export function juntarFoto(arquivo) {
  for (const [item, { name }] of fotos) if (name === arquivo.name) tirar(item);
  if (fotos.size >= LIMITE) { aviso.textContent = `O limite é de ${LIMITE} fotos. Remova uma para levar a simulação.`; return false; }
  mostrar(arquivo);
  aviso.textContent = "O antes e depois da garagem já está aqui.";
  return true;
}

export function ligarFotos() {
  campo.addEventListener("change", async () => {
    const escolhidas = [...campo.files];
    campo.value = ""; // permite escolher a mesma foto de novo depois de remover
    aviso.textContent = "Preparando as fotos…";
    let falhas = 0, sobraram = 0;
    for (const arquivo of escolhidas) {
      if (fotos.size >= LIMITE) { sobraram++; continue; }
      try { mostrar(await reduzir(arquivo, ++contador)); } catch { falhas++; }
    }
    aviso.textContent = [
      sobraram && `O limite é de ${LIMITE} fotos.`,
      falhas && "Uma ou mais fotos não abriram neste aparelho.",
    ].filter(Boolean).join(" ");
  });
}
