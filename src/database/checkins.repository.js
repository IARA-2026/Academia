// Camada de dados: registra e consulta os check-ins.
// A condição de validade também é aplicada na própria gravação.
const db = require('./db');

/**
 * Registra um check-in somente se o aluno possuir plano válido.
 *
 * A validade é conferida no mesmo comando que insere o check-in. Assim,
 * o banco não grava a entrada se não encontrar um plano válido para a data.
 *
 * @param {number} usuarioId identificador obtido do token autenticado
 * @param {string} dataReferencia data atual no formato AAAA-MM-DD
 * @returns {object|null} check-in criado ou null se o plano estiver ausente/vencido
 * @throws {Error} se ocorrer falha na gravação ou consulta ao SQLite
 */
function registrarSePlanoValido(usuarioId, dataReferencia) {
  const resultado = db.prepare(`
    INSERT INTO checkins (usuario_id, plano_id)
    SELECT usuario_id, id
    FROM planos
    WHERE usuario_id = ? AND validade >= ?
  `).run(usuarioId, dataReferencia);

  if (resultado.changes === 0) {
    return null;
  }

  return db.prepare(`
    SELECT id, usuario_id, plano_id, realizado_em
    FROM checkins
    WHERE id = ?
  `).get(Number(resultado.lastInsertRowid));
}

/**
 * Lista os check-ins de um único aluno com a validade do plano usado.
 *
 * O filtro por usuario_id limita o resultado à conta informada. A camada
 * de serviço deve fornecer o ID do usuário autenticado, nunca o do corpo da requisição.
 *
 * @param {number} usuarioId identificador do aluno autenticado
 * @returns {object[]} check-ins do aluno, do mais recente ao mais antigo
 * @throws {Error} se ocorrer falha na consulta ao SQLite
 */
function listarPorUsuario(usuarioId) {
  return db.prepare(`
    SELECT
      c.id,
      c.realizado_em,
      p.validade AS validade_plano
    FROM checkins AS c
    JOIN planos AS p ON p.id = c.plano_id
    WHERE c.usuario_id = ?
    ORDER BY c.realizado_em DESC, c.id DESC
  `).all(usuarioId);
}

module.exports = {
  registrarSePlanoValido,
  listarPorUsuario
};