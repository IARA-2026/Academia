// Camada de serviços: valida e consulta os planos da academia.
// A atribuição é restrita a contas de aluno e o status é calculado pela validade.
const planosRepository = require('../database/planos.repository');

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
 * Valida uma data de validade no formato ISO sem aceitar datas inexistentes.
 *
 * @param {unknown} data valor recebido pela rota
 * @returns {boolean} true quando a data existe e está no formato AAAA-MM-DD
 */
function dataValida(data) {
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return false;
  }

  const dataConvertida = new Date(`${data}T00:00:00.000Z`);

  return (
    !Number.isNaN(dataConvertida.getTime()) &&
    dataConvertida.toISOString().slice(0, 10) === data
  );
}

/**
 * Atribui ou renova o plano de um aluno.
 *
 * A rota exige o papel de administrador. Aqui também se valida que o ID
 * informado pertence a um aluno, não a outra conta administrativa.
 *
 * @param {string|number} usuarioIdInformado ID recebido na URL
 * @param {string} validade data no formato AAAA-MM-DD
 * @returns {object} plano salvo
 * @throws {Error} com statusCode 400 se ID ou data forem inválidos
 * @throws {Error} com statusCode 404 se a conta não for de aluno
 * @throws {Error} se ocorrer falha no banco de dados
 */
function atribuir(usuarioIdInformado, validade) {
  const usuarioId = Number(usuarioIdInformado);

  if (!Number.isInteger(usuarioId) || usuarioId < 1) {
    throw criarErro('ID do aluno inválido.', 400);
  }

  if (!dataValida(validade)) {
    throw criarErro(
      'Informe uma data de validade válida no formato AAAA-MM-DD.',
      400
    );
  }

  if (!planosRepository.existeAluno(usuarioId)) {
    throw criarErro('Aluno não encontrado.', 404);
  }

  return planosRepository.salvar(usuarioId, validade);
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
 * Consulta o status e a validade do plano do próprio aluno.
 *
 * @param {number} usuarioId identificador obtido do token autenticado
 * @returns {{status: string, validade: string|null}} status e validade do plano
 * @throws {Error} se ocorrer falha na consulta ao banco de dados
 */
function consultarMeu(usuarioId) {
  const plano = planosRepository.buscarPorUsuario(usuarioId);

  if (!plano) {
    return {
      status: 'sem_plano',
      validade: null
    };
  }

  return {
    status: plano.validade >= obterDataAtual() ? 'valido' : 'vencido',
    validade: plano.validade
  };
}

module.exports = {
  atribuir,
  consultarMeu
};