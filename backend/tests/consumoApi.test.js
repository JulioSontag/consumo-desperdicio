import test from 'node:test';
import assert from 'node:assert/strict';
import { initFirebase } from '../src/config/firebase.js';
import { createApp } from '../src/app.js';
import { resetConsumoRepositoryCache } from '../src/repositories/consumoRepository.js';

test('Parte 3: fluxo completo da API REST (seed, listagem, cadastro, simulação, validação e delete)', async (t) => {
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

  // 1. Seed da base simulada
  const seedRes = await fetch(`${baseUrl}/seed`, { method: 'POST' });
  assert.equal(seedRes.status, 201);
  const seedJson = await seedRes.json();
  assert.equal(seedJson.totalInserido, 26);
  assert.equal(seedJson.anomaliasDetectadas, 2);

  // 2. Listagem filtrada por energia + estimativa de gastos
  const listRes = await fetch(`${baseUrl}/consumos?recurso=energia`);
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  assert.equal(listJson.total, 13);
  assert.ok(listJson.estimativaGastos.energia.economiaPotencialMensal > 0);

  // 3. Simulação sem persistir
  const simRes = await fetch(`${baseUrl}/analise/simular`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recurso: 'energia',
      quantidade: 260,
      unidade: 'kWh',
      periodo: '2026-02',
      valorConta: 208,
    }),
  });
  assert.equal(simRes.status, 200);
  const simJson = await simRes.json();
  assert.equal(simJson.analise.isAnomalia, true);
  assert.ok(simJson.analise.recomendacoes.length >= 1);

  // Confirmar que simulação não persistiu
  const listAfterSim = await fetch(`${baseUrl}/consumos?recurso=energia`);
  const listAfterSimJson = await listAfterSim.json();
  assert.equal(listAfterSimJson.total, 13);

  // 4. Cadastro de consumo anômalo real
  const postRes = await fetch(`${baseUrl}/consumos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recurso: 'agua',
      quantidade: 24,
      unidade: 'm3',
      periodo: '2026-02',
      valorConta: 192,
      metadados: { observacao: 'Teste de vazamento' },
    }),
  });
  assert.equal(postRes.status, 201);
  const postJson = await postRes.json();
  assert.equal(postJson.registro.analise.isAnomalia, true);
  assert.equal(postJson.registro.analise.nivelAlerta, 'critico');
  assert.ok(postJson.registro.analise.recomendacoes.length >= 1);
  assert.ok(postJson.estimativaGastos.projecaoAnualAtual > 0);

  const createdId = postJson.registro.id;

  // 5. Validação de payload inválido retorna 400
  const invalidRes = await fetch(`${baseUrl}/consumos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recurso: 'inexistente',
      quantidade: -5,
      periodo: '2026-99',
      valorConta: -10,
    }),
  });
  assert.equal(invalidRes.status, 400);

  // 6. Remoção de registro
  const delRes = await fetch(`${baseUrl}/consumos/${createdId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
});
