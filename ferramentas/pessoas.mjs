/* Deixa leves as pessoas que vão dentro do carro, depois de pessoas.py: tira o que não aparece
   atrás do vidro e simplifica a malha. O último número é quanto da malha fica (0.6 = 60%).

     node pessoas.mjs pessoa.glb ../site/modelos/motorista.glb 0.6 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const [entrada, saida, resto] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const documento = await io.read(entrada);
const raiz = documento.getRoot();

raiz.listAnimations().forEach((animacao) => animacao.dispose());
for (const material of raiz.listMaterials()) {
  material.setNormalTexture(null).setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(0.7);
  for (const extensao of material.listExtensions()) material.setExtension(extensao.extensionName, null);
}
await documento.transform(
  weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Number(resto), error: 0.004 }), prune(), dedup({ keepUniqueNames: true }),
  // O rosto fica nítido; roupa e fios de cabelo aguentam metade do tamanho
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 80, pattern: /head/ }),
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 78, resize: [256, 256], pattern: /body|opacity/ }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
await io.write(saida, documento);
