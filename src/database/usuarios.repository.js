// Camada de dados: concentra as consultas SQL de usuários.
// Consultas públicas selecionam apenas os campos necessários e usam parâmetros.
const db = require('./db');

/**
 * Busca um usuário pelo e-mail.
 *
 * O parâmetro SQL evita inserir o e-mail diretamente no texto da consulta.
 *
 * @param {string} email e-mail normalizado do usuário
 * @returns {object|null} registro interno encontrado ou null
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function buscarPorEmail(email) {
  return db
    .prepare('SELECT * FROM usuarios WHERE email = ?')
    .get(email) ?? null;
}

/**
 * Busca um usuário pelo ID.
 *
 * Esta consulta interna inclui o hash da senha; o serviço deve removê-lo
 * antes de enviar qualquer dado ao cliente.
 *
 * @param {number} id identificador do usuário
 * @returns {object|null} registro interno encontrado ou null
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function buscarPorId(id) {
  return db
    .prepare('SELECT * FROM usuarios WHERE id = ?')
    .get(id) ?? null;
}

/**
 * Cria um usuário.
 *
 * @param {{nome: string, email: string, senhaHash: string, papel: string}} dados dados validados
 * @returns {object} registro persistido, incluindo o hash interno da senha
 * @throws {Error} se o e-mail violar UNIQUE ou ocorrer falha no SQLite
 */
function criar(dados) {
  const resultado = db.prepare(`
    INSERT INTO usuarios (nome, email, senha_hash, papel)
    VALUES (?, ?, ?, ?)
  `).run(dados.nome, dados.email, dados.senhaHash, dados.papel);

  return buscarPorId(Number(resultado.lastInsertRowid));
}

/**
 * Atualiza nome e e-mail do usuário informado.
 *
 * O serviço deve fornecer o ID extraído do token autenticado, e não do corpo
 * da requisição, para que cada pessoa altere apenas o próprio perfil.
 *
 * @param {number} id identificador do usuário autenticado
 * @param {{nome: string, email: string}} dados dados já validados
 * @returns {object|null} registro atualizado ou null
 * @throws {Error} se o e-mail violar UNIQUE ou ocorrer falha no SQLite
 */
function atualizarPerfil(id, dados) {
  db.prepare(`
    UPDATE usuarios
    SET nome = ?, email = ?
    WHERE id = ?
  `).run(dados.nome, dados.email, id);

  return buscarPorId(id);
}

/**
 * Atualiza o hash da senha de um usuário.
 *
 * A senha original não é armazenada; o serviço deve enviar um hash bcrypt.
 *
 * @param {number} id identificador do usuário autenticado
 * @param {string} senhaHash hash bcrypt da nova senha
 * @returns {boolean} true se uma conta foi atualizada
 * @throws {Error} se ocorrer falha na atualização do SQLite
 */
function atualizarSenha(id, senhaHash) {
  const resultado = db.prepare(`
    UPDATE usuarios
    SET senha_hash = ?
    WHERE id = ?
  `).run(senhaHash, id);

  return resultado.changes > 0;
}

/**
 * Lista alunos para o formulário administrativo de planos.
 *
 * A consulta seleciona somente os campos necessários e nunca retorna hashes
 * de senha para a interface.
 *
 * @returns {object[]} alunos com id, nome e e-mail
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function listarAlunos() {
  return db.prepare(`
    SELECT id, nome, email
    FROM usuarios
    WHERE papel = 'aluno'
    ORDER BY nome COLLATE NOCASE
  `).all();
}

module.exports = {
  buscarPorEmail,
  buscarPorId,
  criar,
  atualizarPerfil,
  atualizarSenha,
  listarAlunos
};