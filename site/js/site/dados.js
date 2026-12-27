/* Lê o conteúdo do site, que mora em arquivos que o dono pode editar:
     conteudo/oficina.json    nome, contatos, vídeo, história e fotos
     conteudo/veiculos.json   marcas e modelos do formulário
   Os endereços não começam com "/" para o site funcionar também dentro de uma subpasta. */

const LIMITE_MS = 12000;

async function lerArquivo(caminho) {
  // Sem limite, uma conexão ruim deixaria a página "carregando" para sempre.
  // no-cache: confere se o arquivo mudou, para a edição do dono aparecer na hora.
  const resposta = await fetch(caminho, { cache: "no-cache", signal: AbortSignal.timeout(LIMITE_MS) });
  if (!resposta.ok) throw new Error(`${caminho}: o servidor respondeu ${resposta.status}`);
  const texto = await resposta.text();
  try {
    return JSON.parse(texto);
  } catch (erro) {
    // Aqui fica a pista para quem editou o arquivo; o visitante não vê esta mensagem
    console.error(`${caminho} tem um erro de digitação (vírgula ou aspas sobrando ou faltando):`, erro.message);
    throw erro;
  }
}

export const buscarOficina = () => lerArquivo("conteudo/oficina.json");
export const buscarVeiculos = async () => (await lerArquivo("conteudo/veiculos.json")).marcas;
