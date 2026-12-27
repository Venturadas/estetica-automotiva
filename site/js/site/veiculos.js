/* Marca e modelo do orçamento. A lista de modelos depende da marca, e "Outra" ou "Outro"
   abrem um campo para escrever. As listas vêm de conteudo/veiculos.json. */
import { buscarVeiculos } from "./dados.js";
import { criar, porId } from "./dom.js";

const OUTRA = "Outra", OUTRO = "Outro";
const marca = porId("f-marca"), modelo = porId("f-modelo"), aviso = porId("aviso-veiculos");

const opcao = (texto, value = texto) => criar("option", { texto, value });
const encher = (campo, convite, nomes) => campo.replaceChildren(opcao(convite, ""), ...nomes.map((nome) => opcao(nome)));

function atualizar(modelos) {
  const outraMarca = marca.value === OUTRA;
  porId("campo-outra-marca").hidden = !outraMarca;
  porId("campo-modelo").hidden = outraMarca; // marca fora da lista: o modelo só dá para escrever
  porId("campo-outro-modelo").hidden = !outraMarca && modelo.value !== OUTRO;
  modelo.disabled = !modelos;
}

export async function ligarVeiculos() {
  let marcas = [];
  const modelosDe = (nome) => marcas.find((m) => m.nome === nome)?.modelos;

  marca.addEventListener("change", () => {
    const modelos = modelosDe(marca.value);
    encher(modelo, modelos ? "Escolha" : "Escolha a marca antes", modelos ? [...modelos, OUTRO] : []);
    atualizar(modelos);
  });
  modelo.addEventListener("change", () => atualizar(modelosDe(marca.value)));

  async function carregar() {
    aviso.hidden = true;
    try {
      marcas = await buscarVeiculos();
      encher(marca, "Escolha", [...marcas.map((m) => m.nome), OUTRA]);
    } catch (erro) {
      console.error("A lista de marcas não carregou:", erro);
      // O pedido não pode depender da lista: a pessoa escreve a marca e o modelo
      encher(marca, "Escolha", [OUTRA]);
      marca.value = OUTRA;
      const tentar = criar("button", { type: "button", classe: "link", texto: "Tentar de novo" });
      tentar.addEventListener("click", carregar);
      aviso.replaceChildren("A lista de marcas não carregou. Escreva abaixo ou ", tentar, ".");
      aviso.hidden = false;
    }
    atualizar(modelosDe(marca.value));
  }
  await carregar();
}

/* Troca a escolha de uma lista e avisa a página, como se a pessoa tivesse tocado nela */
function escolher(campo, valor) {
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Botões com carros parecidos com o da garagem: um toque preenche marca e modelo.
    tipo: um item de CARROS, em catalogo.js */
export function sugerirVeiculos(tipo) {
  const caixa = porId("sugestoes");
  const botoes = tipo.parecidos.map(([nomeMarca, nomeModelo]) => {
    const botao = criar("button", { type: "button", texto: nomeModelo });
    botao.addEventListener("click", () => {
      escolher(marca, nomeMarca);
      if (marca.value === nomeMarca) escolher(modelo, nomeModelo);
      else { // a lista de marcas não carregou: escreve nos campos livres
        escolher(marca, OUTRA);
        porId("f-outra-marca").value = nomeMarca;
        porId("f-outro-modelo").value = nomeModelo;
      }
      marcar();
    });
    return botao;
  });
  // O botão aceso é sempre o do carro que está nos campos, mesmo se a pessoa mudar a lista à mão
  const marcar = () => botoes.forEach((botao, i) => botao.setAttribute("aria-pressed", String(carroEscolhido() === tipo.parecidos[i].join(" "))));
  marca.onchange = modelo.onchange = marcar;
  caixa.replaceChildren(
    criar("p", { texto: `Carro do 3D: ${tipo.nome}. O seu é um destes?` }),
    criar("div", { classe: "sugestoes__lista", filhos: botoes }),
  );
  caixa.hidden = false;
  marcar();
}

/* O que vai na mensagem: "Fiat Strada" */
export function carroEscolhido() {
  const escrito = (id) => porId(id).value.trim();
  const nomeMarca = marca.value === OUTRA ? escrito("f-outra-marca") : marca.value;
  const nomeModelo = marca.value === OUTRA || modelo.value === OUTRO ? escrito("f-outro-modelo") : modelo.value;
  return `${nomeMarca} ${nomeModelo}`;
}
