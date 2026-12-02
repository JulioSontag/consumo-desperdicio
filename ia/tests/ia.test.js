import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analisarComModelo,
  analisarNovoConsumo,
  calcularMedianasPorMes,
  extrairFeatures,
  extrairVetor,
  IsolationForest,
  SEED_CONSUMOS,
  treinarModelo,
} from '../src/index.js';

const historicoHabitualEnergia = SEED_CONSUMOS.filter(
  (c) => c.recurso === 'energia' && c.metadados.rotulo === 'normal'
);

const historicoHabitualAgua = SEED_CONSUMOS.filter(
  (c) => c.recurso === 'agua' && c.metadados.rotulo === 'normal'
);

test('Consumo habitual de energia (~182 kWh) não dispara anomalia', () => {
  const resultado = analisarNovoConsumo(historicoHabitualEnergia, {
    recurso: 'energia',
    quantidade: 182,
    unidade: 'kWh',
    periodo: '2026-01',
    valorConta: 145.6,
  });

  assert.equal(resultado.isAnomalia, false);
  assert.equal(resultado.nivelAlerta, 'normal');
  assert.equal(resultado.metodo, 'isolation_forest');
});

test('Pico de energia do PDF (260 kWh vs 180 kWh habitual = +44,4%) dispara anomalia', () => {
  const resultado = analisarNovoConsumo(historicoHabitualEnergia, {
    recurso: 'energia',
    quantidade: 260,
    unidade: 'kWh',
    periodo: '2026-01',
    valorConta: 208.0,
  });

  assert.equal(resultado.isAnomalia, true);
  assert.equal(resultado.consumoHabitual, 181);
  assert.equal(resultado.variacaoPercentual, 43.6);
  assert.equal(resultado.nivelAlerta, 'critico');
  assert.ok(resultado.score >= 0.6, `Score esperado >= 0.6, obtido ${resultado.score}`);
  assert.equal(resultado.metodo, 'isolation_forest');
});

test('Pico de água (21.6 m3 vs 12 m3 habitual) dispara anomalia', () => {
  const resultado = analisarNovoConsumo(historicoHabitualAgua, {
    recurso: 'agua',
    quantidade: 21.6,
    unidade: 'm3',
    periodo: '2026-01',
    valorConta: 172.8,
  });

  assert.equal(resultado.isAnomalia, true);
  assert.equal(resultado.nivelAlerta, 'critico');
  assert.ok(resultado.score >= 0.6, `Score esperado >= 0.6, obtido ${resultado.score}`);
});

test('Queda brusca de consumo (90 kWh) não é classificada como desperdício', () => {
  const resultado = analisarNovoConsumo(historicoHabitualEnergia, {
    recurso: 'energia',
    quantidade: 90,
    unidade: 'kWh',
    periodo: '2026-01',
    valorConta: 72.0,
  });

  assert.equal(resultado.isAnomalia, false);
  assert.equal(resultado.nivelAlerta, 'normal');
  assert.ok(resultado.variacaoPercentual < 0);
  assert.equal(resultado.metodo, 'isolation_forest_filtro_queda');
  assert.notEqual(resultado.score, 0.35);
});

test('Histórico curto (< 4 registros) usa fallback estatístico sem erro', () => {
  const historicoCurto = historicoHabitualEnergia.slice(0, 2);
  const resultado = analisarNovoConsumo(historicoCurto, {
    recurso: 'energia',
    quantidade: 250,
    unidade: 'kWh',
    periodo: '2025-03',
    valorConta: 200.0,
  });

  assert.equal(resultado.metodo, 'estatistico_historico_curto');
  assert.equal(resultado.isAnomalia, true);
});

test('Motor é agnóstico e funciona para novos recursos futuros (ex: gas)', () => {
  const historicoGas = [
    { recurso: 'gas', quantidade: 10, unidade: 'm3', periodo: '2025-01', valorConta: 85 },
    { recurso: 'gas', quantidade: 10.5, unidade: 'm3', periodo: '2025-02', valorConta: 89 },
    { recurso: 'gas', quantidade: 9.8, unidade: 'm3', periodo: '2025-03', valorConta: 83 },
    { recurso: 'gas', quantidade: 10.2, unidade: 'm3', periodo: '2025-04', valorConta: 87 },
    { recurso: 'gas', quantidade: 10.0, unidade: 'm3', periodo: '2025-05', valorConta: 85 },
    { recurso: 'gas', quantidade: 10.1, unidade: 'm3', periodo: '2025-06', valorConta: 86 },
    { recurso: 'gas', quantidade: 9.9, unidade: 'm3', periodo: '2025-07', valorConta: 84 },
    { recurso: 'gas', quantidade: 10.3, unidade: 'm3', periodo: '2025-08', valorConta: 88 },
  ];

  const resultado = analisarNovoConsumo(historicoGas, {
    recurso: 'gas',
    quantidade: 18,
    unidade: 'm3',
    periodo: '2025-09',
    valorConta: 153,
  });

  assert.equal(resultado.isAnomalia, true);
  assert.equal(resultado.metodo, 'isolation_forest');
});

