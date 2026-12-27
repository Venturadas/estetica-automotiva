"""
CARROS: descreve a carroceria do SUV e da picape e gera os arquivos .glb do site.

    python modelar.py suv     ->  suv.glb
    python modelar.py picape  ->  picape.glb

As proporções seguem o T-Cross e a Strada cabine dupla, os dois muito comuns no Brasil,
mas o desenho é próprio e sem marcas. As funções de geometria estão em solido.py.
"""
import sys
import time

import numpy as np
from manifold3d import CrossSection, Manifold
from scipy.interpolate import PchipInterpolator

from solido import (Campo, bloco, cilindro_x, contorno, de_cima, de_frente, de_lado, degrau,
                    espelhar, exportar, filete, smax, smin, tubo)

PASSO = 0.0125  # tamanho da grade, em metros

# ==========================================================================
# 1. MEDIDAS DE CADA CARRO
# ==========================================================================

SUV = dict(
    entre_eixos=2.65, frente=-0.83, tras=3.37, raio_roda=0.335, arco=0.385, vao_livre=0.21,
    # Vista de lado: capô, para-brisa (dois pontos), teto e vidro de trás (dois pontos)
    capo=(-0.72, 0.945, 0.40, 1.085), parabrisa=((0.30, 1.075), (1.06, 1.525)),
    teto=(1.60, 1.575, 0.115, 0.030), vidro_tras=((3.13, 1.50), (3.35, 1.03)),
    cintura=(0.985, 0.012),           # altura da base das janelas e quanto ela sobe por metro
    # Largura (metade) em cada altura, contada a partir da cintura
    perfil=[(-0.80, 0.800), (-0.64, 0.858), (-0.52, 0.874), (-0.44, 0.868), (-0.30, 0.858), (-0.17, 0.864), (-0.085, 0.886), (-0.03, 0.872), (0.0, 0.856)],
    vidro_inclina=(0.846, 0.33, 0.16), afina=(0.055, 0.050),
)

PICAPE = dict(
    entre_eixos=2.74, frente=-0.80, tras=3.66, raio_roda=0.325, arco=0.378, vao_livre=0.21,
    capo=(-0.70, 0.945, 0.36, 1.085), parabrisa=((0.26, 1.075), (0.98, 1.535)),
    teto=(1.45, 1.590, 0.115, 0.034), vidro_tras=((2.10, 1.52), (2.30, 1.08)),
    cintura=(0.990, 0.012),
    perfil=[(-0.80, 0.800), (-0.62, 0.842), (-0.48, 0.858), (-0.38, 0.852), (-0.24, 0.846), (-0.13, 0.854), (-0.070, 0.872), (-0.02, 0.858), (0.0, 0.844)],
    vidro_inclina=(0.834, 0.33, 0.16), afina=(0.055, 0.028),
    cacamba=(2.24, 1.105),            # onde começa e a altura da borda
)


# ==========================================================================
# 2. A LATARIA COMO FUNÇÃO
# ==========================================================================

def reta(y, z, p0, p1, barriga=0.0):
    """Distância até a reta p0-p1 (vista de lado), com uma leve barriga para fora."""
    (y0, z0), (y1, z1) = p0, p1
    c = np.hypot(y1 - y0, z1 - z0)
    ty, tz = (y1 - y0) / c, (z1 - z0) / c
    s = ((y - y0) * ty + (z - z0) * tz) / c
    return -(y - y0) * tz + (z - z0) * ty + barriga * np.minimum((2 * s - 1) ** 2 - 1, 1.5)


