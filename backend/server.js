// server.js
// Servidor Express com CORS e rotas REST para o Consultório Ramos.

const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middlewares ────────────────────────────────────────────────────────────
app.use(cors());            // permite requisições de qualquer origem (dev local)
app.use(express.json());    // faz o parse do corpo JSON das requisições

// ── Helpers ────────────────────────────────────────────────────────────────
function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// ── Agendamentos ───────────────────────────────────────────────────────────

// POST /api/agendamentos — valida e insere um agendamento.
app.post('/api/agendamentos', (req, res) => {
  const body = req.body || {};
  const nomeCliente = body.nomeCliente;
  const servico = body.servico;
  const data = body.data;
  const horario = body.horario;

  // Campos opcionais: normaliza strings vazias para null.
  const email = isNonEmptyString(body.email) ? body.email.trim() : null;
  const telefone = isNonEmptyString(body.telefone) ? body.telefone.trim() : null;
  const observacoes = isNonEmptyString(body.observacoes) ? body.observacoes.trim() : null;

  const erros = [];
  if (!isNonEmptyString(nomeCliente)) erros.push('nomeCliente é obrigatório');
  if (!isNonEmptyString(servico)) erros.push('servico é obrigatório');
  if (!isNonEmptyString(data)) erros.push('data é obrigatória (formato YYYY-MM-DD)');
  if (!isNonEmptyString(horario)) erros.push('horario é obrigatório (formato HH:MM)');

  if (erros.length > 0) {
    return res.status(400).json({ error: 'Validação falhou', detalhes: erros });
  }

  const sql = `
    INSERT INTO agendamentos (nomeCliente, servico, data, horario, email, telefone, observacoes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [nomeCliente.trim(), servico.trim(), data.trim(), horario.trim(), email, telefone, observacoes],
    function (err) {
      if (err) {
        console.error('Erro ao inserir agendamento:', err.message);
        return res.status(500).json({ error: 'Erro ao salvar agendamento' });
      }

      res.status(201).json({
        id: this.lastID,
        nomeCliente: nomeCliente.trim(),
        servico: servico.trim(),
        data: data.trim(),
        horario: horario.trim(),
        email,
        telefone,
        observacoes,
        criadoEm: new Date().toISOString(),
      });
    }
  );
});

// GET /api/agendamentos — lista agendamentos ordenados por data e horário.
app.get('/api/agendamentos', (req, res) => {
  const sql = 'SELECT * FROM agendamentos ORDER BY data ASC, horario ASC';

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Erro ao listar agendamentos:', err.message);
      return res.status(500).json({ error: 'Erro ao listar agendamentos' });
    }
    res.json(rows);
  });
});

// ── Pré-Avaliação ──────────────────────────────────────────────────────────

// POST /api/pre-avaliacao — recebe o formulário completo e grava como JSON.
app.post('/api/pre-avaliacao', (req, res) => {
  const respostas = req.body;

  if (!respostas || typeof respostas !== 'object' || Array.isArray(respostas) || Object.keys(respostas).length === 0) {
    return res.status(400).json({ error: 'É necessário enviar um objeto JSON com as respostas' });
  }

  const json = JSON.stringify(respostas);
  const sql = 'INSERT INTO pre_avaliacoes (respostas) VALUES (?)';

  db.run(sql, [json], function (err) {
    if (err) {
      console.error('Erro ao salvar pré-avaliação:', err.message);
      return res.status(500).json({ error: 'Erro ao salvar pré-avaliação' });
    }

    res.status(201).json({
      id: this.lastID,
      respostas,
      criadoEm: new Date().toISOString(),
    });
  });
});

// GET /api/pre-avaliacao — consulta os registros salvos (respostas já convertidas para objeto).
app.get('/api/pre-avaliacao', (req, res) => {
  const sql = 'SELECT * FROM pre_avaliacoes ORDER BY criadoEm DESC, id DESC';

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Erro ao listar pré-avaliações:', err.message);
      return res.status(500).json({ error: 'Erro ao listar pré-avaliações' });
    }

    const resultado = rows.map((linha) => {
      let respostas;
      try {
        respostas = JSON.parse(linha.respostas);
      } catch (e) {
        respostas = linha.respostas; // fallback: retorna a string crua se o JSON estiver corrompido
      }
      return { ...linha, respostas };
    });

    res.json(resultado);
  });
});

// ── 404 ────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// ── Inicialização ──────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
