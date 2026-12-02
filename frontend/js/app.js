const API_URL = 'http://localhost:3000/api';

// Verifica se o usuário está logado
const usuarioLogado = JSON.parse(localStorage.getItem('fitmanager_user'));
if (!usuarioLogado) {
    window.location.href = 'index.html';
}

const isAdmin = usuarioLogado.tipo === 'admin';

// Cabeçalho padrão enviado para o backend validar permissão
function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'x-user-tipo': usuarioLogado.tipo
    };
}

// Preenche dados do perfil no topo
document.getElementById('user-name').textContent = usuarioLogado.nome;
document.getElementById('user-avatar').textContent = usuarioLogado.nome.charAt(0).toUpperCase();
document.getElementById('user-role').textContent = isAdmin ? 'Gestor da academia' : 'Área do Aluno';

// Logout
document.getElementById('btn-logout').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('fitmanager_user');
    window.location.href = 'index.html';
});

const sidebarNav = document.getElementById('sidebar-nav');
const appContent = document.getElementById('app-content');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');

function formatarMoeda(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(dataStr) {
    if (!dataStr) return '-';
    return new Date(dataStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function badgeStatus(status) {
    if (status === 'ativo' || status === 'ativa' || status === 'pago') {
        return `<span class="status active-status">${status}</span>`;
    }
    if (status === 'pendente' || status === 'cancelamento_solicitado') {
        return `<span class="status pending-status">${status === 'cancelamento_solicitado' ? 'cancelamento solicitado' : status}</span>`;
    }
    return `<span class="status inactive-status">${status}</span>`;
}

// Configura o menu lateral conforme o tipo de usuário
function configurarMenu() {
    if (isAdmin) {
        sidebarNav.innerHTML = `
            <a href="#" data-page="dashboard" class="active">Dashboard</a>
            <a href="#" data-page="alunos">Alunos</a>
            <a href="#" data-page="planos">Planos</a>
            <a href="#" data-page="matriculas">Matrículas</a>
            <a href="#" data-page="pagamentos">Pagamentos</a>
            <a href="#" data-page="frequencia">Frequência</a>
            <a href="#" data-page="treinos">Treinos</a>
        `;
    } else {
        sidebarNav.innerHTML = `
            <a href="#" data-page="aluno-inicio" class="active">Meu Painel</a>
            <a href="#" data-page="aluno-treinos">Meus Treinos</a>
            <a href="#" data-page="aluno-financeiro">Plano e Pagamentos</a>
            <a href="#" data-page="aluno-frequencia">Minha Frequência</a>
        `;
    }

    const navLinks = document.querySelectorAll('#sidebar-nav a');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            carregarPagina(link.dataset.page);
        });
    });
}

// Roteador de telas
async function carregarPagina(pagina) {
    // Bloqueia acesso de aluno às páginas de admin
    if (!isAdmin && !pagina.startsWith('aluno-')) {
        return renderAlunoPainel('inicio');
    }

    if (pagina === 'dashboard') await renderDashboard();
    if (pagina === 'alunos') await renderAlunos();
    if (pagina === 'planos') await renderPlanos();
    if (pagina === 'matriculas') await renderMatriculas();
    if (pagina === 'pagamentos') await renderPagamentos();
    if (pagina === 'frequencia') await renderFrequencia();
    if (pagina === 'treinos') await renderTreinos();

    if (pagina === 'aluno-inicio') await renderAlunoPainel('inicio');
    if (pagina === 'aluno-treinos') await renderAlunoPainel('treinos');
    if (pagina === 'aluno-financeiro') await renderAlunoPainel('financeiro');
    if (pagina === 'aluno-frequencia') await renderAlunoPainel('frequencia');
}

