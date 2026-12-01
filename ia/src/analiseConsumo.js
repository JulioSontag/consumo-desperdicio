import { IsolationForest } from './isolationForest.js';
import {
  calcularResumoHabitual,
  extrairFeatures,
  ordenarPorPeriodo,
} from './featureExtractor.js';

/**
 * Analisa um novo registro de consumo em relação ao histórico do mesmo recurso.
 * Agnóstico ao tipo de recurso (energia, água, ou futuras categorias).
 */
export function analisarNovoConsumo(historicoCompleto, novoRegistro, options = {}) {
  const {
    minHistoricoIA = 4,
    scoreThreshold = 0.6,
    variacaoMinimaAlerta = 15,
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

  const { consumoHabitual, valorHabitual } = calcularResumoHabitual(historicoRecurso);
  const variacaoPercentual =
    consumoHabitual > 0
      ? Number((((quantidadeAtual - consumoHabitual) / consumoHabitual) * 100).toFixed(1))
      : 0;

  // Quedas ou aumentos irrelevantes nunca disparam alerta de desperdício
  if (variacaoPercentual <= variacaoMinimaAlerta) {
    return {
      isAnomalia: false,
      score: 0.35,
      consumoHabitual,
      valorHabitual,
      variacaoPercentual,
      nivelAlerta: 'normal',
      metodo: historicoRecurso.length < minHistoricoIA ? 'estatistico_historico_curto' : 'isolation_forest',
    };
  }

  // Fallback estatístico quando ainda há poucos meses cadastrados
  if (historicoRecurso.length < minHistoricoIA) {
    const isAnomalia = variacaoPercentual >= 25;
    const nivelAlerta = !isAnomalia
      ? 'normal'
      : variacaoPercentual >= variacaoCritica
        ? 'critico'
        : 'atencao';

    return {
      isAnomalia,
      score: isAnomalia ? 0.68 : 0.45,
      consumoHabitual,
      valorHabitual,
      variacaoPercentual,
      nivelAlerta,
      metodo: 'estatistico_historico_curto',
    };
  }

  // Treina o Isolation Forest com o histórico normal/existente e avalia o novo registro
  const vetoresHistorico = extrairFeatures(historicoRecurso, consumoHabitual);
  const ultimoHistorico = historicoRecurso[historicoRecurso.length - 1];
  const deltaAnterior =
    ultimoHistorico.quantidade > 0
      ? (quantidadeAtual - Number(ultimoHistorico.quantidade)) / Number(ultimoHistorico.quantidade)
      : 0;

  const vetorNovo = [
    quantidadeAtual,
    Number(novoRegistro.valorConta),
    quantidadeAtual / (consumoHabitual || 1),
    deltaAnterior,
  ];

  const forest = new IsolationForest({
    numTrees: 100,
    subSampleSize: Math.min(256, vetoresHistorico.length),
    seed,
  });

  forest.fit(vetoresHistorico);
  const score = forest.score(vetorNovo);

  // Combina score do Isolation Forest com variação percentual relevante
  const isAnomalia = score >= scoreThreshold || variacaoPercentual >= 35;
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
    metodo: 'isolation_forest',
  };
}
