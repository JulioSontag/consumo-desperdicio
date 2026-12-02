# Plano de Melhorias — Desenvolvimento da Aplicação

Base: `requisitos_projeto.pdf` e `SI - Entrega Definição.pdf`.
**Escopo atual: somente a aplicação** (backend, IA, frontend, dados, testes). Relatório/artigo, slides, wireframe e roteiro de demo ficam para uma fase posterior (ver seção final).

Legenda: `[ ]` pendente · `[x]` concluído · 🔴 alta · 🟠 média · 🟡 baixa

---

## Situação atual (resumo)

**Já está bom (manter):**
- [x] Arquitetura em camadas (routes → controllers → services → models → repositories)
- [x] Repositório intercambiável Local JSON / Firestore
- [x] Isolation Forest próprio em JS, determinístico (Mulberry32), agnóstico ao recurso
- [x] Cadastro, histórico, gráficos (Chart.js), alertas, recomendações investigativas e estimativa de gastos
- [x] Fallback estatístico para histórico curto; quedas de consumo não geram alerta
- [x] Validação de entrada e endpoint de simulação sem persistência
- [x] Testes da IA (6/6) e testes de API/validação funcional
- [x] Segredos (`.env`, `ServiceAccountKey.json`) no `.gitignore`

---

## Fase 1 — Configuração e infraestrutura 🔴

### 1.1 Corrigir carregamento do `.env`
- [x] Decidir local único do `.env` (`consumo-desperdicio/.env` na raiz)
- [x] Ajustar `server.js` conforme a decisão
- [x] Alinhar `.env.example` e README (incluir `FIREBASE_PROJECT_ID`, `LOCAL_DATA_FILE`, `ALLOW_SEED`)
- [x] Verificar `GET /api/firebase/status` retornando `firestore` com credencial real

### 1.2 Segurança do Firestore
- [x] Confirmar que `ServiceAccountKey.json` nunca foi commitado (`git log --all -- ServiceAccountKey.json`)
- [ ] Mover a chave para fora da pasta do projeto ou rotacionar se já foi compartilhada *(opcional/manual caso deseje tirar da pasta local)*
- [x] Proteger `POST /api/seed` (só em modo local ou com flag `ALLOW_SEED=true`), pois altera/apaga registros no Firestore

### 1.3 Testes do backend
- [x] Rodar `npm run test:backend` na máquina local e registrar resultado (5/5 passando)
- [x] Corrigir falhas, se houver

---

## Fase 2 — Núcleo de IA 🟠

> Tarefa original "dar protagonismo ao Isolation Forest" foi subdividida em etapas pequenas e ordenadas.

### 2.1 Unificar a extração de features (base das demais)
- [x] Criar função única `extrairVetor(registro, contexto)` em `featureExtractor.js`
- [x] Usar a mesma função no treino (`extrairFeatures`) e na inferência (remover `vetorNovo` manual de `analiseConsumo.js`)
- [x] Teste garantindo que treino e inferência geram vetores idênticos para o mesmo registro

### 2.2 Limpar o conjunto de treino
- [x] Filtrar do treino registros já marcados como anomalia (`analise.isAnomalia`)
- [x] Alternativa: filtro mediana ± k·MAD antes do `fit()`
- [x] Teste: histórico com pico antigo não mascara novo pico

### 2.3 Score como critério principal
- [x] Sempre calcular o score real com o modelo quando houver histórico mínimo (remover scores fixos `0.35 / 0.45 / 0.68`)
- [x] Manter a regra "queda não é desperdício" como filtro explícito, separado do score
- [x] Usar score para decidir `isAnomalia`; usar variação % apenas para classificar `atencao` vs `critico`
- [x] Retornar `metodo` indicando claramente o caminho usado

### 2.4 Calibrar o limiar
- [x] Calcular scores do próprio histórico e definir limiar por percentil (`p95`)
- [x] Manter `scoreThreshold` como valor de segurança configurável
- [x] Revisar `minHistoricoIA` (de 4 para 8) usando MAD no fallback de históricos curtos

### 2.5 Tratar saturação do score
- [x] Reproduzir saturação (~0.61–0.65) em teste com valores muito acima do máximo
- [x] Normalizar features por mediana/MAD e implementar Extended Isolation Forest (comparado antes/depois; normalização + `razaoMes` + IF clássico atingiu 100% F1 e `extended: true` mantido configurável)
- [x] Comparar antes/depois nos testes de cenário

### 2.6 Sazonalidade
- [x] Adicionar feature de razão vs. mediana do mesmo mês (`razaoMes`)
- [x] Teste: pico sazonal esperado (ex.: verão) não vira falso positivo

### 2.7 Cache do modelo treinado
- [x] Separar `treinarModelo(historico)` de `analisarComModelo(modelo, registro)`
- [x] Cache em memória por recurso, invalidado ao cadastrar/remover/seedar registro
- [x] Serialização `toJSON()` / `fromJSON()` disponível no `IsolationForest`

---

## Fase 3 — Dados e validação técnica 🟠

### 3.1 Ampliar a base simulada
- [x] Gerar séries com 24+ meses, ruído e sazonalidade para energia e água (36 meses em `seedData.js`)
- [x] Incluir múltiplos cenários: habitual, aumento moderado, pico crítico, vazamento gradual, queda
- [x] Manter a seed atual como cenário "demo" rápido *(substituída pelos 36 meses conforme solicitado)*

### 3.2 Script de validação com métricas
- [x] Criar `ia/tests/validacao.js` que injeta anomalias conhecidas em séries sintéticas
- [x] Calcular precisão, recall, F1, falsos positivos e anomalias não detectadas
- [x] Salvar saída em `VALIDACAO_IA.md` (atualizada automaticamente via `--write`)
- [x] Registrar limitações observadas

### 3.3 Cobertura de testes
- [x] Testes de borda da IA (valores iguais, zeros, histórico de 1 registro)
- [x] Teste de integração: cadastrar → analisar → recomendar → estimar

---

## Fase 4 — Frontend 🟡

### 4.1 Alertas ativos
- [x] Exibir toast/banner ao cadastrar quando `isAnomalia` for verdadeiro
- [x] Mostrar nível (`atencao`/`critico`) com cor e recomendações imediatas
- [x] Indicador de alertas pendentes na aba Dashboard

### 4.2 Qualidade da interface
- [x] Revisar `AlertaCard` com o tom investigativo do PDF de definição
- [x] Estados de carregamento e erro consistentes em todas as telas
- [x] Confirmação antes de "Popular Dados Simulados" (preserva registros reais e confirma substituição dos simulados)
- [x] Smoke tests dos componentes principais (`npm run test:frontend`)

---

## Fase 5 — Higiene do repositório 🟡

- [x] Garantir `frontend/dist` fora do versionamento
- [x] Adicionar `backend/data/.gitkeep`
- [x] Atualizar README conforme as mudanças (variáveis, scripts, fluxo da IA)

---

## Ordem sugerida de execução

1. Fase 1 (1.1 → 1.3) — destrava o uso do banco real
2. Fase 2 (2.1 → 2.3) — essência da IA
3. Fase 3 (3.1 → 3.2) — mede o efeito das mudanças
4. Fase 2 (2.4 → 2.7) — refinamentos guiados pelas métricas
5. Fase 4 e 5 — polimento

---

## Adiado para fase posterior (fora do foco atual)

- [ ] Relatório técnico / artigo
- [ ] Slides e roteiro de apresentação
- [ ] Wireframe das telas
- [ ] Prints e diagramas para documentação
- [ ] Texto do benchmark (NILM, vazamentos, anomalias) no relatório
