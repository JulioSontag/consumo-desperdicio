# Consumo & Desperdício — Monitoramento Doméstico Inteligente com IA

Aplicação web full-stack que utiliza **Inteligência Artificial (Isolation Forest)** para monitorar e analisar o consumo doméstico de recursos (inicialmente **Energia Elétrica** e **Água**, com arquitetura extensível), identificando comportamentos fora do padrão habitual, emitindo alertas investigativos, gerando recomendações personalizadas e projetando estimativas de gastos e economia potencial.

> 📄 Para detalhes sobre cenários testados e matriz de resultados do modelo, consulte também [`VALIDACAO_IA.md`](./VALIDACAO_IA.md).

---

## Contexto e Objetivo do Projeto

O projeto nasce da necessidade de oferecer ao usuário doméstico uma ferramenta que não apenas registre quanto uma residência consome, mas que **analise o histórico**, **identifique aumentos inesperados ou anomalias** e **oriente ações práticas** para investigar possíveis problemas (como vazamentos silenciosos ou equipamentos com mau funcionamento) e reduzir desperdícios.

### Princípio de Interpretação dos Alertas
A identificação de uma anomalia pela IA **não afirma automaticamente** que houve desperdício: ela sinaliza um comportamento estatisticamente fora do habitual que **merece investigação** pelo morador. Por isso, os alertas e recomendações adotam abordagem investigativa.

---

## Decisões de Arquitetura e Stack Tecnológica

> **Nota sobre a evolução tecnológica (Java → JavaScript):**  
> Nos documentos iniciais de planejamento e apoio, havia sido cogitada a utilização de **Java** com a biblioteca **Smile** para o algoritmo *Isolation Forest* no back-end. Durante a implementação, optou-se por **padronizar todo o projeto em JavaScript (Node.js / ECMAScript Modules)**, unificando IA, API REST e front-end na mesma linguagem, simplificando a integração, os testes e o deploy sem perda de fidelidade algorítmica.

### Stack Adotada

| Camada | Tecnologias | Descrição |
| :--- | :--- | :--- |
| **Inteligência Artificial (`ia/`)** | JavaScript puro (ES Modules), `node:test` | Implementação própria do algoritmo **Isolation Forest** (Liu, Ting & Zhou, 2008) sem dependências externas, com PRNG determinístico (`Mulberry32`) para reprodutibilidade, extração de features agnóstica ao recurso e *fallback* estatístico para históricos curtos. |
| **Back-end (`backend/`)** | Node.js, Express 4, `cors`, `dotenv`, `firebase-admin` | API REST em camadas (`routes`, `controllers`, `services`, `models`, `repositories`, `config`) com validação de entrada, motor de recomendações, estimativa de gastos e persistência dupla (**Local JSON/Memória** ou **Firebase Cloud Firestore**). |
| **Front-end (`frontend/`)** | React 19, Vite 6, Chart.js (`react-chartjs-2`) | SPA reativa com abas de **Cadastro & Histórico** e **Dashboard & Gráficos**, proxy `/api` configurado no Vite e tema escuro voltado à visualização dos alertas. |

---

## Funcionalidades Implementadas

- **Cadastro de Consumo (`POST /api/consumos`):** registro mensal com recurso (`energia` ou `agua`), quantidade, unidade (`kWh`, `m3` ou `L`), período (`YYYY-MM`), valor da conta (`R$`) e metadados opcionais.
- **Monitoramento Visual (Chart.js):** gráficos de evolução mensal com alternância entre **Consumo** e **Valor (R$)**, linha de referência do padrão habitual e destaque visual nos meses classificados como anômalos.
- **Detecção de Anomalias (IA):**
  - Limpa anomalias prévias e outliers extremos (`mediana ± 3.5 * MAD`) do conjunto de treino, extrai os vetores sazonais `[quantidade, razaoMediana, razaoMes, deltaAnterior]` com normalização robusta (Mediana + MAD) e treina o *Isolation Forest* (100 árvores, com suporte opcional a *Extended Isolation Forest* e cache em memória invalidado a cada escrita).
  - Calibra o limiar via percentil 95 (`p95`) dos scores do histórico (piso `0.6`), decide `isAnomalia` pelo score real da floresta e usa a variação percentual apenas para classificar a severidade (`normal`, `atencao` ou `critico`).
  - Utiliza *fallback* estatístico via Mediana + MAD (`estatistico_historico_curto`) quando há menos de 8 registros históricos, ou para históricos de variância zero (`estatistico_historico_constante`).
  - Quedas de consumo não são tratadas como desperdício (`isAnomalia: false`, com filtro explícito).
