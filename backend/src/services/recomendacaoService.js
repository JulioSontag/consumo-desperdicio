/**
 * Mapa extensível de recomendações com tom investigativo (conforme definição do projeto:
 * anomalia indica situação que merece investigação, sem afirmar desperdício automaticamente).
 * Novos recursos adicionados no `recursosRegistry.js` usam `_default` automaticamente
 * caso ainda não tenham recomendações customizadas.
 */
const RECOMENDACOES_MAP = {
  energia: {
    critico: [
      'Verifique se algum aparelho está permanecendo ligado por mais tempo, se houve aumento no uso de equipamentos de maior potência (chuveiro elétrico, ar-condicionado, secadora) ou se existe algum equipamento apresentando funcionamento inadequado.',
      'Confira a vedação da geladeira e o estado do termostato, pois falhas de refrigeração elevam o consumo contínuo sem percepção imediata.',
      'Compare os horários de maior uso na residência para identificar possíveis equipamentos em standby ou aquecedores ligados sem necessidade.',
    ],
    atencao: [
      'Observe se houve mudança na rotina da residência neste mês (mais pessoas em casa, uso mais frequente de climatização ou eletrodomésticos).',
      'Avalie desligar da tomada aparelhos pouco utilizados e priorizar iluminação natural durante o dia.',
    ],
    normal: [
      'Consumo dentro do padrão habitual. Continue mantendo os hábitos atuais de uso consciente.',
    ],
  },
  agua: {
    critico: [
      'Investigue possíveis vazamentos silenciosos em descargas (válvulas ou caixas acopladas), torneiras gotejando ou tubulações internas.',
      'Faça o teste do hidrômetro: feche todos os registros internos por 1 hora e verifique se o ponteiro continua girando.',
      'Verifique se houve uso excepcional no período (lavagem frequente de áreas externas, irrigação ou manutenção de caixa d’água).',
    ],
    atencao: [
      'Acompanhe o tempo de banho e o uso da máquina de lavar roupas/louças para entender o aumento moderado neste período.',
      'Cheque torneiras e registros quanto a pequenos gotejamentos.',
    ],
    normal: [
      'Consumo de água alinhado ao padrão habitual da residência.',
    ],
  },
  _default: {
    critico: [
      'Houve um aumento significativo em relação ao histórico habitual deste recurso. Verifique possíveis falhas, vazamentos ou mudanças de rotina no período.',
    ],
    atencao: [
      'Consumo acima da média habitual. Vale acompanhar os próximos registros para confirmar se é uma variação pontual.',
    ],
    normal: [
      'Consumo dentro do padrão habitual para esta categoria.',
    ],
  },
};

export function gerarRecomendacoes(recurso, analise) {
  const nivel = analise?.nivelAlerta || 'normal';
  const grupo = RECOMENDACOES_MAP[recurso] || RECOMENDACOES_MAP._default;
  return grupo[nivel] || RECOMENDACOES_MAP._default.normal;
}
