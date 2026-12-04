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
  }

  inicializar() {
    this.themeManager.inicializar();
    this.vincularNavegacao();
    this.vincularAcoesDados();

    const salvo = this.storage.carregar();
    if (salvo && salvo.periodos.length > 0) {
      this.formView.restaurarDados(salvo);
    } else {
      const exemplo = criarPlanoExemplo();
      this.formView.restaurarDados(exemplo);
      this.storage.salvar(exemplo);
    }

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
      this.storage.salvar(dados);
      this.atualizarIndicadorSave('Salvo localmente');
    }, 350);
  }

  atualizarIndicadorSave(texto) {
    const el = document.getElementById('autosave-status-text');
    if (el) el.textContent = texto;
    const mobileEl = document.getElementById('mobile-autosave-text');
    if (mobileEl) mobileEl.textContent = texto;
  }

  atualizarRelatorio() {
    const dados = this.formView.obterDadosDoFormulario();
    this.storage.salvar(dados);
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
    const selectPreset = document.getElementById('select-preset-especie');
    selectPreset?.addEventListener('change', (evt) => {
      const especieId = evt.target.value;
      if (!especieId) return;
      const preset = PRESETS_ESPECIES[especieId];
      const exemplo = criarPlanoExemplo(especieId);
      this.formView.restaurarDados(exemplo);
      this.storage.salvar(exemplo);
      this.atualizarRelatorio();
      showToast(`Modelo "${preset?.label || especieId}" carregado.`, 'success');
      evt.target.value = '';
    });

    document.querySelectorAll('[data-action="load-preset"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exemplo = criarPlanoExemplo('tilapia');
        this.formView.restaurarDados(exemplo);
        this.storage.salvar(exemplo);
        this.atualizarRelatorio();
        showToast('Modelo padrão (Tilápia — Cantinho São José) restaurado.', 'success');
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
        this.formView.restaurarDados(parsed);
        this.storage.salvar(parsed);
        this.atualizarRelatorio();
        showToast('Plano importado com sucesso.', 'success');
      } catch {
        showToast('Arquivo JSON inválido para o plano alimentar.', 'error');
      } finally {
        inputImport.value = '';
      }
    });

    document.querySelectorAll('[data-action="clear-data"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.limpar();
        this.formView.limparPeriodos();
        const card = this.formView.adicionarPeriodo('Fase 1');
        this.formView.adicionarFaseEmPeriodo(card);
        this.formView.atualizarBadgeSemanas(card);
        this.atualizarRelatorio();
        showToast('Dados limpos. Iniciando novo plano.', 'info');
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PlanoAlimentarApp().inicializar();
});
