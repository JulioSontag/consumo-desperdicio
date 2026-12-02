import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analisarNovoConsumo, gerarSeedConsumos } from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VALIDACAO_DOC_PATH = path.resolve(__dirname, '../../VALIDACAO_IA.md');

/**
 * Gera séries sintéticas adicionais (24 meses + cenários controlados) para
 * complementar a base padrão de 36 meses na validação com métricas.
 */
function gerarCenariosControlados() {
  const baseEnergia = gerarSeedConsumos({ fim: '2025-12', meses: 24, seed: 101 }).filter(
    (r) => r.recurso === 'energia' && r.metadados.rotulo === 'normal'
  );
  const baseAgua = gerarSeedConsumos({ fim: '2025-12', meses: 24, seed: 202 }).filter(
    (r) => r.recurso === 'agua' && r.metadados.rotulo === 'normal'
  );

  const casos = [
    // Habituais (esperado: false)
    {
      nome: 'Energia habitual verão',
      historico: baseEnergia,
      registro: { recurso: 'energia', quantidade: 196, unidade: 'kWh', periodo: '2026-01', valorConta: 165 },
      esperado: false,
    },
    {
      nome: 'Energia habitual inverno',
      historico: baseEnergia,
      registro: { recurso: 'energia', quantidade: 168, unidade: 'kWh', periodo: '2026-07', valorConta: 142 },
      esperado: false,
    },
    {
      nome: 'Água habitual',
      historico: baseAgua,
      registro: { recurso: 'agua', quantidade: 12.2, unidade: 'm3', periodo: '2026-01', valorConta: 104 },
      esperado: false,
    },
    // Quedas (esperado: false)
    {
      nome: 'Energia queda brusca (-50%)',
      historico: baseEnergia,
      registro: { recurso: 'energia', quantidade: 90, unidade: 'kWh', periodo: '2026-02', valorConta: 76 },
      esperado: false,
    },
    {
      nome: 'Água queda viagem (-42%)',
      historico: baseAgua,
      registro: { recurso: 'agua', quantidade: 7.0, unidade: 'm3', periodo: '2026-02', valorConta: 60 },
      esperado: false,
    },
    // Aumentos moderados e críticos (esperado: true)
    {
      nome: 'Energia aumento moderado (+32%)',
      historico: baseEnergia,
      registro: { recurso: 'energia', quantidade: 240, unidade: 'kWh', periodo: '2026-02', valorConta: 202 },
      esperado: true,
    },
    {
      nome: 'Energia pico crítico (+45%)',
      historico: baseEnergia,
      registro: { recurso: 'energia', quantidade: 262, unidade: 'kWh', periodo: '2026-02', valorConta: 220 },
      esperado: true,
    },
    {
      nome: 'Água pico crítico (+80%)',
      historico: baseAgua,
      registro: { recurso: 'agua', quantidade: 21.6, unidade: 'm3', periodo: '2026-02', valorConta: 185 },
      esperado: true,
    },
  ];

  // Vazamento gradual de água: mês 1 (+8% ainda normal) seguido de +28%, +45%, +65%
  const serieVazamento = [...baseAgua];
  const etapasVazamento = [
    { periodo: '2026-01', fator: 1.08, esperado: false, desc: 'Vazamento gradual mês 1 (+8%)' },
    { periodo: '2026-02', fator: 1.28, esperado: true, desc: 'Vazamento gradual mês 2 (+28%)' },
    { periodo: '2026-03', fator: 1.45, esperado: true, desc: 'Vazamento gradual mês 3 (+45%)' },
    { periodo: '2026-04', fator: 1.65, esperado: true, desc: 'Vazamento gradual mês 4 (+65%)' },
  ];

  for (const etapa of etapasVazamento) {
    const qtd = Number((12 * etapa.fator).toFixed(1));
    const reg = {
      recurso: 'agua',
      quantidade: qtd,
      unidade: 'm3',
      periodo: etapa.periodo,
      valorConta: Number((qtd * 8.5).toFixed(2)),
    };
    casos.push({
      nome: etapa.desc,
      historico: [...serieVazamento],
      registro: reg,
      esperado: etapa.esperado,
    });
    const analise = analisarNovoConsumo(serieVazamento, reg);
    serieVazamento.push({ ...reg, analise });
  }

  return casos;
}

/**
 * Avaliação walk-forward na base de 36 meses (a partir do 5º mês, quando a IA já atua).
 */
function avaliarSerieWalkForward(registros, recurso) {
  const daCategoria = registros.filter((r) => r.recurso === recurso);
  const acumulado = [];
  const resultados = [];

  for (const item of daCategoria) {
    const analise = analisarNovoConsumo(acumulado, item);
    if (acumulado.length >= 4) {
      const esperado = item.metadados?.rotulo === 'anomalia';
      resultados.push({
        nome: `${recurso} ${item.periodo} (${item.metadados?.rotulo}, ${item.quantidade} ${item.unidade})`,
        esperado,
        obtido: analise.isAnomalia,
        score: analise.score,
        variacaoPercentual: analise.variacaoPercentual,
        metodo: analise.metodo,
      });
    }
    acumulado.push({ ...item, analise });
  }

  return resultados;
}

