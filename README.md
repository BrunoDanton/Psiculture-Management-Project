# Plano Alimentar Piscicultura

**Plataforma Web (PWA) offline-first para planejamento alimentar, projeção zootécnica, gráficos de biomassa/custos e exportação executiva em PDF na piscicultura.**

Refatorada com base na arquitetura e no design system da plataforma web do **DietIA** (**Material Design 3**, modo claro/escuro com 4 paletas dinâmicas, ES Modules desacoplados, auto-save local, gráficos SVG nativos e CI automatizado com Bun).

> [!IMPORTANT]
> **Acesso & Documentação:**
> - **Demo Online (GitHub Pages):** [brunodanton.github.io/Psiculture-Management-Project](https://brunodanton.github.io/Psiculture-Management-Project/)
> - **Arquitetura & ADRs:** [docs/architecture.md](docs/architecture.md)
> - **PWA Offline:** `manifest.json` + `service-worker.js` (`piscicultura-cache-v3`) com exportação de PDF 100% offline via `@media print` e backup/restauração em JSON.

---

## Módulos e Funcionalidades

| Código | Módulo | Arquivos | Escopo Resumido |
| :--- | :--- | :--- | :--- |
| **M01** | **Domínio Zootécnico** | `src/domain/formulas.js` · `calculator.js` · `presets.js` | Fórmulas puras (biomassa, consumo, conversão alimentar e custos), fábrica de períodos/fases, sumarização de KPIs e modelo pronto (*Cantinho São José*). |
| **M02** | **Planejamento Interativo** | `src/ui/formView.js` | Editor de parâmetros do lote e fases de cultivo em cards expansíveis, duplicação inteligente da última semana e auto-save com debounce. |
| **M03** | **Relatório & Gráficos SVG** | `src/ui/reportView.js` · `pdfExporter.js` | Grid de 4 KPIs executivos, gráfico de custo por fase, gráfico SVG semanal (consumo vs. biomassa), tabelas completas por fase e impressão/PDF offline. |
| **M04** | **Design System MD3 & Temas** | `styles/theme.css` · `app.css` · `dashboard.css` · `src/ui/theme.js` | Rail lateral no desktop + barra inferior no mobile, modo claro/escuro e 4 paletas selecionáveis (**Oceano**, **Sálvia**, **Aveia & Âmbar**, **Grafite**). |
| **M05** | **Persistência & PWA** | `src/storage/programStorage.js` · `src/pwa/serviceWorker.js` | `localStorage` com validação de schema, exportação/importação de backup JSON e cache offline via Service Worker. |

---

## Stack Tecnológica

- **Frontend:** **HTML5 + CSS3 (Material Design 3 Tokens) + JavaScript (ES Modules nativos, zero dependências de runtime)**
- **Gráficos & PDF:** **SVG nativo + CSS Print (`styles/pdf-styles.css`)**
- **PWA & Dados:** **Web App Manifest + Service Worker + `localStorage` + Backup JSON**
- **Qualidade & CI:** **Bun (`bun test`) + Stylelint + GitHub Actions**

---

## Como Executar

### 1. Abrir a aplicação localmente
```bash
# Na raiz do repositório (qualquer servidor estático HTTP)
python -m http.server 8080
```
Acesse `http://localhost:8080/` no navegador. *(Servir via HTTP é necessário para ES Modules e registro do Service Worker.)*

### 2. Testes e Validação de CI
```bash
bun install          # Instala Stylelint para validação de CSS
bun run lint:css     # Lint de todos os arquivos em styles/
bun test             # Testes unitários (fórmulas, calculadora, storage e integridade PWA)
```

---

## Estrutura do Repositório

```text
Projeto-De-Gestao-de-Piscicultura/
├── .github/workflows/ci.yml   # Pipeline CI (Stylelint + bun test)
├── docs/architecture.md       # Arquitetura modular e ADRs
├── src/
│   ├── domain/                # formulas.js, calculator.js, presets.js
│   ├── storage/               # programStorage.js
│   ├── ui/                    # dom.js, theme.js, formView.js, reportView.js, pdfExporter.js
│   ├── pwa/                   # serviceWorker.js
│   └── app.js                 # Orquestrador da aplicação
├── styles/                    # theme.css, app.css, dashboard.css, pdf-styles.css
├── tests/                     # formulas.test.js, calculator.test.js, assets.test.js
├── icons/                     # Ícones PWA (192x192 e 512x512)
├── index.html                 # Entrypoint principal
├── ProgramaAlimentar.html     # Redirecionamento compatível para ./index.html
├── manifest.json              # Manifesto PWA
├── service-worker.js          # Cache offline v3
└── package.json               # Scripts Bun e Stylelint
```
