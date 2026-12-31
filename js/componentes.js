
async function carregarComponente(id, caminho) {
  const elemento = document.getElementById(id);

  if (!elemento) return;

  try {
    const resposta = await fetch(caminho);

    if (!resposta.ok) {
      throw new Error(`Erro ao carregar ${caminho}`);
    }

    const html = await resposta.text();
    elemento.outerHTML = html;

  } catch (erro) {
    console.error('Erro ao carregar componente:', erro);
  }
}

await Promise.all([
  carregarComponente('site-header', '/componentes/header.html'),
  carregarComponente('site-footer', '/componentes/footer.html')
]);
