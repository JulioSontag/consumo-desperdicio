/**
 * Gerador determinístico de base simulada de consumo doméstico (energia elétrica e água).
 *
 * Produz uma série mensal com sazonalidade, ruído e reajuste de tarifa, terminando em
 * `fim` (padrão: dezembro/2026) e cobrindo `meses` meses (padrão: 36 = 3 anos).
 * Anomalias são injetadas em meses conhecidos e rotuladas em `metadados.rotulo`,
 * o que permite validar a IA com métricas (precisão/recall).
 */

function createRng(seed = 7) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERFIS = {
  energia: {
    unidade: 'kWh',
    base: 180,
    amplitudeSazonal: 0.1, // pico no verão (fev), vale no inverno (ago)
    mesPico: 2,
    ruido: 0.03,
    tarifaInicial: 0.8, // R$/kWh
    reajusteAnual: 0.06,
    decimais: 0,
  },
  agua: {
    unidade: 'm3',
    base: 12,
    amplitudeSazonal: 0.06,
    mesPico: 1,
    ruido: 0.03,
    tarifaInicial: 8.0, // R$/m3
    reajusteAnual: 0.07,
    decimais: 1,
  },
};

// Anomalias injetadas: multiplicador sobre o consumo esperado do mês.
const ANOMALIAS = {
  energia: {
    '2025-04': { fator: 1.45, rotulo: 'anomalia' }, // equipamento defeituoso / ar-condicionado
    '2025-11': { fator: 0.55, rotulo: 'queda' }, // viagem (não é desperdício)
    '2026-08': { fator: 1.6, rotulo: 'anomalia' },
  },
  agua: {
    '2025-07': { fator: 1.8, rotulo: 'anomalia' }, // vazamento silencioso
    '2026-03': { fator: 1.5, rotulo: 'anomalia' },
    '2026-10': { fator: 0.6, rotulo: 'queda' },
  },
};

function arredondar(valor, casas) {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

function listarPeriodos(fim, meses) {
  const [anoFim, mesFim] = fim.split('-').map(Number);
  const periodos = [];
  for (let i = meses - 1; i >= 0; i--) {
    const indice = anoFim * 12 + (mesFim - 1) - i;
    const ano = Math.floor(indice / 12);
    const mes = (indice % 12) + 1;
    periodos.push(`${ano}-${String(mes).padStart(2, '0')}`);
  }
  return periodos;
}

/**
 * Gera os registros simulados de todos os recursos, em ordem cronológica por recurso.
 */
export function gerarSeedConsumos({ fim = '2026-12', meses = 36, seed = 7 } = {}) {
  const periodos = listarPeriodos(fim, meses);
  const registros = [];

  for (const [recurso, perfil] of Object.entries(PERFIS)) {
    const rng = createRng(seed + recurso.length * 101);

    periodos.forEach((periodo, indice) => {
      const mes = Number(periodo.slice(5));
      const sazonal =
        1 + perfil.amplitudeSazonal * Math.cos((2 * Math.PI * (mes - perfil.mesPico)) / 12);
      const ruido = 1 + (rng() * 2 - 1) * perfil.ruido;
      const anomalia = ANOMALIAS[recurso]?.[periodo];

      const quantidade = arredondar(
        perfil.base * sazonal * ruido * (anomalia?.fator ?? 1),
        perfil.decimais
      );
      const tarifa = perfil.tarifaInicial * (1 + perfil.reajusteAnual) ** (indice / 12);
      const valorConta = arredondar(quantidade * tarifa, 2);

      registros.push({
        recurso,
        quantidade,
        unidade: perfil.unidade,
        periodo,
        valorConta,
        metadados: { origem: 'seed', rotulo: anomalia?.rotulo ?? 'normal' },
      });
    });
  }

  return registros;
}

/** Base padrão: 36 meses (jan/2024 a dez/2026) de energia e água. */
export const SEED_CONSUMOS = gerarSeedConsumos();
