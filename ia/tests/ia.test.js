import test from 'node:test';
import assert from 'node:assert/strict';
import { analisarNovoConsumo, SEED_CONSUMOS } from '../src/index.js';

const historicoHabitualEnergia = SEED_CONSUMOS.filter(
  (c) => c.recurso === 'energia' && c.periodo.startsWith('2025-')
);

const historicoHabitualAgua = SEED_CONSUMOS.filter(
  (c) => c.recurso === 'agua' && c.periodo.startsWith('2025-')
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
  assert.equal(resultado.consumoHabitual, 180);
  assert.equal(resultado.variacaoPercentual, 44.4);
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
  ];

  const resultado = analisarNovoConsumo(historicoGas, {
    recurso: 'gas',
    quantidade: 18,
    unidade: 'm3',
    periodo: '2025-06',
    valorConta: 153,
  });

  assert.equal(resultado.isAnomalia, true);
  assert.equal(resultado.metodo, 'isolation_forest');
});
