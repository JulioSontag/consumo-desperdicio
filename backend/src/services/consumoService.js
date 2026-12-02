import {
  analisarNovoConsumo,
  calcularMediana,
  invalidarCacheModelo,
  SEED_CONSUMOS,
} from '../../../ia/src/index.js';
import { getConsumoRepository } from '../repositories/consumoRepository.js';
import { validarConsumoPayload } from '../models/consumoModel.js';
import { gerarRecomendacoes } from './recomendacaoService.js';

/**
 * Calcula a estimativa de gastos por recurso comparando o último registro
 * com o padrão habitual (mediana histórica).
 */
export function calcularEstimativaGastos(registros) {
  if (!registros.length) return {};

  const porRecurso = {};
  for (const item of registros) {
    if (!porRecurso[item.recurso]) porRecurso[item.recurso] = [];
    porRecurso[item.recurso].push(item);
  }

  const estimativas = {};
  for (const [recurso, lista] of Object.entries(porRecurso)) {
    const ordenados = [...lista].sort((a, b) => a.periodo.localeCompare(b.periodo));
    const ultimo = ordenados[ordenados.length - 1];
    const valores = ordenados.map((r) => Number(r.valorConta));
    const gastoHabitualMensal = Number(calcularMediana(valores).toFixed(2));
    const gastoAtualMensal = Number(Number(ultimo.valorConta).toFixed(2));
    const economiaPotencialMensal = Number(
      Math.max(0, gastoAtualMensal - gastoHabitualMensal).toFixed(2)
    );

    estimativas[recurso] = {
      periodoAtual: ultimo.periodo,
      gastoAtualMensal,
      gastoHabitualMensal,
      projecaoAnualAtual: Number((gastoAtualMensal * 12).toFixed(2)),
      projecaoAnualHabitual: Number((gastoHabitualMensal * 12).toFixed(2)),
      economiaPotencialMensal,
      economiaPotencialAnual: Number((economiaPotencialMensal * 12).toFixed(2)),
    };
  }

  return estimativas;
}

export async function listarConsumos({ recurso } = {}) {
  const repo = getConsumoRepository();
  const registros = await repo.listar({ recurso });
  const estimativaGastos = calcularEstimativaGastos(registros);

  return {
    total: registros.length,
    registros,
    estimativaGastos,
  };
}

export async function registrarConsumo(payload) {
  const validacao = validarConsumoPayload(payload);
  if (!validacao.valid) {
    return { ok: false, erros: validacao.erros };
  }

  const dados = validacao.data;
  const repo = getConsumoRepository();
  const historico = await repo.listar({ recurso: dados.recurso });

  const analiseBase = analisarNovoConsumo(historico, dados);
  const recomendacoes = gerarRecomendacoes(dados.recurso, analiseBase);

  const registroCompleto = {
    ...dados,
    analise: {
      ...analiseBase,
      recomendacoes,
    },
    criadoEm: new Date().toISOString(),
  };

  const criado = await repo.criar(registroCompleto);
  invalidarCacheModelo(dados.recurso);
  const todosDoRecurso = [...historico, criado];
  const estimativaGastos = calcularEstimativaGastos(todosDoRecurso);

  return {
    ok: true,
    registro: criado,
    estimativaGastos: estimativaGastos[dados.recurso],
  };
}

export async function simularAnalise(payload) {
  const validacao = validarConsumoPayload(payload);
  if (!validacao.valid) {
    return { ok: false, erros: validacao.erros };
  }

  const dados = validacao.data;
  const repo = getConsumoRepository();
  const historico = await repo.listar({ recurso: dados.recurso });

  const analiseBase = analisarNovoConsumo(historico, dados);
  const recomendacoes = gerarRecomendacoes(dados.recurso, analiseBase);
  const estimativa = calcularEstimativaGastos([...historico, dados]);

  return {
    ok: true,
    simulacao: {
      ...dados,
      analise: {
        ...analiseBase,
        recomendacoes,
      },
      estimativaGastos: estimativa[dados.recurso],
    },
  };
}

export async function removerConsumo(id) {
  const repo = getConsumoRepository();
  const removido = await repo.remover(id);
  if (removido) {
    invalidarCacheModelo();
  }
  return removido;
}

/**
 * Popula a base com 36 meses (jan/2024 a dez/2026) de energia e água.
 * Por padrão remove apenas registros simulados anteriores (`metadados.origem === 'seed'`),
 * preservando registros reais. Com `limparTudo: true` apaga toda a coleção.
 */
export async function popularBaseSimulada({ limparTudo = false } = {}) {
  const repo = getConsumoRepository();
  invalidarCacheModelo();

  if (limparTudo) {
    await repo.limpar();
  } else {
    const existentes = await repo.listar();
    for (const item of existentes) {
      if (item.metadados?.origem === 'seed') {
        await repo.remover(item.id);
      }
    }
  }

  const criados = [];
  for (const item of SEED_CONSUMOS) {
    const res = await registrarConsumo(item);
    if (res.ok) criados.push(res.registro);
  }

  return {
    totalInserido: criados.length,
    anomaliasDetectadas: criados.filter((r) => r.analise?.isAnomalia).length,
  };
}
