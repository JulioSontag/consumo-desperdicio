import { IsolationForest } from './isolationForest.js';
import {
  calcularResumoHabitual,
  extrairFeatures,
  extrairVetor,
  filtrarHistoricoHabitual,
  ordenarPorPeriodo,
} from './featureExtractor.js';

function calcularScoreEstatistico(variacaoPercentual) {
  if (variacaoPercentual <= 0) {
    return 0.5;
  }
  return Math.min(0.99, Number((0.5 + variacaoPercentual / 100).toFixed(4)));
}

/**
 * Analisa um novo registro de consumo em relação ao histórico do mesmo recurso.
 * Agnóstico ao tipo de recurso (energia, água, ou futuras categorias).
 */
export function analisarNovoConsumo(historicoCompleto, novoRegistro, options = {}) {
  const {
    minHistoricoIA = 4,
    scoreThreshold = 0.6,
    variacaoCritica = 40,
    seed = 42,
  } = options;

  const historicoRecurso = ordenarPorPeriodo(
    (historicoCompleto || []).filter((item) => item.recurso === novoRegistro.recurso)
  );

  const quantidadeAtual = Number(novoRegistro.quantidade);

  if (historicoRecurso.length === 0) {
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

  const historicoTreino = filtrarHistoricoHabitual(historicoRecurso, {
    minRegistros: minHistoricoIA,
  });

  const { consumoHabitual, valorHabitual } = calcularResumoHabitual(historicoTreino);
  const variacaoPercentual =
    consumoHabitual > 0
      ? Number((((quantidadeAtual - consumoHabitual) / consumoHabitual) * 100).toFixed(1))
      : 0;

  // Fallback estatístico quando ainda há poucos meses cadastrados
  if (historicoTreino.length < minHistoricoIA) {
    const score = calcularScoreEstatistico(variacaoPercentual);
    const isAnomalia = variacaoPercentual >= 25;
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
      metodo:
        variacaoPercentual < 0
          ? 'estatistico_historico_curto_filtro_queda'
          : 'estatistico_historico_curto',
    };
  }

  // Treina o Isolation Forest com o histórico limpo e calcula o score real para o novo registro
  const vetoresHistorico = extrairFeatures(historicoTreino, consumoHabitual);
  const ultimoHistorico = historicoTreino[historicoTreino.length - 1];
  const vetorNovo = extrairVetor(novoRegistro, {
    medianaBase: consumoHabitual,
    quantidadeAnterior: ultimoHistorico.quantidade,
  });

  const forest = new IsolationForest({
    numTrees: 100,
    subSampleSize: Math.min(256, vetoresHistorico.length),
    seed,
  });

  forest.fit(vetoresHistorico);

  // Se todas as árvores degeneraram em folha única (histórico com variação zero / MAD = 0),
  // o particionamento espacial não distingue desvios; aplica fallback estatístico explícito.
  const arvoreDegenerada = forest.trees.every((t) => t.type === 'leaf');
  if (arvoreDegenerada) {
    const scoreConst = calcularScoreEstatistico(variacaoPercentual);
    const isAnomaliaConst = variacaoPercentual >= 25;
    const nivelConst = !isAnomaliaConst
      ? 'normal'
      : variacaoPercentual >= variacaoCritica
        ? 'critico'
        : 'atencao';

    return {
      isAnomalia: isAnomaliaConst,
      score: scoreConst,
      consumoHabitual,
      valorHabitual,
      variacaoPercentual,
      nivelAlerta: nivelConst,
      metodo:
        variacaoPercentual < 0
          ? 'estatistico_historico_constante_filtro_queda'
          : 'estatistico_historico_constante',
    };
  }

  const score = forest.score(vetorNovo);

  // Filtro explícito: queda de consumo nunca dispara alerta de desperdício
  const isQueda = variacaoPercentual < 0;
  const anomaliaBruta = score >= scoreThreshold;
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
