const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

// Middleware de segurança: bloqueia alterações se não for admin
function somenteAdmin(req, res, next) {
    const tipoUsuario = req.headers['x-user-tipo'];
    if (tipoUsuario !== 'admin') {
        return res.status(403).json({ erro: 'Acesso negado. Apenas administradores podem realizar esta ação.' });
    }
    next();
}

// ==================== AUTENTICAÇÃO ====================
app.post('/api/cadastro', async (req, res) => {
    try {
        const { nome, email, telefone, senha } = req.body;
        // Garante que qualquer cadastro pela tela pública seja sempre 'aluno'
        const [result] = await db.query(
            `INSERT INTO usuarios (nome, email, telefone, senha, tipo, status) VALUES (?, ?, ?, ?, 'aluno', 'ativo')`,
            [nome, email, telefone, senha]
        );
        res.status(201).json({ id: result.insertId, mensagem: 'Conta criada com sucesso!' });
    } catch (err) {
        res.status(400).json({ erro: 'E-mail já cadastrado ou dados inválidos.' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, senha } = req.body;
        const [rows] = await db.query(
            `SELECT id, nome, email, telefone, tipo, status FROM usuarios WHERE email = ? AND senha = ?`,
            [email, senha]
        );
        if (rows.length === 0) {
            return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
        }
        res.json({ usuario: rows[0] });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== PAINEL EXCLUSIVO DO ALUNO ====================
app.get('/api/meu-painel/:id', async (req, res) => {
    try {
        const alunoId = req.params.id;

        const [matriculas] = await db.query(`
            SELECT m.*, p.nome AS plano_nome, p.valor AS plano_valor
            FROM matriculas m
            JOIN planos p ON m.plano_id = p.id
            WHERE m.aluno_id = ?
            ORDER BY m.id DESC
        `, [alunoId]);

        const [pagamentos] = await db.query(`
            SELECT pg.*, pl.nome AS plano_nome
            FROM pagamentos pg
            JOIN matriculas m ON pg.matricula_id = m.id
            JOIN planos pl ON m.plano_id = pl.id
            WHERE m.aluno_id = ?
            ORDER BY pg.id DESC
        `, [alunoId]);

        const [frequencias] = await db.query(`
            SELECT id, data_hora FROM frequencia
            WHERE aluno_id = ?
            ORDER BY id DESC LIMIT 20
        `, [alunoId]);

        const [treinos] = await db.query(`
            SELECT id, nome_treino, exercicios FROM treinos
            WHERE aluno_id = ?
            ORDER BY id DESC
        `, [alunoId]);

        res.json({ matriculas, pagamentos, frequencias, treinos });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== DASHBOARD ADMIN ====================
app.get('/api/dashboard', somenteAdmin, async (req, res) => {
    try {
        const [[{ totalAlunos }]] = await db.query(`SELECT COUNT(*) as totalAlunos FROM usuarios WHERE tipo = 'aluno'`);
        const [[{ matriculasAtivas }]] = await db.query(`SELECT COUNT(*) as matriculasAtivas FROM matriculas WHERE status = 'ativa'`);
        const [[{ faturamento }]] = await db.query(`SELECT COALESCE(SUM(valor), 0) as faturamento FROM pagamentos WHERE status = 'pago'`);
        const [[{ frequenciaHoje }]] = await db.query(`SELECT COUNT(*) as frequenciaHoje FROM frequencia WHERE DATE(data_hora) = CURDATE()`);
        const [[{ pagamentosPendentes }]] = await db.query(`SELECT COUNT(*) as pagamentosPendentes FROM pagamentos WHERE status = 'pendente'`);

        res.json({ totalAlunos, matriculasAtivas, faturamento, frequenciaHoje, pagamentosPendentes });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== ALUNOS ====================
app.get('/api/alunos', somenteAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT u.*, p.nome as plano_nome 
            FROM usuarios u
            LEFT JOIN matriculas m ON u.id = m.aluno_id AND m.status = 'ativa'
            LEFT JOIN planos p ON m.plano_id = p.id
            WHERE u.tipo = 'aluno'
            ORDER BY u.id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/alunos', somenteAdmin, async (req, res) => {
    try {
        const { nome, email, telefone, senha, status } = req.body;
        const [result] = await db.query(
            `INSERT INTO usuarios (nome, email, telefone, senha, tipo, status) VALUES (?, ?, ?, ?, 'aluno', ?)`,
            [nome, email, telefone, senha || '123456', status || 'ativo']
        );
        res.status(201).json({ id: result.insertId });
    } catch (err) {
        res.status(400).json({ erro: err.message });
    }
});

app.delete('/api/alunos/:id', somenteAdmin, async (req, res) => {
    try {
        await db.query(`DELETE FROM usuarios WHERE id = ? AND tipo = 'aluno'`, [req.params.id]);
        res.json({ deletado: true });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== PLANOS ====================
app.get('/api/planos', async (req, res) => {
    try {
        const [rows] = await db.query(`SELECT * FROM planos`);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/planos', somenteAdmin, async (req, res) => {
    try {
        const { nome, valor, duracao_dias, descricao } = req.body;
        const [result] = await db.query(
            `INSERT INTO planos (nome, valor, duracao_dias, descricao) VALUES (?, ?, ?, ?)`,
            [nome, valor, duracao_dias, descricao]
        );
        res.status(201).json({ id: result.insertId });
    } catch (err) {
        res.status(400).json({ erro: err.message });
    }
});

app.delete('/api/planos/:id', somenteAdmin, async (req, res) => {
    try {
        await db.query(`DELETE FROM planos WHERE id = ?`, [req.params.id]);
        res.json({ deletado: true });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== MATRÍCULAS ====================
app.get('/api/matriculas', somenteAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT m.*, u.nome as aluno_nome, p.nome as plano_nome, p.valor as plano_valor
            FROM matriculas m
            JOIN usuarios u ON m.aluno_id = u.id
            JOIN planos p ON m.plano_id = p.id
            ORDER BY m.id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// Aluno solicita cancelamento da própria matrícula ativa
app.put('/api/matriculas/:id/solicitar-cancelamento', async (req, res) => {
    try {
        const { aluno_id } = req.body;
        const [result] = await db.query(
            `UPDATE matriculas SET status = 'cancelamento_solicitado' WHERE id = ? AND aluno_id = ? AND status = 'ativa'`,
            [req.params.id, aluno_id]
        );
        if (result.affectedRows === 0) {
            return res.status(400).json({ erro: 'Não foi possível solicitar o cancelamento.' });
        }
        res.json({ solicitado: true });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// Admin aprova ou recusa o cancelamento
app.put('/api/matriculas/:id/responder-cancelamento', somenteAdmin, async (req, res) => {
    try {
        const { acao } = req.body; // 'aprovar' ou 'recusar'
        const novoStatus = acao === 'aprovar' ? 'cancelada' : 'ativa';
        await db.query(`UPDATE matriculas SET status = ? WHERE id = ?`, [novoStatus, req.params.id]);
        res.json({ atualizado: true, status: novoStatus });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/matriculas', somenteAdmin, async (req, res) => {
    try {
        const { aluno_id, plano_id, data_inicio, data_fim } = req.body;
        const [result] = await db.query(
            `INSERT INTO matriculas (aluno_id, plano_id, data_inicio, data_fim, status) VALUES (?, ?, ?, ?, 'ativa')`,
            [aluno_id, plano_id, data_inicio, data_fim]
        );
        const matriculaId = result.insertId;

        const [planos] = await db.query(`SELECT valor FROM planos WHERE id = ?`, [plano_id]);
        if (planos.length > 0) {
            await db.query(
                `INSERT INTO pagamentos (matricula_id, valor, data_vencimento, status) VALUES (?, ?, ?, 'pendente')`,
                [matriculaId, planos[0].valor, data_inicio]
            );
        }
        res.status(201).json({ id: matriculaId });
    } catch (err) {
        res.status(400).json({ erro: err.message });
    }
});

// ==================== PAGAMENTOS ====================
app.get('/api/pagamentos', somenteAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT pg.*, u.nome as aluno_nome, pl.nome as plano_nome
            FROM pagamentos pg
            JOIN matriculas m ON pg.matricula_id = m.id
            JOIN usuarios u ON m.aluno_id = u.id
            JOIN planos pl ON m.plano_id = pl.id
            ORDER BY pg.id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.put('/api/pagamentos/:id/pagar', somenteAdmin, async (req, res) => {
    try {
        await db.query(
            `UPDATE pagamentos SET status = 'pago', data_pagamento = CURDATE() WHERE id = ?`,
            [req.params.id]
        );
        res.json({ pago: true });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// ==================== FREQUÊNCIA ====================
app.get('/api/frequencia', somenteAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT f.id, f.data_hora, u.nome as aluno_nome, u.email
            FROM frequencia f
            JOIN usuarios u ON f.aluno_id = u.id
            ORDER BY f.id DESC LIMIT 50
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/frequencia', somenteAdmin, async (req, res) => {
    try {
        const { aluno_id } = req.body;
        const [result] = await db.query(`INSERT INTO frequencia (aluno_id) VALUES (?)`, [aluno_id]);
        res.status(201).json({ id: result.insertId });
    } catch (err) {
        res.status(400).json({ erro: err.message });
    }
});

// ==================== TREINOS ====================
app.get('/api/treinos', somenteAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT t.*, u.nome as aluno_nome
            FROM treinos t
            JOIN usuarios u ON t.aluno_id = u.id
            ORDER BY t.id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/treinos', somenteAdmin, async (req, res) => {
    try {
        const { aluno_id, nome_treino, exercicios } = req.body;
        const [result] = await db.query(
            `INSERT INTO treinos (aluno_id, nome_treino, exercicios) VALUES (?, ?, ?)`,
            [aluno_id, nome_treino, exercicios]
        );
        res.status(201).json({ id: result.insertId });
    } catch (err) {
        res.status(400).json({ erro: err.message });
    }
});

app.delete('/api/treinos/:id', somenteAdmin, async (req, res) => {
    try {
        await db.query(`DELETE FROM treinos WHERE id = ?`, [req.params.id]);
        res.json({ deletado: true });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});