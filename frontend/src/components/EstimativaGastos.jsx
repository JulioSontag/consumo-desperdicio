function moeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Comparativo de estimativa de gastos: mantendo o padrão atual vs. retornando ao habitual.
 */
export function EstimativaGastos({ recurso, estimativa }) {
  if (!estimativa) return null;

  return (
    <div className="card estimativa-card">
      <h2>Estimativa de Gastos — {recurso.label}</h2>
      <div className="estimativa-grid">
        <div className="estimativa-item">
          <span>Mantendo o padrão atual</span>
          <strong>{moeda(estimativa.gastoAtualMensal)}/mês</strong>
          <small>{moeda(estimativa.projecaoAnualAtual)}/ano</small>
        </div>
        <div className="estimativa-item">
          <span>Retornando ao habitual</span>
          <strong>{moeda(estimativa.gastoHabitualMensal)}/mês</strong>
          <small>{moeda(estimativa.projecaoAnualHabitual)}/ano</small>
        </div>
        <div className="estimativa-item destaque">
          <span>Economia potencial</span>
          <strong>{moeda(estimativa.economiaPotencialMensal)}/mês</strong>
          <small>{moeda(estimativa.economiaPotencialAnual)}/ano</small>
        </div>
      </div>
      <p className="estimativa-ref">Referência: {estimativa.periodoAtual}</p>
    </div>
  );
}
