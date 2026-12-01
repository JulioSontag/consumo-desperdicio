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
 * Extrai vetores numéricos agnósticos ao recurso para alimentar o Isolation Forest:
 * [quantidade, valorConta, razaoMediana, deltaAnterior]
 */
export function extrairFeatures(registros, referenciaMediana = null) {
  const ordenados = ordenarPorPeriodo(registros);
  const medianaBase =
    referenciaMediana ??
    (calcularMediana(ordenados.map((r) => Number(r.quantidade))) || 1);

  return ordenados.map((reg, index) => {
    const quantidade = Number(reg.quantidade);
    const valorConta = Number(reg.valorConta);
    const razaoMediana = quantidade / (medianaBase || 1);

    let deltaAnterior = 0;
    if (index > 0) {
      const anterior = Number(ordenados[index - 1].quantidade);
      deltaAnterior = anterior > 0 ? (quantidade - anterior) / anterior : 0;
    }

    return [quantidade, valorConta, razaoMediana, deltaAnterior];
  });
}
