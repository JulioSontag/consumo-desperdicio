import { IsolationForest } from './isolationForest.js';
import {
  ajustarEscalonador,
  aplicarEscalonador,
  calcularMad,
  calcularMediana,
  calcularMedianasPorMes,
  calcularResumoHabitual,
  extrairFeatures,
  extrairVetor,
  filtrarHistoricoHabitual,
  ordenarPorPeriodo,
} from './featureExtractor.js';

const cacheModelos = new Map();

function calcularScoreEstatistico(variacaoPercentual) {
  if (variacaoPercentual <= 0) {
    return 0.5;
  }
  return Math.min(0.99, Number((0.5 + variacaoPercentual / 100).toFixed(4)));
}

function calcularPercentil(ordenados, p) {
  if (!ordenados.length) return 0.6;
  const idx = Math.min(ordenados.length - 1, Math.floor(p * (ordenados.length - 1)));
  return ordenados[idx];
}

function gerarAssinaturaHistorico(historicoRecurso, options) {
  const { minHistoricoIA, scoreThreshold, seed, extended } = options;
  const resumo = historicoRecurso
    .map((r) => `${r.periodo}:${r.quantidade}:${r.valorConta}:${r.analise?.isAnomalia ? 1 : 0}`)
    .join('|');
  return `${minHistoricoIA}:${scoreThreshold}:${seed}:${extended}:${resumo}`;
}

export function invalidarCacheModelo(recurso = null) {
  if (!recurso) {
    cacheModelos.clear();
    return;
  }
  for (const chave of cacheModelos.keys()) {
    if (chave.startsWith(`${recurso}::`)) {
      cacheModelos.delete(chave);
    }
  }
}

/**
 * Treina o modelo (ou prepara contexto estatístico para históricos curtos/constantes)
 * a partir do histórico de um único recurso.
 */
export function treinarModelo(historicoRecurso, options = {}) {
  const {
    minHistoricoIA = 8,
    scoreThreshold = 0.6,
    seed = 42,
    extended = false,
  } = options;

  const ordenados = ordenarPorPeriodo(historicoRecurso || []);
  if (ordenados.length === 0) {
    return { tipo: 'sem_historico' };
  }

  const historicoTreino = filtrarHistoricoHabitual(ordenados, {
    minRegistros: minHistoricoIA,
  });

  const { consumoHabitual, valorHabitual } = calcularResumoHabitual(historicoTreino);

  if (historicoTreino.length < minHistoricoIA) {
    const quantidades = historicoTreino.map((r) => Number(r.quantidade));
    const med = calcularMediana(quantidades);
    const mad = calcularMad(quantidades, med);
    return {
      tipo: 'estatistico_historico_curto',
      consumoHabitual,
      valorHabitual,
      mad,
      tamanho: historicoTreino.length,
    };
  }

  const medianasPorMes = calcularMedianasPorMes(historicoTreino);
  const vetoresBrutos = extrairFeatures(historicoTreino, consumoHabitual, medianasPorMes);
  const escalonador = ajustarEscalonador(vetoresBrutos);
  const vetoresEscalonados = vetoresBrutos.map((v) => aplicarEscalonador(v, escalonador));

  const forest = new IsolationForest({
    numTrees: 100,
    subSampleSize: Math.min(256, vetoresEscalonados.length),
    seed,
    extended,
  });
  forest.fit(vetoresEscalonados);

  const ultimoHistorico = historicoTreino[historicoTreino.length - 1];

  if (forest.trees.every((t) => t.type === 'leaf')) {
    return {
      tipo: 'estatistico_historico_constante',
      consumoHabitual,
      valorHabitual,
      ultimoQuantidade: Number(ultimoHistorico.quantidade),
    };
  }

  // Calibra o limiar usando o percentil 95 dos scores do próprio histórico limpo,
  // mantendo scoreThreshold como piso configurável de segurança.
  const scoresTreino = vetoresEscalonados.map((v) => forest.score(v)).sort((a, b) => a - b);
  const p95 = calcularPercentil(scoresTreino, 0.95);
  const limiarCalibrado = Number(Math.max(scoreThreshold, p95).toFixed(4));

  return {
    tipo: 'isolation_forest',
    forest,
    escalonador,
    limiarCalibrado,
    consumoHabitual,
    valorHabitual,
    medianasPorMes,
    ultimoQuantidade: Number(ultimoHistorico.quantidade),
  };
}

/**
 * Executa inferência para um novo registro usando um modelo já treinado.
 */