def criar_forma(c):
    largura = PchipInterpolator(*zip(*c["perfil"]))
    base, inclina, curva = c["vidro_inclina"]
    comprimento = c["entre_eixos"]

    def meia_largura(y, z):
        h = z - (c["cintura"][0] + c["cintura"][1] * y)
        baixo = largura(np.clip(h, -0.80, 0.0))
        cima = base - inclina * np.maximum(h, 0) - curva * np.maximum(h, 0) ** 2
        w = np.where(h < 0, baixo, np.minimum(baixo, cima))
        # A frente e a traseira são mais estreitas que o meio
        w = w - c["afina"][0] * np.maximum(0.25 - y, 0) ** 2 - c["afina"][1] * np.maximum(y - comprimento + 0.35, 0) ** 2
        # Para-lamas levemente musculosos em cima de cada roda
        for eixo in (0.0, comprimento):
            w = w + 0.013 * np.exp(-((y - eixo) / 0.42) ** 2 - ((z - 0.78) / 0.20) ** 2)
        return w

    def f(x, y, z):
        ax = np.abs(x)
        # Capô: sobe da frente para o para-brisa, com dois vincos ao longo dele
        y0, z0, y1, z1 = c["capo"]
        t = np.clip((y1 - y) / (y1 - y0), 0, 1.4)
        capo = z - (z1 - (z1 - z0) * t ** 1.7) + 0.045 * (ax / 0.8) ** 2.4 - 0.011 * (1 - degrau(0.44, 0.56, ax)) * degrau(0.0, 0.25, t)
        # Cabine: para-brisa, teto e vidro de trás. No meio do carro o vidro avança mais
        yt, zt, a1, a2 = c["teto"]
        teto = z - (zt - np.where(y < yt, a1, a2) * (y - yt) ** 2) + 0.040 * (ax / 0.6) ** 2.2
        cabine = smax(reta(y - 0.16 * ax ** 2, z, *c["parabrisa"], 0.022), teto, 0.14)
        (ya, za), (yb, zb) = c["vidro_tras"]
        cabine = smax(cabine, -reta(y + 0.12 * ax ** 2, z, (yb, zb), (ya, za)), 0.055)
        topo = smin(capo, cabine, 0.018)
        if "cacamba" in c:
            topo = np.where(y > c["cacamba"][0] - 0.2, smin(np.maximum(z - c["cacamba"][1], -0.6), cabine, 0.012), topo)

        lado = (ax - meia_largura(y, z)) * np.where(z > 1.02, 0.93, 1.0)
        frente = (c["frente"] + 0.20 * (ax / 0.85) ** 2.7 + 0.50 * (z - 0.54) ** 2) - y
        fundo = 0.09 if "cacamba" not in c else 0.045
        tras = y - (c["tras"] - fundo * (ax / 0.85) ** 2.6 - 0.16 * np.maximum(z - 0.60, 0) ** 2 - 0.55 * np.maximum(0.50 - z, 0) ** 2)
        baixo = (c["vao_livre"] + 0.20 * np.maximum(-0.36 - y, 0) + 0.24 * np.maximum(y - comprimento - 0.38, 0)) - z

        volta = smax(smax(frente, lado, 0.13), tras, 0.10 if "cacamba" not in c else 0.07)
        return smax(smax(topo, volta, 0.055), baixo, 0.035)

    return f


# ==========================================================================
# 3. AS PEÇAS
# ==========================================================================

def largura_em(f, y, z):
    """Meia largura do carro num ponto da lateral."""
    x = np.arange(0.4, 1.1, 0.0005)
    return x[np.argmax(f(x, np.full(x.shape, y), np.full(x.shape, z)) > 0)]


def altura_em(f, x, y):
    """Altura do teto (ou do que estiver por cima) num ponto visto de cima."""
    z = np.arange(1.75, 0.6, -0.0005)
    return z[np.argmax(f(np.full(z.shape, x), np.full(z.shape, y), z) < 0)]


class Lataria:
    """Entrega "cascas": a camada entre dois níveis da mesma superfície."""

    def __init__(self, c):
        self.f = criar_forma(c)
        self.campo = Campo(self.f, (-1.0, c["frente"] - 0.12, 0.05), (1.0, c["tras"] + 0.12, 1.72), PASSO)
        self.guardados = {}

    def nivel(self, n):
        n = round(n, 4)
        if n not in self.guardados:
            self.guardados[n] = self.campo.solido(n)
        return self.guardados[n]

    def casca(self, fora, dentro):
        return self.nivel(fora) - self.nivel(dentro)


