# Validação Funcional e Matriz de Testes da IA

Este documento consolida os testes funcionais e a validação do algoritmo **Isolation Forest** para apoio à documentação e apresentação do projeto.

## 1. Matriz de Validação da IA

Base de referência simulada: 12 meses habituais de **Energia** (~176–185 kWh, mediana 180 kWh) e **Água** (~11,7–12,5 m³, mediana 12 m³).

| Cenário Testado | Recurso | Consumo Informado | Variação vs. Habitual | Resultado Esperado | Resultado Obtido |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Consumo habitual | Energia | 180 kWh | 0% | Normal (`isAnomalia: false`) | Normal |
| Aumento moderado | Energia | 240 kWh | +32,6% | Atenção (`isAnomalia: true`) | Atenção |
| Pico crítico (ref. PDF) | Energia | 260 kWh | +44,4% | Crítico (`isAnomalia: true`) | Crítico |
| Pico crítico (vazamento) | Água | 21,6 m³ | +80,0% | Crítico (`isAnomalia: true`) | Crítico |
| Queda brusca | Energia | 90 kWh | -50,0% | Normal (`isAnomalia: false`) | Normal |
| Histórico curto (< 4 meses) | Energia | 250 kWh | +39,0% | Fallback estatístico | Atenção/Crítico |

## 2. Testes Funcionais Executados

- **Validação de entrada (`POST /api/consumos`):** rejeita (`400 Bad Request`) quantidade `<= 0`, valor da conta `< 0`, período fora de `YYYY-MM`, recurso inexistente e unidade incompatível com o recurso.
- **Extensibilidade (`GET /api/recursos`):** validado que o motor de IA é agnóstico ao recurso (testado também com recurso futuro `gas`).
- **Simulação sem persistência (`POST /api/analise/simular`):** permite validar novos cenários sem alterar os registros salvos no banco.

## 3. Limitações Observadas do Algoritmo

1. **Históricos curtos:** com menos de 4 registros, o Isolation Forest não possui massa crítica para particionamento; o sistema utiliza fallback estatístico baseado em razão sobre a mediana até atingir o mínimo histórico.
2. **Saturação de *score* acima do máximo histórico:** como os cortes aleatórios das árvores ocorrem entre o mínimo e o máximo dos dados de treino, valores muito acima do máximo histórico tendem a saturar em *scores* próximos (~0.61–0.65). A combinação com a variação percentual garante a classificação correta entre `atencao` e `critico`.
3. **Interpretação investigativa:** o sistema sinaliza desvios estatísticos como situações para investigação, não como confirmação automática de desperdício.

<!-- METRICAS_AUTO_START -->
## 4. Métricas Automatizadas (`ia/tests/validacao.js`)

Total de avaliações: **76** (walk-forward na série de 36 meses + cenários controlados com vazamento gradual).

| Métrica | Valor |
| :--- | :--- |
| Verdadeiros Positivos (VP) | 9 |
| Falsos Positivos (FP) | 0 |
| Verdadeiros Negativos (VN) | 66 |
| Falsos Negativos (FN) | 1 |
| **Precisão** | **100%** |
| **Recall** | **90%** |
| **F1-Score** | **94.7%** |
| **Acurácia** | **98.7%** |

- **Falsos positivos:**
  - Nenhum falso positivo.
- **Anomalias não detectadas (FN):**
  - energia 2025-04 (anomalia, 274 kWh) — score `0.5858`, variação `42.7%`
<!-- METRICAS_AUTO_END -->