- **Alertas Inteligentes (`AlertaCard` e banner ativo):** exibe banner de notificação imediata ao cadastrar anomalia (com severidade, score e recomendações), contador de anomalias na aba Dashboard e card com variação percentual, comparativo habitual vs. atual e nota investigativa.
- **Recomendações Personalizadas (`recomendacaoService.js`):** sugestões específicas para `energia`, `agua` e categoria genérica (`_default`), adaptadas ao nível do alerta.
- **Estimativa de Gastos (`EstimativaGastos`):** compara o gasto mensal atual com o padrão habitual (mediana) e calcula a projeção anual e a **economia potencial** mensal e anual.
- **Base Simulada (`POST /api/seed`):** gerador determinístico de 36 meses (jan/2024 a dez/2026) de energia e água (72 registros), com sazonalidade, ruído, reajuste de tarifa e anomalias rotuladas em `metadados.rotulo`. Remove apenas registros simulados anteriores (`metadados.origem = seed`); use `?limparTudo=true` para apagar toda a coleção.
- **Simulação sem Persistência (`POST /api/analise/simular`):** permite testar cenários e visualizar a análise da IA sem gravar no banco de dados.
- **Extensibilidade de Recursos (`recursosRegistry.js`):** catálogo declarativo que permite adicionar novas categorias (ex.: gás) sem alterar rotas, gráficos ou motor de IA.

---

## Estrutura do Repositório

```text
consumo-desperdicio/
├── .env.example                 # Variáveis de ambiente de exemplo
├── package.json                 # Scripts unificados da raiz
├── VALIDACAO_IA.md              # Matriz de validação funcional e limitações da IA
├── ia/
│   ├── package.json
│   ├── src/
│   │   ├── analiseConsumo.js    # Orquestração da análise, fallback e classificação
│   │   ├── featureExtractor.js  # Cálculo de mediana e extração de vetores numéricos
│   │   ├── index.js             # Exportações públicas do módulo de IA
│   │   ├── isolationForest.js   # Implementação pura do Isolation Forest + Mulberry32
│   │   └── seedData.js          # Gerador da base simulada (36 meses, energia e água)
│   └── tests/
│       └── ia.test.js           # Testes unitários do motor de IA
├── backend/
│   ├── package.json
│   ├── data/                    # Armazenamento local em JSON (consumos.json)
│   ├── src/
│   │   ├── app.js               # Configuração do Express, CORS e tratamento de erros
│   │   ├── server.js            # Inicialização do servidor e Firebase/modo local
│   │   ├── config/
│   │   │   ├── firebase.js      # Conexão condicional Firestore vs. modo local
│   │   │   └── recursosRegistry.js # Catálogo extensível de recursos
│   │   ├── controllers/         # analiseController, consumoController, healthController
│   │   ├── models/              # Validação de payload (consumoModel.js)
│   │   ├── repositories/        # Abstração + FirestoreConsumoRepository + LocalConsumoRepository
│   │   ├── routes/              # Definição das rotas /api
│   │   └── services/            # consumoService.js e recomendacaoService.js
│   └── tests/
│       ├── health.test.js
│       ├── consumoApi.test.js
│       └── validacaoFuncional.test.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js           # Proxy /api -> http://localhost:3001
    └── src/
        ├── App.jsx              # Navegação por abas e estado principal
        ├── main.jsx
        ├── components/          # ConsumoForm, HistoricoTable, Dashboard, ConsumoChart, AlertaCard, EstimativaGastos
        ├── services/            # Cliente HTTP (api.js)
        └── styles/              # Estilização global (global.css)
```