def montar(c, desenho):
    L = Lataria(c)
    eixos = (0.0, c["entre_eixos"])
    roda_z = c["raio_roda"]
    d = desenho(c)
    pecas = {}

    chapa = L.casca(0, -0.022)
    arcos = espelhar(sum((cilindro_x(y, roda_z, c["arco"], 0.42, 1.4) for y in eixos), Manifold()))

    # --- Janelas laterais: moldura preta única, com os vidros dentro dela
    moldura = espelhar(de_lado(d["moldura"]))
    vidros_frente = espelhar(sum((de_lado(j) for j in d["janelas_frente"]), Manifold()))
    vidros_tras = espelhar(sum((de_lado(j) for j in d["janelas_tras"]), Manifold()))
    parabrisa = de_frente(d["parabrisa"], *d["parabrisa_y"])
    vigia = de_frente(d["vigia"], *d["vigia_y"])
    vidro = L.casca(-0.003, -0.008)
    pecas["vidro_parabrisa"] = (vidro ^ parabrisa, "vidro_frente", (-0.003, -0.008))
    pecas["vidro_portas"] = (vidro ^ vidros_frente, "vidro_frente", (-0.003, -0.008))
    pecas["vidro_traseiro"] = (vidro ^ (vidros_tras + vigia), "vidro_tras", (-0.003, -0.008))
    vazados = parabrisa + vigia + vidros_frente + vidros_tras
    bordas = de_frente(d["parabrisa"].offset(0.012), *d["parabrisa_y"]) + de_frente(d["vigia"].offset(0.022), *d["vigia_y"])
    pecas["molduras"] = ((L.casca(0.0015, -0.022) ^ (moldura + bordas)) - vazados, "preto_brilhante", (0.0015, -0.022))

    # --- Plástico preto: caixas de roda, saia e parte de baixo dos para-choques
    faixa_arco = espelhar(sum((cilindro_x(y, roda_z, c["arco"] + d["borda_arco"], 0.42, 1.4) for y in eixos), Manifold()))
    zona_plastico = faixa_arco + d["plastico"]
    pecas["plasticos"] = ((L.casca(0.007, -0.022) ^ zona_plastico) - arcos - d["entradas"], "plastico", (0.007, -0.022))

    # --- Frente e traseira: cada abertura tira chapa e recebe as próprias peças
    aberturas = d["farol"] + d["lanterna"] + d["entradas"] + d["pretos"]
    if not d["pretos"].is_empty():
        pecas["frisos_pretos"] = ((L.casca(0.002, -0.022) ^ d["pretos"]) - d["farol"] - d["lanterna"] - d["entradas"], "preto_brilhante", (0.002, -0.022))
    fundo = L.casca(-0.050, -0.058)
    paredes = L.casca(-0.002, -0.058)
    pecas["farol_fundo"] = ((fundo ^ d["farol"]) + (paredes ^ (d["farol"] - d["farol_miolo"])), "preto_brilhante", (-0.050,))
    pecas["farol_vidro"] = (L.casca(-0.001, -0.005) ^ d["farol_miolo"], "farol_vidro", (-0.001, -0.005))
    pecas["farol_led"] = (L.casca(-0.010, -0.018) ^ d["led"], "led", (-0.010, -0.018))
    pecas["farol_projetor"] = (d["projetores"], "projetor", ())
    pecas["lanterna"] = (L.casca(0.003, -0.020) ^ d["lanterna"], "lanterna", (0.003, -0.020))
    pecas["lanterna_led"] = (L.casca(0.0045, 0.001) ^ d["lanterna_led"], "lanterna_led", (0.0045,))
    pecas["entradas_fundo"] = (fundo ^ d["entradas"], "vao", (-0.050,))
    pecas["entradas_barras"] = (L.casca(-0.006, -0.040) ^ d["barras"], "preto_brilhante", (-0.006,))
    pecas["metais"] = ((L.casca(0.009, -0.004) ^ d["metais"]) + d["metais_soltos"], "metal", (0.009,))

    # --- Frestas entre portas, capô e tampa: a chapa abre e o fundo fica escuro
    frestas = d["frestas"] - moldura
    pecas["lataria"] = (chapa - arcos - faixa_arco - d["plastico"] - moldura - bordas - vazados - aberturas - frestas, "pintura", (0, -0.022))
    pecas["frestas"] = ((L.casca(-0.009, -0.021) ^ frestas) - arcos, "vao", (-0.009,))

    # --- Dentro da caixa de roda, para não se ver o vazio
    forro = sum((cilindro_x(y, roda_z, c["arco"] + 0.012, 0.44, 1.4) - cilindro_x(y, roda_z, c["arco"], 0.0, 1.4) for y in eixos), Manifold())
    tampa = sum((cilindro_x(y, roda_z, c["arco"] + 0.012, 0.42, 0.44) for y in eixos), Manifold())
    pecas["caixas_de_roda"] = ((espelhar(forro + tampa) ^ L.nivel(-0.010)).trim_by_plane((0, 0, 1), 0.24), "vao", ())

    # Maçaneta: uma alça que acompanha a porta, com uma concha escura atrás
    def alca(y, z):
        x = [largura_em(L.f, y + s, z) for s in (0.0, 0.03, 0.18, 0.21)]
        return tubo([(x[0] - 0.004, y, z), (x[1] + 0.022, y + 0.03, z), (x[2] + 0.022, y + 0.18, z + 0.004), (x[3] - 0.004, y + 0.21, z + 0.004)], 0.0125)
    pecas["macanetas"] = (espelhar(sum((alca(*p) for p in d["macanetas"]), Manifold())), "pintura", ())
    conchas = sum((de_lado(contorno([(y + 0.035, z - 0.028), (y + 0.175, z - 0.026), (y + 0.175, z + 0.030), (y + 0.035, z + 0.028)], 0.02)) for y, z in d["macanetas"]), Manifold())
    pecas["conchas"] = (L.casca(0.0015, -0.004) ^ espelhar(conchas), "vao", (0.0015,))
    pecas["retrovisores"] = (espelhar(d["retrovisor"]), "pintura", ())
    pecas["retrovisores_base"] = (espelhar(d["retrovisor_base"]), "plastico", ())
    pecas["espelhos"] = (espelhar(d["espelho"]), "espelho", ())
    pecas["placas"] = (d["placas"], "placa", ())
    for nome, (m, material) in d["extras"](L).items():
        pecas[nome] = (m, material, ())
    pecas.update(interior(c, L, d))
    # O forro das portas não pode entrar na caixa de roda: com o carro baixo, taparia a roda
    malha, material, niveis = pecas["interior"]
    pecas["interior"] = (malha - arcos, material, niveis)
    return L.f, pecas


