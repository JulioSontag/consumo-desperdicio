import { useState } from 'react';
import { AlertaCard } from './AlertaCard.jsx';
import { ConsumoChart } from './ConsumoChart.jsx';
import { EstimativaGastos } from './EstimativaGastos.jsx';

function moeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Dashboard dinâmico: gera uma seção por recurso do catálogo (`/api/recursos`),
 * suportando automaticamente futuras categorias de gasto.
 */
export function Dashboard({ recursos, registros, estimativaGastos }) {
  const [metrica, setMetrica] = useState('quantidade');

  const totalAnomalias = registros.filter((r) => r.analise?.isAnomalia).length;
  const gastoAtualTotal = Object.values(estimativaGastos || {}).reduce(
    (acc, e) => acc + (e.gastoAtualMensal || 0),
    0
  );
  const economiaTotal = Object.values(estimativaGastos || {}).reduce(
    (acc, e) => acc + (e.economiaPotencialMensal || 0),
    0
  );

  if (registros.length === 0) {
    return (
      <div className="card empty-state">
        Nenhum dado cadastrado ainda. Use “Popular Dados Simulados” ou cadastre consumos na aba de
        Cadastro.
      </div>
    );
  }

  return (
    <main className="dashboard">
      <section className="kpi-grid" aria-label="Indicadores">
        <div className="card kpi">
          <span>Registros analisados</span>
          <strong>{registros.length}</strong>
        </div>
        <div className="card kpi">
          <span>Anomalias detectadas</span>
          <strong className={totalAnomalias ? 'texto-alerta' : ''}>{totalAnomalias}</strong>
        </div>
        <div className="card kpi">
          <span>Gasto mensal atual</span>
          <strong>{moeda(gastoAtualTotal)}</strong>
        </div>
        <div className="card kpi">
          <span>Economia potencial/mês</span>
          <strong className="texto-sucesso">{moeda(economiaTotal)}</strong>
        </div>
      </section>

      <div className="metrica-toggle" role="group" aria-label="Métrica dos gráficos">
        <button
          type="button"
          className={`tab-btn ${metrica === 'quantidade' ? 'active' : ''}`}
          onClick={() => setMetrica('quantidade')}
        >
          Consumo
        </button>
        <button
          type="button"
          className={`tab-btn ${metrica === 'valorConta' ? 'active' : ''}`}
          onClick={() => setMetrica('valorConta')}
        >
          Valor (R$)
        </button>
      </div>

      {recursos.map((recurso) => {
        const doRecurso = registros
          .filter((r) => r.recurso === recurso.id)
          .sort((a, b) => a.periodo.localeCompare(b.periodo));
        if (doRecurso.length === 0) return null;
        const ultimo = doRecurso[doRecurso.length - 1];

        return (
          <section key={recurso.id} className="recurso-section" aria-label={recurso.label}>
            <div className="recurso-grid">
              <ConsumoChart recurso={recurso} registros={doRecurso} metrica={metrica} />
              <AlertaCard recurso={recurso} registro={ultimo} />
            </div>
            <EstimativaGastos recurso={recurso} estimativa={estimativaGastos?.[recurso.id]} />
          </section>
        );
      })}
    </main>
  );
}
