# Arquitetura — Sistema de Gestão de Piscicultura (SAD)

> **Versão:** 3.0 (Evolução Multi-Módulo — Padrão C4 / ADRs DietIA & Clínica Sorriso Sergipe)  
> **Status:** Em Evolução Ativa
> **Repositório:** `BrunoDanton/Psiculture-Management-Project`

---

## 1. Visão Geral, Propósito e Pilares Arquiteturais

O **Sistema de Gestão de Piscicultura** (*Plano Alimentar Piscicultura*) é uma aplicação web progressiva (**PWA offline-first**) voltada à gestão técnica, zootécnica, financeira e ambiental de cultivos comerciais de peixes (com foco inicial em tilapicultura intensiva).

A arquitetura evolui a base modular `v2.0` (Design System Material Design 3 inspirado no **DietIA**, ES Modules nativos e CI automatizado com Bun) para incorporar integralmente os processos de campo e controladoria presentes na planilha operacional de referência (`Programa alimentar tilapia - PROJETO 10000 TILÁPIAS.xlsx`): gestão multi-lote e multi-tanque, confronto **Projetado vs. Realizado**, DRE completa do lote, fluxo de desembolso com juros compostos e monitoramento diário de qualidade da água.

### Pilares Arquiteturais

1. **Offline-First de Campo (PWA):** piscicultores e tratadores operam em áreas rurais com conectividade intermitente; todos os lançamentos (tratos diários, biometrias, mortalidade, vendas e leituras de água) devem funcionar 100% offline com persistência local resiliente e exportação/importação portável.
2. **Domínio Zootécnico e Financeiro Puro (Zero Acoplamento ao DOM):** todas as fórmulas de arraçoamento, conversão alimentar (FCA), biomassa, DRE, juros compostos e faixas de qualidade da água vivem em módulos puros sob `src/domain/`, cobertos por testes unitários determinísticos (`bun test`).
3. **Confronto Contínuo Projetado vs. Realizado:** cada métrica planejada (consumo semanal, FCA, custo de ração, desembolso mensal, faturamento e ROI) possui contraparte real alimentada pelos apontamentos de campo, evidenciando desvios em tempo real.
4. **Zero Build Obrigatório com Qualidade Contínua:** execução direta via ES Modules nativos em qualquer host estático (GitHub Pages, Nginx, servidor local), com qualidade garantida em CI por `bun test` e `stylelint`.
5. **Arquitetura Viva (*Living Architecture*):** este documento evolui junto com o backlog (`Milestones` e `Issues` no GitHub) e o código-fonte; alterações de schema, módulos de domínio ou fluxos principais devem atualizar esta documentação no mesmo PR.

---

## 2. Decisões Arquiteturais (ADRs)

