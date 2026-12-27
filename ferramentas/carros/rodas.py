"""
RODAS: gera um arquivo para cada um dos cinco modelos e um para o freio.

    python rodas.py pasta_de_saida

Cada roda é feita com raio 1, deitada no eixo x (a face de fora aponta para +x). O site
estica para o aro escolhido. Ela sai em duas peças: o "corpo", que recebe a cor, e a
"face", que pode ficar polida como nas rodas diamantadas.
"""
import sys

import numpy as np
from manifold3d import CrossSection, Manifold

from solido import bloco, contorno, exportar

VOLTA = 2 * np.pi


def polar(r, graus):
    a = np.radians(graus)
    return (r * np.cos(a), r * np.sin(a))


def repetir(forma, vezes, inicio=0):
    return sum((forma.rotate(inicio + 360 / vezes * i) for i in range(vezes)), CrossSection())


def raio(largura_dentro, largura_fora, r0=0.10, r1=0.955, giro=0.0, passos=10):
    """Um raio da roda: larguras em metros relativos e giro em graus do miolo até a borda."""
    ida, volta = [], []
    for t in np.linspace(0, 1, passos):
        r = r0 + (r1 - r0) * t
        meia = np.degrees((largura_dentro + (largura_fora - largura_dentro) * t) / 2 / max(r, 0.1))
        ida.append(polar(r, giro * t - meia)); volta.append(polar(r, giro * t + meia))
    return contorno(ida + volta[::-1])


def macio(c, r):
    """Arredonda o encontro dos raios com o miolo e com a borda."""
    return c.offset(r).offset(-2 * r).offset(r)


def desenhos():
    anel = CrossSection.circle(1.0, 128) - CrossSection.circle(0.925, 128)
    miolo = CrossSection.circle(0.21, 64)
    dupla = raio(0.075, 0.060, giro=7) + raio(0.075, 0.060, giro=7).rotate(21)
    return {
        "original": anel + miolo + repetir(dupla, 5),
        "turbina": anel + miolo + repetir(raio(0.085, 0.175, giro=27), 10),
        "raios": anel + miolo + repetir(raio(0.23, 0.155), 5, 90),
        "palito": anel + miolo + repetir(raio(0.052, 0.046, giro=9), 11) + repetir(raio(0.052, 0.046, giro=-9), 11),
        "fechada": CrossSection.circle(1.0, 128) - repetir(raio(0.045, 0.110, 0.52, 0.86, giro=9), 12),
    }


def montar_roda(desenho, concava):
    """concava: quanto o miolo fica para dentro em relação à borda."""
    def curvar(p):
        # Empurra o centro para dentro: a face fica côncava
        p = np.array(p)
        r = np.clip(np.hypot(p[:, 0], p[:, 1]), 0, 0.93) / 0.93
        p[:, 2] -= concava * (1 - r ** 2.2)
        return p

    desenho = macio(desenho, 0.018)
    grosso = desenho.extrude(0.13)
    fino = desenho.offset(-0.013).extrude(0.012).translate((0, 0, 0.13))
    corpo = grosso.refine_to_length(0.09).warp_batch(curvar)
    face = fino.refine_to_length(0.09).warp_batch(curvar)

    # Aro: o tambor que segura o pneu, com a borda virada para fora
    perfil = CrossSection.non_zero(np.array([(0.90, -0.86), (1.0, -0.86), (1.0, -0.78), (0.945, -0.72), (0.945, 0.08), (1.0, 0.14), (1.015, 0.17), (0.985, 0.18), (0.925, 0.12), (0.915, 0.0), (0.90, -0.10)]))
    corpo += perfil.revolve(128)

    # Miolo: calota lisa e cinco parafusos
    fundo = 0.142 - concava
    calota = Manifold.cylinder(0.035, 0.092, 0.080, 48).translate((0, 0, fundo))
    parafusos = Manifold()
    for i in range(5):
        x, y = polar(0.148, 90 + 72 * i)
        corpo -= Manifold.cylinder(0.3, 0.030, 0.030, 20).translate((x, y, fundo - 0.035))
        parafusos += Manifold.cylinder(0.03, 0.021, 0.021, 6).translate((x, y, fundo - 0.035))
    return corpo, face + calota, parafusos


def deitar(m):
    """O eixo z do desenho vira o eixo x do carro."""
    return m.transform(np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]], float))


if __name__ == "__main__":
    pasta = sys.argv[1]
    concavidade = {"original": 0.10, "turbina": 0.13, "raios": 0.20, "palito": 0.16, "fechada": 0.04}
    for nome, desenho in desenhos().items():
        corpo, face, parafusos = montar_roda(desenho, concavidade[nome])
        exportar({
            f"{nome}_corpo": (deitar(corpo), "roda", ()),
            f"{nome}_face": (deitar(face), "roda_face", ()),
            f"{nome}_parafusos": (deitar(parafusos), "metal", ()),
        }, f"{pasta}/roda_{nome}.glb")
    # Freio em metros de verdade: não muda com o aro
    disco = Manifold.cylinder(0.022, 0.138, 0.138, 64) - Manifold.cylinder(0.1, 0.055, 0.055, 32).translate((0, 0, -0.03))
    pinca = (CrossSection.circle(0.150, 64) - CrossSection.circle(0.088, 64)) ^ contorno([(0, 0), polar(0.3, 148), polar(0.3, 180), polar(0.3, 212)])
    pinca = pinca.offset(-0.006).offset(0.006).extrude(0.075).translate((0, 0, -0.026))
    exportar({"freio_disco": (deitar(disco), "disco", ()), "freio_pinca": (deitar(pinca), "pinca", ())}, f"{pasta}/freio.glb")
