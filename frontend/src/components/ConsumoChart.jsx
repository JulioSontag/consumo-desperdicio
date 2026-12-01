import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

const COR_ANOMALIA = '#ef4444';

/**
 * Gráfico de evolução mensal de um recurso, com marcação dos meses anômalos.
 * Totalmente orientado pela configuração do recurso (cor, unidade, label),
 * permitindo novos recursos sem alterar este componente.
 */
export function ConsumoChart({ recurso, registros, metrica = 'quantidade' }) {
  const ordenados = [...registros].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const cor = recurso.corGrafico || '#3b82f6';
  const isValor = metrica === 'valorConta';

  const valores = ordenados.map((r) => Number(r[metrica]));
  const anomalias = ordenados.map((r) => Boolean(r.analise?.isAnomalia));
  const habitual = ordenados.length
    ? ordenados[ordenados.length - 1].analise?.[isValor ? 'valorHabitual' : 'consumoHabitual']
    : null;

  const data = {
    labels: ordenados.map((r) => r.periodo),
    datasets: [
      {
        label: isValor ? 'Valor da conta (R$)' : `Consumo (${recurso.unidadePadrao})`,
        data: valores,
        borderColor: cor,
        backgroundColor: `${cor}22`,
        fill: true,
        tension: 0.3,
        pointRadius: anomalias.map((a) => (a ? 7 : 3)),
        pointHoverRadius: anomalias.map((a) => (a ? 9 : 5)),
        pointBackgroundColor: anomalias.map((a) => (a ? COR_ANOMALIA : cor)),
        pointBorderColor: anomalias.map((a) => (a ? '#fff' : cor)),
      },
      ...(habitual
        ? [
            {
              label: 'Padrão habitual',
              data: ordenados.map(() => habitual),
              borderColor: '#8b949e',
              borderDash: [6, 6],
              pointRadius: 0,
              fill: false,
            },
          ]
        : []),
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { labels: { color: '#e6edf3' } },
      tooltip: {
        callbacks: {
          afterLabel: (ctx) =>
            ctx.datasetIndex === 0 && anomalias[ctx.dataIndex] ? '⚠ Anomalia detectada pela IA' : '',
        },
      },
    },
    scales: {
      x: { ticks: { color: '#8b949e' }, grid: { color: '#30363d55' } },
      y: { ticks: { color: '#8b949e' }, grid: { color: '#30363d55' } },
    },
  };

  return (
    <div className="card">
      <h2>
        {recurso.label} — {isValor ? 'Valor (R$)' : `Consumo (${recurso.unidadePadrao})`}
      </h2>
      {ordenados.length === 0 ? (
        <div className="empty-state">Sem registros para este recurso.</div>
      ) : (
        <div style={{ height: 280 }}>
          <Line data={data} options={options} />
        </div>
      )}
    </div>
  );
}
