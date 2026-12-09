import { calcularCronogramaMensalRacao, calcularDreLote } from './domain/batchFinance.js';
import { calcularMatrizDesembolso } from './domain/cashFlow.js';
import { calcularAcompanhamentoCampo } from './domain/fieldTracking.js';
import { ProgramaAlimentarCalculator, PeriodoFactory } from './domain/calculator.js';
import { FormulasAlimentares } from './domain/formulas.js';
import { criarPlanoExemplo, PRESETS_ESPECIES } from './domain/presets.js';
import { resumirVendas } from './domain/sales.js';
import { resumirSaudeHidrica } from './domain/waterQuality.js';
import { ServiceWorkerManager } from './pwa/serviceWorker.js';
import { BatchRepository } from './storage/batchRepository.js';
import { showToast } from './ui/dom.js';
import { gerarCsvRelatorio, gerarResumoWhatsApp } from './ui/exportUtils.js';
import { CampoView } from './ui/fieldView.js';
import { CollapsibleCardManager } from './ui/collapsibleCards.js';
import { FinanceiroView } from './ui/financeView.js';
import { FormularioPlanoAlimentarView } from './ui/formView.js';
import { HelpPopoverManager } from './ui/helpPopover.js';
import { PdfExporter } from './ui/pdfExporter.js';
import { RelatorioRenderer } from './ui/reportView.js';
import { VendasView } from './ui/salesView.js';
import { ThemeManager } from './ui/theme.js';
import { QualidadeAguaView } from './ui/waterQualityView.js';