def interior(c, L, d):
    """Assoalho, painel, bancos e volante: simples, mas dá para ver pelo vidro."""
    dentro = L.nivel(-0.024)
    y0, y1 = d["cabine_y"]
    assoalho = bloco((0, (y0 + y1) / 2, 0.36), (1.62, y1 - y0, 0.10)) ^ dentro
    painel = Manifold.batch_hull([bloco((0, y0 + 0.16, 0.90), (1.60, 0.40, 0.26), 0.05), bloco((0, y0 + 0.30, 0.98), (1.56, 0.20, 0.08), 0.03)]) ^ dentro
    console = bloco((0, y0 + 0.75, 0.52), (0.24, 1.0, 0.26), 0.04)
    portas = L.casca(-0.024, -0.070) ^ (espelhar(bloco((0.9, (y0 + y1) / 2, 0.66), (0.6, y1 - y0 - 0.1, 0.62), 0.02)))
    tela = bloco((0, y0 + 0.33, 1.045), (0.25, 0.02, 0.14), 0.008)

    def banco(x, y, largura):
        assento = Manifold.batch_hull([bloco((x, y - 0.22, 0.60), (largura, 0.12, 0.15), 0.05), bloco((x, y + 0.16, 0.56), (largura, 0.12, 0.14), 0.05)])
        encosto = Manifold.batch_hull([bloco((x, y + 0.24, 0.62), (largura, 0.14, 0.12), 0.05), bloco((x, y + 0.42, 1.13), (largura * 0.86, 0.09, 0.10), 0.04)])
        return assento + encosto

    def cabeca(x, y):
        return bloco((x, y + 0.455, 1.265), (0.25, 0.09, 0.15), 0.04) + tubo([(x, y + 0.43, 1.12), (x, y + 0.455, 1.24)], 0.035)

    f, t = d["bancos_y"]
    bancos = banco(0.36, f, 0.50) + banco(-0.36, f, 0.50) + cabeca(0.36, f) + cabeca(-0.36, f) + ((banco(0, t, 1.24) + cabeca(0.36, t) + cabeca(-0.36, t)) ^ dentro)
    volante = CrossSection.circle(0.016, 16).translate((0.182, 0)).revolve(56) + bloco((0, 0, 0.0), (0.15, 0.11, 0.04), 0.018)
    for a in (0, np.pi, np.pi / 2):
        volante += tubo([(np.cos(a) * 0.05, np.sin(a) * 0.05, 0), (np.cos(a) * 0.18, np.sin(a) * 0.18, 0)], 0.014)
        volante.num_tri()  # junta agora: a biblioteca trava se acumular uniões que se tocam
    vx, vy, vz = d["volante"]
    volante = volante.rotate((-(90 - 24), 0, 0)).translate((vx, vy, vz)) + tubo([(vx, vy, vz), (vx, vy - 0.30, vz - 0.13)], 0.03)
    return {
        "interior": (assoalho + painel + console + portas, "interior", (-0.024, -0.070)),
        "tela": (tela, "tela", ()),
        "bancos": (bancos, "banco", ()),
        "volante": (volante, "volante", ()),
    }


def espelho_x(c):
    """Repete um desenho visto de frente do outro lado."""
    return c + c.mirror((1, 0))


def faixa(x0, x1, z0, z1, raio=0.0):
    return contorno([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], raio)


