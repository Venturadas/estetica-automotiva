/* Já abre na tela do endereço (ex.: /#orcamento), sem mostrar o Início antes.
   É um script comum, e não um módulo, porque precisa rodar antes de a página ser pintada.
   Ele fica num arquivo, e não dentro do HTML, porque a regra de segurança do site
   (Content-Security-Policy, em vercel.json) proíbe código solto na página. */
{
  const telas = [...document.querySelectorAll(".tela")];
  const pedida = telas.find((tela) => `#${tela.id}` === location.hash) ?? telas[0];
  for (const tela of telas) tela.classList.toggle("fora", tela !== pedida);
}