export function analisarComModelo(modelo, novoRegistro, options = {}) {
  const { variacaoCritica = 40 } = options;
  const quantidadeAtual = Number(novoRegistro.quantidade);

  if (!modelo || modelo.tipo === 'sem_historico') {
    return {
      isAnomalia: false,
      score: 0,
      consumoHabitual: quantidadeAtual,
      valorHabitual: Number(novoRegistro.valorConta),
      variacaoPercentual: 0,
      nivelAlerta: 'normal',
      metodo: 'sem_historico',
    };
  }

  const { consumoHabitual, valorHabitual } = modelo;
  const variacaoPercentual =
    consumoHabitual > 0
      ? Number((((quantidadeAtual - consumoHabitual) / consumoHabitual) * 100).toFixed(1))
      : 0;
  const isQueda = variacaoPercentual < 0;

  if (modelo.tipo === 'estatistico_historico_curto') {
    const score = calcularScoreEstatistico(variacaoPercentual);
    const zRobusto =
      modelo.mad > 0 && modelo.tamanho >= 3
        ? (0.6745 * (quantidadeAtual - consumoHabitual)) / modelo.mad
        : 0;
    const isAnomalia = !isQueda && (variacaoPercentual >= 25 || zRobusto >= 3.0);
    const nivelAlerta = !isAnomalia
      ? 'normal'
      : variacaoPercentual >= variacaoCritica
        ? 'critico'
        : 'atencao';

    return {
      isAnomalia,
      score,
      consumoHabitual,
      valorHabitual,
      variacaoPercentual,
      nivelAlerta,
      metodo: isQueda ? 'estatistico_historico_curto_filtro_queda' : 'estatistico_historico_curto',
    };
  }

  if (modelo.tipo === 'estatistico_historico_constante') {
    const score = calcularScoreEstatistico(variacaoPercentual);
    const isAnomalia = !isQueda && variacaoPercentual >= 25;
    const nivelAlerta = !isAnomalia
      ? 'normal'
      : variacaoPercentual >= variacaoCritica
        ? 'critico'
        : 'atencao';

    return {
      isAnomalia,
      score,
      consumoHabitual,
      valorHabitual,
      variacaoPercentual,
      nivelAlerta,
      metodo: isQueda
        ? 'estatistico_historico_constante_filtro_queda'
        : 'estatistico_historico_constante',
    };
  }

  const vetorBruto = extrairVetor(novoRegistro, {
    medianaBase: consumoHabitual,
    quantidadeAnterior: modelo.ultimoQuantidade,
    medianasPorMes: modelo.medianasPorMes,
  });
  const vetorEscalonado = aplicarEscalonador(vetorBruto, modelo.escalonador);
  const score = modelo.forest.score(vetorEscalonado);

  const anomaliaBruta = score >= modelo.limiarCalibrado;
  const isAnomalia = !isQueda && anomaliaBruta;
  const nivelAlerta = !isAnomalia
    ? 'normal'
    : variacaoPercentual >= variacaoCritica
      ? 'critico'
      : 'atencao';

  const metodo =
    isQueda && anomaliaBruta ? 'isolation_forest_filtro_queda' : 'isolation_forest';

  return {
    isAnomalia,
    score,
    consumoHabitual,
    valorHabitual,
    variacaoPercentual,
    nivelAlerta,
    metodo,
  };
}

/**
 * Analisa um novo registro de consumo em relação ao histórico do mesmo recurso.
 * Utiliza cache em memória por recurso e assinatura de histórico.
 */
export function analisarNovoConsumo(historicoCompleto, novoRegistro, options = {}) {
  const {
    minHistoricoIA = 8,
    scoreThreshold = 0.6,
    variacaoCritica = 40,
    seed = 42,
    extended = false,
    useCache = true,
  } = options;

  const historicoRecurso = ordenarPorPeriodo(
    (historicoCompleto || []).filter((item) => item.recurso === novoRegistro.recurso)
  );

  if (historicoRecurso.length === 0) {
    return analisarComModelo({ tipo: 'sem_historico' }, novoRegistro, { variacaoCritica });
  }

  const chaveCache = `${novoRegistro.recurso}::${gerarAssinaturaHistorico(historicoRecurso, {
    minHistoricoIA,
    scoreThreshold,
    seed,
    extended,
  })}`;

  let modelo = useCache ? cacheModelos.get(chaveCache) : null;
  if (!modelo) {
    modelo = treinarModelo(historicoRecurso, {
      minHistoricoIA,
      scoreThreshold,
      seed,
      extended,
    });
    if (useCache) {
      invalidarCacheModelo(novoRegistro.recurso);
      cacheModelos.set(chaveCache, modelo);
    }
  }

  return analisarComModelo(modelo, novoRegistro, { variacaoCritica });
}
