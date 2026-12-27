/* Como um pedido sai do site. Não existe servidor: ele vai pelo WhatsApp, em dois passos.
   1. O link abre a conversa certa com o texto pronto, mas não leva imagem.
   2. As fotos vão depois, pelo "compartilhar" do aparelho. Aí é a pessoa que escolhe a
      conversa, e a da oficina já está no topo porque a mensagem acabou de sair. */
import { criar } from "./dom.js";

export const criarLinkDoPedido = (endereco, texto) =>
  criar("a", { classe: "botao botao--contorno", href: endereco, target: "_blank", rel: "noopener", texto });

/* Computador quase nunca compartilha arquivos; celular, quase sempre */
const levaImagens = (files) => Boolean(navigator.canShare?.({ files }));

function baixar(arquivo) {
  const endereco = URL.createObjectURL(arquivo);
  criar("a", { href: endereco, download: arquivo.name }).click();
  setTimeout(() => URL.revokeObjectURL(endereco), 10000); // dá tempo de o navegador ler o arquivo
}

/** Passo 2. arquivos: todas as imagens; print: a do carro 3D, que a pessoa ainda não tem
    no aparelho. Devolve os elementos para pôr na tela. */
export function criarPassoDasFotos(arquivos, print) {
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
  if (!print) return [recado];
  const botao = criar("button", { classe: "botao botao--contorno", type: "button", texto: "Baixar a imagem do carro 3D" });
  botao.addEventListener("click", () => baixar(print));
  return [recado, botao];
}
