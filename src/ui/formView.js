import { Dom } from './dom.js';

/**
 * View do editor de parâmetros e fases de cultivo com cards expansíveis e auto-save.
 */
export class FormularioPlanoAlimentarView {
  constructor() {
    this.codigoLoteInput = document.getElementById('codigoLote');
    this.especieInput = document.getElementById('especie');
    this.nomeProjetoInput = Dom.porId('nomeProjeto');
    this.dataPovoamentoInput = document.getElementById('dataPovoamento');
    this.qtdPeixesCalculadaInput = document.getElementById('qtdPeixesCalculada');
    this.qtdPeixesInput = Dom.porId('qtdPeixes');
    this.tamanhoSemanaInput = Dom.porId('tamanhoSemana');
    this.mortalidadePctInput = Dom.porId('mortalidadePct');
    this.pesoSacoKgInput = Dom.porId('pesoSacoKg');
    this.precoVendaKgInput = Dom.porId('precoVendaKg');
    this.custoAlevinosInput = Dom.porId('custoAlevinos');
    this.outrosCustosInput = Dom.porId('outrosCustos');
    this.viveirosSelector = document.getElementById('viveiros-selector');
    this.povoamentoMargemBadge = document.getElementById('povoamento-margem-badge');
    this.containerPeriodosForm = Dom.porId('container-periodos-form');
    this.btnAdicionarPeriodo = Dom.porId('btn-adicionar-periodo');
    this.btnGerarRelatorio = Dom.porId('btn-gerar-relatorio');
    this.templatePeriodo = Dom.porId('template-periodo');
    this.templateFase = Dom.porId('template-fase');
    this._onChange = null;
  }

  aoAlterar(callback) {
    this._onChange = callback;
    const disparar = () => {
      this.atualizarBadgeMargemPovoamento();
      if (typeof this._onChange === 'function') this._onChange();
    };
    [
      this.codigoLoteInput,
      this.especieInput,
      this.nomeProjetoInput,
      this.dataPovoamentoInput,
      this.qtdPeixesCalculadaInput,
      this.qtdPeixesInput,
      this.tamanhoSemanaInput,
      this.mortalidadePctInput,
      this.pesoSacoKgInput,
      this.precoVendaKgInput,
      this.custoAlevinosInput,
      this.outrosCustosInput,
    ]
      .filter(Boolean)
      .forEach((input) => input.addEventListener('input', disparar));
    this.containerPeriodosForm.addEventListener('input', disparar);
  }

  aoAdicionarPeriodo(callback) {
    this.btnAdicionarPeriodo.addEventListener('click', callback);
  }

  aoGerarRelatorio(callback) {
    this.btnGerarRelatorio.addEventListener('click', callback);
  }

  aoInteragirComPeriodos() {
    this.containerPeriodosForm.addEventListener('click', (evento) => {
      const btn = evento.target instanceof HTMLElement ? evento.target.closest('button') : null;
      if (!btn) return;

      if (btn.classList.contains('btn-adicionar-fase')) {
        const card = btn.closest('.period-card');
        if (card) {
          this.adicionarFaseEmPeriodo(card);
          this.atualizarBadgeSemanas(card);
          this._onChange?.();
        }
        return;
      }

      if (btn.classList.contains('btn-remover-fase')) {
        const card = btn.closest('.period-card');
        btn.closest('.phase-row')?.remove();
        if (card) this.atualizarBadgeSemanas(card);
        this._onChange?.();
        return;
      }

      if (btn.classList.contains('btn-remover-periodo')) {
        btn.closest('.period-card')?.remove();
        this._onChange?.();
        return;
      }

      if (btn.classList.contains('btn-toggle-periodo')) {
        const card = btn.closest('.period-card');
        if (!card) return;
        const collapsed = card.getAttribute('data-collapsed') === 'true';
        card.setAttribute('data-collapsed', collapsed ? 'false' : 'true');
        btn.textContent = collapsed ? 'Recolher' : 'Expandir';
      }
    });
  }

  limparPeriodos() {
    Dom.limpar(this.containerPeriodosForm);
  }

  adicionarPeriodo(nomeInicial = '') {
    const novoPeriodoCard = this.templatePeriodo.content.firstElementChild.cloneNode(true);
    const nomeInput = novoPeriodoCard.querySelector('.nome-periodo');
    if (nomeInput && nomeInicial) {
      nomeInput.value = nomeInicial;
    }
    this.containerPeriodosForm.appendChild(novoPeriodoCard);
    this.atualizarBadgeSemanas(novoPeriodoCard);
    return novoPeriodoCard;
  }

