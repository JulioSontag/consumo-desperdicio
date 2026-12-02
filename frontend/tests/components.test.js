import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

test('Smoke tests dos componentes principais do frontend', async (t) => {
  const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());

  const { AlertaCard } = await vite.ssrLoadModule('/src/components/AlertaCard.jsx');
  const { ConsumoForm } = await vite.ssrLoadModule('/src/components/ConsumoForm.jsx');
  const { HistoricoTable } = await vite.ssrLoadModule('/src/components/HistoricoTable.jsx');
  const { EstimativaGastos } = await vite.ssrLoadModule('/src/components/EstimativaGastos.jsx');
  const { Dashboard } = await vite.ssrLoadModule('/src/components/Dashboard.jsx');
  const { App } = await vite.ssrLoadModule('/src/App.jsx');

  const recursos = [
    { id: 'energia', label: 'Energia Elétrica', unidadePadrao: 'kWh', unidadesAceitas: ['kWh'] },
    { id: 'agua', label: 'Água', unidadePadrao: 'm3', unidadesAceitas: ['m3', 'L'] },
  ];

  const registroAnomalo = {
    id: '1',
    recurso: 'energia',
    quantidade: 260,
    unidade: 'kWh',
    periodo: '2026-12',
    valorConta: 230,
    analise: {
      isAnomalia: true,
      score: 0.65,
      consumoHabitual: 181,
      valorHabitual: 156,
      variacaoPercentual: 43.6,
      nivelAlerta: 'critico',
      recomendacoes: ['Verifique aparelhos de maior potência.'],
    },
  };

  // AlertaCard com tom investigativo
  const htmlAlerta = renderToStaticMarkup(
    React.createElement(AlertaCard, { recurso: recursos[0], registro: registroAnomalo })
  );
  assert.match(htmlAlerta, /Crítico/);
  assert.match(htmlAlerta, /situação para investigar/);
  assert.match(htmlAlerta, /não significa necessariamente desperdício/);
  assert.match(htmlAlerta, /Verifique aparelhos de maior potência/);

  // ConsumoForm
  const htmlForm = renderToStaticMarkup(
    React.createElement(ConsumoForm, { recursos, onCriado: () => {} })
  );
  assert.match(htmlForm, /Cadastrar Consumo/);
  assert.match(htmlForm, /Registrar e Analisar/);

  // HistoricoTable
  const htmlTabela = renderToStaticMarkup(
    React.createElement(HistoricoTable, {
      registros: [registroAnomalo],
      recursos,
      filtroRecurso: '',
      onFiltroChange: () => {},
      onRemovido: () => {},
    })
  );
  assert.match(htmlTabela, /2026-12/);
  assert.match(htmlTabela, /260 kWh/);

  // EstimativaGastos
  const htmlEstimativa = renderToStaticMarkup(
    React.createElement(EstimativaGastos, {
      recurso: recursos[0],
      estimativa: {
        periodoAtual: '2026-12',
        gastoAtualMensal: 230,
        gastoHabitualMensal: 156,
        projecaoAnualAtual: 2760,
        projecaoAnualHabitual: 1872,
        economiaPotencialMensal: 74,
        economiaPotencialAnual: 888,
      },
    })
  );
  assert.match(htmlEstimativa, /Economia potencial/);

  // Dashboard (vazio e populado)
  const htmlDashVazio = renderToStaticMarkup(
    React.createElement(Dashboard, { recursos, registros: [], estimativaGastos: {} })
  );
  assert.match(htmlDashVazio, /Nenhum dado cadastrado ainda/);

  const htmlDash = renderToStaticMarkup(
    React.createElement(Dashboard, {
      recursos,
      registros: [registroAnomalo],
      estimativaGastos: { energia: { gastoAtualMensal: 230, economiaPotencialMensal: 74 } },
    })
  );
  assert.match(htmlDash, /Anomalias detectadas/);

  // App inicial
  const htmlApp = renderToStaticMarkup(React.createElement(App));
  assert.match(htmlApp, /Monitoramento Inteligente de Consumo/);
  assert.match(htmlApp, /Popular Dados Simulados/);
});