function criarPlanoEmBranco(indice = 1) {
  return {
    codigoLote: `Lote ${indice}`,
    especie: 'Tilápia',
    nomeProjeto: `Novo Lote #${indice}`,
    dataPovoamento: new Date().toISOString().slice(0, 10),
    qtdPeixesCalculada: 5000,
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
    this.storage = new BatchRepository();
    this.calculator = new ProgramaAlimentarCalculator(FormulasAlimentares, new PeriodoFactory());
    this.formView = new FormularioPlanoAlimentarView();
    this.fieldView = new CampoView();
    this.financeView = new FinanceiroView();
    this.salesView = new VendasView();
    this.waterView = new QualidadeAguaView();
    this.reportView = new RelatorioRenderer();
    this.themeManager = new ThemeManager();
    this.helpPopover = new HelpPopoverManager();
    this.collapsibleCards = new CollapsibleCardManager();
    this.swManager = new ServiceWorkerManager();
    this.pdfExporter = new PdfExporter(() => {
      this.atualizarRelatorio();
      this.ativarAba('tab-report');
    });
    this._autosaveTimer = null;
    this._planoAtivoId = null;
    this._modoExemplo = false;
    this._exemploAtivoId = null;
    this._dadosExemploAtual = null;
  }

  _obterLoteContextoAtual(dadosForm = null) {
    const loteSalvo =
      (!this._modoExemplo && this._planoAtivoId && this.storage.carregar(this._planoAtivoId)) ||
      null;
    const base = loteSalvo || (this._modoExemplo ? this._dadosExemploAtual : null);
    if (!dadosForm) return base;
    return base ? { ...base, ...dadosForm } : dadosForm;
  }

  _atualizarTodasAbas() {
    this.atualizarRelatorio();
    this.atualizarCampo();
    this.atualizarFinanceiro();
    this.atualizarAgua();
  }

  inicializar() {
    this.themeManager.inicializar();
    this.helpPopover.inicializar();
    this.collapsibleCards.inicializar();
    this.vincularNavegacao();
    this.vincularAcoesDados();

    const viveiros = this.storage.listarViveiros();
    const salvo = this.storage.carregar();
    if (salvo && salvo.periodos.length > 0) {
      this._planoAtivoId = salvo.id;
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this._dadosExemploAtual = null;
      this.formView.restaurarDados(salvo, viveiros);
    } else {
      const exemplo = criarPlanoExemplo('projeto10000');
      this._planoAtivoId = null;
      this._modoExemplo = true;
      this._exemploAtivoId = 'projeto10000';
      this._dadosExemploAtual = exemplo;
      this.formView.restaurarDados(exemplo, viveiros);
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
    this.fieldView.aoSalvar((payload) => this.salvarApontamentoCampo(payload));
    this.financeView.aoInteragir({
      onAddCustos: (novos) => this.adicionarCustosLote(novos),
      onRemoveCusto: (id) => this.removerCustoLote(id),
      onSaveDesembolso: (desembolso) => this.salvarDesembolsoLote(desembolso),
    });
    this.salesView.aoInteragir({
      onAdd: (venda, saldo) => this.adicionarVendaLote(venda, saldo),
      onRemove: (id) => this.removerVendaLote(id),
    });
    this.waterView.aoInteragir({
      onAdd: (medicao, cls) => this.adicionarMedicaoAgua(medicao, cls),
      onRemove: (id) => this.removerMedicaoAgua(id),
    });
    this.reportView.aoFiltrar((filtros) => this.atualizarRelatorio(filtros));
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
    const shell = document.querySelector('.app-shell');
    const toggleBtn = document.getElementById('btn-toggle-sidebar');
    const SIDEBAR_KEY = 'piscicultura_sidebar_collapsed';
    if (shell && toggleBtn) {
      const aplicarEstadoSidebar = (recolhido) => {
        shell.classList.toggle('app-shell--collapsed', recolhido);
        toggleBtn.setAttribute('aria-expanded', recolhido ? 'false' : 'true');
        toggleBtn.title = recolhido ? 'Expandir menu lateral' : 'Recolher menu lateral';
        toggleBtn.setAttribute('aria-label', toggleBtn.title);
      };
      if (globalThis.localStorage?.getItem(SIDEBAR_KEY) === 'true') {
        aplicarEstadoSidebar(true);
      }
      toggleBtn.addEventListener('click', () => {
        const proximo = !shell.classList.contains('app-shell--collapsed');
        aplicarEstadoSidebar(proximo);
        globalThis.localStorage?.setItem(SIDEBAR_KEY, String(proximo));
      });
    }

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-tab');
        if (!tabId) return;
        if (tabId === 'tab-report') {
          this.atualizarRelatorio();
        }
        if (tabId === 'tab-field') {
          this.atualizarCampo();
        }
        if (tabId === 'tab-finance') {
          this.atualizarFinanceiro();
        }
        if (tabId === 'tab-water') {
          this.atualizarAgua();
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
        const payload =
          this._modoExemplo && this._dadosExemploAtual
            ? { ...this._dadosExemploAtual, ...dados }
            : dados;
        salvo = this.storage.criarLote(payload);
        this._modoExemplo = false;
        this._exemploAtivoId = null;
        this._dadosExemploAtual = null;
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

    const planosSalvos = this.storage.listarLotes();
    const viveirosMap = new Map(this.storage.listarViveiros().map((v) => [v.id, v.codigo]));
    savedList.innerHTML = '';

    if (planosSalvos.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'plan-item-meta';
      vazio.textContent = 'Nenhum lote salvo ainda.';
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
        title.textContent = `${plano.codigoLote || 'Lote'} — ${plano.nomeProjeto}`;
        titleLine.appendChild(title);

        if (ativo) {
          const pill = document.createElement('span');
          pill.className = 'plan-item-pill';
          pill.textContent = 'Atual';
          titleLine.appendChild(pill);
        } else if (plano.status === 'arquivado') {
          const pill = document.createElement('span');
          pill.className = 'plan-item-pill plan-item-pill--example';
          pill.textContent = 'Arquivado';
          titleLine.appendChild(pill);
        }

        const qtdFases = Array.isArray(plano.periodos) ? plano.periodos.length : 0;
        const nomesViveiros = (plano.viveiroIds || [])
          .map((id) => viveirosMap.get(id))
          .filter(Boolean)
          .join(', ');
        const meta = document.createElement('span');
        meta.className = 'plan-item-meta';
        meta.textContent = `${plano.especie || 'Tilápia'} · ${Number(plano.qtdPeixes || 0).toLocaleString('pt-BR')} peixes · ${qtdFases} ${qtdFases === 1 ? 'fase' : 'fases'}${nomesViveiros ? ` · ${nomesViveiros}` : ''}`;

        mainBtn.append(titleLine, meta);
        mainBtn.addEventListener('click', () => {
          const carregado = this.storage.selecionarLote(plano.id);
          if (carregado) {
            this._planoAtivoId = carregado.id;
            this._modoExemplo = false;
            this._exemploAtivoId = null;
            this._dadosExemploAtual = null;
            this.formView.restaurarDados(carregado, this.storage.listarViveiros());
            this.atualizarSeletorPlanos();
            this._atualizarTodasAbas();
            this.atualizarIndicadorSave('Salvo automaticamente');
            this.fecharModalPlanos();
            showToast(`Lote "${carregado.nomeProjeto}" carregado.`, 'success');
          }
        });

        const actions = document.createElement('div');
        actions.className = 'plan-item-actions';

        const dupBtn = document.createElement('button');
        dupBtn.type = 'button';
        dupBtn.className = 'plan-item-action';
        dupBtn.title = `Duplicar "${plano.nomeProjeto}"`;
        dupBtn.setAttribute('aria-label', `Duplicar lote ${plano.nomeProjeto}`);
        dupBtn.innerHTML =
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>';
        dupBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          const copia = this.storage.duplicarLote(plano.id);
          if (copia) {
            this._planoAtivoId = copia.id;
            this._modoExemplo = false;
            this._exemploAtivoId = null;
            this._dadosExemploAtual = null;
            this.formView.restaurarDados(copia, this.storage.listarViveiros());
            this.atualizarSeletorPlanos();
            this._atualizarTodasAbas();
            showToast(`Lote duplicado: "${copia.nomeProjeto}".`, 'success');
          }
        });

        const trashBtn = document.createElement('button');
        trashBtn.type = 'button';
        trashBtn.className = 'plan-item-trash';
        trashBtn.title = `Excluir "${plano.nomeProjeto}"`;
        trashBtn.setAttribute('aria-label', `Excluir lote ${plano.nomeProjeto}`);
        trashBtn.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>';
        trashBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          const nomeRemovido = plano.nomeProjeto;
          const restante = this.storage.removerLote(plano.id);
          const viveiros = this.storage.listarViveiros();
          if (restante) {
            this._planoAtivoId = restante.id;
            this._modoExemplo = false;
            this._exemploAtivoId = null;
            this._dadosExemploAtual = null;
            this.formView.restaurarDados(restante, viveiros);
            this.atualizarIndicadorSave('Salvo automaticamente');
          } else {
            const exemplo = criarPlanoExemplo('projeto10000');
            this._planoAtivoId = null;
            this._modoExemplo = true;
            this._exemploAtivoId = 'projeto10000';
            this._dadosExemploAtual = exemplo;
            this.formView.restaurarDados(exemplo, viveiros);
            this.atualizarIndicadorSave('Modo exemplo (não salvo)');
          }
          this.atualizarSeletorPlanos();
          this._atualizarTodasAbas();
          showToast(`Lote "${nomeRemovido}" excluído.`, 'info');
        });

        actions.append(dupBtn, trashBtn);
        row.append(mainBtn, actions);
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
        const exemplo = preset.dados();
        this._planoAtivoId = null;
        this._modoExemplo = true;
        this._exemploAtivoId = preset.id;
        this._dadosExemploAtual = exemplo;
        this.formView.restaurarDados(exemplo, this.storage.listarViveiros());
        this.atualizarSeletorPlanos();
        this._atualizarTodasAbas();
        this.atualizarIndicadorSave('Modo exemplo (não salvo)');
        this.fecharModalPlanos();
        showToast(`Visualizando exemplo "${preset.label}". Edite para salvar como seu lote.`, 'info');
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

  atualizarRelatorio(filtros = null) {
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
    const filtrosAtivos = filtros || this.reportView.obterFiltros();
    const viveiroFiltro = filtrosAtivos?.viveiroId || null;
    const loteSalvo = this._obterLoteContextoAtual();
    const campoResultado = calcularAcompanhamentoCampo({
      periodosCalculados: calculado,
      qtdInicial: dados.qtdPeixes,
      dataPovoamento: dados.dataPovoamento,
      tratosDiarios: loteSalvo?.campo?.tratosDiarios || [],
      biometrias: loteSalvo?.campo?.biometrias || [],
      vendas: loteSalvo?.vendas || [],
      viveiroId: viveiroFiltro,
    });

    const cronograma = calcularCronogramaMensalRacao({
      semanasCampo: campoResultado.semanas,
      diasPorSemana: dados.diasPorFase,
    });
    const resumoVendas = resumirVendas(loteSalvo?.vendas || []);
    const dre = calcularDreLote({
      cronogramaRacao: cronograma,
      custosManuais: loteSalvo?.custos || [],
      resumoVendas,
      qtdPeixesInicial: dados.qtdPeixes,
      pesoMedioDespescaKg: 0.85,
      precoVendaProjetadoKg: dados.precoVendaKg,
    });
    const fluxo = calcularMatrizDesembolso({
      cronogramaRacao: cronograma,
      custosManuais: loteSalvo?.custos || [],
      taxaJurosMensal: loteSalvo?.desembolso?.taxaJurosMensal ?? 0.02,
      percentualRepasse: loteSalvo?.desembolso?.percentualRepasse ?? 0.05,
      dre,
    });
    const viveiros = this.storage.listarViveiros();
    const medicoesFiltradas = viveiroFiltro
      ? (loteSalvo?.qualidadeAgua || []).filter((m) => m.viveiroId === viveiroFiltro)
      : loteSalvo?.qualidadeAgua || [];
    const saudeAgua = resumirSaudeHidrica(medicoesFiltradas, viveiros);

    const consolidado = {
      dre,
      resumoVendas,
      vendas: loteSalvo?.vendas || [],
      fluxo,
      saudeAgua,
      medicoesAgua: medicoesFiltradas,
    };
    this._ultimoEstadoRelatorio = { dados, calculado, resumo, campoResultado, consolidado };
    this.reportView.exibir(dados, calculado, resumo, campoResultado, consolidado, viveiros, filtrosAtivos);
  }

  atualizarCampo() {
    const dadosForm = this.formView.obterDadosDoFormulario();
    const lote = this._obterLoteContextoAtual(dadosForm);
    const calculado = this.calculator.calcular(dadosForm.periodos, dadosForm.qtdPeixes, {
      mortalidadePct: dadosForm.mortalidadePct,
    });
    this.fieldView.exibir({
      lote,
      periodosCalculados: calculado,
      viveiros: this.storage.listarViveiros(),
    });
  }

  salvarApontamentoCampo({ tratoPayload, bioPayload, qtdPeixesAtual }) {
    const dadosForm = this.formView.obterDadosDoFormulario();
    let lote;
    if (this._modoExemplo || !this._planoAtivoId) {
      const payload =
        this._modoExemplo && this._dadosExemploAtual
          ? { ...this._dadosExemploAtual, ...dadosForm }
          : dadosForm;
      lote = this.storage.criarLote(payload);
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this._dadosExemploAtual = null;
      this._planoAtivoId = lote.id;
    } else {
      lote = this.storage.carregar(this._planoAtivoId) || this.storage.criarLote(dadosForm);
    }

    const tratos = [...(lote.campo?.tratosDiarios || [])];
    const idxTrato = tratos.findIndex(
      (t) => Number(t.semana) === tratoPayload.semana && t.viveiroId === tratoPayload.viveiroId
    );
    if (idxTrato >= 0) tratos[idxTrato] = tratoPayload;
    else tratos.push(tratoPayload);

    const biometrias = [...(lote.campo?.biometrias || [])];
    const idxBio = biometrias.findIndex((b) => Number(b.semana) === bioPayload.semana);
    if (idxBio >= 0) biometrias[idxBio] = bioPayload;
    else biometrias.push(bioPayload);

    const atualizado = this.storage.salvar({
      ...lote,
      ...dadosForm,
      qtdPeixesAtual,
      campo: { tratosDiarios: tratos, biometrias },
    });
    this._planoAtivoId = atualizado.id;
    this.atualizarSeletorPlanos();
    this.atualizarCampo();
    this.atualizarIndicadorSave('Salvo automaticamente');
    showToast(`Apontamentos da Semana ${tratoPayload.semana} salvos.`, 'success');
  }

  _garantirLotePersistido() {
    const dadosForm = this.formView.obterDadosDoFormulario();
    if (this._modoExemplo || !this._planoAtivoId) {
      const payload =
        this._modoExemplo && this._dadosExemploAtual
          ? { ...this._dadosExemploAtual, ...dadosForm }
          : dadosForm;
      const criado = this.storage.criarLote(payload);
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this._dadosExemploAtual = null;
      this._planoAtivoId = criado.id;
      return criado;
    }
    return this.storage.carregar(this._planoAtivoId) || this.storage.criarLote(dadosForm);
  }

  atualizarFinanceiro() {
    const dadosForm = this.formView.obterDadosDoFormulario();
    const lote = this._obterLoteContextoAtual(dadosForm);
    const calculado = this.calculator.calcular(dadosForm.periodos, dadosForm.qtdPeixes, {
      mortalidadePct: dadosForm.mortalidadePct,
    });
    const campoResultado = calcularAcompanhamentoCampo({
      periodosCalculados: calculado,
      qtdInicial: dadosForm.qtdPeixes,
      dataPovoamento: dadosForm.dataPovoamento,
      tratosDiarios: lote.campo?.tratosDiarios || [],
      biometrias: lote.campo?.biometrias || [],
      vendas: lote.vendas || [],
    });

    this.financeView.exibir({ lote, semanasCampo: campoResultado.semanas });
    this.salesView.exibir({
      vendas: lote.vendas || [],
      qtdInicial: dadosForm.qtdPeixes,
      mortalidadeTotal: campoResultado.resumoCampo.mortalidadeTotal,
    });
  }

  adicionarCustosLote(novos) {
    const lote = this._garantirLotePersistido();
    const custos = [...(lote.custos || []), ...novos];
    this.storage.salvar({ ...lote, custos });
    this.atualizarSeletorPlanos();
    this.atualizarFinanceiro();
    showToast(`${novos.length} lançamento(s) de custo adicionado(s).`, 'success');
  }

  removerCustoLote(custoId) {
    const lote = this._garantirLotePersistido();
    const custos = (lote.custos || []).filter((c) => c.id !== custoId);
    this.storage.salvar({ ...lote, custos });
    this.atualizarFinanceiro();
    showToast('Lançamento de custo removido.', 'info');
  }

  salvarDesembolsoLote(desembolso) {
    const lote = this._garantirLotePersistido();
    this.storage.salvar({ ...lote, desembolso });
    this.atualizarFinanceiro();
    showToast('Parâmetros de juros e repasse salvos no lote.', 'success');
  }

  adicionarVendaLote(venda, saldoResultante) {
    const lote = this._garantirLotePersistido();
    const vendas = [...(lote.vendas || []), venda];
    this.storage.salvar({ ...lote, vendas, qtdPeixesAtual: saldoResultante });
    this.atualizarSeletorPlanos();
    this.atualizarFinanceiro();
    showToast(`Venda registrada (${venda.pesoTotalKg} kg).`, 'success');
  }

  removerVendaLote(vendaId) {
    const lote = this._garantirLotePersistido();
    const vendas = (lote.vendas || []).filter((v) => v.id !== vendaId);
    this.storage.salvar({ ...lote, vendas });
    this.atualizarFinanceiro();
    showToast('Venda removida.', 'info');
  }

  atualizarAgua() {
    const loteAtual = this._obterLoteContextoAtual();
    this.waterView.exibir({
      medicoes: loteAtual?.qualidadeAgua || [],
      viveiros: this.storage.listarViveiros(),
    });
  }

  adicionarMedicaoAgua(medicao, cls) {
    const lote = this._garantirLotePersistido();
    const qualidadeAgua = [...(lote.qualidadeAgua || []), medicao];
    this.storage.salvar({ ...lote, qualidadeAgua });
    this.atualizarSeletorPlanos();
    this.atualizarAgua();
    const tipoToast = cls.severidade === 'critico' ? 'error' : cls.severidade === 'atencao' ? 'info' : 'success';
    showToast(`Leitura registrada (${cls.icone} ${cls.rotulo}).`, tipoToast);
  }

  removerMedicaoAgua(medicaoId) {
    const lote = this._garantirLotePersistido();
    const qualidadeAgua = (lote.qualidadeAgua || []).filter((m) => m.id !== medicaoId);
    this.storage.salvar({ ...lote, qualidadeAgua });
    this.atualizarAgua();
    showToast('Leitura removida.', 'info');
  }

  vincularAcoesDados() {
    document.getElementById('btn-abrir-planos')?.addEventListener('click', () => {
      this.abrirModalPlanos();
    });
    document.getElementById('btn-fechar-plan-modal')?.addEventListener('click', () => {
      this.fecharModalPlanos();
    });
    document.getElementById('btn-criar-novo-plano')?.addEventListener('click', () => {
      const qtdExistentes = this.storage.listarLotes().length;
      const novo = this.storage.criarLote(criarPlanoEmBranco(qtdExistentes + 1));
      this._planoAtivoId = novo.id;
      this._modoExemplo = false;
      this._exemploAtivoId = null;
      this._dadosExemploAtual = null;
      this.formView.restaurarDados(novo, this.storage.listarViveiros());
      this.atualizarSeletorPlanos();
      this._atualizarTodasAbas();
      this.atualizarIndicadorSave('Salvo automaticamente');
      this.fecharModalPlanos();
      showToast(`Novo lote "${novo.nomeProjeto}" criado e salvo automaticamente.`, 'success');
    });

    document.getElementById('btn-add-viveiro')?.addEventListener('click', () => {
      const codInput = document.getElementById('novo-viveiro-codigo');
      const volInput = document.getElementById('novo-viveiro-volume');
      const codigo = codInput?.value.trim();
      const volumeM3 = Number.parseFloat(volInput?.value || '0') || 100;
      const novo = this.storage.adicionarViveiro({ codigo, nome: codigo, volumeM3 });
      if (codInput) codInput.value = '';
      if (volInput) volInput.value = '';
      const selecionados = [...this.formView.obterViveirosSelecionados(), novo.id];
      this.formView.renderizarViveiros(this.storage.listarViveiros(), selecionados);
      this.agendarAutoSave();
      showToast(`Viveiro "${novo.codigo}" adicionado.`, 'success');
    });

    document.getElementById('btn-aplicar-calculo-povoamento')?.addEventListener('click', () => {
      const biomassaPorTanqueKg = Number.parseFloat(
        document.getElementById('calc-biomassa-tanque')?.value || '0'
      );
      const pesoMedioFinalKg = Number.parseFloat(
        document.getElementById('calc-peso-final')?.value || '0'
      );
      const qtdTanques = Number.parseInt(
        document.getElementById('calc-qtd-tanques')?.value || '1',
        10
      );
      const recomendado = Math.round(
        FormulasAlimentares.calcularPovoamentoRecomendado({
          biomassaPorTanqueKg,
          pesoMedioFinalKg,
          qtdTanques,
        })
      );
      if (recomendado <= 0) {
        showToast('Informe valores positivos para calcular o povoamento.', 'error');
        return;
      }
      if (this.formView.qtdPeixesCalculadaInput) {
        this.formView.qtdPeixesCalculadaInput.value = String(recomendado);
      }
      this.formView.atualizarBadgeMargemPovoamento();
      this.agendarAutoSave();
      showToast(`Quantidade recomendada calculada: ${recomendado.toLocaleString('pt-BR')} peixes.`, 'success');
    });

    document.querySelectorAll('[data-action="load-preset"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exemplo = criarPlanoExemplo('projeto10000');
        this._planoAtivoId = null;
        this._modoExemplo = true;
        this._exemploAtivoId = 'projeto10000';
        this._dadosExemploAtual = exemplo;
        this.formView.restaurarDados(exemplo, this.storage.listarViveiros());
        this.atualizarSeletorPlanos();
        this._atualizarTodasAbas();
        this.atualizarIndicadorSave('Modo exemplo (não salvo)');
        showToast('Visualizando exemplo Projeto 10.000 Tilápias. Edite para salvar como seu lote.', 'info');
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
        const backup = this.storage.exportarBackupCompleto();
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'piscicultura_backup_v2.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Backup JSON v2 exportado.', 'success');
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
        const resultado = this.storage.importarJson(parsed);
        if (resultado.loteAtivo) {
          this._planoAtivoId = resultado.loteAtivo.id;
          this._modoExemplo = false;
          this._exemploAtivoId = null;
          this._dadosExemploAtual = null;
          this.formView.restaurarDados(resultado.loteAtivo, this.storage.listarViveiros());
        }
        this.atualizarSeletorPlanos();
        this._atualizarTodasAbas();
        showToast(`Importação concluída (${resultado.quantidade} lote(s)).`, 'success');
      } catch {
        showToast('Arquivo JSON inválido para lote ou backup v2.', 'error');
      } finally {
        inputImport.value = '';
      }
    });

    document.querySelectorAll('[data-action="clear-data"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.limpar();
        const novo = this.storage.criarLote(criarPlanoEmBranco(1));
        this._planoAtivoId = novo.id;
        this._modoExemplo = false;
        this._exemploAtivoId = null;
        this._dadosExemploAtual = null;
        this.formView.restaurarDados(novo, this.storage.listarViveiros());
        this.atualizarSeletorPlanos();
        this._atualizarTodasAbas();
        showToast('Dados limpos. Novo lote iniciado.', 'info');
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PlanoAlimentarApp().inicializar();
});
