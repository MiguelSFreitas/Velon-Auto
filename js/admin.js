
import { supabase } from './supabase.js';

// ======================================================
// 1. CONFIGURAÇÕES
// ======================================================

const ADMIN_UID = '32283101-5159-47c0-ba98-e618e01349f6';

const BUCKET_IMAGENS = 'imagens';

// ======================================================
// 2. ELEMENTOS DA PÁGINA
// ======================================================

const areaLogin = document.getElementById('area-login');
const areaAdmin = document.getElementById('area-admin');

const formLogin = document.getElementById('form-login');
const formConteudo = document.getElementById('form-conteudo');

const mensagemLogin = document.getElementById('mensagem-login');
const mensagemAdmin = document.getElementById('mensagem-admin');

const listaConteudos = document.getElementById('lista-conteudos');

const btnSair = document.getElementById('btn-sair');
const btnSalvar = document.getElementById('btn-salvar');
const btnCancelar = document.getElementById('btn-cancelar');

const campoId = document.getElementById('conteudo-id');
const campoTitulo = document.getElementById('titulo');
const campoDescricao = document.getElementById('descricao');
const campoImagem = document.getElementById('imagem');
const campoVideo = document.getElementById('video-url');
const campoPlataforma = document.getElementById('plataforma');
const campoPublicado = document.getElementById('publicado');

let imagemAtual = null;

// ======================================================
// 3. VERIFICAR ADMINISTRADOR
// ======================================================

function usuarioEhAdmin(user) {
    return user && user.id === ADMIN_UID;
}

function mostrarLogin() {
    areaLogin.classList.remove('oculto');
    areaAdmin.classList.add('oculto');
    btnSair.classList.add('oculto');
}

function mostrarPainel() {
    areaLogin.classList.add('oculto');
    areaAdmin.classList.remove('oculto');
    btnSair.classList.remove('oculto');
}

async function verificarSessao() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        console.error('Erro ao verificar sessão:', error);
        mostrarLogin();
        return;
    }

    const user = data.session?.user;

    if (!user || !usuarioEhAdmin(user)) {
        if (user) {
            await supabase.auth.signOut();
        }

        mostrarLogin();
        return;
    }

    mostrarPainel();
    await carregarConteudos();
}

// ======================================================
// 4. LOGIN
// ======================================================

formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    mensagemLogin.textContent = 'Verificando acesso...';

    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value;

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: senha
    });

    if (error) {
        mensagemLogin.textContent = 'E-mail ou senha incorretos.';
        console.error('Erro no login:', error);
        return;
    }

    if (!usuarioEhAdmin(data.user)) {
        await supabase.auth.signOut();

        mensagemLogin.textContent = 'Esta conta não tem permissão administrativa.';
        return;
    }

    mensagemLogin.textContent = '';

    mostrarPainel();
    formLogin.reset();

    await carregarConteudos();
});

// ======================================================
// 5. SAIR DO PAINEL
// ======================================================

btnSair.addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        console.error('Erro ao sair:', error);
        mensagemAdmin.textContent = 'Não foi possível sair.';
        return;
    }

    formConteudo.reset();
    limparFormulario();
    mostrarLogin();
});

// ======================================================
// 6. VALIDAR USUÁRIO ANTES DE OPERAÇÕES
// ======================================================

async function obterAdministrador() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !usuarioEhAdmin(data.user)) {
        throw new Error('Acesso administrativo não autorizado.');
    }

    return data.user;
}

// ======================================================
// 7. ENVIAR IMAGEM PARA O SUPABASE STORAGE
// ======================================================

async function enviarImagem(arquivo, user) {
    if (!arquivo) {
        return null;
    }

    const tiposPermitidos = [
        'image/jpeg',
        'image/png',
        'image/webp'
    ];

    if (!tiposPermitidos.includes(arquivo.type)) {
        throw new Error('Formato inválido. Use JPG, PNG ou WEBP.');
    }

    if (arquivo.size > 5 * 1024 * 1024) {
        throw new Error('A imagem deve ter no máximo 5 MB.');
    }

    const extensao = arquivo.name.split('.').pop().toLowerCase();

    const nomeArquivo =
        `${user.id}/${Date.now()}-${crypto.randomUUID()}.${extensao}`;

    const { error } = await supabase.storage
        .from(BUCKET_IMAGENS)
        .upload(nomeArquivo, arquivo, {
            cacheControl: '3600',
            upsert: false
        });

    if (error) {
        throw error;
    }

    const { data } = supabase.storage
        .from(BUCKET_IMAGENS)
        .getPublicUrl(nomeArquivo);

    return data.publicUrl;
}

// ======================================================
// 8. SALVAR CONTEÚDO
// ======================================================

