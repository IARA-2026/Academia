// Camada de dados: concentra as consultas SQL dos planos.
// Os valores são enviados como parâmetros para evitar montar SQL com dados externos.
const db = require('./db');

/**
 * Busca o plano atualmente associado ao aluno.
 *
 * @param {number} usuarioId identificador do aluno
 * @returns {object|null} plano encontrado ou null
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function buscarPorUsuario(usuarioId) {
  return db.prepare(`
    SELECT id, usuario_id, validade
    FROM planos
    WHERE usuario_id = ?
  `).get(usuarioId) ?? null;
}

/**
 * Cria ou renova o plano do aluno.
 *
 * A restrição UNIQUE de usuario_id mantém somente um plano por aluno;
 * a renovação atualiza a validade desse registro.
 *
 * @param {number} usuarioId identificador do aluno
 * @param {string} validade data de validade no formato AAAA-MM-DD
 * @returns {object} plano salvo
 * @throws {Error} se ocorrer falha no SQLite ou violação de restrição
 */
function salvar(usuarioId, validade) {
  db.prepare(`
    INSERT INTO planos (usuario_id, validade)
    VALUES (?, ?)
    ON CONFLICT(usuario_id)
    DO UPDATE SET validade = excluded.validade
  `).run(usuarioId, validade);

  return buscarPorUsuario(usuarioId);
}

/**
 * Busca o plano do aluno quando ele ainda é válido na data informada.
 *
 * @param {number} usuarioId identificador do aluno
 * @param {string} dataReferencia data de comparação no formato AAAA-MM-DD
 * @returns {object|null} plano válido ou null
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function buscarValidoNaData(usuarioId, dataReferencia) {
  return db.prepare(`
    SELECT id, usuario_id, validade
    FROM planos
    WHERE usuario_id = ? AND validade >= ?
  `).get(usuarioId, dataReferencia) ?? null;
}

/**
 * Confere se o identificador pertence a uma conta de aluno.
 *
 * A consulta evita atribuir plano a uma conta administrativa.
 *
 * @param {number} usuarioId identificador da conta
 * @returns {boolean} true se a conta for de aluno
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function existeAluno(usuarioId) {
  return Boolean(db.prepare(`
    SELECT 1
    FROM usuarios
    WHERE id = ? AND papel = 'aluno'
  `).get(usuarioId));
}

/**
 * Lista os alunos sem consultar nem retornar hashes de senha.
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
  buscarPorUsuario,
  salvar,
  buscarValidoNaData,
  existeAluno,
  listarAlunos
};