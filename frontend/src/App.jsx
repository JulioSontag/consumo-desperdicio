import { useCallback, useEffect, useState } from 'react';
import { fetchConsumos, fetchRecursos, popularSeed } from './services/api.js';
import { ConsumoForm } from './components/ConsumoForm.jsx';
import { HistoricoTable } from './components/HistoricoTable.jsx';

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
  const [populando, setPopulando] = useState(false);

  const carregarDados = useCallback(async () => {
    setErroGeral('');
    try {
      const [recRes, consRes] = await Promise.all([
        fetchRecursos(),
        fetchConsumos(filtroRecurso),
      ]);
      if (Array.isArray(recRes.recursos) && recRes.recursos.length > 0) {
        setRecursos(recRes.recursos);
      }
      setRegistros(consRes.registros || []);
    } catch (err) {
      setErroGeral(`Não foi possível carregar dados da API: ${err.message}`);
    } finally {
      setCarregando(false);
    }
  }, [filtroRecurso]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  async function handlePopularSeed() {
    setPopulando(true);
    setErroGeral('');
    try {
      await popularSeed();
      await carregarDados();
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
            disabled={populando}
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
          Dashboard &amp; Gráficos (Parte 4B)
        </button>
      </nav>

      {erroGeral && (
        <div className="feedback error" role="alert">
          {erroGeral}
        </div>
      )}

      {carregando ? (
        <div className="card">Carregando dados...</div>
      ) : abaAtiva === 'cadastro' ? (
        <main className="grid-2">
          <ConsumoForm recursos={recursos} onCriado={carregarDados} />
          <HistoricoTable
            registros={registros}
            recursos={recursos}
            filtroRecurso={filtroRecurso}
            onFiltroChange={setFiltroRecurso}
            onRemovido={carregarDados}
          />
        </main>
      ) : (
        <main className="card">
          <h2>Dashboard, Gráficos e Alertas</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Esta seção será implementada na próxima etapa (Parte 4B) com Chart.js, AlertaCard,
            recomendações e estimativa de gastos.
          </p>
        </main>
      )}
    </div>
  );
}

export default App;
