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
 * Calcula o MAD (Median Absolute Deviation) de um array numérico.
 */
export function calcularMad(valores, mediana = null) {
  if (!valores.length) return 0;
  const med = mediana ?? calcularMediana(valores);
  return calcularMediana(valores.map((v) => Math.abs(v - med)));
}

/**
 * Ordena registros cronologicamente por período (YYYY-MM).
 */
export function ordenarPorPeriodo(registros) {
  return [...registros].sort((a, b) => String(a.periodo).localeCompare(String(b.periodo)));
}

/**
 * Extrai o mês numérico (1..12) a partir de um período YYYY-MM.
 */
export function extrairMes(periodo) {
  const partes = String(periodo ?? '').split('-');
  const mes = Number(partes[1]);
  return Number.isInteger(mes) && mes >= 1 && mes <= 12 ? mes : null;
}

/**
 * Calcula a mediana histórica por mês do calendário (1..12) para capturar sazonalidade.
 */
export function calcularMedianasPorMes(historico) {
  const porMes = {};
  for (const reg of historico) {
    const mes = extrairMes(reg.periodo);
    if (!mes) continue;
    if (!porMes[mes]) porMes[mes] = [];
    porMes[mes].push(Number(reg.quantidade));
  }

  const medianas = {};
  for (const [mes, valores] of Object.entries(porMes)) {
    medianas[Number(mes)] = calcularMediana(valores);
  }
  return medianas;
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
export function filtrarHistoricoHabitual(historico, { kMad = 3.5, minRegistros = 8 } = {}) {
  const ordenados = ordenarPorPeriodo(historico);
  const semAnomaliasMarcadas = ordenados.filter((item) => item.analise?.isAnomalia !== true);
  const base = semAnomaliasMarcadas.length >= minRegistros ? semAnomaliasMarcadas : ordenados;

  if (base.length < minRegistros) {
    return base;
  }

  const quantidades = base.map((r) => Number(r.quantidade));
  const mediana = calcularMediana(quantidades);
  const mad = calcularMad(quantidades, mediana);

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
 * [quantidade, razaoMediana, razaoMes, deltaAnterior]
 */
export function extrairVetor(
  registro,
  { medianaBase = 1, quantidadeAnterior = null, medianasPorMes = null } = {}
) {
  const quantidade = Number(registro.quantidade);
  const razaoMediana = quantidade / (medianaBase || 1);

  const mes = extrairMes(registro.periodo);
  const medianaMes = (mes && medianasPorMes?.[mes]) || medianaBase || 1;
  const razaoMes = quantidade / medianaMes;

  const anterior = Number(quantidadeAnterior);
  const deltaAnterior =
    quantidadeAnterior !== null && Number.isFinite(anterior) && anterior > 0
      ? (quantidade - anterior) / anterior
      : 0;

  return [quantidade, razaoMediana, razaoMes, deltaAnterior];
}

/**
 * Extrai vetores numéricos agnósticos ao recurso para alimentar o Isolation Forest.
 */
export function extrairFeatures(registros, referenciaMediana = null, medianasPorMes = null) {
  const ordenados = ordenarPorPeriodo(registros);
  const medianaBase =
    referenciaMediana ??
    (calcularMediana(ordenados.map((r) => Number(r.quantidade))) || 1);
  const mapaMes = medianasPorMes ?? calcularMedianasPorMes(ordenados);

  return ordenados.map((reg, index) =>
    extrairVetor(reg, {
      medianaBase,
      quantidadeAnterior: index > 0 ? ordenados[index - 1].quantidade : null,
      medianasPorMes: mapaMes,
    })
  );
}

/**
 * Ajusta parâmetros de normalização robusta (mediana e escala via MAD) por coluna,
 * garantindo que atributos em escalas distintas (ex.: R$ vs razão) tenham peso equilibrado.
 */
export function ajustarEscalonador(vetores) {
  if (!vetores.length) return { medianas: [], escalas: [] };
  const dims = vetores[0].length;
  const medianas = new Array(dims).fill(0);
  const escalas = new Array(dims).fill(1);

  for (let j = 0; j < dims; j++) {
    const col = vetores.map((v) => v[j]);
    const med = calcularMediana(col);
    const mad = calcularMad(col, med);
    let escala = 1.4826 * mad;
    if (escala < 1e-6) {
      const mean = col.reduce((s, x) => s + x, 0) / col.length;
      const std = Math.sqrt(col.reduce((s, x) => s + (x - mean) ** 2, 0) / col.length);
      escala = std > 1e-6 ? std : 1;
    }
    medianas[j] = med;
    escalas[j] = escala;
  }

  return { medianas, escalas };
}

export function aplicarEscalonador(vetor, escalonador) {
  if (!escalonador?.medianas?.length) return vetor;
  return vetor.map((val, j) => (val - escalonador.medianas[j]) / (escalonador.escalas[j] || 1));
}