// =========================================================================
// ÁREA EXCLUSIVA DO ALUNO (SOMENTE LEITURA + SOLICITAR CANCELAMENTO)
// =========================================================================
async function renderAlunoPainel(aba) {
    const res = await fetch(`${API_URL}/meu-painel/${usuarioLogado.id}`);
    const dados = await res.json();

    const matriculaAtiva = dados.matriculas.find(m => m.status === 'ativa' || m.status === 'cancelamento_solicitado') || dados.matriculas[0];
    const pendentes = dados.pagamentos.filter(p => p.status === 'pendente').length;

    if (aba === 'inicio') {
        pageTitle.textContent = 'Meu Painel';
        pageSubtitle.textContent = 'Acompanhe seu plano, treinos e frequência.';

        appContent.innerHTML = `
            <section class="welcome">
                <div>
                    <h2>Olá, ${usuarioLogado.nome}!</h2>
                    <p>Confira o resumo da sua jornada na academia.</p>
                </div>
            </section>

            <section class="stats">
                <div class="stat-card">
                    <span>Meu Plano Atual</span>
                    <h2>${matriculaAtiva ? matriculaAtiva.plano_nome : 'Sem plano'}</h2>
                    <small>${matriculaAtiva ? 'Válido até ' + formatarData(matriculaAtiva.data_fim) : 'Procure a recepção'}</small>
                </div>
                <div class="stat-card">
                    <span>Status da Conta</span>
                    <h2>${usuarioLogado.status.toUpperCase()}</h2>
                    <small>Situação cadastral</small>
                </div>
                <div class="stat-card">
                    <span>Fichas de Treino</span>
                    <h2>${dados.treinos.length}</h2>
                    <small>Treinos prescritos</small>
                </div>
                <div class="stat-card">
                    <span>Pagamentos Pendentes</span>
                    <h2>${pendentes}</h2>
                    <small>Mensalidades em aberto</small>
                </div>
            </section>

            <div class="panel">
                <div class="panel-header">
                    <h3>Minha Ficha de Treino</h3>
                </div>
                ${dados.treinos.length > 0 ? `
                    <table>
                        <thead>
                            <tr>
                                <th>Ficha</th>
                                <th>Exercícios</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dados.treinos.map(t => `
                                <tr>
                                    <td><strong>${t.nome_treino}</strong></td>
                                    <td>${t.exercicios}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<p style="color:#9da89e; font-size:13px;">Nenhum treino cadastrado pelo instrutor ainda.</p>'}
            </div>
        `;
    }

    if (aba === 'treinos') {
        pageTitle.textContent = 'Meus Treinos';
        pageSubtitle.textContent = 'Fichas prescritas para você.';

        appContent.innerHTML = `
            <div class="panel">
                ${dados.treinos.length > 0 ? `
                    <table>
                        <thead>
                            <tr>
                                <th>Ficha</th>
                                <th>Exercícios</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dados.treinos.map(t => `
                                <tr>
                                    <td><strong>${t.nome_treino}</strong></td>
                                    <td>${t.exercicios}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<p style="color:#9da89e; font-size:13px;">Você ainda não possui treinos cadastrados.</p>'}
            </div>
        `;
    }

    if (aba === 'financeiro') {
        pageTitle.textContent = 'Plano e Pagamentos';
        pageSubtitle.textContent = 'Seu histórico de matrículas e mensalidades.';

        appContent.innerHTML = `
            <div class="panel" style="margin-bottom: 20px;">
                <div class="panel-header"><h3>Minhas Matrículas</h3></div>
                <table>
                    <thead>
                        <tr>
                            <th>Plano</th>
                            <th>Início</th>
                            <th>Vencimento</th>
                            <th>Status</th>
                            <th>Ação</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dados.matriculas.map(m => `
                            <tr>
                                <td><strong>${m.plano_nome}</strong></td>
                                <td>${formatarData(m.data_inicio)}</td>
                                <td>${formatarData(m.data_fim)}</td>
                                <td>${badgeStatus(m.status)}</td>
                                <td>
                                    ${m.status === 'ativa'
                                        ? `<button class="btn-danger" onclick="solicitarCancelamento(${m.id})">Solicitar Cancelamento</button>`
                                        : m.status === 'cancelamento_solicitado'
                                            ? '<small style="color:#f59e0b;">Aguardando análise</small>'
                                            : '-'}
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="5">Nenhuma matrícula encontrada.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <div class="panel">
                <div class="panel-header"><h3>Meus Pagamentos</h3></div>
                <table>
                    <thead>
                        <tr>
                            <th>Plano</th>
                            <th>Valor</th>
                            <th>Vencimento</th>
                            <th>Data Pagamento</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dados.pagamentos.map(pg => `
                            <tr>
                                <td>${pg.plano_nome}</td>
                                <td><strong>${formatarMoeda(pg.valor)}</strong></td>
                                <td>${formatarData(pg.data_vencimento)}</td>
                                <td>${formatarData(pg.data_pagamento)}</td>
                                <td>${badgeStatus(pg.status)}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="5">Nenhum pagamento registrado.</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    }

    if (aba === 'frequencia') {
        pageTitle.textContent = 'Minha Frequência';
        pageSubtitle.textContent = 'Últimos registros de entrada na academia.';

        appContent.innerHTML = `
            <div class="panel">
                <table>
                    <thead>
                        <tr>
                            <th>Registro</th>
                            <th>Data e Hora da Entrada</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dados.frequencias.map((f, index) => `
                            <tr>
                                <td>Check-in #${dados.frequencias.length - index}</td>
                                <td>${new Date(f.data_hora).toLocaleString('pt-BR')}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="2">Nenhuma entrada registrada ainda.</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    }
}

async function solicitarCancelamento(matriculaId) {
    if (!confirm('Deseja enviar um pedido de cancelamento deste plano para a academia?')) return;
    const res = await fetch(`${API_URL}/matriculas/${matriculaId}/solicitar-cancelamento`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ aluno_id: usuarioLogado.id })
    });
    if (res.ok) {
        alert('Pedido de cancelamento enviado! Aguarde a confirmação da administração.');
        renderAlunoPainel('financeiro');
    }
}

// =========================================================================
// ÁREA EXCLUSIVA DO ADMINISTRADOR (GESTÃO COMPLETA)
// =========================================================================

// 1. DASHBOARD
async function renderDashboard() {
    pageTitle.textContent = 'Dashboard';
    pageSubtitle.textContent = 'Bem-vindo ao painel de gerenciamento.';

    const [statsRes, alunosRes] = await Promise.all([
        fetch(`${API_URL}/dashboard`, { headers: authHeaders() }),
        fetch(`${API_URL}/alunos`, { headers: authHeaders() })
    ]);
    const stats = await statsRes.json();
    const alunos = await alunosRes.json();

    const ativos = alunos.filter(a => a.status === 'ativo').length;
    const inativos = alunos.filter(a => a.status !== 'ativo').length;

    appContent.innerHTML = `
        <section class="welcome">
            <div>
                <h2>Olá, ${usuarioLogado.nome}!</h2>
                <p>Acompanhe os principais indicadores da sua academia em tempo real.</p>
            </div>
        </section>

        <section class="stats">
            <div class="stat-card">
                <span>Total de alunos</span>
                <h2>${stats.totalAlunos}</h2>
                <small>Alunos cadastrados</small>
            </div>
            <div class="stat-card">
                <span>Matrículas ativas</span>
                <h2>${stats.matriculasAtivas}</h2>
                <small>Planos em andamento</small>
            </div>
            <div class="stat-card">
                <span>Faturamento recebido</span>
                <h2>${formatarMoeda(stats.faturamento)}</h2>
                <small>Pagamentos confirmados</small>
            </div>
            <div class="stat-card">
                <span>Frequência hoje</span>
                <h2>${stats.frequenciaHoje}</h2>
                <small>Entradas registradas</small>
            </div>
        </section>

        <section class="dashboard-content">
            <div class="panel">
                <div class="panel-header">
                    <h3>Últimos alunos</h3>
                    <a href="#" onclick="document.querySelector('[data-page=alunos]').click()">Ver todos</a>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Aluno</th>
                            <th>Plano</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${alunos.slice(0, 5).map(a => `
                            <tr>
                                <td>${a.nome}</td>
                                <td>${a.plano_nome || 'Sem plano'}</td>
                                <td>${badgeStatus(a.status)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div class="panel">
                <div class="panel-header">
                    <h3>Resumo da academia</h3>
                </div>
                <div class="summary-item">
                    <span>Alunos ativos</span>
                    <strong>${ativos}</strong>
                </div>
                <div class="summary-item">
                    <span>Alunos inativos / pendentes</span>
                    <strong>${inativos}</strong>
                </div>
                <div class="summary-item">
                    <span>Pagamentos pendentes</span>
                    <strong>${stats.pagamentosPendentes}</strong>
                </div>
            </div>
        </section>
    `;
}

// 2. ALUNOS
async function renderAlunos() {
    pageTitle.textContent = 'Alunos';
    pageSubtitle.textContent = 'Cadastre e gerencie os alunos da academia.';

    const res = await fetch(`${API_URL}/alunos`, { headers: authHeaders() });
    const alunos = await res.json();

    appContent.innerHTML = `
        <form id="form-novo-aluno" class="inline-form">
            <input type="text" id="aluno-nome" placeholder="Nome completo" required>
            <input type="email" id="aluno-email" placeholder="E-mail" required>
            <input type="tel" id="aluno-tel" placeholder="Telefone" required>
            <select id="aluno-status">
                <option value="ativo">Ativo</option>
                <option value="pendente">Pendente</option>
                <option value="inativo">Inativo</option>
            </select>
            <button type="submit">+ Cadastrar Aluno</button>
        </form>

        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>E-mail</th>
                        <th>Telefone</th>
                        <th>Plano Atual</th>
                        <th>Status</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${alunos.map(a => `
                        <tr>
                            <td>${a.nome}</td>
                            <td>${a.email}</td>
                            <td>${a.telefone || '-'}</td>
                            <td>${a.plano_nome || 'Sem plano'}</td>
                            <td>${badgeStatus(a.status)}</td>
                            <td><button class="btn-danger" onclick="deletarAluno(${a.id})">Excluir</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('form-novo-aluno').addEventListener('submit', async (e) => {
        e.preventDefault();
        await fetch(`${API_URL}/alunos`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                nome: document.getElementById('aluno-nome').value,
                email: document.getElementById('aluno-email').value,
                telefone: document.getElementById('aluno-tel').value,
                status: document.getElementById('aluno-status').value
            })
        });
        renderAlunos();
    });
}

async function deletarAluno(id) {
    if (!confirm('Deseja excluir este aluno?')) return;
    await fetch(`${API_URL}/alunos/${id}`, { method: 'DELETE', headers: authHeaders() });
    renderAlunos();
}

// 3. PLANOS
async function renderPlanos() {
    pageTitle.textContent = 'Planos';
    pageSubtitle.textContent = 'Configure os planos e valores da academia.';

    const res = await fetch(`${API_URL}/planos`, { headers: authHeaders() });
    const planos = await res.json();

    appContent.innerHTML = `
        <form id="form-novo-plano" class="inline-form">
            <input type="text" id="plano-nome" placeholder="Nome do plano (ex: Anual)" required>
            <input type="number" step="0.01" id="plano-valor" placeholder="Valor (R$)" required>
            <input type="number" id="plano-dias" placeholder="Duração (em dias)" required>
            <input type="text" id="plano-desc" placeholder="Descrição breve">
            <button type="submit">+ Criar Plano</button>
        </form>

        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Plano</th>
                        <th>Valor</th>
                        <th>Duração</th>
                        <th>Descrição</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${planos.map(p => `
                        <tr>
                            <td><strong>${p.nome}</strong></td>
                            <td>${formatarMoeda(p.valor)}</td>
                            <td>${p.duracao_dias} dias</td>
                            <td>${p.descricao || '-'}</td>
                            <td><button class="btn-danger" onclick="deletarPlano(${p.id})">Excluir</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('form-novo-plano').addEventListener('submit', async (e) => {
        e.preventDefault();
        await fetch(`${API_URL}/planos`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                nome: document.getElementById('plano-nome').value,
                valor: document.getElementById('plano-valor').value,
                duracao_dias: document.getElementById('plano-dias').value,
                descricao: document.getElementById('plano-desc').value
            })
        });
        renderPlanos();
    });
}

async function deletarPlano(id) {
    if (!confirm('Deseja excluir este plano?')) return;
    await fetch(`${API_URL}/planos/${id}`, { method: 'DELETE', headers: authHeaders() });
    renderPlanos();
}

// 4. MATRÍCULAS
async function renderMatriculas() {
    pageTitle.textContent = 'Matrículas';
    pageSubtitle.textContent = 'Vincule alunos a planos (gera cobrança automaticamente).';

    const [matRes, aluRes, plaRes] = await Promise.all([
        fetch(`${API_URL}/matriculas`, { headers: authHeaders() }),
        fetch(`${API_URL}/alunos`, { headers: authHeaders() }),
        fetch(`${API_URL}/planos`, { headers: authHeaders() })
    ]);
    const matriculas = await matRes.json();
    const alunos = await aluRes.json();
    const planos = await plaRes.json();

    const hoje = new Date().toISOString().split('T')[0];

    appContent.innerHTML = `
        <form id="form-nova-matricula" class="inline-form">
            <select id="mat-aluno" required>
                <option value="">Selecione o aluno...</option>
                ${alunos.map(a => `<option value="${a.id}">${a.nome}</option>`).join('')}
            </select>
            <select id="mat-plano" required>
                <option value="">Selecione o plano...</option>
                ${planos.map(p => `<option value="${p.id}" data-dias="${p.duracao_dias}">${p.nome} (${formatarMoeda(p.valor)})</option>`).join('')}
            </select>
            <input type="date" id="mat-inicio" value="${hoje}" required>
            <button type="submit">+ Realizar Matrícula</button>
        </form>

        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Aluno</th>
                        <th>Plano</th>
                        <th>Início</th>
                        <th>Vencimento</th>
                        <th>Status</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${matriculas.map(m => `
                        <tr>
                            <td>${m.aluno_nome}</td>
                            <td>${m.plano_nome}</td>
                            <td>${formatarData(m.data_inicio)}</td>
                            <td>${formatarData(m.data_fim)}</td>
                            <td>${badgeStatus(m.status)}</td>
                            <td>
                                ${m.status === 'cancelamento_solicitado' ? `
                                    <button class="btn-danger" onclick="responderCancelamento(${m.id}, 'aprovar')">Aprovar Cancelamento</button>
                                    <button class="btn-pay" onclick="responderCancelamento(${m.id}, 'recusar')">Recusar</button>
                                ` : m.status === 'ativa' ? `
                                    <button class="btn-danger" onclick="responderCancelamento(${m.id}, 'aprovar')">Cancelar</button>
                                ` : '-'}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('form-nova-matricula').addEventListener('submit', async (e) => {
        e.preventDefault();
        const selectPlano = document.getElementById('mat-plano');
        const dias = Number(selectPlano.options[selectPlano.selectedIndex].dataset.dias || 30);
        const inicio = document.getElementById('mat-inicio').value;

        const dataFim = new Date(inicio);
        dataFim.setDate(dataFim.getDate() + dias);

        await fetch(`${API_URL}/matriculas`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                aluno_id: document.getElementById('mat-aluno').value,
                plano_id: selectPlano.value,
                data_inicio: inicio,
                data_fim: dataFim.toISOString().split('T')[0]
            })
        });
        renderMatriculas();
    });
}

