// Camada de rotas: define os caminhos HTTP para cadastro e login.
// O serviço aplica as regras e a rota escolhe o status da resposta.
const express = require('express');
const usuariosService = require('../services/usuarios.service');
const {autenticar,autorizarPapel} = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/cadastro', async (req, res, next) => {
  try {
    const usuario = await usuariosService.cadastrar(req.body);
    return res.status(201).json(usuario);
  } catch (erro) {
    return next(erro);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const resultado = await usuariosService.entrar(req.body);
    return res.status(200).json(resultado);
  } catch (erro) {
    return next(erro);
  }
});

router.patch('/meu', autenticar, async (req, res, next) => {
  try {
    const usuario = await usuariosService.atualizarPerfil(
      req.usuario.id,
      req.body
    );

    return res.status(200).json(usuario);
  } catch (erro) {
    return next(erro);
  }
});

router.patch('/meu/senha', autenticar, async (req, res, next) => {
  try {
    const resultado = await usuariosService.alterarSenha(
      req.usuario.id,
      req.body
    );

    return res.status(200).json(resultado);
  } catch (erro) {
    return next(erro);
  }
});

router.get(
  '/alunos',
  autenticar,
  autorizarPapel('admin'),
  (req, res, next) => {
    try {
      return res.json(usuariosService.listarAlunos());
    } catch (erro) {
      return next(erro);
    }
  }
);

module.exports = router;