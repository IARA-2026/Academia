// Camada de serviços: aplica as regras de check-in da Academia Fit.
// A data de referência usa o fuso horário da academia.
const planosRepository = require('../database/planos.repository');
const checkinsRepository = require('../database/checkins.repository');

/**
 * Cria um erro com status HTTP para o middleware central.
 *
 * @param {string} mensagem texto seguro para a resposta HTTP
 * @param {number} statusCode código HTTP associado ao erro
 * @returns {Error} erro com a propriedade statusCode
 */
function criarErro(mensagem, statusCode) {
  const erro = new Error(mensagem);
  erro.statusCode = statusCode;
  return erro;
}

/**
 * Obtém a data atual no fuso horário de Fortaleza.
 *
 * @returns {string} data atual no formato AAAA-MM-DD
 * @throws {RangeError} se o ambiente não reconhecer o fuso horário informado
 */
function obterDataAtual() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const valores = Object.fromEntries(
    partes
      .filter((parte) => parte.type !== 'literal')
      .map((parte) => [parte.type, parte.value])
  );

  return `${valores.year}-${valores.month}-${valores.day}`;
}

/**
 * Registra um check-in para o aluno autenticado.
 *
 * Regra principal: plano ausente ou vencido bloqueia a entrada.
 * O repositório repete a verificação na própria gravação para que
 * o banco também impeça um check-in inválido.
 *
 * @param {number} usuarioId identificador obtido do token, nunca do corpo da requisição
 * @returns {object} check-in registrado
 * @throws {Error} com statusCode 403 se o aluno não tiver plano válido
 * @throws {Error} se ocorrer falha no banco de dados
 */
function registrar(usuarioId) {
  const hoje = obterDataAtual();
  const plano = planosRepository.buscarPorUsuario(usuarioId);

  if (!plano) {
    throw criarErro('Aluno não possui plano cadastrado.', 403);
  }

  if (plano.validade < hoje) {
    throw criarErro('Plano vencido. Check-in não permitido.', 403);
  }

  const checkin = checkinsRepository.registrarSePlanoValido(
    usuarioId,
    hoje
  );

  if (!checkin) {
    throw criarErro('Plano vencido. Check-in não permitido.', 403);
  }

  return checkin;
}

/**
 * Lista o histórico de check-ins do aluno autenticado.
 *
 * @param {number} usuarioId identificador obtido do token
 * @returns {object[]} check-ins do próprio aluno
 * @throws {Error} se ocorrer falha na consulta ao banco de dados
 */
function listarMeus(usuarioId) {
  return checkinsRepository.listarPorUsuario(usuarioId);
}

module.exports = {
  registrar,
  listarMeus
};