  adicionarFaseEmPeriodo(periodoCard) {
    const containerFases = periodoCard.querySelector('.container-fases');
    if (!containerFases) return null;

    const novaFaseCard = this.criarFaseCard();
    const ultimaFase = containerFases.querySelector('.phase-row:last-child');

    if (ultimaFase) {
      this.copiarDadosDaUltimaFase(ultimaFase, novaFaseCard);
    }

    containerFases.appendChild(novaFaseCard);
    return novaFaseCard;
  }

  criarFaseCard() {
    return this.templateFase.content.firstElementChild.cloneNode(true);
  }

  copiarDadosDaUltimaFase(ultimaFase, novaFaseCard) {
    const pesoAteAnterior = ultimaFase.querySelector('.peso-ate').value;
    const inputsAnteriores = [...ultimaFase.querySelectorAll('input')];
    const novosInputs = [...novaFaseCard.querySelectorAll('input')];

    inputsAnteriores.forEach((input, indice) => {
      if (novosInputs[indice]) {
        novosInputs[indice].value = input.value;
      }
    });

    novaFaseCard.querySelector('.peso-de').value = pesoAteAnterior;
    novaFaseCard.querySelector('.peso-ate').value = '';
  }

  atualizarBadgeSemanas(periodoCard) {
    const badge = periodoCard.querySelector('.period-badge');
    if (!badge) return;
    const qtd = periodoCard.querySelectorAll('.phase-row').length;
    badge.textContent = `${qtd} ${qtd === 1 ? 'semana' : 'semanas'}`;
  }

  renderizarViveiros(viveiros = [], selecionados = []) {
    if (!this.viveirosSelector) return;
    const setSel = new Set(selecionados);
    this.viveirosSelector.innerHTML = '';
    viveiros.forEach((v) => {
      const label = document.createElement('label');
      label.className = 'viveiro-chip';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = v.id;
      cb.checked = setSel.has(v.id);
      cb.addEventListener('change', () => this._onChange?.());

      const txt = document.createElement('span');
      txt.textContent = v.volumeM3 > 0 ? `${v.codigo} (${v.volumeM3} m³)` : v.codigo;
      label.append(cb, txt);
      this.viveirosSelector.appendChild(label);
    });
  }

  obterViveirosSelecionados() {
    if (!this.viveirosSelector) return ['viv_te01'];
    const marcados = [...this.viveirosSelector.querySelectorAll('input[type="checkbox"]:checked')].map(
      (cb) => cb.value
    );
    return marcados;
  }

  atualizarBadgeMargemPovoamento() {
    if (!this.povoamentoMargemBadge) return;
    const calc = Number.parseFloat(this.qtdPeixesCalculadaInput?.value || '0') || 0;
    const estocada = Number.parseFloat(this.qtdPeixesInput?.value || '0') || 0;
    if (calc <= 0 || estocada <= 0) {
      this.povoamentoMargemBadge.textContent = 'Sem referência';
      return;
    }
    const diffPct = ((estocada - calc) / calc) * 100;
    const sinal = diffPct >= 0 ? '+' : '';
    this.povoamentoMargemBadge.textContent = `${sinal}${diffPct.toFixed(1).replace('.', ',')}% margem`;
  }

  restaurarDados(dadosSalvos, viveirosDisponiveis = null) {
    if (!dadosSalvos) return;

    this.limparPeriodos();
    if (this.codigoLoteInput) this.codigoLoteInput.value = dadosSalvos.codigoLote || 'Lote 1';
    if (this.especieInput) this.especieInput.value = dadosSalvos.especie || 'Tilápia';
    this.nomeProjetoInput.value = dadosSalvos.nomeProjeto || 'Projeto 10.000 Tilápias';
    if (this.dataPovoamentoInput) {
      this.dataPovoamentoInput.value =
        dadosSalvos.dataPovoamento || new Date().toISOString().slice(0, 10);
    }
    if (this.qtdPeixesCalculadaInput) {
      this.qtdPeixesCalculadaInput.value =
        dadosSalvos.qtdPeixesCalculada ?? dadosSalvos.qtdPeixes ?? 9412;
    }
    this.qtdPeixesInput.value = dadosSalvos.qtdPeixes || 10000;
    this.tamanhoSemanaInput.value = dadosSalvos.diasPorFase || 7;
    this.mortalidadePctInput.value = dadosSalvos.mortalidadePct ?? 0;
    this.pesoSacoKgInput.value = dadosSalvos.pesoSacoKg ?? 25;
    this.precoVendaKgInput.value = dadosSalvos.precoVendaKg ?? 20;
    this.custoAlevinosInput.value = dadosSalvos.custoAlevinos ?? 3000;
    this.outrosCustosInput.value = dadosSalvos.outrosCustos ?? 36500;

    if (Array.isArray(viveirosDisponiveis)) {
      this.renderizarViveiros(viveirosDisponiveis, dadosSalvos.viveiroIds || [viveirosDisponiveis[0]?.id]);
    }
    this.atualizarBadgeMargemPovoamento();

    if (!Array.isArray(dadosSalvos.periodos)) return;

    dadosSalvos.periodos.forEach(([nome, qtd, dados]) => {
      const periodoCard = this.adicionarPeriodo(nome);
      const containerFases = periodoCard.querySelector('.container-fases');

      for (let i = 0; i < qtd; i += 1) {
        const faseCard = this.criarFaseCard();
        this.preencherFaseComDadosSalvos(faseCard, dados, i);
        containerFases.appendChild(faseCard);
      }

      this.atualizarBadgeSemanas(periodoCard);
    });
  }

