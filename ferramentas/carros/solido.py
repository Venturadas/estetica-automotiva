"""
SÓLIDO: a caixa de ferramentas geométricas usada para modelar os carros.

A carroceria não é desenhada ponto a ponto. Ela é uma FUNÇÃO f(x, y, z) que diz a que
distância um ponto está da lataria: negativo é dentro, zero é a pele do carro, positivo é
fora. Vantagem: a superfície sai perfeitamente lisa (o reflexo da luz não treme) e dá para
"engordar" ou "emagrecer" o carro só mudando o nível, o que serve para fazer a espessura
da chapa, os vidros e os frisos.

Depois os recortes (portas, janelas, faróis) são feitos com operações booleanas.

Eixos, em metros: x para os lados (+x é o lado do motorista), y para trás (a frente do
carro é negativa) e z para cima. y = 0 é o eixo da frente.
"""
import numpy as np
from manifold3d import CrossSection, JoinType, Manifold, Mesh
from skimage.measure import marching_cubes

SEGMENTOS = 48


# ---------- Encontro macio entre superfícies ----------

def smax(a, b, r):
    """Interseção com canto arredondado de raio r (o "vinco" macio da lataria)."""
    u, v = np.maximum(r + a, 0), np.maximum(r + b, 0)
    return np.minimum(-r, np.maximum(a, b)) + np.sqrt(u * u + v * v)


def smin(a, b, r):
    """União com encontro arredondado."""
    return -smax(-a, -b, r)


def degrau(a, b, v):
    """Transição suave de 0 a 1 entre a e b."""
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- Da função para a malha ----------

def gradiente(f, p, h=4e-4):
    g = np.empty_like(p)
    for i in range(3):
        d = np.zeros(3); d[i] = h
        g[:, i] = f(*(p + d).T) - f(*(p - d).T)
    return g / (2 * h)


class Campo:
    """Guarda f calculada numa grade, para extrair a mesma forma em vários níveis."""

    def __init__(self, f, minimo, maximo, passo):
        self.f, self.minimo, self.passo = f, np.array(minimo, float), passo
        eixos = [np.arange(a, b + passo, passo) for a, b in zip(minimo, maximo)]
        self.valores = np.empty([len(e) for e in eixos], np.float32)
        # Uma fatia por vez: a grade inteira de uma vez não cabe na memória
        Y, Z = np.meshgrid(eixos[1], eixos[2], indexing="ij")
        for i, x in enumerate(eixos[0]):
            self.valores[i] = f(np.full(Y.shape, x), Y, Z)

    def solido(self, nivel=0.0):
        """Tudo que está a até `nivel` metros para fora da pele (negativo encolhe)."""
        v, t, _, _ = marching_cubes(self.valores, nivel, spacing=[self.passo] * 3, gradient_direction="ascent")
        v = v.astype(float) + self.minimo
        # A grade dá uma aproximação; dois passos de Newton encostam cada ponto na superfície exata
        for _ in range(2):
            g = gradiente(self.f, v)
            v -= g * ((self.f(*v.T) - nivel) / np.maximum((g * g).sum(1), 0.05))[:, None]
        m = Manifold(Mesh(v.astype(np.float32), t.astype(np.uint32)))
        if m.volume() < 0:
            m = Manifold(Mesh(v.astype(np.float32), t[:, ::-1].astype(np.uint32)))
        assert not m.is_empty(), "malha aberta"
        return m.as_original()


# ---------- Cortadores ----------

def contorno(pontos, raio=0.0):
    """Polígono 2D; `raio` arredonda os cantos."""
    c = CrossSection.non_zero(np.array(pontos, float))
    if raio:
        c = c.offset(-raio, JoinType.Round, 2, SEGMENTOS).offset(2 * raio, JoinType.Round, 2, SEGMENTOS).offset(-raio, JoinType.Round, 2, SEGMENTOS)
    return c


def filete(c, largura):
    """Só a linha do contorno, com a largura dada: é a fresta entre duas chapas."""
    return c.offset(largura / 2, JoinType.Round, 2, SEGMENTOS) - c.offset(-largura / 2, JoinType.Round, 2, SEGMENTOS)


def de_lado(c, x0=0.35, x1=1.4):
    """Desenho visto de lado, (y, z), atravessando o carro de x0 a x1."""
    # extrude sobe em z: gira para que (a, b, h) vire (h, a, b)
    return c.extrude(x1 - x0).transform(np.array([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]], float))


