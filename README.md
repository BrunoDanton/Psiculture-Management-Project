# Plano Alimentar Piscicultura

**Aplicação Web (PWA) offline-first para cálculo, projeção por fases e exportação em PDF de planos alimentares na piscicultura.**

Ferramenta desenvolvida em **HTML5, CSS3 e JavaScript modular (SOLID)** que calcula biomassa, consumo diário de ração, tratos por dia e projeções semanais/por fase de cultivo, com persistência local e suporte a instalação como Progressive Web App.

> [!IMPORTANT]
> **Parâmetros do projeto:**
> - **Tipo:** Progressive Web App (`manifest.json` + `service-worker.js`) com funcionamento offline.
> - **Histórico técnico:** Refatoração estrutural seguindo princípios SOLID documentada em [README_REFATORACAO.md](README_REFATORACAO.md).

---

## Módulos e Funcionalidades

| Código | Módulo / Classe | Escopo Resumido |
| :--- | :--- | :--- |
| **M01** | **Fórmulas Alimentares (`FormulasAlimentares`)** | Regras puras de cálculo zootécnico (biomassa, taxa de arraçoamento, ração diária e por trato). |
| **M02** | **Motor de Projeção (`PeriodoFactory` · `ProgramaAlimentarCalculator`)** | Construção de fases/períodos de cultivo, dias por semana e consolidação do programa alimentar completo. |
| **M03** | **Interface & Relatórios (`FormularioPlanoAlimentarView` · `RelatorioRenderer`)** | Formulário dinâmico de entrada de parâmetros e renderização estruturada das tabelas de projeção. |
| **M04** | **Persistência & Exportação (`ProgramaStorage` · `PdfExporter`)** | Salvamento automático em `localStorage` (incluindo `diasPorFase`) e geração de relatório formatado para impressão/PDF (`pdf-styles.css`). |
| **M05** | **PWA & Orquestração (`ServiceWorkerManager` · `PlanoAlimentarApp`)** | Registro do Service Worker para cache offline e coordenação geral da aplicação. |

---

## Stack Tecnológica

- **Frontend:** **HTML5 + CSS3 + JavaScript (ES6+)** sem dependências pesadas de runtime
- **PWA & Offline:** **Web App Manifest (`manifest.json`) + Service Worker (`service-worker.js`) + `localStorage`**
- **Exportação:** **CSS Print / PDF (`pdf-styles.css`)**

---

## Como Executar

### Pré-requisitos
- Qualquer servidor HTTP estático local (ex.: extensão **Live Server** no VS Code, `npx serve` ou `python -m http.server`).

### Passo a passo
```bash
# Exemplo com Python na raiz do repositório
python -m http.server 8080
```
Acesse `http://localhost:8080/ProgramaAlimentar.html` no navegador. *(Servir via HTTP é necessário para o registro correto do Service Worker e recursos PWA.)*

---

## Estrutura do Repositório

```text
Projeto-De-Gestao-de-Piscicultura/
├── ícones/                    # Ícones PWA (192x192 e 512x512)
├── ProgramaAlimentar.html     # Interface principal da aplicação
├── ProgramaAlimentar.css      # Estilos da interface web
├── pdf-styles.css             # Estilos dedicados para impressão/PDF
├── ProgramaAlimentar.js       # Lógica modular (fórmulas, calculadora, storage, UI e PDF)
├── manifest.json              # Manifesto PWA
├── service-worker.js          # Cache offline de assets estáticos
├── README_REFATORACAO.md      # Notas da refatoração SOLID
└── README.md                  # Visão geral do projeto
```
