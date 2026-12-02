const API_URL = 'http://localhost:3000/api';

// ==================== CADASTRO ====================
const formCadastro = document.getElementById('form-cadastro');
if (formCadastro) {
    formCadastro.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nome = document.getElementById('name').value;
        const email = document.getElementById('email').value;
        const telefone = document.getElementById('phone').value;
        const senha = document.getElementById('password').value;

        try {
            const resposta = await fetch(`${API_URL}/cadastro`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, email, telefone, senha })
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                alert(dados.erro || 'Erro ao cadastrar.');
                return;
            }

            alert('Conta criada com sucesso! Faça login para entrar.');
            window.location.href = 'index.html';
        } catch (erro) {
            alert('Erro de conexão com o servidor. Verifique se o backend está rodando.');
        }
    });
}

// ==================== LOGIN ====================
const formLogin = document.getElementById('form-login');
if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('email').value;
        const senha = document.getElementById('password').value;

        try {
            const resposta = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, senha })
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                alert(dados.erro || 'E-mail ou senha inválidos.');
                return;
            }

            // Salva os dados do usuário logado no navegador
            localStorage.setItem('fitmanager_user', JSON.stringify(dados.usuario));
            window.location.href = 'dashboard.html';
        } catch (erro) {
            alert('Erro de conexão com o servidor. Verifique se o backend está rodando.');
        }
    });
}