def de_frente(c, y0, y1):
    """Desenho visto de frente ou de trás, (x, z), de y0 a y1."""
    # (a, b, h) vira (a, -h, b): troca com sinal para não virar do avesso
    return c.extrude(y1 - y0).transform(np.array([[1, 0, 0, 0], [0, 0, -1, y1], [0, 1, 0, 0]], float))


def de_cima(c, z0, z1):
    return c.extrude(z1 - z0).translate((0, 0, z0))


def espelhar(m):
    """Repete a peça do outro lado do carro."""
    return m + m.mirror((1, 0, 0))


def cilindro_x(y, z, raio, x0, x1, n=96):
    return de_lado(CrossSection.circle(raio, n).translate((y, z)), x0, x1)


def bloco(centro, tamanho, raio=0.02):
    """Caixa de cantos arredondados."""
    t = np.array(tamanho, float) / 2 - raio
    cantos = [Manifold.sphere(raio, 16).translate(np.array(centro) + t * (a, b, c)) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    return Manifold.batch_hull(cantos)


def tubo(pontos, raio, n=14):
    """Cano que passa pelos pontos."""
    esferas = [Manifold.sphere(raio, n).translate(p) for p in pontos]
    return sum((Manifold.batch_hull([a, b]) for a, b in zip(esferas, esferas[1:])), Manifold())


# ---------- Da malha para o arquivo ----------

def normais(m, f, niveis_lisos, angulo=32):
    """Triângulos soltos com a normal certa em cada canto.
    Na pele do carro ela vem da função (perfeita); nos cortes, da própria malha."""
    malha = m.to_mesh()
    v = np.asarray(malha.vert_properties)[:, :3].astype(float)
    t = np.asarray(malha.tri_verts)
    cantos = v[t]
    face = np.cross(cantos[:, 1] - cantos[:, 0], cantos[:, 2] - cantos[:, 0])
    area = np.linalg.norm(face, axis=1)
    t, cantos, face, area = [a[area > 1e-11] for a in (t, cantos, face, area)]
    unit = face / area[:, None]

    # Normal suavizada só entre faces que formam ângulo pequeno
    n = np.repeat(unit[:, None], 3, 1)
    chave = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel()[t]
    ordem = np.argsort(chave.ravel()); lista = chave.ravel()[ordem]
    cortes = np.split(ordem, np.flatnonzero(np.diff(lista)) + 1)
    limite = np.cos(np.radians(angulo))
    for grupo in cortes:
        faces = grupo // 3
        iguais = unit[faces] @ unit[faces].T > limite
        soma = iguais @ face[faces]
        n[faces, grupo % 3] = soma / np.maximum(np.linalg.norm(soma, axis=1, keepdims=True), 1e-12)

    if f is not None:
        p = cantos.reshape(-1, 3)
        valor = f(*p.T)
        g = gradiente(f, p); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        lado = (g * np.repeat(unit, 3, 0)).sum(1)
        for nivel in niveis_lisos:
            na_pele = (np.abs(valor - nivel).reshape(-1, 3).max(1) < 6e-4).repeat(3) & (np.abs(lado) > 0.9)
            n.reshape(-1, 3)[na_pele] = (g * np.sign(lado)[:, None])[na_pele]
    return cantos.reshape(-1, 3), n.reshape(-1, 3)


def exportar(pecas, caminho, f=None):
    """pecas: {nome: (Manifold, material, níveis lisos)}. Um objeto por peça no .glb."""
    import trimesh
    from trimesh.visual.material import PBRMaterial
    cena = trimesh.Scene()
    materiais = {}
    for nome, (m, material, lisos) in pecas.items():
        if m.is_empty():
            print("  peça vazia:", nome); continue
        p, n = normais(m, f, lisos)
        # Junta cantos iguais (mesma posição e mesma normal)
        unidos, indice = np.unique(np.round(np.hstack([p, n]), 4), axis=0, return_inverse=True)
        # Do nosso sistema para o do glTF: y para cima, frente em +z
        troca = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        malha = trimesh.Trimesh(troca(unidos[:, :3]), indice.reshape(-1, 3), vertex_normals=troca(unidos[:, 3:]), process=False)
        materiais.setdefault(material, PBRMaterial(name=material, baseColorFactor=[200, 200, 200, 255]))
        malha.visual = trimesh.visual.TextureVisuals(material=materiais[material])
        cena.add_geometry(malha, node_name=nome, geom_name=nome)
        print(f"  {nome:22s} {material:14s} {len(malha.faces):7d}")
    cena.export(caminho)
