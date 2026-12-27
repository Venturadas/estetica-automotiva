/* Preenche contatos, história, fotos e mapa com o que está em conteudo/oficina.json.
   No HTML, cada lugar é marcado com data-marca="campo". O HTML já traz os contatos
   escritos: se o arquivo não carregar, a página continua útil. */
import { buscarOficina } from "./dados.js";
import { criar, porId } from "./dom.js";
import { linkWhatsapp, listar, mapaNaPagina, rotaNoGoogle, rotaNoWaze, telefone, usuarioDoInstagram } from "./formato.js";

/* Usados só se oficina.json não carregar, para o pedido ainda ter para onde ir */
const RESERVA = { nome: "Expresso Car", whatsapp: "5513997475360" };

const alvos = (campo) => document.querySelectorAll(`[data-marca="${campo}"]`);

/* Campo vazio no arquivo = link escondido */
function ligar(campo, endereco, texto) {
  for (const link of alvos(campo)) {
    link.hidden = !endereco;
    if (endereco) link.href = endereco;
    if (texto && link.dataset.texto) link.textContent = texto;
  }
}

const criarFita = () => criar("i", { classe: "fita" });

/* "Sobre nós": o texto e a foto do dono tomam o lugar do convite para personalizar. */
function contarHistoria({ sobre, fotoDono, nome }) {
  const texto = sobre?.trim(), quadro = porId("historia-foto");
  porId("historia-convite").hidden = Boolean(texto);
  for (const alvo of alvos("sobre")) { alvo.textContent = texto ?? ""; alvo.hidden = !texto; }
  if (fotoDono) {
    quadro.replaceChildren(criarFita(), criarFita(), criar("img", { loading: "lazy", src: fotoDono, alt: `Dono da ${nome}` }));
  } else quadro.hidden = Boolean(texto); // com texto e sem foto, não sobra moldura vazia
}

/* Fotos do ambiente: item sem "foto" vira um espaço reservado, para o dono ver que cabe mais */
function mostrarAmbiente(fotos = []) {
  porId("ambiente").replaceChildren(...fotos.map(({ foto, legenda, largura, altura }) => {
    const conteudo = foto
      ? criar("img", { loading: "lazy", src: foto, alt: legenda, ...(largura && { width: largura, height: altura }) })
      : criar("p", { classe: "reservado", texto: "Foto do ambiente" });
    return criar("li", { classe: "foto", filhos: [criarFita(), conteudo, legenda && criar("p", { classe: "foto__legenda", texto: legenda })].filter(Boolean) });
  }));
}

export async function preencherOficina() {
  let oficina;
  try {
    oficina = await buscarOficina();
    oficina.whatsapp ||= RESERVA.whatsapp; // sem número, o orçamento não teria para onde ir
  } catch (erro) {
    console.error("Os dados da oficina não carregaram:", erro);
    porId("ambiente").closest("section").hidden = true;
    return RESERVA;
  }

  const { endereco, credenciadas, whatsapp } = oficina;
  contarHistoria(oficina);
  mostrarAmbiente(oficina.ambiente);
  if (credenciadas?.length) for (const alvo of alvos("credenciadas")) alvo.textContent = listar(credenciadas);

  ligar("whatsapp", linkWhatsapp(whatsapp, "Olá! Vi o site de vocês e quero um orçamento para o meu carro."), telefone(whatsapp));
  const instagram = usuarioDoInstagram(oficina.instagram);
  ligar("instagram", instagram && `https://www.instagram.com/${encodeURIComponent(instagram)}/`);
  if (endereco) {
    ligar("maps", rotaNoGoogle(endereco), endereco);
    ligar("waze", rotaNoWaze(endereco));
    const mapa = porId("mapa"), novo = mapaNaPagina(endereco);
    if (mapa.src !== novo) mapa.src = novo; // trocar pelo mesmo endereço carregaria o mapa duas vezes
  }
  return oficina;
}
