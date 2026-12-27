/* Baixa os modelos .glb. Cada arquivo é pedido uma vez só e fica guardado:
   voltar para o carro anterior não gasta internet de novo. */
import { GLTFLoader, MeshoptDecoder } from "../../vendor/three/three.js";

/* Trocou algum arquivo de site/modelos? Aumente este número: o celular de quem já entrou no
   site guarda os modelos, e um modelo velho com o código novo não funciona. */
const VERSAO = 3;

const leitor = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const pedidos = new Map();

export function carregarModelo(nome) {
  if (!pedidos.has(nome)) {
    const endereco = new URL(`../../modelos/${nome}.glb?v=${VERSAO}`, import.meta.url).href;
    const pedido = leitor.loadAsync(endereco).then((arquivo) => arquivo.scene);
    pedido.catch(() => pedidos.delete(nome)); // falhou: a próxima tentativa baixa de novo
    pedidos.set(nome, pedido);
  }
  return pedidos.get(nome);
}
