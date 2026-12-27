/* Ponto de partida: liga cada parte da página. */
import { ligarAbertura } from "./abertura.js";
import { adiantarGaragem, ligarGaragem } from "./garagem.js";
import { preencherOficina } from "./oficina.js";
import { ligarOrcamento } from "./orcamento.js";
import { ligarServicos } from "./servicos.js";
import { ligarTelas } from "./telas.js";

ligarServicos(); // antes das telas: os atalhos "Ver no 3D" escolhem a categoria e só então trocam
ligarTelas();
ligarGaragem();

const oficina = await preencherOficina();
ligarAbertura(oficina);
ligarOrcamento(oficina);

/* Com o Início pronto e o navegador à toa, adianta o arquivo do 3D: a garagem abre mais
   rápido. Nunca com economia de dados ligada nem em rede muito lenta. */
const { saveData, effectiveType = "4g" } = navigator.connection ?? {};
if (!saveData && !effectiveType.includes("2g")) {
  if (document.readyState !== "complete") await new Promise((pronto) => addEventListener("load", pronto, { once: true }));
  // O Safari não tem requestIdleCallback; esperar um pouco cumpre o mesmo papel
  (window.requestIdleCallback ?? ((tarefa) => setTimeout(tarefa, 2000)))(adiantarGaragem);
}
