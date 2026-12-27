/* Como um pedido sai do site. Não existe servidor: ele vai pelo WhatsApp, em dois passos.
   1. O link abre a conversa certa com o texto pronto. O WhatsApp não deixa um link levar imagem.
   2. As fotos vão pelo "compartilhar" do aparelho. A pessoa escolhe a conversa, e a da oficina
      já está no topo porque a mensagem acabou de sair.
   O passo 2 abre numa janela por cima de tudo: quem volta do WhatsApp dá de cara com ela. */
import { criar, porId } from "./dom.js";

const janela = porId("envio-fotos"), botao = porId("envio-fotos-mandar"), recado = porId("envio-fotos-recado");
let arquivos = [];

export const criarLinkDoPedido = (endereco, texto) =>
  criar("a", { classe: "botao botao--contorno", href: endereco, target: "_blank", rel: "noopener", texto });

/* Computador quase nunca compartilha arquivos; celular, quase sempre */
const levaImagens = (files) => Boolean(navigator.canShare?.({ files }));

/** Abre a janela das fotos. miniaturas: endereços das imagens que já estão no formulário. */
export function pedirFotos(fotos, miniaturas) {
  arquivos = fotos;
  const pode = levaImagens(fotos);
  porId("envio-fotos-lista").replaceChildren(...miniaturas.map((src) => criar("li", { filhos: [criar("img", { src, alt: "" })] })));
  botao.hidden = !pode;
  botao.textContent = fotos.length === 1 ? "Mandar a foto agora" : `Mandar as ${fotos.length} fotos agora`;
  recado.textContent = pode
    ? "Toque no botão, escolha o WhatsApp e depois a conversa da oficina."
    : "Este navegador não manda fotos direto. Na conversa da oficina, toque no clipe e escolha as fotos.";
  janela.showModal();
}

export function ligarEnvioDasFotos() {
  porId("envio-fotos-fechar").addEventListener("click", () => janela.close());
  botao.addEventListener("click", async () => {
    try {
      await navigator.share({ files: arquivos });
      recado.textContent = "Se as fotos chegaram na conversa da oficina, está tudo pronto. Se não, toque no botão de novo.";
    } catch (motivo) {
      // AbortError é a pessoa fechando a janela do aparelho: não é uma falha
      if (motivo.name !== "AbortError") recado.textContent = "O aparelho não abriu o compartilhamento. Na conversa da oficina, toque no clipe e escolha as fotos.";
    }
  });
}
