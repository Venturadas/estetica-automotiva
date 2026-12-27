/* Pedido de orçamento: confere o formulário, junta tudo num texto e abre o WhatsApp. */
import { carroMontado } from "./carro-montado.js";
import { criar, porId } from "./dom.js";
import { criarLinkDoPedido, criarPassoDasFotos } from "./envio.js";
import { linkWhatsapp, milhar } from "./formato.js";
import { ligarFotos } from "./fotos.js";
import { carroEscolhido, ligarVeiculos, sugerirVeiculos } from "./veiculos.js";

const formulario = porId("formulario");
const servicos = [...formulario.elements.servico];

function montarMensagem(fotos) {
  const dados = new FormData(formulario);
  const campo = (nome) => String(dados.get(nome) ?? "").trim();
  const linha = (rotulo, valor) => valor && `${rotulo}: ${valor}`;
  const mexido = campo("mexido") === "Sim" && campo("feito") ? `Sim. ${campo("feito")}` : campo("mexido");
  const montado = carroMontado();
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
    montado && ["*Montei assim no 3D do site*", ...montado.linhas.map(([rotulo, valor]) => `- ${rotulo}: ${valor}`)].join("\n"),
    fotos && (fotos === 1 ? "Já mando uma foto." : `Já mando ${fotos} fotos.`),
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

/* Qual serviço cada escolha da garagem pede */
const SERVICO_DE = { cor: "Pintura", acabamento: "Pintura", pelicula: "Insulfilm", peliculaFrente: "Insulfilm" };

/** Leva a garagem para o formulário: sugere o modelo do carro e marca os serviços.
    mexidos: os campos que a pessoa mudou. Só marca, nunca desmarca o que ela já escolheu. */
export function aproveitarEscolhas(tipo, mexidos) {
  sugerirVeiculos(tipo);
  for (const servico of servicos) {
    if ([...mexidos].some((campo) => SERVICO_DE[campo] === servico.value)) servico.checked = true;
  }
  if (servicos.some((s) => s.checked)) porId("erro-servicos").hidden = true;
}

export function ligarOrcamento(oficina) {
  const retorno = porId("retorno");
  const lerFotos = ligarFotos();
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

    const print = carroMontado()?.print;
    const arquivos = [print, ...lerFotos()].filter(Boolean);
    const link = criarLinkDoPedido(linkWhatsapp(oficina.whatsapp, montarMensagem(arquivos.length)), "Abrir a conversa");
    // O link fica na tela porque alguns navegadores bloqueiam a janela nova
    retorno.replaceChildren(criar("p", { texto: "Mensagem pronta. Se o WhatsApp não abriu, use o botão." }), link, ...criarPassoDasFotos(arquivos, print));
    link.click();
  });
  // O botão nasce desligado no HTML: um envio antes desta linha mandaria os dados pela URL
  porId("enviar").disabled = false;
}
