import { useCallback, useEffect, useState } from 'react';
import { fetchConsumos, fetchRecursos, popularSeed } from './services/api.js';
import { ConsumoForm } from './components/ConsumoForm.jsx';
import { HistoricoTable } from './components/HistoricoTable.jsx';
import { Dashboard } from './components/Dashboard.jsx';

export function App() {
  const [abaAtiva, setAbaAtiva] = useState('cadastro');
  const [recursos, setRecursos] = useState([
    { id: 'energia', label: 'Energia Elétrica', unidadePadrao: 'kWh', unidadesAceitas: ['kWh'] },
    { id: 'agua', label: 'Água', unidadePadrao: 'm3', unidadesAceitas: ['m3', 'L'] },
  ]);
  const [registros, setRegistros] = useState([]);
  const [filtroRecurso, setFiltroRecurso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erroGeral, setErroGeral] = useState('');
  const [infoGeral, setInfoGeral] = useState('');
  const [populando, setPopulando] = useState(false);
  const [alertaAtivo, setAlertaAtivo] = useState(null);

  const [estimativaGastos, setEstimativaGastos] = useState({});

  const carregarDados = useCallback(async () => {
    setErroGeral('');
    try {
      const [recRes, consRes] = await Promise.all([fetchRecursos(), fetchConsumos()]);
      if (Array.isArray(recRes.recursos) && recRes.recursos.length > 0) {
        setRecursos(recRes.recursos);
      }
      setRegistros(consRes.registros || []);
      setEstimativaGastos(consRes.estimativaGastos || {});
    } catch (err) {
      setErroGeral(`Não foi possível carregar dados da API: ${err.message}`);
    } finally {
      setCarregando(false);
    }
  }, []);

  const registrosFiltrados = filtroRecurso
    ? registros.filter((r) => r.recurso === filtroRecurso)
    : registros;

  const totalAnomalias = registros.filter((r) => r.analise?.isAnomalia).length;

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  async function handleCriado(resposta) {
    const reg = resposta?.registro;
    if (reg?.analise?.isAnomalia) {
      const recursoInfo = recursos.find((r) => r.id === reg.recurso);
      setAlertaAtivo({
        recursoLabel: recursoInfo?.label || reg.recurso,
        periodo: reg.periodo,
        quantidade: reg.quantidade,
        unidade: reg.unidade || recursoInfo?.unidadePadrao || '',
        ...reg.analise,
      });
    }
    await carregarDados();
  }

  async function handlePopularSeed() {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const confirmado = window.confirm(
        'Deseja repopular os 36 meses de dados simulados? Registros simulados anteriores serão substituídos (registros reais serão preservados).'
      );
      if (!confirmado) return;
    }

    setPopulando(true);
    setErroGeral('');
    setInfoGeral('');
    try {
      const resumo = await popularSeed();
      await carregarDados();
      setInfoGeral(
        `Base simulada atualizada: ${resumo.totalInserido ?? 0} registros carregados (${resumo.anomaliasDetectadas ?? 0} anomalias detectadas).`
      );
    } catch (err) {
      setErroGeral(err.message);
    } finally {
      setPopulando(false);
    }
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-title">
          <h1>Monitoramento Inteligente de Consumo</h1>
          <p>Detecção de anomalias domésticas com Isolation Forest</p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handlePopularSeed}
            disabled={populando || carregando}
          >
            {populando ? 'Populando...' : 'Popular Dados Simulados'}
          </button>
        </div>
      </header>

      <nav className="nav-tabs" aria-label="Navegação principal">
        <button
          type="button"
          className={`tab-btn ${abaAtiva === 'cadastro' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('cadastro')}
        >
          Cadastro &amp; Histórico
        </button>
        <button
          type="button"
          className={`tab-btn ${abaAtiva === 'dashboard' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('dashboard')}
        >
          Dashboard &amp; Gráficos
          {totalAnomalias > 0 && (
            <span className="tab-badge" aria-label={`${totalAnomalias} anomalias detectadas`}>
              {totalAnomalias}
            </span>
          )}
        </button>
      </nav>

      {erroGeral && (
        <div className="feedback error" role="alert">
          {erroGeral}
        </div>
      )}

      {infoGeral && (
        <div className="feedback success" role="status">
          {infoGeral}
        </div>
      )}

      {alertaAtivo && (
        <div
          className={`alerta-banner alerta-banner-${alertaAtivo.nivelAlerta || 'atencao'}`}
          role="alert"
        >
          <div className="alerta-banner-header">
            <div>
              <span className={`badge badge-${alertaAtivo.nivelAlerta || 'atencao'}`}>
                {alertaAtivo.nivelAlerta === 'critico' ? 'Crítico' : 'Atenção'}
              </span>{' '}
              <strong>
                {alertaAtivo.recursoLabel} ({alertaAtivo.periodo}) — +{alertaAtivo.variacaoPercentual}% vs. habitual
              </strong>
              <span className="alerta-banner-meta">
                {' '}
                · Atual: {alertaAtivo.quantidade} {alertaAtivo.unidade} · Score IA:{' '}
                {Number(alertaAtivo.score ?? 0).toFixed(2)}
              </span>
            </div>
            <div className="alerta-banner-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAbaAtiva('dashboard')}
              >
                Ver no Dashboard
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => setAlertaAtivo(null)}
              >
                Dispensar
              </button>
            </div>
          </div>
          {alertaAtivo.recomendacoes?.length > 0 && (
            <ul className="alerta-banner-recs">
              {alertaAtivo.recomendacoes.map((rec) => (
                <li key={rec}>{rec}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {carregando ? (
        <div className="card">Carregando dados...</div>
      ) : abaAtiva === 'cadastro' ? (
        <main className="grid-2">
          <ConsumoForm recursos={recursos} onCriado={handleCriado} />
          <HistoricoTable
            registros={registrosFiltrados}
            recursos={recursos}
            filtroRecurso={filtroRecurso}
            onFiltroChange={setFiltroRecurso}
            onRemovido={carregarDados}
          />
        </main>
      ) : (
        <Dashboard
          recursos={recursos}
          registros={registros}
          estimativaGastos={estimativaGastos}
        />
      )}
    </div>
  );
}

export default App;
