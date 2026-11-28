// Camada de rotas: conecta cadastro, login, perfil e consulta de alunos.
// O ID do perfil vem do token; a listagem de alunos exige papel de admin.
const express = require('express');
const usuariosService = require('../services/usuarios.service');
const {
  autenticar,
  autorizarPapel
} = require('../middlewares/auth.middleware');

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

// Usa o ID autenticado do token para alterar somente o próprio perfil.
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

// A senha alterada pertence ao usuário autenticado, identificado pelo token.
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

// A lista é restrita ao admin para uso no gerenciamento de planos.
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