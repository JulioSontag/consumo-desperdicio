import { useState } from 'react';
import { removerConsumo } from '../services/api.js';

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function HistoricoTable({ registros, recursos, filtroRecurso, onFiltroChange, onRemovido }) {
  const [removendoId, setRemovendoId] = useState(null);
  const [erroRemocao, setErroRemocao] = useState('');

  const recursosMap = Object.fromEntries(recursos.map((r) => [r.id, r]));

  const ordenados = [...registros].sort((a, b) =>
    String(b.periodo).localeCompare(String(a.periodo))
  );

  async function handleRemover(id) {
    setErroRemocao('');
    setRemovendoId(id);
    try {
      await removerConsumo(id);
      if (onRemovido) await onRemovido();
    } catch (err) {
      setErroRemocao(err.message || 'Não foi possível remover o registro.');
    } finally {
      setRemovendoId(null);
    }
  }

  return (
    <section className="card" aria-labelledby="titulo-historico">
      <div className="table-header">
        <h2 id="titulo-historico" style={{ margin: 0 }}>
          Histórico de Consumo ({ordenados.length})
        </h2>

        <select
          aria-label="Filtrar por recurso"
          value={filtroRecurso}
          onChange={(e) => onFiltroChange(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid var(--border)',
            background: 'var(--bg)',
            color: 'var(--text)',
          }}
        >
          <option value="">Todos os recursos</option>
          {recursos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {erroRemocao && (
        <div className="feedback error" role="alert">
          {erroRemocao}
        </div>
      )}

      {ordenados.length === 0 ? (
        <div className="empty-state">
          Nenhum registro encontrado. Cadastre um consumo ao lado ou popule os dados simulados.
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Período</th>
                <th>Recurso</th>
                <th>Consumo</th>
                <th>Valor</th>
                <th>Análise IA</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {ordenados.map((item) => {
                const nivel = item.analise?.nivelAlerta || 'normal';
                const variacao = item.analise?.variacaoPercentual ?? 0;
                const sinal = variacao > 0 ? '+' : '';
                const labelRecurso = recursosMap[item.recurso]?.label || item.recurso;

                return (
                  <tr key={item.id}>
                    <td>{item.periodo}</td>
                    <td>{labelRecurso}</td>
                    <td>
                      {item.quantidade} {item.unidade}
                    </td>
                    <td>{formatarMoeda(item.valorConta)}</td>
                    <td>
                      <span className={`badge badge-${nivel}`}>
                        {nivel === 'critico'
                          ? 'Crítico'
                          : nivel === 'atencao'
                            ? 'Atenção'
                            : 'Normal'}{' '}
                        ({sinal}
                        {variacao}%)
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        disabled={removendoId === item.id}
                        onClick={() => handleRemover(item.id)}
                      >
                        {removendoId === item.id ? 'Removendo...' : 'Remover'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
