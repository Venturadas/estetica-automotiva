/* Transforma dados em texto e em endereços. Só funções puras: nada aqui mexe na página. */

const soDigitos = (valor) => String(valor ?? "").replace(/\D/g, "");

/* 45000 vira "45.000" */
export function milhar(valor) {
  const digitos = soDigitos(valor);
  return digitos && Number(digitos).toLocaleString("pt-BR");
}

/* ["MSIG", "Azul", "Porto"] vira "MSIG, Azul e Porto" */
export const listar = (nomes) => new Intl.ListFormat("pt-BR").format(nomes);

/* 5513997475360 vira "(13) 99747-5360" */
export const telefone = (numero) =>
  soDigitos(numero).replace(/^55(?=\d{10,11}$)/, "").replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

/* Link do WhatsApp com a mensagem pronta. Número sem código do país ganha o 55. */
export function linkWhatsapp(numero, mensagem) {
  let digitos = soDigitos(numero);
  if (!digitos) return null;
  if (digitos.length <= 11) digitos = `55${digitos}`;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensagem)}`;
}

/* O dono pode ter digitado "@oficina", "oficina" ou o endereço inteiro. */
export const usuarioDoInstagram = (valor) =>
  (valor ?? "").trim().replace(/^.*instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");

/* Endereços de mapa: ver na página, traçar rota no Google e no Waze */
export const mapaNaPagina = (endereco) => `https://www.google.com/maps?q=${encodeURIComponent(endereco)}&z=17&output=embed`;
export const rotaNoGoogle = (endereco) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(endereco)}`;
export const rotaNoWaze = (endereco) => `https://waze.com/ul?q=${encodeURIComponent(endereco)}&navigate=yes`;