| ID | Decisão | Motivação | Trade-offs / Consequências |
| :--- | :--- | :--- | :--- |
| **ADR-01** | **ES Modules Nativos + Bun para Qualidade/Testes** | Permite hospedagem estática simples (GitHub Pages / PWA) sem etapa de bundling obrigatória, enquanto o **Bun** executa `bun test` e `stylelint` no CI com alta velocidade. | Exige disciplina de imports relativos válidos no navegador e ausência de sintaxe proprietária de bundlers. |
| **ADR-02** | **Exportação PDF 100% Offline via `@media print`** | Elimina dependências externas de CDN (`html2pdf.js`), utilizando folha de impressão executiva (`styles/pdf-styles.css`) + `window.print()` com garantia de funcionamento offline. | Depende da engine de impressão do navegador; requer testes visuais em Chrome/Edge/mobile. |
| **ADR-03** | **Preservação e Calibração Auditável de Fórmulas Zootécnicas** | Mantém as fórmulas puras e testadas em `src/domain/formulas.js`, evoluindo a regra de `racaoDiariaPorTrato` (na planilha: `ConsumoDiário / QtdTratosPorDia`, em vez de dividir por `% P.V.`) com migração explícita e cobertura de regressão. | Alterações em fórmulas legadas devem preservar compatibilidade na leitura de JSONs salvos e registrar a versão do motor de cálculo. |
| **ADR-04** | **Persistência Local Versionada (`schemaVersion`) com Migração Progressiva** | A expansão de um programa único para múltiplos **Lotes**, **Viveiros**, apontamentos diários, **DRE**, **Vendas** e **Qualidade da Água** exige schema versionado com suporte a migração automática (`v1 → v2`) e eventual evolução para IndexedDB mantendo exportação/importação JSON. | Exige camada de validação/migração dedicada em `src/storage/` para nunca corromper dados de ciclos anteriores. |
| **ADR-05** | **Separação entre Planejamento (Baseline) e Execução (Realizado de Campo)** | A planilha demonstra que o produtor congela o plano projetado no povoamento e registra execução diária (Seg–Dom), biometrias semanais, mortalidade e vendas parciais para apurar FCA real e `% realizado`. | Aumenta a modelagem de estado, mas evita sobrescrita destrutiva da projeção original. |
| **ADR-06** | **Motor Financeiro de Lote com 9 Centros de Custo, Juros Compostos e Repasse** | Substitui o modelo simplificado (`custoAlevinos + outrosCustos`) por DRE estruturada (Ração, Alevinos, Mão de Obra, Energia, Combustível, Manutenção, Medicamentos, Administração e Outros), cronograma mensal de desembolso, juros compostos sobre aportes e cálculo de participação de investidores (ROI bruto vs. ROI com juros). | Exige padronização de competência mensal (`mês 01..N`) e sincronização automática com o custo mensal de ração e as vendas realizadas. |
| **ADR-07** | **Motor de Qualidade da Água Orientado a Faixas de Referência (Alertas Zootécnicos)** | Centraliza os 11 parâmetros físico-químicos por tanque (`TE 01..N`) com frequência (`diária` / `semanal`) e limiares **Ideal**, **Atenção** e **Crítico** (pH, Temperatura, O₂D, Condutividade, Salinidade, TDS, Alcalinidade, Dureza Cálcica, Amônia, Nitrito, Nitrato). | Requer UX ágil para lançamento diário em campo (mobile-first) e destaque visual imediato para parâmetros críticos (ex.: O₂D < 3 mg/L, Amônia ≥ 0,2 mg/L). |

---

## 3. Stack Tecnológica e Justificativa

| Camada | Tecnologia Adotada | Justificativa Técnica | Alternativas Descartadas |
| :--- | :--- | :--- | :--- |
| **Linguagem e Módulos** | **JavaScript ES2022+ (ES Modules nativos)** | Execução direta no navegador sem transpilação obrigatória, baixo custo de manutenção e compatibilidade total com Bun. | TypeScript com bundler obrigatório (aumentaria complexidade de deploy estático). |
| **Interface & Design System** | **HTML5 Semântico + CSS3 MD3 (`theme.css`, `app.css`, `dashboard.css`)** | Padrão visual herdado do **DietIA** (Material Design 3, 4 paletas dinâmicas claro/escuro, responsivo mobile-first para uso na beira do tanque). | Frameworks SPA pesados (React/Angular) desnecessários para o perfil offline-first enxuto. |
| **Visualização & Relatórios** | **SVG Nativo + `@media print` (`pdf-styles.css`) + CSV/JSON** | Gráficos leves sem dependência de CDN, impressão executiva offline e exportação interoperável com planilhas. | Bibliotecas pesadas via CDN que quebram offline. |
| **Persistência Offline** | **LocalStorage / IndexedDB (via `src/storage/`) + Schema JSON Versionado** | Armazenamento local imediato com backup/restauração em JSON e futura importação/exportação `.xlsx`. | Backend obrigatório em nuvem na fase atual (inviabilizaria uso rural sem internet). |
| **PWA & Cache** | **Service Worker (`service-worker.js`) + Web App Manifest** | Instalação no celular do produtor/tratador e carregamento instantâneo sem conexão. | App nativo iOS/Android (alto custo de distribuição). |
| **Qualidade & CI** | **Bun (`bun test`) + Stylelint + GitHub Actions** | Pipeline rápido e determinístico validando domínio puro, integridade de assets e padrões CSS a cada commit/PR. | Validação exclusivamente manual. |