formConteudo.addEventListener('submit', async (event) => {
    event.preventDefault();

    btnSalvar.disabled = true;
    mensagemAdmin.textContent = 'Salvando conteúdo...';

    try {
        const user = await obterAdministrador();

        const titulo = campoTitulo.value.trim();
        const descricao = campoDescricao.value.trim();
        const videoUrl = campoVideo.value.trim();

        if (!titulo) {
            throw new Error('Informe o título do conteúdo.');
        }

        const urlValidada = new URL(videoUrl);

        if (!['http:', 'https:'].includes(urlValidada.protocol)) {
            throw new Error('Informe um link HTTP ou HTTPS válido.');
        }

        let imagemUrl = imagemAtual;

        const arquivo = campoImagem.files[0];

        if (arquivo) {
            imagemUrl = await enviarImagem(arquivo, user);
        }

        const conteudo = {
            titulo,
            descricao,
            imagem_url: imagemUrl,
            video_url: videoUrl,
            plataforma: campoPlataforma.value,
            publicado: campoPublicado.checked
        };

        const id = campoId.value;

        let resultado;

        if (id) {
            resultado = await supabase
                .from('conteudo')
                .update(conteudo)
                .eq('id', id);
        } else {
            resultado = await supabase
                .from('conteudo')
                .insert([conteudo]);
        }

        if (resultado.error) {
            throw resultado.error;
        }

        mensagemAdmin.textContent = id
            ? 'Conteúdo atualizado com sucesso!'
            : 'Conteúdo cadastrado com sucesso!';

        limparFormulario();

        await carregarConteudos();

    } catch (error) {
        console.error('Erro ao salvar conteúdo:', error);
        mensagemAdmin.textContent = error.message || 'Erro ao salvar conteúdo.';
    } finally {
        btnSalvar.disabled = false;
    }
});

// ======================================================
// 9. LISTAR CONTEÚDOS
// ======================================================

async function carregarConteudos() {
    listaConteudos.textContent = 'Carregando conteúdos...';

    try {
        await obterAdministrador();

        const { data, error } = await supabase
            .from('conteudo')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        listaConteudos.replaceChildren();

        if (!data || data.length === 0) {
            listaConteudos.textContent = 'Nenhum conteúdo cadastrado.';
            return;
        }

        data.forEach((conteudo) => {
            const item = document.createElement('article');
            item.className = 'conteudo-item';

            const titulo = document.createElement('h3');
            titulo.textContent = conteudo.titulo || 'Sem título';
            item.appendChild(titulo);

            if (conteudo.imagem_url) {
                const imagem = document.createElement('img');
                imagem.src = conteudo.imagem_url;
                imagem.alt = conteudo.titulo || 'Imagem do conteúdo';
                imagem.loading = 'lazy';
                item.appendChild(imagem);
            }

            const descricao = document.createElement('p');
            descricao.textContent = conteudo.descricao || '';
            item.appendChild(descricao);

            const plataforma = document.createElement('p');
            plataforma.textContent =
                `Plataforma: ${conteudo.plataforma || 'Não informada'}`;
            item.appendChild(plataforma);

            const status = document.createElement('p');
            status.textContent = conteudo.publicado
                ? 'Publicado'
                : 'Não publicado';
            item.appendChild(status);

            const acoes = document.createElement('div');
            acoes.className = 'acoes';

            const btnEditar = document.createElement('button');
            btnEditar.type = 'button';
            btnEditar.className = 'btn btn-editar';
            btnEditar.textContent = 'Editar';

            btnEditar.addEventListener('click', () => {
                editarConteudo(conteudo);
            });

            const btnExcluir = document.createElement('button');
            btnExcluir.type = 'button';
            btnExcluir.className = 'btn btn-excluir';
            btnExcluir.textContent = 'Excluir';

            btnExcluir.addEventListener('click', () => {
                excluirConteudo(conteudo.id);
            });

            acoes.appendChild(btnEditar);
            acoes.appendChild(btnExcluir);

            item.appendChild(acoes);
            listaConteudos.appendChild(item);
        });

    } catch (error) {
        console.error('Erro ao carregar conteúdos:', error);
        listaConteudos.textContent =
            'Erro ao carregar conteúdos. Verifique as permissões.';
    }
}

// ======================================================
// 10. EDITAR CONTEÚDO
// ======================================================

function editarConteudo(conteudo) {
    campoId.value = conteudo.id;
    campoTitulo.value = conteudo.titulo || '';
    campoDescricao.value = conteudo.descricao || '';
    campoVideo.value = conteudo.video_url || '';
    campoPlataforma.value = conteudo.plataforma || 'Instagram';
    campoPublicado.checked = conteudo.publicado;

    imagemAtual = conteudo.imagem_url || null;

    campoImagem.value = '';

    document.getElementById('titulo-formulario').textContent =
        'Editar conteúdo';

    btnSalvar.textContent = 'Atualizar conteúdo';
    btnCancelar.classList.remove('oculto');

    mensagemAdmin.textContent = 'Editando conteúdo selecionado.';

    formConteudo.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// ======================================================
// 11. EXCLUIR CONTEÚDO
// ======================================================

async function excluirConteudo(id) {
    const confirmar = confirm(
        'Tem certeza que deseja excluir este conteúdo?'
    );

    if (!confirmar) {
        return;
    }

    try {
        await obterAdministrador();

        const { error } = await supabase
            .from('conteudo')
            .delete()
            .eq('id', id);

        if (error) {
            throw error;
        }

        mensagemAdmin.textContent = 'Conteúdo excluído com sucesso!';

        await carregarConteudos();

    } catch (error) {
        console.error('Erro ao excluir:', error);
        mensagemAdmin.textContent = error.message || 'Erro ao excluir conteúdo.';
    }
}

// ======================================================
// 12. LIMPAR FORMULÁRIO
// ======================================================

function limparFormulario() {
    formConteudo.reset();

    campoId.value = '';
    imagemAtual = null;

    document.getElementById('titulo-formulario').textContent =
        'Cadastrar conteúdo';

    btnSalvar.textContent = 'Salvar conteúdo';
    btnCancelar.classList.add('oculto');

    mensagemAdmin.textContent = '';
}

btnCancelar.addEventListener('click', limparFormulario);

// ======================================================
// 13. INICIAR PAINEL
// ======================================================

supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session) {
        mostrarLogin();
    }
});

verificarSessao();
