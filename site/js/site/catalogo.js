/* ==========================================================================
   CATÁLOGO DA GARAGEM — tudo que dá para escolher no carro 3D.

   É só uma lista de dados: a tela (garagem.js) desenha os botões a partir daqui e o
   3D (cena3d/garagem.js) recebe o valor escolhido. Para criar uma cor nova, basta
   acrescentar uma linha em CORES.
   ========================================================================== */

/* parecidos: carros reais daquele tipo. No orçamento viram botões que preenchem marca e
   modelo, por isso precisam estar escritos igual a conteudo/veiculos.json. */
export const CARROS = [
  { valor: "hatch", nome: "Hatch", detalhe: "Como Onix, HB20 e Polo", parecidos: [["Chevrolet", "Onix"], ["Hyundai", "HB20"], ["Volkswagen", "Polo"], ["Fiat", "Argo"], ["Volkswagen", "Gol"], ["Ford", "Fiesta"]] },
  { valor: "seda", nome: "Sedã", detalhe: "Como Corolla, Civic e Onix Plus", parecidos: [["Toyota", "Corolla"], ["Honda", "Civic"], ["Chevrolet", "Onix Plus"], ["Hyundai", "HB20S"], ["Volkswagen", "Virtus"], ["Volkswagen", "Voyage"]] },
  { valor: "suv", nome: "SUV", detalhe: "Como T-Cross, Creta e Compass", parecidos: [["Volkswagen", "T-Cross"], ["Hyundai", "Creta"], ["Chevrolet", "Tracker"], ["Jeep", "Compass"], ["Jeep", "Renegade"], ["Honda", "HR-V"]] },
  { valor: "picape", nome: "Picape", detalhe: "Como Strada, Saveiro e Toro", parecidos: [["Fiat", "Strada"], ["Volkswagen", "Saveiro"], ["Fiat", "Toro"], ["Chevrolet", "Montana"], ["Toyota", "Hilux"], ["Chevrolet", "S10"]] },
  { valor: "popular", nome: "Compacto", detalhe: "Como Mobi, Kwid e Uno", parecidos: [["Fiat", "Mobi"], ["Renault", "Kwid"], ["Fiat", "Uno"], ["Volkswagen", "Up!"], ["Ford", "Ka"], ["Chevrolet", "Celta"]] },
];

export const CORES = [
  { valor: "#c8141e", nome: "Vermelho" },
  { valor: "#f4f5f6", nome: "Branco" },
  { valor: "#0c0d10", nome: "Preto" },
  { valor: "#a9aeb5", nome: "Prata" },
  { valor: "#6c7278", nome: "Cinza nardo" },
  { valor: "#0f3f9e", nome: "Azul" },
  { valor: "#0d5c46", nome: "Verde" },
  { valor: "#e8590c", nome: "Laranja" },
  { valor: "#f2b705", nome: "Amarelo" },
  { valor: "#5a1f7a", nome: "Roxo" },
];

export const ACABAMENTOS = [
  { valor: "metalico", nome: "Metálico" },
  { valor: "solido", nome: "Sólido" },
  { valor: "perolizado", nome: "Perolizado" },
  { valor: "fosco", nome: "Fosco" },
];

/* O número da película é a luz que passa: G20 deixa passar 20%. */
export const PELICULAS = [
  { valor: 100, nome: "Sem película" },
  { valor: 70, nome: "G70" },
  { valor: 50, nome: "G50" },
  { valor: 35, nome: "G35" },
  { valor: 20, nome: "G20" },
  { valor: 5, nome: "G5" },
];

export const PELICULAS_FRENTE = [
  { valor: 100, nome: "Sem película" },
  { valor: 70, nome: "G70" },
];

export const RODAS = [
  { valor: "original", nome: "Original" },
  { valor: "turbina", nome: "Turbina" },
  { valor: "raios", nome: "Cinco raios" },
  { valor: "palito", nome: "Palito" },
  { valor: "fechada", nome: "Fechada" },
];

export const CORES_RODA = [
  { valor: "#c9ccd1", nome: "Prata" },
  { valor: "#3a3d42", nome: "Grafite" },
  { valor: "#0b0b0d", nome: "Preta" },
  { valor: "#b08a4a", nome: "Bronze" },
  { valor: "#c8141e", nome: "Vermelha" },
];

export const AROS = [16, 17, 18, 19].map((aro) => ({ valor: aro, nome: `Aro ${aro}` }));

export const PNEUS = [
  { valor: "liso", nome: "Preto" },
  { valor: "letras", nome: "Letra branca" },
  { valor: "faixa", nome: "Faixa branca" },
];

export const ALTURAS = [
  { valor: 0, nome: "Original" },
  { valor: -30, nome: "Esportiva" },
  { valor: -60, nome: "Baixa" },
  { valor: -90, nome: "No chão" },
];

export const REPAROS = [
  { valor: "antes", nome: "Antes" },
  { valor: "depois", nome: "Depois" },
];

/* Como o carro aparece quando a pessoa abre a garagem */
export const ESTADO_INICIAL = {
  carro: "suv",
  cor: "#c8141e", acabamento: "metalico",
  pelicula: 20, peliculaFrente: 100,
  roda: "original", corRoda: "#c9ccd1", aro: 17, pneu: "liso",
  altura: 0,
  reparo: "depois",
  noite: false, dentro: false,
};
