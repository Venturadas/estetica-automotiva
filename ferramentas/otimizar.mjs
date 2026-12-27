/* Deixa os modelos leves para o celular: junta peças do mesmo material, tira triângulos
   que não mudam a forma e compacta. Uso:

     node otimizar.mjs entrada.glb saida.glb [erro] [--separadas]

   erro: quanto a forma pode mudar, em metros (0.0005 = meio milímetro). Com --separadas, em
   relação ao tamanho da peça.
   --separadas: mantém cada peça com o próprio nome (as rodas precisam disso). */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, dedup, flatten, join, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [entrada, saida, erro = "0.0002", modo] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const documento = await io.read(entrada);
const contar = () => documento.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  .reduce((soma, p) => soma + p.getIndices().getCount() / 3, 0);
const antes = contar();

/* Na lataria e nos vidros a forma não basta: um triângulo torto quase não aparece no
   contorno, mas entorta o reflexo. Aqui a direção da superfície também conta como erro. */
function simplificarReflexo() {
  for (const malha of documento.getRoot().listMeshes()) for (const parte of malha.listPrimitives()) {
    const nome = parte.getMaterial().getName();
    const brilha = /pintura|vidro|preto_brilhante/.test(nome);
    const posicoes = parte.getAttribute("POSITION").getArray(), normais = parte.getAttribute("NORMAL").getArray();
    const indices = new Uint32Array(parte.getIndices().getArray());
    const peso = brilha ? 0.012 : 0.003;
    const [novos] = MeshoptSimplifier.simplifyWithAttributes(
      indices, posicoes, 3, normais, 3, [peso, peso, peso], null, 0, nome === "vao" ? 0.0015 : Number(erro), ["ErrorAbsolute"]);
    parte.getIndices().setArray(novos);
    compactPrimitive(parte); // joga fora os pontos que sobraram
  }
}

await documento.transform(
  // Os materiais só diferem no nome (a cor vem do site): sem isto virariam um só
  dedup({ keepUniqueNames: true }), flatten(),
  ...(modo === "--separadas" ? [] : [join()]),
  weld(),
  modo === "--separadas" ? simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: Number(erro) }) : simplificarReflexo,
  prune(),
  // Normais com 12 bits: com os 8 de costume, o reflexo na lataria aparece em degraus
  meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 15, quantizeNormal: 12 }),
);
await io.write(saida, documento);
console.log(`${saida}: ${Math.round(antes)} -> ${Math.round(contar())} triângulos`);
