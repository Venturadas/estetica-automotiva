/* Como um pedido sai do site. Não existe servidor: ele vai pelo WhatsApp, em dois passos.
   1. O link abre a conversa certa com o texto pronto, mas não leva imagem.
   2. As fotos vão depois, pelo "compartilhar" do aparelho. Aí é a pessoa que escolhe a
      conversa, e a da oficina já está no topo porque a mensagem acabou de sair. */
import { criar } from "./dom.js";

export const criarLinkDoPedido = (endereco, texto) =>
  criar("a", { classe: "botao botao--contorno", href: endereco, target: "_blank", rel: "noopener", texto });

/* Computador quase nunca compartilha arquivos; celular, quase sempre */
const levaImagens = (files) => Boolean(navigator.canShare?.({ files }));

/** Passo 2. arquivos: as imagens do pedido. Devolve os elementos para pôr na tela. */
export function criarPassoDasFotos(arquivos) {
  if (!arquivos.length) return [];
  const recado = criar("p");

  if (levaImagens(arquivos)) {
    recado.textContent = "Mandou a mensagem? Volte aqui e mande as fotos na mesma conversa.";
    const botao = criar("button", { classe: "botao", type: "button", texto: arquivos.length === 1 ? "Mandar a foto" : `Mandar as ${arquivos.length} fotos` });
    botao.addEventListener("click", async () => {
      try {
        await navigator.share({ files: arquivos });
      } catch (motivo) {
        // AbortError é a pessoa fechando a janela: não é uma falha
        if (motivo.name !== "AbortError") recado.textContent = "O aparelho não abriu o compartilhamento. Anexe as fotos direto na conversa.";
      }
    });
    return [recado, botao];
  }

  recado.textContent = "Este navegador não manda fotos direto. Anexe as fotos na conversa do WhatsApp.";
  return [recado];
}