---

## Endpoints da API REST

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/health` | Verifica se o serviço back-end está ativo |
| `GET` | `/api/firebase/status` | Informa o modo de armazenamento ativo (`local` ou `firestore`) |
| `GET` | `/api/recursos` | Lista os recursos habilitados no catálogo |
| `GET` | `/api/consumos` | Lista consumos (aceita `?recurso=energia\|agua`) e retorna `estimativaGastos` |
| `POST` | `/api/consumos` | Valida, analisa via IA, gera recomendações e persiste o consumo |
| `DELETE` | `/api/consumos/:id` | Remove um registro pelo ID |
| `POST` | `/api/analise/simular` | Executa a análise da IA e estimativa de gastos sem persistir |
| `POST` | `/api/seed` | Repopula 36 meses simulados (preserva registros reais; `?limparTudo=true` apaga tudo) |

---

## Como Executar Localmente

### Pré-requisitos
- **Node.js** v20+ (testado em v22.14.0)
- **npm**

### 1. Instalar dependências

A raiz do projeto orquestra os comandos, mas `backend` e `frontend` possuem `package.json` próprios (o módulo `ia` não usa dependências externas):

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configurar ambiente (opcional)

Por padrão, se nenhuma credencial do Firebase for informada, o back-end inicia automaticamente em **modo local** (persistência em `backend/data/consumos.json`) na porta `3001`.

Caso deseje personalizar variáveis ou conectar ao **Firebase Firestore**, copie `.env.example` para `.env` na raiz (`consumo-desperdicio/.env`):

```env
PORT=3001
USE_MEMORY_DB=true
FIREBASE_PROJECT_ID=
GOOGLE_APPLICATION_CREDENTIALS=
FIREBASE_COLLECTION=consumos
LOCAL_DATA_FILE=
ALLOW_SEED=false
```

Para usar o Firestore em nuvem, defina `USE_MEMORY_DB=false`, informe `FIREBASE_PROJECT_ID` (ex.: `projeto-sistemas-inteligentes`) e aponte `GOOGLE_APPLICATION_CREDENTIALS` para o arquivo JSON da conta de serviço do Firebase Admin (ex.: `ServiceAccountKey.json` na raiz, baixado em *Configurações do projeto > Contas de serviço > Gerar nova chave privada* no Firebase Console). Para habilitar `POST /api/seed` no Firestore, defina `ALLOW_SEED=true`. Use `LOCAL_DATA_FILE=memory` para evitar gravação em disco no modo local.

### 3. Iniciar Back-end e Front-end

Em dois terminais diferentes na raiz (`consumo-desperdicio/`):

```bash
# Terminal 1 — API Back-end (http://localhost:3001)
npm run dev:backend

# Terminal 2 — Interface Front-end (http://localhost:5173)
npm run dev:frontend
```

Acesse **`http://localhost:5173`** no navegador e clique em **"Popular Dados Simulados"** para carregar os cenários de demonstração ou cadastre novos registros manualmente.

### Build de Produção (Front-end)

```bash
npm run build:frontend
```

---

## Como Executar os Testes

```bash
# Testes unitários do módulo de IA (Isolation Forest, fallback, sazonalidade e bordas)
npm run test:ia

# Validação automatizada com métricas (precisão, recall, F1)
npm run validacao:ia

# Testes de integração e validação funcional da API REST
npm run test:backend

# Smoke tests dos componentes React do front-end
npm run test:frontend
```

---

## Equipe

Projeto desenvolvido para a disciplina de **Sistemas Inteligentes (SI)** pelos integrantes:

- Ana Cristina Girelli
- Bruno de Souza Teles
- João Lucas Rickli
- Juan Gabriel Benitez Bogo
- Júlia Goulart Cunha
- Julio Cesar Sontag Barbosa do Nascimento
- Tais Carvalho dos Santos

