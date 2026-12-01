import { getRecurso } from '../config/recursosRegistry.js';

const PERIODO_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Valida e normaliza os dados de entrada de um registro de consumo.
 * Utiliza o catálogo extensível `recursosRegistry.js`.
 */
export function validarConsumoPayload(payload) {
  const erros = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, erros: ['Corpo da requisição inválido.'] };
  }

  const recursoId = String(payload.recurso ?? '').trim().toLowerCase();
  const recursoConfig = getRecurso(recursoId);

  if (!recursoConfig) {
    erros.push(`Recurso inválido ou não cadastrado: "${payload.recurso}".`);
  }

  const quantidade = Number(payload.quantidade);
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    erros.push('O campo "quantidade" deve ser um número maior que zero.');
  }

  const valorConta = Number(payload.valorConta);
  if (!Number.isFinite(valorConta) || valorConta < 0) {
    erros.push('O campo "valorConta" deve ser um número maior ou igual a zero.');
  }

  const periodo = String(payload.periodo ?? '').trim();
  if (!PERIODO_REGEX.test(periodo)) {
    erros.push('O campo "periodo" deve estar no formato YYYY-MM (ex: 2026-01).');
  }

  let unidade = payload.unidade ? String(payload.unidade).trim() : recursoConfig?.unidadePadrao;
  if (recursoConfig && unidade && !recursoConfig.unidadesAceitas.includes(unidade)) {
    erros.push(
      `Unidade "${unidade}" não aceita para "${recursoId}". Use: ${recursoConfig.unidadesAceitas.join(', ')}.`
    );
  }

  const metadados =
    payload.metadados && typeof payload.metadados === 'object' && !Array.isArray(payload.metadados)
      ? payload.metadados
      : {};

  if (erros.length > 0) {
    return { valid: false, erros };
  }

  return {
    valid: true,
    data: {
      recurso: recursoId,
      quantidade: Number(quantidade.toFixed(2)),
      unidade,
      periodo,
      valorConta: Number(valorConta.toFixed(2)),
      metadados,
    },
  };
}
