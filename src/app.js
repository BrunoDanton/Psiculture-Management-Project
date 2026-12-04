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
    this._modoExemplo = false;
    this._exemploAtivoId = null;
  }

  inicializar() {
    this.themeManager.inicializar();
    this.vincularNavegacao();
    this.vincularAcoesDados();

    const salvo = this.storage.carregar();
    if (salvo && salvo.periodos.length > 0) {
      this._planoAtivoId = salvo.id;
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this.formView.restaurarDados(salvo);
    } else {
      const exemplo = criarPlanoExemplo('tilapia');
      this._planoAtivoId = null;
      this._modoExemplo = true;
      this._exemploAtivoId = 'tilapia';
      this.formView.restaurarDados(exemplo);
      this.atualizarIndicadorSave('Modo exemplo (não salvo)');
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
      let salvo;
      if (this._modoExemplo || !this._planoAtivoId) {
        salvo = this.storage.criarPlano(dados);
        this._modoExemplo = false;
        this._exemploAtivoId = null;
      } else {
        salvo = this.storage.salvar({ ...dados, id: this._planoAtivoId });
      }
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
    const savedList = document.getElementById('plan-saved-list');
    const examplesList = document.getElementById('plan-examples-list');
    if (!savedList || !examplesList) return;

    const planosSalvos = this.storage.listarPlanos();
    savedList.innerHTML = '';

    if (planosSalvos.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'plan-item-meta';
      vazio.textContent = 'Nenhum plano salvo ainda.';
      savedList.appendChild(vazio);
    } else {
      planosSalvos.forEach((plano) => {
        const ativo = plano.id === this._planoAtivoId;
        const row = document.createElement('div');
        row.className = `plan-item-row${ativo ? ' active' : ''}`;

        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'plan-item-main';

        const titleLine = document.createElement('div');
        titleLine.className = 'plan-item-title-line';

        const title = document.createElement('span');
        title.className = 'plan-item-title';
        title.textContent = plano.nomeProjeto;
        titleLine.appendChild(title);

        if (ativo) {
          const pill = document.createElement('span');
          pill.className = 'plan-item-pill';
          pill.textContent = 'Atual';
          titleLine.appendChild(pill);
        }

        const qtdFases = Array.isArray(plano.periodos) ? plano.periodos.length : 0;
        const meta = document.createElement('span');
        meta.className = 'plan-item-meta';
        meta.textContent = `${Number(plano.qtdPeixes || 0).toLocaleString('pt-BR')} peixes · ${qtdFases} ${qtdFases === 1 ? 'fase' : 'fases'}`;

        mainBtn.append(titleLine, meta);
        mainBtn.addEventListener('click', () => {
          const carregado = this.storage.selecionarPlano(plano.id);
          if (carregado) {
            this._planoAtivoId = carregado.id;
            this._modoExemplo = false;
            this._exemploAtivoId = null;
            this.formView.restaurarDados(carregado);
            this.atualizarSeletorPlanos();
            this.atualizarRelatorio();
            this.atualizarIndicadorSave('Salvo automaticamente');
            this.fecharModalPlanos();
            showToast(`Plano "${carregado.nomeProjeto}" carregado.`, 'success');
          }
        });

        const trashBtn = document.createElement('button');
        trashBtn.type = 'button';
        trashBtn.className = 'plan-item-trash';
        trashBtn.title = `Excluir "${plano.nomeProjeto}"`;
        trashBtn.setAttribute('aria-label', `Excluir plano ${plano.nomeProjeto}`);
        trashBtn.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>';
        trashBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          const nomeRemovido = plano.nomeProjeto;
          const restante = this.storage.removerPlano(plano.id);
          if (restante) {
            this._planoAtivoId = restante.id;
            this._modoExemplo = false;
            this._exemploAtivoId = null;
            this.formView.restaurarDados(restante);
            this.atualizarIndicadorSave('Salvo automaticamente');
          } else {
            const exemplo = criarPlanoExemplo('tilapia');
            this._planoAtivoId = null;
            this._modoExemplo = true;
            this._exemploAtivoId = 'tilapia';
            this.formView.restaurarDados(exemplo);
            this.atualizarIndicadorSave('Modo exemplo (não salvo)');
          }
          this.atualizarSeletorPlanos();
          this.atualizarRelatorio();
          showToast(`Plano "${nomeRemovido}" excluído.`, 'info');
        });

        row.append(mainBtn, trashBtn);
        savedList.appendChild(row);
      });
    }

    // Planos de exemplo sempre no final, rotulados explicitamente como Exemplo (não salvam até serem editados)
    examplesList.innerHTML = '';
    Object.values(PRESETS_ESPECIES).forEach((preset) => {
      const dadosEx = preset.dados();
      const exemploAtivo = this._modoExemplo && this._exemploAtivoId === preset.id;
      const row = document.createElement('div');
      row.className = `plan-item-row${exemploAtivo ? ' active' : ''}`;

      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'plan-item-main';

      const titleLine = document.createElement('div');
      titleLine.className = 'plan-item-title-line';

      const title = document.createElement('span');
      title.className = 'plan-item-title';
      title.textContent = preset.label;

      const pill = document.createElement('span');
      pill.className = 'plan-item-pill plan-item-pill--example';
      pill.textContent = exemploAtivo ? 'Exemplo · Em uso' : 'Exemplo';

      titleLine.append(title, pill);

      const meta = document.createElement('span');
      meta.className = 'plan-item-meta';
      meta.textContent = `${dadosEx.qtdPeixes.toLocaleString('pt-BR')} peixes · ${dadosEx.periodos.length} fases · ${dadosEx.mortalidadePct}% mort.`;

      mainBtn.append(titleLine, meta);
      mainBtn.addEventListener('click', () => {
        this._planoAtivoId = null;
        this._modoExemplo = true;
        this._exemploAtivoId = preset.id;
        this.formView.restaurarDados(preset.dados());
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        this.atualizarIndicadorSave('Modo exemplo (não salvo)');
        this.fecharModalPlanos();
        showToast(`Visualizando exemplo "${preset.label}". Edite para salvar como seu plano.`, 'info');
      });

      row.appendChild(mainBtn);
      examplesList.appendChild(row);
    });
  }

  abrirModalPlanos() {
    this.atualizarSeletorPlanos();
    const dialog = document.getElementById('modal-plan-picker');
    if (dialog && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  }

  fecharModalPlanos() {
    const dialog = document.getElementById('modal-plan-picker');
    if (dialog?.open) dialog.close();
  }

  atualizarRelatorio() {
    const dados = this.formView.obterDadosDoFormulario();
    if (!this._modoExemplo && this._planoAtivoId) {
      const salvo = this.storage.salvar({ ...dados, id: this._planoAtivoId });
      if (salvo) this._planoAtivoId = salvo.id;
    }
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
    document.getElementById('btn-abrir-planos')?.addEventListener('click', () => {
      this.abrirModalPlanos();
    });
    document.getElementById('btn-fechar-plan-modal')?.addEventListener('click', () => {
      this.fecharModalPlanos();
    });
    document.getElementById('btn-criar-novo-plano')?.addEventListener('click', () => {
      const qtdExistentes = this.storage.listarPlanos().length;
      const novo = this.storage.criarPlano(criarPlanoEmBranco(qtdExistentes + 1));
      this._planoAtivoId = novo.id;
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this.formView.restaurarDados(novo);
      this.atualizarSeletorPlanos();
      this.atualizarRelatorio();
      this.atualizarIndicadorSave('Salvo automaticamente');
      this.fecharModalPlanos();
      showToast(`Novo plano "${novo.nomeProjeto}" criado e salvo automaticamente.`, 'success');
    });

    document.querySelectorAll('[data-action="load-preset"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._planoAtivoId = null;
        this._modoExemplo = true;
        this._exemploAtivoId = 'tilapia';
        this.formView.restaurarDados(criarPlanoExemplo('tilapia'));
        this.atualizarSeletorPlanos();
        this.atualizarRelatorio();
        this.atualizarIndicadorSave('Modo exemplo (não salvo)');
        showToast('Visualizando exemplo Tilápia. Edite para salvar como seu plano.', 'info');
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
