"""
PESSOAS: converte um avatar da biblioteca Microsoft Rocketbox (licença MIT) para .glb.

    python pessoas.py avatar.fbx pasta_das_texturas saida.glb

Precisa do pacote bpy (Blender). Troca os nomes dos ossos por nomes simples, que o site usa
em js/cena3d/ocupante.js, e tira os 28 ossos do rosto: atrás do vidro não fazem falta.
"""
import os
import sys

import bpy

entrada, texturas, saida = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=entrada)
esqueleto = next(o for o in bpy.data.objects if o.type == "ARMATURE")
malha = next(o for o in bpy.data.objects if o.type == "MESH")

nomes = {"Pelvis": "Hips", "Spine": "Spine", "Spine1": "Spine1", "Spine2": "Spine2", "Neck": "Neck", "Head": "Head"}
for letra, lado in (("L", "Left"), ("R", "Right")):
    nomes |= {f"{letra} Clavicle": f"{lado}Shoulder", f"{letra} UpperArm": f"{lado}Arm", f"{letra} Forearm": f"{lado}ForeArm",
              f"{letra} Hand": f"{lado}Hand", f"{letra} Thigh": f"{lado}UpLeg", f"{letra} Calf": f"{lado}Leg",
              f"{letra} Foot": f"{lado}Foot", f"{letra} Toe0": f"{lado}ToeBase"}
    for i, dedo in enumerate(("Thumb", "Index", "Middle", "Ring", "Pinky")):
        for n, sufixo in enumerate(("", "1", "2"), 1):
            nomes[f"{letra} Finger{i}{sufixo}"] = f"{lado}Hand{dedo}{n}"
nomes = {f"Bip01 {antigo}": novo for antigo, novo in nomes.items()}

# O peso de cada osso do rosto passa para a cabeça, senão o rosto ficaria para trás
grupos = malha.vertex_groups
cabeca = grupos.get("Bip01 Head") or grupos.new(name="Bip01 Head")
do_rosto = {g.index for g in grupos if g.name.startswith("Bip01") and g.name not in nomes}
for v in malha.data.vertices:
    soma = sum(g.weight for g in v.groups if g.group in do_rosto)
    if soma:
        cabeca.add([v.index], soma, "ADD")
for g in [g for g in grupos if g.index in do_rosto]:
    grupos.remove(g)
bpy.context.view_layer.objects.active = esqueleto
bpy.ops.object.mode_set(mode="EDIT")
for osso in list(esqueleto.data.edit_bones):
    if osso.name not in nomes:
        esqueleto.data.edit_bones.remove(osso)
bpy.ops.object.mode_set(mode="OBJECT")
for osso in esqueleto.data.bones:
    osso.name = nomes[osso.name]

# Materiais limpos: só a cor. O cabelo solto usa a transparência da própria imagem
for vaga in malha.material_slots:
    nome = vaga.material.name
    novo = bpy.data.materials.new(nome)
    novo.use_nodes = True
    principal = novo.node_tree.nodes["Principled BSDF"]
    imagem = novo.node_tree.nodes.new("ShaderNodeTexImage")
    imagem.image = bpy.data.images.load(os.path.abspath(f"{texturas}/{nome}_color.tga"))
    imagem.image.scale(512, 512)
    novo.node_tree.links.new(imagem.outputs["Color"], principal.inputs["Base Color"])
    if nome.endswith("opacity"):
        novo.node_tree.links.new(imagem.outputs["Alpha"], principal.inputs["Alpha"])
    vaga.material = novo
for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
    bpy.data.objects.remove(o)
if malha.data.shape_keys:
    malha.shape_key_clear()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(saida), export_animations=False, export_tangents=False)