---

## 4. Visão C4 e Arquitetura de Módulos

### 4.1. C4 Nível 1 — Contexto do Sistema

```mermaid
flowchart TB
    PROD["AT01: Produtor / Gestor da Piscicultura\n(Planejamento, DRE, Vendas e ROI)"]
    TRAT["AT02: Tratador / Técnico de Campo\n(Arraçoamento Diário, Biometria e Água)"]
    INV["AT03: Investidor / Sócio\n(Relatórios Executivos, Aportes e Repasse)"]

    APP["Sistema de Gestão de Piscicultura (PWA)\nPlanejamento, Campo, Financeiro, Vendas e Qualidade da Água"]

    STORAGE[("Armazenamento Local Offline\nLocalStorage / IndexedDB")]
    FILES["Arquivos Interoperáveis\nPDF Executivo, JSON e Planilhas"]

    PROD <-->|"Desktop / Mobile (Offline-First)"| APP
    TRAT <-->|"Mobile em Campo (Offline-First)"| APP
    INV -->|"Leitura de Relatórios PDF / Exportações"| FILES
    APP <-->|"Persistência Versionada"| STORAGE
    APP <-->|"Exportação / Backup / Importação"| FILES
```

### 4.2. C4 Nível 2 — Contêineres Lógicos e Módulos (`M01`–`M07`)

```mermaid
flowchart TD
    UI["Shell PWA MD3 (index.html + styles/)"] --> APP_ORCH["src/app.js (Orquestrador & Navegação)"]

    subgraph MODULES["Módulos de Domínio & UI"]
        M01["M01: Lotes, Viveiros & Programa Projetado"]
        M02["M02: Manejo de Campo (Tratos, Biometria, Mortalidade)"]
        M03["M03: Custos Mensais de Ração & DRE do Lote"]
        M04["M04: Fluxo de Desembolso, Juros & Investidor"]
        M05["M05: Vendas de Peixes & Despescas"]
        M06["M06: Monitoramento de Qualidade da Água"]
    end

    APP_ORCH --> M01
    APP_ORCH --> M02
    APP_ORCH --> M03
    APP_ORCH --> M04
    APP_ORCH --> M05
    APP_ORCH --> M06

    M01 --> DOMAIN["src/domain/ (Fórmulas Puras, Calculadoras e Validações)"]
    M02 --> DOMAIN
    M03 --> DOMAIN
    M04 --> DOMAIN
    M05 --> DOMAIN
    M06 --> DOMAIN

    M02 -->|"Consumo Real & Estoque Vivo"| M03
    M05 -->|"Faturamento & Baixa de Peixes"| M03
    M03 -->|"Desembolsos por Centro de Custo"| M04

    DOMAIN --> STORAGE["src/storage/ (Repositório Versionado Offline + Migrações)"]
    APP_ORCH --> M07["M07: PWA, Exportação PDF/JSON/CSV & CI"]
```

### 4.3. Estrutura de Camadas Internas (`src/` e `styles/`)

