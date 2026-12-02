import test from 'node:test';
import assert from 'node:assert/strict';
import { initFirebase } from '../src/config/firebase.js';
import { createApp } from '../src/app.js';
import { resetConsumoRepositoryCache } from '../src/repositories/consumoRepository.js';

test('Parte 5: validação funcional de bordas e matriz de cenários da IA', async (t) => {
  process.env.USE_MEMORY_DB = 'true';
  process.env.LOCAL_DATA_FILE = 'memory';
  resetConsumoRepositoryCache();
  initFirebase();

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => server.close());

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  // Popula base simulada
  const seedRes = await fetch(`${baseUrl}/seed`, { method: 'POST' });
  assert.equal(seedRes.status, 201);

  // Casos inválidos (campos obrigatórios, negativos, unidade incompatível, período inválido)
  const invalidPayloads = [
    {},
    { recurso: 'energia', quantidade: 0, periodo: '2026-02', valorConta: 100 },
    { recurso: 'energia', quantidade: -10, periodo: '2026-02', valorConta: 100 },
    { recurso: 'energia', quantidade: 180, periodo: '2026-13', valorConta: 100 },
    { recurso: 'energia', quantidade: 180, periodo: '2026-02', valorConta: -1 },
    { recurso: 'energia', quantidade: 180, unidade: 'm3', periodo: '2026-02', valorConta: 140 },
  ];

  for (const payload of invalidPayloads) {
    const res = await fetch(`${baseUrl}/consumos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(res.status, 400);
  }

  // Aceita unidade alternativa válida para água ('L')
  const aguaLitrosRes = await fetch(`${baseUrl}/consumos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recurso: 'agua',
      quantidade: 12.2,
      unidade: 'L',
      periodo: '2026-02',
      valorConta: 97.6,
    }),
  });
  assert.equal(aguaLitrosRes.status, 201);

  // Matriz de validação da IA via /api/analise/simular
  const cenarios = [
    {
      nome: 'Energia habitual (180 kWh)',
      payload: { recurso: 'energia', quantidade: 180, unidade: 'kWh', periodo: '2026-02', valorConta: 144 },
      esperadoAnomalia: false,
      esperadoNivel: 'normal',
    },
    {
      nome: 'Energia aumento moderado (240 kWh)',
      payload: { recurso: 'energia', quantidade: 240, unidade: 'kWh', periodo: '2026-02', valorConta: 192 },
      esperadoAnomalia: true,
      esperadoNivel: 'atencao',
    },
    {
      nome: 'Energia pico crítico PDF (260 kWh)',
      payload: { recurso: 'energia', quantidade: 260, unidade: 'kWh', periodo: '2026-02', valorConta: 208 },
      esperadoAnomalia: true,
      esperadoNivel: 'critico',
    },
    {
      nome: 'Água pico crítico (21.6 m3)',
      payload: { recurso: 'agua', quantidade: 21.6, unidade: 'm3', periodo: '2026-02', valorConta: 172.8 },
      esperadoAnomalia: true,
      esperadoNivel: 'critico',
    },
    {
      nome: 'Energia queda brusca (90 kWh)',
      payload: { recurso: 'energia', quantidade: 90, unidade: 'kWh', periodo: '2026-02', valorConta: 72 },
      esperadoAnomalia: false,
      esperadoNivel: 'normal',
    },
  ];

  for (const cenario of cenarios) {
    const res = await fetch(`${baseUrl}/analise/simular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cenario.payload),
    });
    assert.equal(res.status, 200, `Falha HTTP no cenário: ${cenario.nome}`);
    const body = await res.json();
    assert.equal(
      body.analise.isAnomalia,
      cenario.esperadoAnomalia,
      `Anomalia incorreta em: ${cenario.nome}`
    );
    assert.equal(
      body.analise.nivelAlerta,
      cenario.esperadoNivel,
      `Nível incorreto em: ${cenario.nome}`
    );
  }
});

