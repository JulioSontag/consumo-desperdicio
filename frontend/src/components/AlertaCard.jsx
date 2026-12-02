const NIVEL_LABEL = {
  critico: 'Crítico',
  atencao: 'Atenção',
  normal: 'Normal',
};

/**
 * Card de alerta no padrão visual escuro definido no documento do projeto:
 * variação percentual em destaque, badge de nível, habitual vs. atual
 * e recomendação investigativa.
 */
export function AlertaCard({ recurso, registro }) {
  if (!registro?.analise) return null;

  const { analise } = registro;
  const nivel = analise.nivelAlerta || 'normal';
  const variacao = analise.variacaoPercentual ?? 0;
  const sinal = variacao > 0 ? '+' : '';
  const unidade = registro.unidade || recurso.unidadePadrao;

  return (
    <article className={`alerta-card alerta-${nivel}`} aria-label={`Alerta de ${recurso.label}`}>
      <header className="alerta-header">
        <div>
          <span className="alerta-recurso">{recurso.label}</span>
          <span className="alerta-periodo">{registro.periodo}</span>
        </div>
        <span className={`badge badge-${nivel}`}>{NIVEL_LABEL[nivel]}</span>
      </header>

      <div className="alerta-variacao">
        {sinal}
        {String(variacao).replace('.', ',')}%
      </div>
      <p className="alerta-subtitulo">
        {analise.isAnomalia
          ? 'Comportamento fora do padrão habitual identificado pela IA — situação para investigar'
          : 'Consumo dentro do padrão habitual'}
      </p>

      <div className="alerta-comparativo">
        <div>
          <span>Consumo habitual</span>
          <strong>
            {analise.consumoHabitual} {unidade}
          </strong>
        </div>
        <div>
          <span>Consumo atual</span>
          <strong>
            {registro.quantidade} {unidade}
          </strong>
        </div>
        <div>
          <span>Score IA</span>
          <strong>{Number(analise.score ?? 0).toFixed(2)}</strong>
        </div>
      </div>

      {analise.recomendacoes?.length > 0 && (
        <div className="alerta-recomendacoes">
          <span>Recomendações</span>
          <ul>
            {analise.recomendacoes.map((rec) => (
              <li key={rec}>{rec}</li>
            ))}
          </ul>
        </div>
      )}

      {analise.isAnomalia && (
        <p className="alerta-nota">
          A identificação de uma anomalia não significa necessariamente desperdício, mas indica
          uma situação que merece ser investigada.
        </p>
      )}
    </article>
  );
}