async function responderCancelamento(matriculaId, acao) {
    const texto = acao === 'aprovar' ? 'confirmar o cancelamento desta matrícula' : 'recusar o pedido e manter a matrícula ativa';
    if (!confirm(`Deseja ${texto}?`)) return;
    await fetch(`${API_URL}/matriculas/${matriculaId}/responder-cancelamento`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ acao })
    });
    renderMatriculas();
}

// 5. PAGAMENTOS
async function renderPagamentos() {
    pageTitle.textContent = 'Pagamentos';
    pageSubtitle.textContent = 'Controle financeiro e baixa de mensalidades.';

    const res = await fetch(`${API_URL}/pagamentos`, { headers: authHeaders() });
    const pagamentos = await res.json();

    appContent.innerHTML = `
        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Aluno</th>
                        <th>Plano</th>
                        <th>Valor</th>
                        <th>Vencimento</th>
                        <th>Data Pagamento</th>
                        <th>Status</th>
                        <th>Ação</th>
                    </tr>
                </thead>
                <tbody>
                    ${pagamentos.map(pg => `
                        <tr>
                            <td>${pg.aluno_nome}</td>
                            <td>${pg.plano_nome}</td>
                            <td><strong>${formatarMoeda(pg.valor)}</strong></td>
                            <td>${formatarData(pg.data_vencimento)}</td>
                            <td>${formatarData(pg.data_pagamento)}</td>
                            <td>${badgeStatus(pg.status)}</td>
                            <td>
                                ${pg.status !== 'pago'
                                    ? `<button class="btn-pay" onclick="confirmarPagamento(${pg.id})">Dar Baixa</button>`
                                    : '-'}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

async function confirmarPagamento(id) {
    await fetch(`${API_URL}/pagamentos/${id}/pagar`, { method: 'PUT', headers: authHeaders() });
    renderPagamentos();
}

// 6. FREQUÊNCIA
async function renderFrequencia() {
    pageTitle.textContent = 'Frequência';
    pageSubtitle.textContent = 'Registre a entrada (check-in) dos alunos na catraca.';

    const [freqRes, aluRes] = await Promise.all([
        fetch(`${API_URL}/frequencia`, { headers: authHeaders() }),
        fetch(`${API_URL}/alunos`, { headers: authHeaders() })
    ]);
    const frequencias = await freqRes.json();
    const alunos = await aluRes.json();

    appContent.innerHTML = `
        <form id="form-checkin" class="inline-form">
            <select id="freq-aluno" required>
                <option value="">Selecione o aluno para registrar entrada...</option>
                ${alunos.map(a => `<option value="${a.id}">${a.nome} (${a.email})</option>`).join('')}
            </select>
            <button type="submit">Registrar Entrada (Check-in)</button>
        </form>

        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Aluno</th>
                        <th>E-mail</th>
                        <th>Data e Hora da Entrada</th>
                    </tr>
                </thead>
                <tbody>
                    ${frequencias.map(f => `
                        <tr>
                            <td><strong>${f.aluno_nome}</strong></td>
                            <td>${f.email}</td>
                            <td>${new Date(f.data_hora).toLocaleString('pt-BR')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('form-checkin').addEventListener('submit', async (e) => {
        e.preventDefault();
        await fetch(`${API_URL}/frequencia`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ aluno_id: document.getElementById('freq-aluno').value })
        });
        renderFrequencia();
    });
}