export function executarValidacao() {
  const seed36 = gerarSeedConsumos({ fim: '2026-12', meses: 36 });
  const wfEnergia = avaliarSerieWalkForward(seed36, 'energia');
  const wfAgua = avaliarSerieWalkForward(seed36, 'agua');
  const controlados = gerarCenariosControlados().map((c) => {
    const analise = analisarNovoConsumo(c.historico, c.registro);
    return {
      nome: c.nome,
      esperado: c.esperado,
      obtido: analise.isAnomalia,
      score: analise.score,
      variacaoPercentual: analise.variacaoPercentual,
      metodo: analise.metodo,
    };
  });

  const todos = [...wfEnergia, ...wfAgua, ...controlados];

  let vp = 0;
  let fp = 0;
  let vn = 0;
  let fn = 0;
  const falsosPositivos = [];
  const falsosNegativos = [];

  for (const r of todos) {
    if (r.esperado && r.obtido) vp++;
    else if (!r.esperado && r.obtido) {
      fp++;
      falsosPositivos.push(r);
    } else if (!r.esperado && !r.obtido) vn++;
    else {
      fn++;
      falsosNegativos.push(r);
    }
  }

  const precisao = vp + fp > 0 ? vp / (vp + fp) : 0;
  const recall = vp + fn > 0 ? vp / (vp + fn) : 0;
  const f1 = precisao + recall > 0 ? (2 * precisao * recall) / (precisao + recall) : 0;
  const acuracia = todos.length > 0 ? (vp + vn) / todos.length : 0;

  return {
    totalCasos: todos.length,
    vp,
    fp,
    vn,
    fn,
    precisao: Number((precisao * 100).toFixed(1)),
    recall: Number((recall * 100).toFixed(1)),
    f1: Number((f1 * 100).toFixed(1)),
    acuracia: Number((acuracia * 100).toFixed(1)),
    falsosPositivos,
    falsosNegativos,
  };
}

function formatarSecaoMetricas(resumo) {
  const fpLinhas =
    resumo.falsosPositivos.length > 0
      ? resumo.falsosPositivos
          .map((x) => `  - ${x.nome} — score \`${x.score}\`, variação \`${x.variacaoPercentual}%\``)
          .join('\n')
      : '  - Nenhum falso positivo.';

  const fnLinhas =
    resumo.falsosNegativos.length > 0
      ? resumo.falsosNegativos
          .map((x) => `  - ${x.nome} — score \`${x.score}\`, variação \`${x.variacaoPercentual}%\``)
          .join('\n')
      : '  - Nenhuma anomalia não detectada.';

  return [
    '<!-- METRICAS_AUTO_START -->',
    '## 4. Métricas Automatizadas (`ia/tests/validacao.js`)',
    '',
    `Total de avaliações: **${resumo.totalCasos}** (walk-forward na série de 36 meses + cenários controlados com vazamento gradual).`,
    '',
    '| Métrica | Valor |',
    '| :--- | :--- |',
    `| Verdadeiros Positivos (VP) | ${resumo.vp} |`,
    `| Falsos Positivos (FP) | ${resumo.fp} |`,
    `| Verdadeiros Negativos (VN) | ${resumo.vn} |`,
    `| Falsos Negativos (FN) | ${resumo.fn} |`,
    `| **Precisão** | **${resumo.precisao}%** |`,
    `| **Recall** | **${resumo.recall}%** |`,
    `| **F1-Score** | **${resumo.f1}%** |`,
    `| **Acurácia** | **${resumo.acuracia}%** |`,
    '',
    `- **Falsos positivos:**\n${fpLinhas}`,
    `- **Anomalias não detectadas (FN):**\n${fnLinhas}`,
    '<!-- METRICAS_AUTO_END -->',
  ].join('\n');
}

const resumo = executarValidacao();
console.log(JSON.stringify(resumo, null, 2));

if (process.argv.includes('--write')) {
  const atual = fs.readFileSync(VALIDACAO_DOC_PATH, 'utf-8');
  const bloco = formatarSecaoMetricas(resumo);
  const regex = /<!-- METRICAS_AUTO_START -->[\s\S]*<!-- METRICAS_AUTO_END -->/;
  const novoConteudo = regex.test(atual)
    ? atual.replace(regex, bloco)
    : `${atual.trimEnd()}\n\n${bloco}\n`;
  fs.writeFileSync(VALIDACAO_DOC_PATH, novoConteudo, 'utf-8');
  console.log(`\nMétricas gravadas em ${VALIDACAO_DOC_PATH}`);
}