# ==========================================================================
# 4. O DESENHO DE CADA UM: onde ficam portas, vidros, faróis...
# ==========================================================================

def desenho_suv(c):
    F, T = c["frente"], c["tras"]
    na_frente = lambda s: de_frente(s, F - 0.2, -0.30)
    atras = lambda s: de_frente(s, 2.9, T + 0.2)

    moldura = contorno([(0.50, 1.012), (1.14, 1.462), (1.62, 1.500), (2.35, 1.488), (2.78, 1.446), (3.02, 1.330), (2.93, 1.085), (2.60, 1.035)], 0.035)
    jd = contorno([(0.72, 1.035), (1.17, 1.430), (1.565, 1.468), (1.590, 1.040)], 0.022)
    jt = contorno([(1.665, 1.040), (1.655, 1.470), (2.32, 1.456), (2.455, 1.425), (2.405, 1.050)], 0.022)
    jq = contorno([(2.475, 1.070), (2.520, 1.410), (2.77, 1.372), (2.925, 1.300), (2.860, 1.110)], 0.022)

    porta_d = contorno([(0.50, 0.40), (0.47, 0.75), (0.50, 1.05), (1.13, 1.50), (1.63, 1.56), (1.63, 0.40)], 0.02)
    porta_t = contorno([(1.63, 0.40), (1.63, 1.56), (2.42, 1.53), (2.50, 1.02), (2.44, 0.86), (2.27, 0.70), (2.19, 0.40)], 0.03)
    tanque = CrossSection.square((0.17, 0.17), True).offset(0.012).translate((2.78, 0.90))
    frestas = espelhar(de_lado(filete(porta_d, 0.0055) + filete(porta_t, 0.0055)))
    frestas += de_lado(filete(contorno([(2.73, 0.83), (2.90, 0.83), (2.90, 0.98), (2.73, 0.98)], 0.02), 0.004), -1.4, -0.35)
    capo = contorno([(-0.715, 0.34), (-0.60, -0.60), (-0.42, -0.715), (0.42, -0.715), (0.60, -0.60), (0.715, 0.34)], 0.03)
    frestas += de_cima(filete(capo, 0.0055), 0.86, 1.2)
    frestas += atras(filete(contorno([(-0.60, 0.60), (0.60, 0.60), (0.665, 0.98), (0.60, 1.50), (-0.60, 1.50), (-0.665, 0.98)], 0.03), 0.0055))
    frestas += espelhar(de_lado(filete(contorno([(-0.9, 0.2), (-0.375, 0.2), (-0.375, 0.655), (-0.50, 0.765), (-0.9, 0.765)], 0.01), 0.0045)))
    frestas += espelhar(de_lado(filete(contorno([(3.05, 0.2), (3.7, 0.2), (3.7, 0.72), (3.12, 0.72), (3.05, 0.60)], 0.01), 0.0045)))

    # Faróis finos ligados por uma barra: o "olhar" dos SUVs atuais
    farol = espelho_x(contorno([(0.395, 0.795), (0.60, 0.785), (0.90, 0.800), (0.90, 0.905), (0.62, 0.893), (0.395, 0.880)], 0.014))
    miolo = farol.offset(-0.007)
    led = espelho_x(contorno([(0.415, 0.868), (0.62, 0.880), (0.88, 0.892), (0.88, 0.877), (0.62, 0.865), (0.415, 0.854)])
                    + contorno([(0.415, 0.868), (0.432, 0.868), (0.432, 0.808), (0.415, 0.808)]))
    projetores = espelhar(sum((bloco((x, y, 0.832), (0.062, 0.05, 0.036), 0.012) for x, y in ((0.505, F + 0.142), (0.60, F + 0.178))), Manifold()))
    grade_cima = faixa(-0.388, 0.388, 0.800, 0.876, 0.012)
    grade_baixo = contorno([(-0.52, 0.415), (0.52, 0.415), (0.60, 0.52), (0.53, 0.685), (-0.53, 0.685), (-0.60, 0.52)], 0.03)
    laterais = espelho_x(contorno([(0.655, 0.45), (0.80, 0.47), (0.80, 0.66), (0.70, 0.68), (0.635, 0.56)], 0.02))
    barras = sum((faixa(-0.62, 0.62, z, z + 0.012) for z in (0.455, 0.500, 0.545, 0.590, 0.635)), CrossSection())
    # Traseira: lanterna de lado a lado
    lanterna = contorno([(-0.90, 0.905), (0.90, 0.905), (0.90, 1.010), (0.52, 1.018), (0.44, 0.985), (-0.44, 0.985), (-0.52, 1.018), (-0.90, 1.010)], 0.014)
    lanterna_led = contorno([(-0.88, 0.952), (0.88, 0.952), (0.88, 0.966), (-0.88, 0.966)]) + espelho_x(faixa(0.56, 0.574, 0.918, 1.0) + faixa(0.67, 0.684, 0.918, 1.0))

    baixo_frente = contorno([(-1.0, 0.1), (1.0, 0.1), (1.0, 0.36), (0.66, 0.40), (-0.66, 0.40), (-1.0, 0.36)])
    baixo_tras = contorno([(-1.0, 0.1), (1.0, 0.1), (1.0, 0.44), (0.62, 0.50), (-0.62, 0.50), (-1.0, 0.44)])
    saia = contorno([(0.2, 0.1), (2.5, 0.1), (2.5, 0.375), (0.2, 0.375)])

    def extras(L):
        trilho = [(0.585 - 0.012 * (t * 2 - 1) ** 2, 1.12 + 1.62 * t, 0) for t in np.linspace(0, 1, 14)]
        altura = lambda x, y: altura_em(L.f, x, y)
        pontos = [(x, y, altura(x, y) + (0.034 if 0 < i < 13 else -0.004)) for i, (x, y, _) in enumerate(trilho)]
        antena = Manifold.batch_hull([bloco((0, 2.78, altura(0, 2.78)), (0.055, 0.17, 0.02), 0.008), bloco((0, 2.87, altura(0, 2.87) + 0.055), (0.014, 0.05, 0.02), 0.006)])
        # Aerofólio: continua a linha do teto por cima do vidro de trás
        borda = [(x, 3.215 - 0.10 * x * x, 1.488 - 0.075 * x * x) for x in np.linspace(-0.56, 0.56, 9)]
        raiz = [(x, 2.98, altura(x, 2.98) - 0.012) for x in np.linspace(-0.56, 0.56, 9)]
        aerofolio = Manifold.batch_hull([bloco(p, (0.03, 0.03, 0.020), 0.008) for p in borda + raiz])
        return {"trilhos": (espelhar(tubo(pontos, 0.014)), "metal"), "antena": (antena, "preto_brilhante"), "aerofolio": (aerofolio, "pintura")}

    return dict(
        moldura=moldura, janelas_frente=[jd], janelas_tras=[jt, jq],
        parabrisa=contorno([(-0.715, 1.105), (0.715, 1.105), (0.585, 1.470), (-0.585, 1.470)], 0.04), parabrisa_y=(0.1, 1.40),
        vigia=contorno([(-0.60, 1.090), (0.60, 1.090), (0.50, 1.410), (-0.50, 1.410)], 0.045), vigia_y=(2.95, 3.6),
        borda_arco=0.050, plastico=na_frente(baixo_frente) + atras(baixo_tras) + espelhar(de_lado(saia)),
        farol=na_frente(farol), farol_miolo=na_frente(miolo), led=na_frente(led), projetores=projetores,
        entradas=na_frente(grade_baixo + laterais), barras=na_frente(barras ^ grade_baixo),
        pretos=na_frente(grade_cima), lanterna=de_frente(lanterna, T - 0.27, T + 0.2), lanterna_led=de_frente(lanterna_led, T - 0.25, T + 0.2),
        metais=na_frente(faixa(-0.386, 0.386, 0.852, 0.862) + contorno([(-0.42, 0.265), (0.42, 0.265), (0.50, 0.335), (-0.50, 0.335)], 0.012))
               + atras(contorno([(-0.45, 0.31), (0.45, 0.31), (0.52, 0.38), (-0.52, 0.38)], 0.012)),
        metais_soltos=Manifold(), frestas=frestas,
        macanetas=((1.36, 0.862), (2.12, 0.872)),
        retrovisor=Manifold.batch_hull([bloco((0.965, 0.66, 1.075), (0.17, 0.08, 0.10), 0.036), bloco((1.0, 0.72, 1.085), (0.20, 0.07, 0.125), 0.034)]),
        retrovisor_base=Manifold.batch_hull([bloco((0.83, 0.70, 1.03), (0.05, 0.11, 0.03), 0.012), bloco((0.94, 0.70, 1.045), (0.06, 0.08, 0.03), 0.012)]),
        espelho=bloco((1.0, 0.757, 1.085), (0.165, 0.006, 0.095), 0.0025),
        placas=bloco((0, F - 0.006, 0.555), (0.40, 0.012, 0.13), 0.004) + bloco((0, T + 0.004, 0.735), (0.40, 0.012, 0.13), 0.004),
        extras=extras, cabine_y=(0.42, 2.95), bancos_y=(1.42, 2.36), volante=(0.36, 0.98, 0.985),
    )


