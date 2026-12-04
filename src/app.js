import { ProgramaAlimentarCalculator, PeriodoFactory } from './domain/calculator.js';
import { FormulasAlimentares } from './domain/formulas.js';
import { criarPlanoExemplo, PRESETS_ESPECIES } from './domain/presets.js';
import { ServiceWorkerManager } from './pwa/serviceWorker.js';
import { ProgramaStorage } from './storage/programStorage.js';
import { showToast } from './ui/dom.js';
import { gerarCsvRelatorio, gerarResumoWhatsApp } from './ui/exportUtils.js';
import { FormularioPlanoAlimentarView } from './ui/formView.js';
import { PdfExporter } from './ui/pdfExporter.js';
import { RelatorioRenderer } from './ui/reportView.js';
import { ThemeManager } from './ui/theme.js';

function criarPlanoEmBranco(indice = 1) {
  return {
    nomeProjeto: `Novo Plano #${indice}`,
    qtdPeixes: 5000,
    diasPorFase: 7,
    mortalidadePct: 5,
    precoVendaKg: 9.5,
    custoAlevinos: 1500,
    outrosCustos: 2000,
    pesoSacoKg: 25,
    periodos: [
      [
        'Fase 1 — Recria',
        1,
        {
          descriçõesRacao: ['Ração Inicial 45% PB'],
          granulometrias: ['2,0 mm'],
          precosRacao: [6.5],
          pesos: [{ de: 5, ate: 20 }],
          diasPorFase: [7],
          tratosDiarios: [7.0],
          tratosPorDia: [4],
        },
      ],
    ],
  };
}

class PlanoAlimentarApp {
  constructor() {
    this.storage = new ProgramaStorage();
    this.calculator = new ProgramaAlimentarCalculator(FormulasAlimentares, new PeriodoFactory());
    this.formView = new FormularioPlanoAlimentarView();
    this.reportView = new RelatorioRenderer();
    this.themeManager = new ThemeManager();
    this.swManager = new ServiceWorkerManager();
    this.pdfExporter = new PdfExporter(() => {
      this.atualizarRelatorio();
      this.ativarAba('tab-report');
    });
    this._autosaveTimer = null;
    this._planoAtivoId = null;
  }

  inicializar() {
    this.themeManager.inicializar();
    this.vincularNavegacao();
    this.vincularAcoesDados();

    const salvo = this.storage.carregar();
    if (salvo && salvo.periodos.length > 0) {
      this._planoAtivoId = salvo.id;
      this.formView.restaurarDados(salvo);
    } else {
      const exemplo = this.storage.criarPlano(criarPlanoExemplo('tilapia'));
      this._planoAtivoId = exemplo.id;
      this.formView.restaurarDados(exemplo);
    }

    this.atualizarSeletorPlanos();

    this.formView.aoInteragirComPeriodos();
    this.formView.aoAdicionarPeriodo(() => {
      const card = this.formView.adicionarPeriodo('Nova Fase');
      this.formView.adicionarFaseEmPeriodo(card);
      this.formView.atualizarBadgeSemanas(card);
      this.agendarAutoSave();
    });
    this.formView.aoAlterar(() => this.agendarAutoSave());
    this.formView.aoGerarRelatorio(() => {
      this.atualizarRelatorio();
      this.ativarAba('tab-report');
      showToast('Relatório zootécnico atualizado.', 'success');
    });

    this.pdfExporter.inicializar();
    this.swManager.registrar();
    this.atualizarRelatorio();
  }

