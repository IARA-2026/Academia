// Camada de serviços: valida usuários, protege senhas e emite tokens de acesso.
// O repositório cuida das consultas; nenhum SQL fica neste arquivo.
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const usuariosRepository = require('../database/usuarios.repository');

/**
 * Erro de regra de negócio que carrega o status HTTP da resposta.
 */
class ErroAplicacao extends Error {
  /**
   * @param {string} mensagem descrição segura do erro
   * @param {number} statusCode código HTTP associado ao erro
   */
  constructor(mensagem, statusCode) {
    super(mensagem);
    this.name = 'ErroAplicacao';
    this.statusCode = statusCode;
  }
}

/**
 * Valida os dados do cadastro e normaliza os campos textuais.
 *
 * @param {object} dados dados recebidos na requisição
 * @returns {{nome: string, email: string, senha: string}} dados normalizados
 * @throws {ErroAplicacao} 400 se os campos forem inválidos
 */
function validarCadastro(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new ErroAplicacao('Informe nome, e-mail e senha válidos.', 400);
  }

  const nome = typeof dados.nome === 'string' ? dados.nome.trim() : '';
  const email =
    typeof dados.email === 'string' ? dados.email.trim().toLowerCase() : '';
  const senha = typeof dados.senha === 'string' ? dados.senha : '';
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const tamanhoSenha = Buffer.byteLength(senha, 'utf8');

  if (
    nome.length < 2 ||
    nome.length > 80 ||
    !emailValido ||
    senha.length < 8 ||
    tamanhoSenha > 72
  ) {
    throw new ErroAplicacao(
      'Informe nome, e-mail válido e senha de 8 a 72 bytes.',
      400
    );
  }

  return { nome, email, senha };
}

/**
 * Monta a representação pública do usuário, sem incluir o hash da senha.
 *
 * @param {object} usuario registro obtido do repositório
 * @returns {{id: number, nome: string, email: string, papel: string}} dados públicos
 */
function formatarUsuario(usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papel: usuario.papel
  };
}

/**
 * Obtém o segredo JWT da configuração local.
 *
 * @returns {string} segredo usado para assinar tokens
 * @throws {Error} se JWT_SECRET não estiver configurado ou for muito curto
 */
function obterSegredoJwt() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET ausente ou muito curto.');
  }

  return process.env.JWT_SECRET;
}

/**
 * Cadastra um aluno com a senha protegida por bcrypt.
 *
 * O papel é definido no servidor para impedir que o cadastro público crie admins.
 *
 * @param {object} dados dados recebidos na requisição
 * @returns {Promise<{id: number, nome: string, email: string, papel: string}>} usuário criado
 * @throws {ErroAplicacao} 400 para dados inválidos ou 409 se o e-mail já estiver cadastrado
 * @throws {Error} se ocorrer falha no hash ou no banco de dados
 */
async function cadastrar(dados) {
  const cadastro = validarCadastro(dados);

  if (usuariosRepository.buscarPorEmail(cadastro.email)) {
    throw new ErroAplicacao('Este e-mail já está cadastrado.', 409);
  }

  const senhaHash = await bcrypt.hash(cadastro.senha, 12);

  try {
    const usuario = usuariosRepository.criar({
      nome: cadastro.nome,
      email: cadastro.email,
      senhaHash,
      papel: 'aluno'
    });

    return formatarUsuario(usuario);
  } catch (erro) {
    // UNIQUE no banco também impede duplicidade em cadastros simultâneos.
    if (erro.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new ErroAplicacao('Este e-mail já está cadastrado.', 409);
    }

    throw erro;
  }
}

/**
 * Confere as credenciais e emite um JWT com ID e papel do usuário.
 *
 * @param {object} dados e-mail e senha recebidos na requisição
 * @returns {Promise<{token: string, usuario: object}>} token e dados públicos
 * @throws {ErroAplicacao} 400 para entrada inválida ou 401 para credenciais incorretas
 * @throws {Error} se JWT_SECRET não estiver configurado ou ocorrer falha interna
 */
async function entrar(dados) {
  const email =
    dados && typeof dados.email === 'string'
      ? dados.email.trim().toLowerCase()
      : '';
  const senha = dados && typeof dados.senha === 'string' ? dados.senha : '';
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (
    !emailValido ||
    senha.length === 0 ||
    Buffer.byteLength(senha, 'utf8') > 72
  ) {
    throw new ErroAplicacao('Informe e-mail e senha válidos.', 400);
  }

  const usuario = usuariosRepository.buscarPorEmail(email);
  const senhaConfere =
    usuario && (await bcrypt.compare(senha, usuario.senha_hash));

  if (!senhaConfere) {
    throw new ErroAplicacao('E-mail ou senha inválidos.', 401);
  }

  const token = jwt.sign(
    { papel: usuario.papel },
    obterSegredoJwt(),
    {
      subject: String(usuario.id),
      expiresIn: '1h',
      algorithm: 'HS256'
    }
  );

  return {
    token,
    usuario: formatarUsuario(usuario)
  };
}

