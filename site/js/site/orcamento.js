/* Pedido de orçamento: confere o formulário, junta tudo num texto e abre o WhatsApp. */
import { criar, porId } from "./dom.js";
import { criarLinkDoPedido, ligarEnvioDasFotos, pedirFotos } from "./envio.js";
import { linkWhatsapp, milhar } from "./formato.js";
import { fotosEscolhidas, ligarFotos, miniaturas } from "./fotos.js";
import { carroEscolhido, ligarVeiculos } from "./veiculos.js";

const formulario = porId("formulario");
const servicos = [...formulario.elements.servico];

function montarMensagem(fotos) {
  const dados = new FormData(formulario);
  const campo = (nome) => String(dados.get(nome) ?? "").trim();
  const linha = (rotulo, valor) => valor && `${rotulo}: ${valor}`;
  const mexido = campo("mexido") === "Sim" && campo("feito") ? `Sim. ${campo("feito")}` : campo("mexido");
  return [
    `Olá! Meu nome é ${campo("nome")} e quero um orçamento.`,
    [
      linha("*Carro*", [carroEscolhido(), campo("ano")].filter(Boolean).join(", ")),
      linha("Km rodados", campo("km")),
      linha("O que precisa", dados.getAll("servico").join(", ")),
      linha("Revisão em dia", campo("revisao")),
      linha("Já foi mexido", mexido),
      linha("Pagamento", campo("pagamento")),
      linha("Observações", campo("observacoes")),
    ].filter(Boolean).join("\n"),
    fotos && `*Fotos do carro*: ${fotos}, logo abaixo.`,
  ].filter(Boolean).join("\n\n");
}

/* Regra de cada campo. Só o nome pede mais do que "não estar vazio". */
function estaCerto(campo) {
  const valor = campo.value.trim();
  if (campo.id === "f-nome") return /\S+\s+\S+/.test(valor);
  if (campo.id === "f-ano") return !valor || (/^\d{4}$/.test(valor) && valor >= 1900 && valor <= new Date().getFullYear() + 1);
  return Boolean(valor);
}

/* Mostra o erro embaixo do campo e avisa o leitor de tela com aria-invalid */
function conferir(campo) {
  const certo = estaCerto(campo);
  if (certo) campo.removeAttribute("aria-invalid"); else campo.setAttribute("aria-invalid", "true");
  porId(campo.getAttribute("aria-describedby")).hidden = certo;
  return certo;
}

function conferirServicos() {
  const certo = servicos.some((s) => s.checked);
  porId("erro-servicos").hidden = certo;
  return certo;
}

/* Campos que se arrumam ou aparecem conforme a pessoa preenche */
function ligarCampos(conferidos) {
  for (const campo of conferidos) {
    // Só corrige ao digitar se o erro já apareceu: não reclama antes da hora
    campo.addEventListener("input", () => campo.hasAttribute("aria-invalid") && conferir(campo));
  }
  formulario.elements.ano.addEventListener("input", ({ target }) => { target.value = target.value.replace(/\D/g, ""); });
  formulario.elements.km.addEventListener("input", ({ target }) => {
    // O ponto entra sozinho; o cursor volta para depois do mesmo número em que estava
    const numeros = target.value.slice(0, target.selectionStart).replace(/\D/g, "").length;
    target.value = milhar(target.value.replace(/\D/g, "").slice(0, 7));
    let lugar = 0;
    for (let vistos = 0; vistos < numeros && lugar < target.value.length; lugar++) if (/\d/.test(target.value[lugar])) vistos++;
    target.setSelectionRange(lugar, lugar);
  });
  for (const opcao of formulario.elements.mexido) {
    opcao.addEventListener("change", () => { porId("campo-feito").hidden = formulario.elements.mexido.value !== "Sim"; });
  }
  servicos.forEach((s) => s.addEventListener("change", () => porId("erro-servicos").hidden || conferirServicos()));
}

export function ligarOrcamento(oficina) {
  const retorno = porId("retorno");
  ligarFotos();
  ligarEnvioDasFotos();
  const conferidos = [...formulario.querySelectorAll("[required], #f-ano")];
  ligarCampos(conferidos);
  ligarVeiculos();

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    retorno.replaceChildren();
    // Campo escondido não conta. A ordem do filtro é a da página: o foco vai ao primeiro erro.
    const errados = conferidos.filter((campo) => !campo.closest("[hidden]") && !conferir(campo));
    if (!conferirServicos()) errados.push(servicos[0]);
    if (errados.length) {
      errados.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0].focus();
      return;
    }

    const arquivos = fotosEscolhidas();
    const link = criarLinkDoPedido(linkWhatsapp(oficina.whatsapp, montarMensagem(arquivos.length)), "Abrir a conversa");
    // O link fica na tela porque alguns navegadores bloqueiam a janela nova
    retorno.replaceChildren(criar("p", { texto: "Mensagem pronta. Se o WhatsApp não abriu, use o botão." }), link);
    if (arquivos.length) {
      const mandar = criar("button", { classe: "botao", type: "button", texto: "Mandar as fotos" });
      mandar.addEventListener("click", () => pedirFotos(arquivos, miniaturas()));
      retorno.append(mandar); // para quem fechou a janela sem querer
      pedirFotos(arquivos, miniaturas());
    }
    link.click();
  });
  // O botão nasce desligado no HTML: um envio antes desta linha mandaria os dados pela URL
  porId("enviar").disabled = false;
}