// 7. TREINOS
async function renderTreinos() {
    pageTitle.textContent = 'Treinos';
    pageSubtitle.textContent = 'Monte e atribua fichas de treino aos alunos.';

    const [treRes, aluRes] = await Promise.all([
        fetch(`${API_URL}/treinos`, { headers: authHeaders() }),
        fetch(`${API_URL}/alunos`, { headers: authHeaders() })
    ]);
    const treinos = await treRes.json();
    const alunos = await aluRes.json();

    appContent.innerHTML = `
        <form id="form-novo-treino" class="inline-form">
            <select id="treino-aluno" required>
                <option value="">Selecione o aluno...</option>
                ${alunos.map(a => `<option value="${a.id}">${a.nome}</option>`).join('')}
            </select>
            <input type="text" id="treino-nome" placeholder="Nome (ex: Treino A - Superior)" required>
            <input type="text" id="treino-exercicios" placeholder="Exercícios (ex: Supino 4x12, Puxada 4x12)" required>
            <button type="submit">+ Salvar Treino</button>
        </form>

        <div class="panel">
            <table>
                <thead>
                    <tr>
                        <th>Aluno</th>
                        <th>Ficha</th>
                        <th>Exercícios</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${treinos.map(t => `
                        <tr>
                            <td><strong>${t.aluno_nome}</strong></td>
                            <td>${t.nome_treino}</td>
                            <td>${t.exercicios}</td>
                            <td><button class="btn-danger" onclick="deletarTreino(${t.id})">Excluir</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('form-novo-treino').addEventListener('submit', async (e) => {
        e.preventDefault();
        await fetch(`${API_URL}/treinos`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                aluno_id: document.getElementById('treino-aluno').value,
                nome_treino: document.getElementById('treino-nome').value,
                exercicios: document.getElementById('treino-exercicios').value
            })
        });
        renderTreinos();
    });
}

async function deletarTreino(id) {
    if (!confirm('Deseja excluir este treino?')) return;
    await fetch(`${API_URL}/treinos/${id}`, { method: 'DELETE', headers: authHeaders() });
    renderTreinos();
}

// Inicialização
configurarMenu();
carregarPagina(isAdmin ? 'dashboard' : 'aluno-inicio');