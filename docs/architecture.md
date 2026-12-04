# Arquitetura — Plano Alimentar Piscicultura

Este documento descreve a arquitetura modular da aplicação web (PWA) **Plano Alimentar Piscicultura**, refatorada com base nos padrões de engenharia e design system da plataforma web do **DietIA** (Material Design 3, tokens dinâmicos claro/escuro, módulos desacoplados e CI automatizado com Bun).

---

## 1. Visão Geral em Camadas

```text
index.html (Shell MD3: Nav Rail + 3 Abas + Templates)
   │
   ├── styles/ (Design System MD3)
   │     ├── theme.css       → Tokens de cor (light/dark + 4 paletas)
   │     ├── app.css         → Shell responsivo, orbes ambientais, cards e toasts
   │     ├── dashboard.css   → KPIs, cards expansíveis, gráficos SVG e tabelas
   │     └── pdf-styles.css  → Layout executivo @media print / PDF
   │
   └── src/ (ES Modules nativos — zero build obrigatório)
         ├── domain/         → Regras puras (sem DOM / sem I/O)
         │     ├── formulas.js
         │     ├── calculator.js
         │     └── presets.js
         ├── storage/        → Persistência e validação de schema JSON
         │     └── programStorage.js
         ├── ui/             → Views, tema, gráficos SVG e exportação
         │     ├── dom.js
         │     ├── theme.js
         │     ├── formView.js
         │     ├── reportView.js
         │     └── pdfExporter.js
         ├── pwa/            → Service Worker offline-first
         │     └── serviceWorker.js
         └── app.js          → Orquestrador principal
```

---

## 2. Decisões Arquiteturais (ADRs)

- **ADR-01 — ES Modules Nativos + Bun para Qualidade/Testes:** A aplicação roda diretamente em qualquer servidor estático (GitHub Pages, Live Server, Nginx) sem etapa de bundling obrigatória, enquanto o **Bun** executa `bun test` e `stylelint` em CI.
- **ADR-02 — Exportação PDF 100% Offline via `@media print`:** Removida a dependência externa de CDN (`html2pdf.js`), substituída por folha de impressão executiva (`styles/pdf-styles.css`) + `window.print()`, garantindo funcionamento integral em modo offline (PWA).
- **ADR-03 — Preservação de Regras Zootécnicas:** As fórmulas puras em `src/domain/formulas.js` preservam integralmente o cálculo original (incluindo `racaoDiariaPorTrato` dividindo por `tratoDiário`, com guarda contra divisão por zero), cobertas por testes unitários determinísticos.