```text
index.html (Shell MD3: Nav Rail responsiva + Módulos + Templates)
   │
   ├── styles/ (Design System MD3 — padrão DietIA)
   │     ├── theme.css            → Tokens de cor (light/dark + 4 paletas)
   │     ├── app.css              → Shell responsivo, cards, badges de alerta e toasts
   │     ├── dashboard.css        → KPIs, tabelas comparativas, matrizes e gráficos SVG
   │     └── pdf-styles.css       → Layout executivo @media print / PDF offline
   │
   └── src/ (ES Modules nativos — zero build obrigatório)
         ├── domain/              → Regras puras (sem DOM / sem I/O)
         │     ├── formulas.js          → Fórmulas zootécnicas (arraçoamento, FCA, biomassa)
         │     ├── calculator.js        → Projeção semanal/por fase e previsão de sacos
         │     ├── presets.js           → Presets zootécnicos (ex.: Tilápia 10.000)
         │     ├── fieldTracking.js     → [M02] Apontamento diário, biometria e FCA real
         │     ├── batchFinance.js      → [M03] Custo mensal de ração e DRE (9 centros de custo)
         │     ├── cashFlow.js          → [M04] Desembolso mensal, juros compostos e repasse/ROI
         │     ├── sales.js             → [M05] Vendas nominais, faturamento e baixa do lote
         │     └── waterQuality.js      → [M06] 11 parâmetros físico-químicos e motor de alertas
         ├── storage/             → Persistência offline, versionamento e migração de schema
         │     ├── programStorage.js    → Compatibilidade v1 + persistência de programas
         │     └── batchRepository.js   → [M01/M07] Repositório multi-lote e multi-tanque
         ├── ui/                  → Views desacopladas, gráficos SVG e exportadores
         │     ├── dom.js
         │     ├── theme.js
         │     ├── formView.js
         │     ├── reportView.js
         │     ├── fieldView.js         → [M02] Lançamento diário de tratos e biometrias
         │     ├── financeView.js       → [M03/M04] DRE, desembolso mensal e simulação de juros
         │     ├── salesView.js         → [M05] Registro de despescas e compradores
         │     ├── waterQualityView.js  → [M06] Matriz mensal multi-tanque com semáforo de alertas
         │     ├── exportUtils.js       → Exportação CSV/JSON/Backup
         │     └── pdfExporter.js       → Relatório executivo consolidado offline
         ├── pwa/                 → Service Worker offline-first
         │     └── serviceWorker.js
         └── app.js               → Orquestrador principal e roteamento entre módulos
```

---

## 5. Modelo de Dados Conceitual

```mermaid
erDiagram
    LOTE ||--o{ VIVEIRO : "alocado_em"
    LOTE ||--o{ FASE_PROGRAMA : "planejado_em"
    FASE_PROGRAMA ||--o{ TRATO_DIARIO : "executado_em"
    LOTE ||--o{ BIOMETRIA_SEMANAL : "aferido_por"
    LOTE ||--o{ LANCAMENTO_CUSTO : "incorre_em"
    LOTE ||--o{ DESEMBOLSO_MENSAL : "consolida"
    LOTE ||--o{ VENDA_PEIXES : "comercializado_em"
    VIVEIRO ||--o{ MEDICAO_AGUA : "monitorado_por"

    LOTE {
        string id PK
        string codigo
        string especie
        date dataPovoamento
        int qtdCalculada
        int qtdInicial
        int qtdAtual
        string status
    }

    VIVEIRO {
        string id PK
        string codigo
        string nome
        float volumeM3
    }

    FASE_PROGRAMA {
        string id PK
        string loteId FK
        int semana
        string faseCultivo
        string racaoDescricao
        string granulometria
        float pesoInicialG
        float pesoFinalG
        int diasFase
        float tratoDiarioPctPv
        int qtdTratosDia
        float precoRacaoKg
    }

    TRATO_DIARIO {
        string id PK
        string faseId FK
        string viveiroId FK
        date data
        float consumoRealKg
        int mortalidadeDia
    }

    BIOMETRIA_SEMANAL {
        string id PK
        string loteId FK
        int semana
        date data
        float pesoMedioRealG
        int mortalidadeFase
        int vendaPeixesFase
    }

    LANCAMENTO_CUSTO {
        string id PK
        string loteId FK
        string categoria
        string tipo
        int mesCompetencia
        string descricao
        string unidade
        float quantidade
        float valorUnitario
    }

    DESEMBOLSO_MENSAL {
        string id PK
        string loteId FK
        int mes
        string tipo
        float totalDesembolso
        float taxaJurosMensal
        float saldoAcumuladoComJuros
        float percentualRepasse
    }

    VENDA_PEIXES {
        string id PK
        string loteId FK
        date data
        string comprador
        float pesoTotalKg
        int qtdPeixes
        float precoVendaKg
        float faturamento
    }

    MEDICAO_AGUA {
        string id PK
        string viveiroId FK
        date data
        string periodo
        string parametro
        float valor
        string severidade
    }
```

