// Camada de rotas: consulta planos próprios e permite gestão administrativa.
// Cada rota restringe o acesso conforme o papel e a identidade autenticados.
const express = require('express');
const planosService = require('../services/planos.service');
const {
  autenticar,
  autorizarPapel
} = require('../middlewares/auth.middleware');

const router = express.Router();

// O aluno consulta somente o próprio plano, identificado pelo token.
router.get(
  '/meu',
  autenticar,
  autorizarPapel('aluno'),
  (req, res) => {
    res.json(planosService.consultarMeu(req.usuario.id));
  }
);

// Somente o administrador pode atribuir ou renovar planos de alunos.
router.put(
  '/:usuarioId',
  autenticar,
  autorizarPapel('admin'),
  (req, res) => {
    const plano = planosService.atribuir(
      req.params.usuarioId,
      req.body?.validade
    );

    res.json(plano);
  }
);

module.exports = router;