// Camada de rotas: registra check-ins e consulta o histórico do aluno.
// A identidade vem do token autenticado, nunca do corpo da requisição.
const express = require('express');
const checkinsService = require('../services/checkins.service');
const {
  autenticar,
  autorizarPapel
} = require('../middlewares/auth.middleware');

const router = express.Router();

// Só alunos autenticados podem registrar a própria entrada.
router.post(
  '/',
  autenticar,
  autorizarPapel('aluno'),
  (req, res) => {
    const checkin = checkinsService.registrar(req.usuario.id);
    res.status(201).json(checkin);
  }
);

// O ID autenticado limita o histórico aos check-ins do próprio aluno.
router.get(
  '/minhas',
  autenticar,
  autorizarPapel('aluno'),
  (req, res) => {
    res.json(checkinsService.listarMeus(req.usuario.id));
  }
);

module.exports = router;