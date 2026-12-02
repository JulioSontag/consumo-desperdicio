/**
 * Calcula a mediana de um array numérico (robusta contra outliers no histórico).
 */
export function calcularMediana(valores) {
  if (!valores.length) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  if (ordenados.length % 2 === 0) {
    return (ordenados[meio - 1] + ordenados[meio]) / 2;
  }
  return ordenados[meio];
}

/**
 * Ordena registros cronologicamente por período (YYYY-MM).
 */
export function ordenarPorPeriodo(registros) {
  return [...registros].sort((a, b) => String(a.periodo).localeCompare(String(b.periodo)));
}

/**
 * Calcula o consumo e o valor habituais (mediana) de uma série histórica.
 */
export function calcularResumoHabitual(historico) {
  if (!historico.length) {
    return { consumoHabitual: 0, valorHabitual: 0 };
  }
  const quantidades = historico.map((r) => Number(r.quantidade));
  const valores = historico.map((r) => Number(r.valorConta));
  return {
    consumoHabitual: Number(calcularMediana(quantidades).toFixed(2)),
    valorHabitual: Number(calcularMediana(valores).toFixed(2)),
  };
}

/**
 * Remove do conjunto de treino registros já marcados como anomalia e outliers
 * extremos (via mediana ± k * MAD), evitando que picos antigos mascarem novos desvios.
 */
export function filtrarHistoricoHabitual(historico, { kMad = 3.5, minRegistros = 4 } = {}) {
  const ordenados = ordenarPorPeriodo(historico);
  const semAnomaliasMarcadas = ordenados.filter((item) => item.analise?.isAnomalia !== true);
  const base = semAnomaliasMarcadas.length >= minRegistros ? semAnomaliasMarcadas : ordenados;

  if (base.length < minRegistros) {
    return base;
  }

  const quantidades = base.map((r) => Number(r.quantidade));
  const mediana = calcularMediana(quantidades);
  const mad = calcularMediana(quantidades.map((q) => Math.abs(q - mediana)));

  if (mad === 0) {
    return base;
  }

  const filtrados = base.filter(
    (r) => Math.abs(Number(r.quantidade) - mediana) <= kMad * mad
  );

  return filtrados.length >= minRegistros ? filtrados : base;
}

/**
 * Extrai o vetor numérico padronizado de um único registro, garantindo consistência
 * idêntica entre treinamento e inferência:
 * [quantidade, valorConta, razaoMediana, deltaAnterior]
 */
export function extrairVetor(registro, { medianaBase = 1, quantidadeAnterior = null } = {}) {
  const quantidade = Number(registro.quantidade);
  const valorConta = Number(registro.valorConta);
  const razaoMediana = quantidade / (medianaBase || 1);
  const anterior = Number(quantidadeAnterior);
  const deltaAnterior =
    quantidadeAnterior !== null && Number.isFinite(anterior) && anterior > 0
      ? (quantidade - anterior) / anterior
      : 0;

  return [quantidade, valorConta, razaoMediana, deltaAnterior];
}

/**
 * Extrai vetores numéricos agnósticos ao recurso para alimentar o Isolation Forest.
 */
export function extrairFeatures(registros, referenciaMediana = null) {
  const ordenados = ordenarPorPeriodo(registros);
  const medianaBase =
    referenciaMediana ??
    (calcularMediana(ordenados.map((r) => Number(r.quantidade))) || 1);

  return ordenados.map((reg, index) =>
    extrairVetor(reg, {
      medianaBase,
      quantidadeAnterior: index > 0 ? ordenados[index - 1].quantidade : null,
    })
  );
}