test('extrairVetor e extrairFeatures geram vetores idênticos para o mesmo registro', () => {
  const amostra = historicoHabitualEnergia.slice(0, 5);
  const medianasPorMes = calcularMedianasPorMes(amostra);
  const vetores = extrairFeatures(amostra, 181, medianasPorMes);
  const ultimo = amostra[amostra.length - 1];
  const penultimo = amostra[amostra.length - 2];

  const vetorIndividual = extrairVetor(ultimo, {
    medianaBase: 181,
    quantidadeAnterior: penultimo.quantidade,
    medianasPorMes,
  });

  assert.deepEqual(vetores[vetores.length - 1], vetorIndividual);
});

test('Histórico com pico antigo não mascara novo pico no treino', () => {
  const historicoComPicos = [
    ...historicoHabitualEnergia.slice(0, 10),
    {
      recurso: 'energia',
      quantidade: 280,
      unidade: 'kWh',
      periodo: '2024-11',
      valorConta: 224,
      analise: { isAnomalia: true },
    },
    {
      recurso: 'energia',
      quantidade: 290,
      unidade: 'kWh',
      periodo: '2024-12',
      valorConta: 232,
    },
  ];

  const resultado = analisarNovoConsumo(historicoComPicos, {
    recurso: 'energia',
    quantidade: 260,
    unidade: 'kWh',
    periodo: '2026-01',
    valorConta: 208,
  });

  assert.equal(resultado.isAnomalia, true);
  assert.equal(resultado.nivelAlerta, 'critico');
  assert.ok(resultado.score >= 0.6);
});

test('Bordas: histórico vazio retorna sem_historico e 1 registro usa fallback', () => {
  const semHist = analisarNovoConsumo([], {
    recurso: 'energia',
    quantidade: 180,
    unidade: 'kWh',
    periodo: '2026-01',
    valorConta: 144,
  });
  assert.equal(semHist.metodo, 'sem_historico');
  assert.equal(semHist.isAnomalia, false);

  const umReg = analisarNovoConsumo(
    [{ recurso: 'energia', quantidade: 180, unidade: 'kWh', periodo: '2025-12', valorConta: 144 }],
    { recurso: 'energia', quantidade: 250, unidade: 'kWh', periodo: '2026-01', valorConta: 200 }
  );
  assert.equal(umReg.metodo, 'estatistico_historico_curto');
  assert.equal(umReg.isAnomalia, true);
});

test('Bordas: valores iguais (MAD = 0) e valorConta = 0 não causam erro', () => {
  const iguais = Array.from({ length: 8 }, (_, i) => ({
    recurso: 'agua',
    quantidade: 10,
    unidade: 'm3',
    periodo: `2025-0${i + 1}`,
    valorConta: 0,
  }));

  const normal = analisarNovoConsumo(iguais, {
    recurso: 'agua',
    quantidade: 10,
    unidade: 'm3',
    periodo: '2025-09',
    valorConta: 0,
  });
  assert.equal(normal.isAnomalia, false);
  assert.equal(Number.isFinite(normal.score), true);

  const pico = analisarNovoConsumo(iguais, {
    recurso: 'agua',
    quantidade: 18,
    unidade: 'm3',
    periodo: '2025-09',
    valorConta: 0,
  });
  assert.equal(pico.isAnomalia, true);
});

test('Sazonalidade: pico esperado no verão não vira falso positivo', () => {
  const veraoNormal = analisarNovoConsumo(historicoHabitualEnergia, {
    recurso: 'energia',
    quantidade: 200,
    unidade: 'kWh',
    periodo: '2027-02',
    valorConta: 180,
  });

  assert.equal(veraoNormal.isAnomalia, false);
  assert.equal(veraoNormal.nivelAlerta, 'normal');
});

test('Separação treino/inferência e serialização toJSON/fromJSON preservam score', () => {
  const modelo = treinarModelo(historicoHabitualEnergia);
  assert.equal(modelo.tipo, 'isolation_forest');

  const reg = {
    recurso: 'energia',
    quantidade: 260,
    unidade: 'kWh',
    periodo: '2027-01',
    valorConta: 230,
  };

  const resOriginal = analisarComModelo(modelo, reg);
  const restaurado = {
    ...modelo,
    forest: IsolationForest.fromJSON(modelo.forest.toJSON()),
  };
  const resRestaurado = analisarComModelo(restaurado, reg);

  assert.equal(resOriginal.score, resRestaurado.score);
  assert.equal(resOriginal.isAnomalia, true);
});