def desenho_picape(c):
    F, T = c["frente"], c["tras"]
    na_frente = lambda s: de_frente(s, F - 0.2, -0.30)
    atras = lambda s: de_frente(s, 3.0, T + 0.2)
    corte = 2.375  # onde a cabine termina e começa a caçamba

    moldura = contorno([(0.46, 1.015), (1.07, 1.470), (1.50, 1.516), (1.95, 1.500), (2.10, 1.440), (2.17, 1.050)], 0.035)
    jd = contorno([(0.67, 1.040), (1.10, 1.440), (1.455, 1.484), (1.480, 1.045)], 0.022)
    jt = contorno([(1.550, 1.045), (1.540, 1.484), (1.93, 1.468), (2.045, 1.420), (2.110, 1.055)], 0.025)

    porta_d = contorno([(0.46, 0.40), (0.43, 0.75), (0.46, 1.05), (1.06, 1.51), (1.515, 1.575), (1.515, 0.40)], 0.02)
    porta_t = contorno([(1.515, 0.40), (1.515, 1.575), (1.97, 1.55), (2.14, 1.46), (2.235, 1.03), (2.235, 0.40)], 0.03)
    frestas = espelhar(de_lado(filete(porta_d, 0.0055) + filete(porta_t, 0.0055)))
    frestas += espelhar(de_lado(contorno([(corte - 0.006, 0.2), (corte + 0.006, 0.2), (corte + 0.006, 1.3), (corte - 0.006, 1.3)])))
    frestas += de_lado(filete(contorno([(2.62, 0.84), (2.79, 0.84), (2.79, 0.99), (2.62, 0.99)], 0.02), 0.004), -1.4, -0.35)
    capo = contorno([(-0.70, 0.30), (-0.62, -0.56), (-0.44, -0.69), (0.44, -0.69), (0.62, -0.56), (0.70, 0.30)], 0.03)
    frestas += de_cima(filete(capo, 0.0055), 0.86, 1.2)
    frestas += atras(filete(contorno([(-0.655, 0.56), (0.655, 0.56), (0.655, 1.30), (-0.655, 1.30)], 0.02), 0.0055))
    frestas += espelhar(de_lado(filete(contorno([(-0.9, 0.2), (-0.37, 0.2), (-0.37, 0.64), (-0.50, 0.745), (-0.9, 0.745)], 0.01), 0.0045)))

    # Frente alta e robusta: grade hexagonal ligando os faróis
    farol = espelho_x(contorno([(0.44, 0.800), (0.60, 0.765), (0.90, 0.790), (0.90, 0.905), (0.62, 0.905), (0.44, 0.885)], 0.014))
    led = espelho_x(contorno([(0.46, 0.878), (0.62, 0.892), (0.88, 0.892), (0.88, 0.876), (0.62, 0.876), (0.476, 0.862), (0.476, 0.815), (0.46, 0.815)]))
    projetores = espelhar(sum((bloco((x, y, 0.828), (0.070, 0.05, 0.050), 0.018) for x, y in ((0.555, F + 0.148), (0.655, F + 0.186))), Manifold()))
    grade = contorno([(-0.415, 0.885), (0.415, 0.885), (0.425, 0.79), (0.52, 0.66), (0.46, 0.50), (-0.46, 0.50), (-0.52, 0.66), (-0.425, 0.79)], 0.02)
    neblina = espelho_x(contorno([(0.63, 0.46), (0.79, 0.48), (0.79, 0.62), (0.68, 0.63)], 0.02))
    barras = sum((faixa(-0.6, 0.6, z, z + 0.016) for z in (0.545, 0.597, 0.805, 0.848)), CrossSection())
    lanterna = espelho_x(contorno([(0.675, 0.665), (0.95, 0.665), (0.95, 1.055), (0.675, 1.055)], 0.014))
    lanterna_led = espelho_x(contorno([(0.70, 0.70), (0.90, 0.70), (0.90, 0.714), (0.716, 0.714), (0.716, 1.006), (0.90, 1.006), (0.90, 1.020), (0.70, 1.020)]))

    baixo_frente = contorno([(-1.0, 0.1), (1.0, 0.1), (1.0, 0.40), (0.60, 0.44), (-0.60, 0.44), (-1.0, 0.40)])
    baixo_tras = contorno([(-1.0, 0.1), (1.0, 0.1), (1.0, 0.52), (-1.0, 0.52)])
    saia = contorno([(0.2, 0.1), (2.6, 0.1), (2.6, 0.385), (0.2, 0.385)])

    def extras(L):
        # Lona marítima sobre a caçamba e o santo antônio logo atrás da cabine
        lona = de_cima(contorno([(-0.735, corte + 0.03), (0.735, corte + 0.03), (0.70, 3.575), (-0.70, 3.575)], 0.03), 1.0, 1.25)
        lona = L.casca(0.016, -0.002) ^ lona
        costura = L.casca(0.022, 0.0) ^ de_cima(sum((faixa(-0.70, 0.70, y, y + 0.012) for y in (2.70, 2.99, 3.28)), CrossSection()), 1.0, 1.25)
        arco = tubo([(0.735, 2.62, 1.105), (0.700, 2.46, 1.30), (0.60, 2.425, 1.43), (0.50, 2.420, 1.452), (0, 2.415, 1.462)], 0.026)
        barra = tubo([(0.722, 2.545, 1.20), (0, 2.50, 1.215)], 0.018)
        trilho = [(0.560 - 0.012 * (t * 2 - 1) ** 2, 1.06 + 0.92 * t) for t in np.linspace(0, 1, 12)]
        trilho = [(x, y, altura_em(L.f, x, y) + (0.032 if 0 < i < 11 else -0.004)) for i, (x, y) in enumerate(trilho)]
        z = altura_em(L.f, 0, 1.85)
        antena = tubo([(0, 1.85, z), (0, 2.02, z + 0.13)], 0.005) + bloco((0, 1.85, z), (0.05, 0.08, 0.022), 0.008)
        return {"lona": (lona + costura, "plastico"), "santo_antonio": (espelhar(arco + barra), "plastico"),
                "trilhos": (espelhar(tubo(trilho, 0.013)), "plastico"), "antena": (antena, "plastico")}

    return dict(
        moldura=moldura, janelas_frente=[jd], janelas_tras=[jt],
        parabrisa=contorno([(-0.705, 1.105), (0.705, 1.105), (0.575, 1.480), (-0.575, 1.480)], 0.04), parabrisa_y=(0.05, 1.30),
        vigia=contorno([(-0.60, 1.165), (0.60, 1.165), (0.53, 1.455), (-0.53, 1.455)], 0.04), vigia_y=(1.95, 2.40),
        borda_arco=0.060, plastico=na_frente(baixo_frente) + atras(baixo_tras) + espelhar(de_lado(saia)),
        farol=na_frente(farol), farol_miolo=na_frente(farol.offset(-0.007)), led=na_frente(led), projetores=projetores,
        entradas=na_frente(grade + neblina), barras=na_frente(barras ^ grade),
        pretos=Manifold(), lanterna=de_frente(lanterna, T - 0.165, T + 0.2), lanterna_led=de_frente(lanterna_led, T - 0.145, T + 0.2),
        metais=na_frente(contorno([(-0.42, 0.275), (0.42, 0.275), (0.50, 0.350), (-0.50, 0.350)], 0.012)),
        metais_soltos=Manifold(), frestas=frestas, macanetas=((1.24, 0.872), (1.965, 0.880)),
        retrovisor=Manifold.batch_hull([bloco((0.955, 0.60, 1.080), (0.17, 0.08, 0.13), 0.036), bloco((0.985, 0.66, 1.090), (0.19, 0.07, 0.155), 0.034)]),
        retrovisor_base=Manifold.batch_hull([bloco((0.82, 0.64, 1.03), (0.05, 0.11, 0.03), 0.012), bloco((0.93, 0.64, 1.045), (0.06, 0.08, 0.03), 0.012)]),
        espelho=bloco((0.985, 0.697, 1.090), (0.155, 0.006, 0.12), 0.0025),
        placas=bloco((0, F - 0.004, 0.555), (0.40, 0.012, 0.13), 0.004) + bloco((0, T + 0.004, 0.60), (0.40, 0.012, 0.13), 0.004),
        extras=extras, cabine_y=(0.38, 2.12), bancos_y=(1.30, 1.70), volante=(0.36, 0.90, 0.985),
    )


DESENHOS = {"suv": (SUV, desenho_suv), "picape": (PICAPE, desenho_picape)}

if __name__ == "__main__":
    nome, destino = sys.argv[1], sys.argv[2]
    inicio = time.time()
    medidas, desenho = DESENHOS[nome]
    f, pecas = montar(medidas, desenho)
    exportar(pecas, destino, f)
    print(f"{nome}: {time.time() - inicio:.0f} s")
