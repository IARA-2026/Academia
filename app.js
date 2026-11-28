// Camada HTTP: configura o Express e conecta as rotas da aplicação.
// O tratamento centralizado converte erros dos serviços em respostas HTTP.
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('node:path');

const aulasService = require('./src/services/aulas.service');
const aulasRouter = require('./src/routes/aulas.routes');
const usuariosRouter = require('./src/routes/usuarios.routes');
const matriculasRouter = require('./src/routes/matriculas.routes');
const planosRouter = require('./src/routes/planos.routes');
const checkinsRouter = require('./src/routes/checkins.routes');

const app = express();
const port = Number(process.env.PORT) || 3000;

// Reduz tentativas automatizadas de adivinhar credenciais.
// Logins bem-sucedidos não contam para o limite.
const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    erro: 'Muitas tentativas de login. Tente novamente mais tarde.'
  }
});

// HSTS fica desativado para o HTTP local; deve ser habilitado ao publicar com HTTPS.
app.use(helmet({ strictTransportSecurity: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  const total = aulasService.contar();
  res.send(`Academia Fit: ${total} aulas na agenda.`);
});

app.use('/api/aulas', aulasRouter);

// Aplica o limite somente ao login, sem restringir as demais rotas de usuários.
app.use('/api/usuarios/login', limitadorLogin);
app.use('/api/usuarios', usuariosRouter);
app.use('/api/matriculas', matriculasRouter);
app.use('/api/planos', planosRouter);
app.use('/api/checkins', checkinsRouter);

// Middleware próprio: centraliza os erros e evita expor detalhes internos.
app.use((erro, req, res, next) => {
  if (res.headersSent) {
    return next(erro);
  }

  console.error(erro);

  const statusCode = erro.statusCode || 500;
  const mensagem =
    statusCode === 500 ? 'Erro interno do servidor.' : erro.message;

  return res.status(statusCode).json({ erro: mensagem });
});

app.listen(port, () => {
  console.log(`Servidor disponível em http://localhost:${port}`);
});