  vincularNavegacao() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-tab');
        if (!tabId) return;
        if (tabId === 'tab-report') {
          this.atualizarRelatorio();
        }
        this.ativarAba(tabId);
      });
    });
  }

  ativarAba(tabId) {
    document.querySelectorAll('.tab-page').forEach((page) => {
      const ativa = page.id === tabId;
      page.classList.toggle('active', ativa);
      page.classList.remove('tab-entering');
      if (ativa) {
        void page.offsetWidth;
        page.classList.add('tab-entering');
      }
    });

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
  }

  agendarAutoSave() {
    this.atualizarIndicadorSave('Salvando...');
    if (this._autosaveTimer) window.clearTimeout(this._autosaveTimer);
    this._autosaveTimer = window.setTimeout(() => {
      const dados = this.formView.obterDadosDoFormulario();
      const salvo = this.storage.salvar({ ...dados, id: this._planoAtivoId });
      if (salvo) this._planoAtivoId = salvo.id;
      this.atualizarSeletorPlanos();
      this.atualizarIndicadorSave('Salvo automaticamente');
    }, 350);
  }

  atualizarIndicadorSave(texto) {
    const el = document.getElementById('autosave-status-text');
    if (el) el.textContent = texto;
    const mobileEl = document.getElementById('mobile-autosave-text');
    if (mobileEl) mobileEl.textContent = texto;
  }

  atualizarSeletorPlanos() {
    const select = document.getElementById('select-carregar-plano');
    if (!select) return;

    const planosSalvos = this.storage.listarPlanos();
    select.innerHTML = '';

    const optDefault = document.createElement('option');
    optDefault.value = '';
    optDefault.textContent = 'Carregar plano...';
    select.appendChild(optDefault);

    // 1. Ação: Criar novo plano
    const grpAcoes = document.createElement('optgroup');
    grpAcoes.label = 'Novo';
    const optNovo = document.createElement('option');
    optNovo.value = '__new__';
    optNovo.textContent = '+ Criar novo plano';
    grpAcoes.appendChild(optNovo);
    select.appendChild(grpAcoes);

    // 2. Planos salvos automaticamente pelo usuário
    if (planosSalvos.length > 0) {
      const grpSalvos = document.createElement('optgroup');
      grpSalvos.label = 'Meus Planos Salvos';
      planosSalvos.forEach((plano) => {
        const opt = document.createElement('option');
        opt.value = `saved:${plano.id}`;
        const sufixo = plano.id === this._planoAtivoId ? ' (Atual)' : '';
        opt.textContent = `${plano.nomeProjeto}${sufixo}`;
        grpSalvos.appendChild(opt);
      });
      select.appendChild(grpSalvos);
    }

    // 3. Planos de exemplo sempre no final da lista, identificados como exemplo
    const grpExemplos = document.createElement('optgroup');
    grpExemplos.label = 'Planos de Exemplo';
    Object.values(PRESETS_ESPECIES).forEach((preset) => {
      const opt = document.createElement('option');
      opt.value = `example:${preset.id}`;
      opt.textContent = `Exemplo: ${preset.label}`;
      grpExemplos.appendChild(opt);
    });
    select.appendChild(grpExemplos);

    select.value = '';
  }

  atualizarRelatorio() {
    const dados = this.formView.obterDadosDoFormulario();
    const salvo = this.storage.salvar({ ...dados, id: this._planoAtivoId });
    if (salvo) this._planoAtivoId = salvo.id;
    const calculado = this.calculator.calcular(dados.periodos, dados.qtdPeixes, {
      mortalidadePct: dados.mortalidadePct,
    });
    const resumo = this.calculator.resumir(calculado, {
      precoVendaKg: dados.precoVendaKg,
      custoAlevinos: dados.custoAlevinos,
      outrosCustos: dados.outrosCustos,
      pesoSacoKg: dados.pesoSacoKg,
    });
    this._ultimoEstadoRelatorio = { dados, calculado, resumo };
    this.reportView.exibir(dados, calculado, resumo);
  }

  vincularAcoesDados() {
    const selectPlano = document.getElementById('select-carregar-plano');
    selectPlano?.addEventListener('change', (evt) => {
      const valor = evt.target.value;
      if (!valor) return;

      if (valor === '__new__') {
        const qtdExistentes = this.storage.listarPlanos().length;
        const novo = this.storage.criarPlano(criarPlanoEmBranco(qtdExistentes + 1));
        this._planoAtivoId = novo.id;
        this.formView.restaurarDados(novo);
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        showToast(`Novo plano "${novo.nomeProjeto}" criado e salvo automaticamente.`, 'success');
      } else if (valor.startsWith('saved:')) {
        const planId = valor.slice('saved:'.length);
        const carregado = this.storage.selecionarPlano(planId);
        if (carregado) {
          this._planoAtivoId = carregado.id;
          this.formView.restaurarDados(carregado);
          this.atualizarSeletorPlanos();
          this.atualizarRelatorio();
          showToast(`Plano "${carregado.nomeProjeto}" carregado.`, 'success');
        }
      } else if (valor.startsWith('example:')) {
        const especieId = valor.slice('example:'.length);
        const preset = PRESETS_ESPECIES[especieId];
        const exemplo = this.storage.criarPlano(criarPlanoExemplo(especieId));
        this._planoAtivoId = exemplo.id;
        this.formView.restaurarDados(exemplo);
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        showToast(`Plano de exemplo "${preset?.label || especieId}" carregado.`, 'success');
      }

      evt.target.value = '';
    });

    document.querySelectorAll('[data-action="load-preset"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exemplo = this.storage.criarPlano(criarPlanoExemplo('tilapia'));
        this._planoAtivoId = exemplo.id;
        this.formView.restaurarDados(exemplo);
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        showToast('Plano de exemplo (Tilápia — Cantinho São José) carregado.', 'success');
      });
    });

    document.querySelectorAll('[data-action="copy-whatsapp"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this.atualizarRelatorio();
        const { dados, calculado, resumo } = this._ultimoEstadoRelatorio;
        const texto = gerarResumoWhatsApp(dados, calculado, resumo);
        try {
          await navigator.clipboard.writeText(texto);
          showToast('Resumo formatado copiado para colar no WhatsApp!', 'success');
        } catch {
          showToast('Não foi possível acessar a área de transferência.', 'error');
        }
      });
    });

    document.querySelectorAll('[data-action="export-csv"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.atualizarRelatorio();
        const { calculado } = this._ultimoEstadoRelatorio;
        const csv = gerarCsvRelatorio(calculado);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plano_alimentar_piscicultura.csv';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Planilha CSV (Excel) exportada.', 'success');
      });
    });

    document.querySelectorAll('[data-action="export-json"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dados = this.formView.obterDadosDoFormulario();
        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plano_alimentar_piscicultura.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Backup JSON exportado.', 'success');
      });
    });

    const inputImport = document.getElementById('input-import-json');
    document.querySelectorAll('[data-action="import-json"]').forEach((btn) => {
      btn.addEventListener('click', () => inputImport?.click());
    });

    inputImport?.addEventListener('change', async (evt) => {
      const file = evt.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!this.storage.validarEstrutura(parsed)) {
          throw new Error('Estrutura inválida');
        }
        const importado = this.storage.criarPlano(parsed);
        this._planoAtivoId = importado.id;
        this.formView.restaurarDados(importado);
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        showToast(`Plano "${importado.nomeProjeto}" importado e salvo.`, 'success');
      } catch {
        showToast('Arquivo JSON inválido para o plano alimentar.', 'error');
      } finally {
        inputImport.value = '';
      }
    });

    document.querySelectorAll('[data-action="clear-data"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.limpar();
        const novo = this.storage.criarPlano(criarPlanoEmBranco(1));
        this._planoAtivoId = novo.id;
        this.formView.restaurarDados(novo);
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        showToast('Dados limpos. Novo plano iniciado.', 'info');
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PlanoAlimentarApp().inicializar();
});
