import { useEffect, useState } from 'react';
import { criarConsumo } from '../services/api.js';

export function ConsumoForm({ recursos, onCriado }) {
  const [recurso, setRecurso] = useState(recursos[0]?.id || 'energia');
  const [unidade, setUnidade] = useState(recursos[0]?.unidadePadrao || 'kWh');
  const [quantidade, setQuantidade] = useState('');
  const [periodo, setPeriodo] = useState('2026-12');
  const [valorConta, setValorConta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    const selecionado = recursos.find((r) => r.id === recurso) || recursos[0];
    if (selecionado) {
      setRecurso(selecionado.id);
      setUnidade(selecionado.unidadePadrao);
    }
  }, [recursos, recurso]);

  const recursoAtual = recursos.find((r) => r.id === recurso);

  async function handleSubmit(e) {
    e.preventDefault();
    setErro('');
    setStatusMsg(null);

    const qtdNum = Number(quantidade);
    const valNum = Number(valorConta);
    if (!Number.isFinite(qtdNum) || qtdNum <= 0) {
      setErro('Informe uma quantidade consumida maior que zero.');
      return;
    }
    if (!Number.isFinite(valNum) || valNum < 0) {
      setErro('Informe um valor da conta válido.');
      return;
    }

    setEnviando(true);
    try {
      const resposta = await criarConsumo({
        recurso,
        unidade,
        quantidade: qtdNum,
        periodo,
        valorConta: valNum,
      });

      const analise = resposta.registro?.analise;
      if (analise?.isAnomalia) {
        const nivelTexto = analise.nivelAlerta === 'critico' ? 'Crítico' : 'Atenção';
        setStatusMsg({
          tipo: analise.nivelAlerta === 'critico' ? 'error' : 'warning',
          texto: `Registro salvo! Alerta ${nivelTexto}: comportamento fora do habitual (+${analise.variacaoPercentual}% | Score IA ${Number(analise.score ?? 0).toFixed(2)}).`,
        });
      } else {
        setStatusMsg({
          tipo: 'success',
          texto: 'Consumo registrado e analisado dentro do padrão habitual.',
        });
      }

      setQuantidade('');
      setValorConta('');
      if (onCriado) await onCriado(resposta);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="card" aria-labelledby="titulo-cadastro">
      <h2 id="titulo-cadastro">Cadastrar Consumo</h2>

      {erro && <div className="feedback error" role="alert">{erro}</div>}
      {statusMsg && (
        <div className={`feedback ${statusMsg.tipo}`} role="status">
          {statusMsg.texto}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="campo-recurso">Recurso</label>
          <select
            id="campo-recurso"
            value={recurso}
            onChange={(e) => {
              const novo = recursos.find((r) => r.id === e.target.value);
              setRecurso(e.target.value);
              if (novo) setUnidade(novo.unidadePadrao);
            }}
          >
            {recursos.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="campo-periodo">Período de Referência (Mês/Ano)</label>
          <input
            id="campo-periodo"
            type="month"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="campo-quantidade">
            Quantidade Consumida ({unidade})
          </label>
          <input
            id="campo-quantidade"
            type="number"
            step="0.01"
            min="0.01"
            placeholder={recurso === 'agua' ? 'Ex: 12.5' : 'Ex: 185'}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            required
          />
        </div>

        {recursoAtual && recursoAtual.unidadesAceitas.length > 1 && (
          <div className="form-group">
            <label htmlFor="campo-unidade">Unidade</label>
            <select
              id="campo-unidade"
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
            >
              {recursoAtual.unidadesAceitas.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="campo-valor">Valor da Conta (R$)</label>
          <input
            id="campo-valor"
            type="number"
            step="0.01"
            min="0"
            placeholder="Ex: 148.00"
            value={valorConta}
            onChange={(e) => setValorConta(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={enviando}>
          {enviando ? 'Analisando e salvando...' : 'Registrar e Analisar'}
        </button>
      </form>
    </section>
  );
}