---

## 6. Módulos Funcionais, Rastreabilidade à Planilha e Roadmap (Milestones)

| Módulo | Origem na Planilha de Referência | Escopo Principal | Milestone (Sprint) |
| :--- | :--- | :--- | :--- |
| **M01 — Lotes, Viveiros & Programa Projetado** | `Programa alimentar - Tilápia` (bloco esquerdo + cabeçalho) | Cadastro de múltiplos lotes e viveiros (`TE 01..N`), data de povoamento, quantidade calculada vs. estocada, calibração da fórmula de ração/trato e preset *Projeto 10.000 Tilápias*. | **Sprint 1** |
| **M02 — Manejo Real de Campo** | `Programa alimentar - Tilápia` (bloco direito — Realizado) | Apontamento diário de arraçoamento (Seg–Dom), mortalidade, biometria semanal (`PM real`), `% realizado`, ganho de biomassa real e comparativo **FCA Projetado vs. Real**. | **Sprint 2** |
| **M03 — Custos Mensais & DRE do Lote** | `Custo do arraçoamento` + `Custos e resultados do lote` | Cronograma mensal de ração (`mês 01..N`), 9 centros de custo (Projetado vs. Real), DRE completa e indicadores unitários (`R$/peixe` e `R$/kg`). | **Sprint 3** |
| **M05 — Vendas de Peixes & Despescas** | `Vendas de peixes` | Registro de vendas nominais (data, comprador, peso, unidades, preço/kg, faturamento), baixa automática de peixes vivos e integração ao faturamento real da DRE. | **Sprint 3** |
| **M04 — Fluxo de Desembolso, Juros & Investidor** | `Desembolso` | Matriz mensal de desembolso (Projetado vs. Real), saldo acumulado de aportes, juros compostos mensais configuráveis, repasse percentual ao investidor e **ROI Bruto vs. ROI com Juros**. | **Sprint 4** |
| **M06 — Monitoramento de Qualidade da Água** | `Monitoramento da água` | Matriz mensal multi-tanque (`TE 01..N`) com os 11 parâmetros físico-químicos, frequências (diária/semanal) e motor de alertas (Ideal / Atenção / Crítico). | **Sprint 5** |
| **M07 — Persistência Offline, Exportação & QA/CI** | Transversal a todas as abas | Schema JSON versionado com migração, backup/restauração, exportação CSV/PDF consolidado do ciclo e suíte determinística (`bun test` + `stylelint`). | **Sprints 1 e 5** |

---

## 7. Requisitos Não Funcionais (`RNF01`–`RNF06`) e Governança de Qualidade

| ID | Requisito | Critério Verificável |
| :--- | :--- | :--- |
| **RNF01** | **Operação 100% Offline (PWA)** | Todas as funcionalidades de cálculo, lançamento de campo, água, vendas, financeiro e impressão PDF operam sem rede após o primeiro carregamento. |
| **RNF02** | **Integridade e Migração de Dados Locais** | Dados persistidos carregam `schemaVersion`; versões anteriores são migradas sem perda de dados e podem ser exportadas/importadas em JSON validado. |
| **RNF03** | **Determinismo Matemático e Cobertura de Testes** | 100% das fórmulas de `src/domain/` são puras (sem efeitos colaterais) e validadas contra os valores de referência da planilha em `bun test`. |
| **RNF04** | **Usabilidade Mobile-First em Campo** | Telas de apontamento diário (arraçoamento, biometria e qualidade da água) operáveis em smartphones (`>= 360px`) com feedback visual imediato de alertas. |
| **RNF05** | **Acessibilidade e Contraste MD3** | Suporte completo aos temas claro/escuro e 4 paletas em `styles/theme.css`, sem depender exclusivamente de cor para alertas críticos (ícone + texto). |
| **RNF06** | **Pipeline de CI Obrigatório** | Nenhum commit/PR é integrado sem aprovação integral de `bun run ci` (`stylelint` + `bun test`) no GitHub Actions. |