/**
 * Atualiza o nome e o e-mail do usuário autenticado.
 *
 * O ID vem do token, para que cada pessoa altere apenas o próprio perfil.
 *
 * @param {number|string} usuarioId identificador do usuário autenticado
 * @param {object} dados nome e e-mail recebidos na requisição
 * @returns {Promise<{id: number, nome: string, email: string, papel: string}>} dados públicos atualizados
 * @throws {ErroAplicacao} 400 para dados inválidos, 404 se o usuário não existir ou 409 para e-mail duplicado
 * @throws {Error} se ocorrer falha no banco de dados
 */
async function atualizarPerfil(usuarioId, dados) {
  const id = Number(usuarioId);

  if (!Number.isInteger(id) || id < 1) {
    throw new ErroAplicacao('ID do usuário inválido.', 400);
  }

  const nome = typeof dados?.nome === 'string' ? dados.nome.trim() : '';
  const email =
    typeof dados?.email === 'string'
      ? dados.email.trim().toLowerCase()
      : '';
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (nome.length < 2 || nome.length > 80 || !emailValido) {
    throw new ErroAplicacao('Informe nome e e-mail válidos.', 400);
  }

  const usuarioExistente = usuariosRepository.buscarPorId(id);

  if (!usuarioExistente) {
    throw new ErroAplicacao('Usuário não encontrado.', 404);
  }

  const emailEmUso = usuariosRepository.buscarPorEmail(email);

  if (emailEmUso && emailEmUso.id !== id) {
    throw new ErroAplicacao('Este e-mail já está cadastrado.', 409);
  }

  try {
    const usuario = usuariosRepository.atualizarPerfil(id, { nome, email });
    return formatarUsuario(usuario);
  } catch (erro) {
    if (erro.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new ErroAplicacao('Este e-mail já está cadastrado.', 409);
    }

    throw erro;
  }
}

/**
 * Confere a senha atual e salva o hash bcrypt da nova senha.
 *
 * A senha original nunca é armazenada nem devolvida pela API.
 *
 * @param {number|string} usuarioId identificador do usuário autenticado
 * @param {object} dados senha atual e nova senha
 * @returns {Promise<{mensagem: string}>} confirmação da alteração
 * @throws {ErroAplicacao} 400 para dados inválidos, 401 se a senha atual não confere ou 404 se o usuário não existir
 * @throws {Error} se ocorrer falha no hash ou no banco de dados
 */
async function alterarSenha(usuarioId, dados) {
  const id = Number(usuarioId);
  const senhaAtual =
    typeof dados?.senhaAtual === 'string' ? dados.senhaAtual : '';
  const novaSenha =
    typeof dados?.novaSenha === 'string' ? dados.novaSenha : '';

  if (
    !Number.isInteger(id) ||
    id < 1 ||
    senhaAtual.length === 0 ||
    novaSenha.length < 8 ||
    Buffer.byteLength(novaSenha, 'utf8') > 72
  ) {
    throw new ErroAplicacao(
      'Informe a senha atual e uma nova senha de 8 a 72 bytes.',
      400
    );
  }

  const usuario = usuariosRepository.buscarPorId(id);

  if (!usuario) {
    throw new ErroAplicacao('Usuário não encontrado.', 404);
  }

  const senhaConfere = await bcrypt.compare(
    senhaAtual,
    usuario.senha_hash
  );

  if (!senhaConfere) {
    throw new ErroAplicacao('A senha atual está incorreta.', 401);
  }

  const senhaHash = await bcrypt.hash(novaSenha, 12);
  usuariosRepository.atualizarSenha(id, senhaHash);

  return { mensagem: 'Senha alterada com sucesso.' };
}

/**
 * Lista os dados públicos dos alunos para a seleção administrativa de planos.
 *
 * @returns {object[]} alunos com id, nome e e-mail, sem hashes de senha
 * @throws {Error} se ocorrer falha na consulta ao banco de dados
 */
function listarAlunos() {
  return usuariosRepository.listarAlunos();
}

module.exports = {
  cadastrar,
  entrar,
  atualizarPerfil,
  alterarSenha,
  listarAlunos
};