  preencherFaseComDadosSalvos(faseCard, dados, indice) {
    faseCard.querySelector('.peso-de').value = dados.pesos[indice]?.de ?? '';
    faseCard.querySelector('.peso-ate').value = dados.pesos[indice]?.ate ?? '';
    faseCard.querySelector('.desc-racao').value = dados.descriçõesRacao[indice] ?? '';
    faseCard.querySelector('.gran-racao').value = dados.granulometrias[indice] ?? '';
    faseCard.querySelector('.preco-racao').value = dados.precosRacao[indice] ?? '';
    faseCard.querySelector('.trato-diario').value = dados.tratosDiarios[indice] ?? '';
    faseCard.querySelector('.tratos-dia').value = dados.tratosPorDia[indice] ?? '';
  }

  obterDadosDoFormulario() {
    const codigoLote = this.codigoLoteInput?.value.trim() || 'Lote 1';
    const especie = this.especieInput?.value.trim() || 'Tilápia';
    const nomeProjeto = this.nomeProjetoInput.value.trim() || 'Projeto 10.000 Tilápias';
    const dataPovoamento = this.dataPovoamentoInput?.value || new Date().toISOString().slice(0, 10);
    const qtdPeixesCalculada = Number.parseFloat(this.qtdPeixesCalculadaInput?.value || '0') || 0;
    const qtdPeixes = Number.parseFloat(this.qtdPeixesInput.value) || 0;
    const diasPorFase = Number.parseInt(this.tamanhoSemanaInput.value, 10) || 7;
    const mortalidadePct = Number.parseFloat(this.mortalidadePctInput.value) || 0;
    const pesoSacoKg = Number.parseFloat(this.pesoSacoKgInput.value) || 25;
    const precoVendaKg = Number.parseFloat(this.precoVendaKgInput.value) || 0;
    const custoAlevinos = Number.parseFloat(this.custoAlevinosInput.value) || 0;
    const outrosCustos = Number.parseFloat(this.outrosCustosInput.value) || 0;
    const viveiroIds = this.obterViveirosSelecionados();

    const periodos = [...this.containerPeriodosForm.querySelectorAll('.period-card')].map((card) => {
      const nome = card.querySelector('.nome-periodo').value.trim() || 'Fase sem nome';
      const fasesCards = [...card.querySelectorAll('.phase-row')];
      const qtd = fasesCards.length;

      const dados = {
        descriçõesRacao: fasesCards.map((f) => f.querySelector('.desc-racao').value.trim()),
        granulometrias: fasesCards.map((f) => f.querySelector('.gran-racao').value.trim()),
        precosRacao: fasesCards.map((f) => Number.parseFloat(f.querySelector('.preco-racao').value) || 0),
        pesos: fasesCards.map((f) => ({
          de: Number.parseFloat(f.querySelector('.peso-de').value) || 0,
          ate: Number.parseFloat(f.querySelector('.peso-ate').value) || 0,
        })),
        diasPorFase: Array(qtd).fill(diasPorFase),
        tratosDiarios: fasesCards.map((f) => Number.parseFloat(f.querySelector('.trato-diario').value) || 0),
        tratosPorDia: fasesCards.map((f) => Number.parseInt(f.querySelector('.tratos-dia').value, 10) || 1),
      };

      return [nome, qtd, dados];
    });

    return {
      codigoLote,
      especie,
      nomeProjeto,
      dataPovoamento,
      viveiroIds,
      qtdPeixesCalculada,
      qtdPeixes,
      diasPorFase,
      mortalidadePct,
      pesoSacoKg,
      precoVendaKg,
      custoAlevinos,
      outrosCustos,
      periodos,
    };
  }
}
