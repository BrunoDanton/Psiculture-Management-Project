import {
  DIAS_SEMANA,
  calcularAcompanhamentoCampo,
  validarBaixaEstoqueVivo,
} from '../domain/fieldTracking.js';
import { Dom, Formatador, showToast } from './dom.js';

/**
 * View do Módulo M02 — Acompanhamento Real de Campo:
 * Lançamento diário de ração (Seg–Dom), mortalidade, biometria semanal e confronto FCA.
 */
export class CampoView {
  constructor() {
    this.kpiContainer = document.getElementById('field-kpi-grid');
    this.semanaSelect = document.getElementById('field-semana-select');
    this.viveiroSelect = document.getElementById('field-viveiro-select');
    this.dailyGrid = document.getElementById('field-daily-grid');
    this.metaDiaHint = document.getElementById('field-meta-dia-hint');
    this.desvioBadge = document.getElementById('field-desvio-badge');
    this.semanaResumoBar = document.getElementById('field-semana-resumo');
    this.mortalidadeInput = document.getElementById('field-mortalidade-fase');
    this.dataBiometriaInput = document.getElementById('field-data-biometria');
    this.pesoMedioInput = document.getElementById('field-peso-medio-real');
    this.btnSalvarCampo = document.getElementById('btn-salvar-campo');
    this.tabelaConfronto = document.getElementById('field-confronto-table');

    this._onSave = null;
    this._estadoAtual = null;
    this._semanaAtiva = 1;
    this._viveiroAtivo = null;
  }

  aoSalvar(callback) {
    this._onSave = callback;
    this.btnSalvarCampo?.addEventListener('click', () => this._persistirSemanaAtual());
    this.semanaSelect?.addEventListener('change', () => {
      this._semanaAtiva = Number.parseInt(this.semanaSelect.value, 10) || 1;
      this._renderizarFormularioSemana();
    });
    this.viveiroSelect?.addEventListener('change', () => {
      this._viveiroAtivo = this.viveiroSelect.value;
      this._renderizarFormularioSemana();
    });
  }

  exibir({ lote, periodosCalculados, viveiros = [] }) {
    if (!this.kpiContainer) return;

    const campo = lote?.campo || { tratosDiarios: [], biometrias: [] };
    const resultado = calcularAcompanhamentoCampo({
      periodosCalculados,
      qtdInicial: lote?.qtdPeixes || 0,
      dataPovoamento: lote?.dataPovoamento || '',
      tratosDiarios: campo.tratosDiarios,
      biometrias: campo.biometrias,
      vendas: lote?.vendas || [],
    });

    this._estadoAtual = { lote, periodosCalculados, viveiros, resultado };

    if (!this._viveiroAtivo || !viveiros.some((v) => v.id === this._viveiroAtivo)) {
      this._viveiroAtivo = lote?.viveiroIds?.[0] || viveiros[0]?.id || 'viv_te01';
    }
    if (this._semanaAtiva > resultado.semanas.length) {
      this._semanaAtiva = 1;
    }

    this._renderizarKpis(resultado.resumoCampo);
    this._popularSeletores(resultado.semanas, viveiros);
    this._renderizarFormularioSemana();
    this._renderizarTabelaConfronto(resultado.semanas);
  }

  _renderizarKpis(resumo) {
    Dom.limpar(this.kpiContainer);
    const cards = [
      {
        label: 'Estoque Vivo Atual',
        value: `${Formatador.inteiro(resumo.peixesVivosAtual)} peixes`,
        sub: `Sobrevivência: ${Formatador.percentual(resumo.sobrevivenciaPct)} · Mort.: ${Formatador.inteiro(resumo.mortalidadeTotal)}`,
      },
      {
        label: 'Consumo Real Acumulado',
        value: `${Formatador.numero(resumo.consumoRealTotalKg, 1)} kg`,
        sub: `${Formatador.percentual(resumo.pctRealizadoGeral)} do projetado (${Formatador.numero(resumo.consumoProjetadoTotalKg, 1)} kg)`,
      },
      {
        label: 'Biomassa Real Estimada',
        value: `${Formatador.numero(resumo.biomassaRealAtualKg, 1)} kg`,
        sub: `Peso médio atual: ${Formatador.numero(resumo.pesoMedioAtualG, 1)} g`,
      },
      {
        label: 'FCA Real vs. Projetada',
        value: resumo.fcaRealGlobal > 0 ? Formatador.numero(resumo.fcaRealGlobal, 2) : '—',
        sub: `Meta projetada: ${Formatador.numero(resumo.fcaProjetadaGlobal, 2)}`,
      },
    ];

    cards.forEach((c) => {
      const card = Dom.criar('article', '', 'kpi-card');
      card.append(
        Dom.criar('span', c.label, 'kpi-label'),
        Dom.criar('strong', c.value, 'kpi-value'),
        Dom.criar('span', c.sub, 'kpi-sub')
      );
      this.kpiContainer.appendChild(card);
    });
  }

  _popularSeletores(semanas, viveiros) {
    if (this.semanaSelect) {
      this.semanaSelect.innerHTML = '';
      semanas.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = String(s.semana);
        const periodoDatas = s.inicio && s.fim ? ` (${s.inicio.slice(5)} a ${s.fim.slice(5)})` : '';
        opt.textContent = `Semana ${s.semana} — ${s.nomePeriodo}${periodoDatas}`;
        opt.selected = s.semana === this._semanaAtiva;
        this.semanaSelect.appendChild(opt);
      });
    }

    if (this.viveiroSelect) {
      this.viveiroSelect.innerHTML = '';
      viveiros.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.volumeM3 > 0 ? `${v.codigo} (${v.volumeM3} m³)` : v.codigo;
        opt.selected = v.id === this._viveiroAtivo;
        this.viveiroSelect.appendChild(opt);
      });
    }
  }

  _renderizarFormularioSemana() {
    if (!this._estadoAtual || !this.dailyGrid) return;
    const { lote, resultado } = this._estadoAtual;
    const semInfo = resultado.semanas.find((s) => s.semana === this._semanaAtiva);
    if (!semInfo) return;

    const campo = lote?.campo || { tratosDiarios: [], biometrias: [] };
    const tratoReg =
      campo.tratosDiarios.find(
        (t) => Number(t.semana) === this._semanaAtiva && t.viveiroId === this._viveiroAtivo
      ) || {};
    const bioReg = campo.biometrias.find((b) => Number(b.semana) === this._semanaAtiva) || {};

    const metaDiariaKg = semInfo.consumoProjetadoKg / 7;
    if (this.metaDiaHint) {
      this.metaDiaHint.textContent = `Meta projetada: ${Formatador.numero(semInfo.consumoProjetadoKg, 2)} kg/sem (${Formatador.numero(metaDiariaKg, 2)} kg/dia)`;
    }

    this._atualizarBadgeDesvio(semInfo);

    Dom.limpar(this.dailyGrid);
    DIAS_SEMANA.forEach((dia, idx) => {
      const box = Dom.criar('div', '', 'field');
      const dataStr = semInfo.dias[idx]?.data ? ` · ${semInfo.dias[idx].data.slice(5)}` : '';
      const lbl = Dom.criar('label', `${dia.label}${dataStr}`);
      lbl.setAttribute('for', `field-dia-${dia.key}`);
      const input = document.createElement('input');
      input.type = 'number';
      input.id = `field-dia-${dia.key}`;
      input.dataset.diaKey = dia.key;
      input.min = '0';
      input.step = '0.1';
      input.placeholder = Formatador.numero(metaDiariaKg, 1);
      input.value = tratoReg[dia.key] ?? '';
      box.append(lbl, input);
      this.dailyGrid.appendChild(box);
    });

    if (this.mortalidadeInput) {
      this.mortalidadeInput.value = bioReg.mortalidadeFase ?? '';
    }
    if (this.dataBiometriaInput) {
      this.dataBiometriaInput.value = bioReg.dataBiometria || semInfo.fim || '';
    }
    if (this.pesoMedioInput) {
      this.pesoMedioInput.value = bioReg.pesoMedioRealG ?? '';
    }

    if (this.semanaResumoBar) {
      this.semanaResumoBar.innerHTML = '';
      this.semanaResumoBar.append(
        Dom.criar(
          'span',
          `Real semana: ${Formatador.numero(semInfo.consumoRealKg, 2)} kg (${Formatador.moeda(semInfo.custoRealSemana)})`
        ),
        Dom.criar(
          'strong',
          `% Realizado: ${Formatador.percentual(semInfo.pctRealizadoSemana)} · FCA Real: ${
            semInfo.fcaRealSemana > 0 ? Formatador.numero(semInfo.fcaRealSemana, 2) : '—'
          }`
        )
      );
    }
  }

  _atualizarBadgeDesvio(semInfo) {
    if (!this.desvioBadge) return;
    const mapa = {
      'sem-dados': { txt: 'Sem apontamento', cls: 'plan-item-pill plan-item-pill--example' },
      normal: { txt: 'Dentro da meta', cls: 'plan-item-pill' },
      subalimentacao: { txt: 'Alerta: Subalimentação', cls: 'plan-item-pill pill-warn' },
      superalimentacao: { txt: 'Alerta: Superalimentação', cls: 'plan-item-pill pill-danger' },
    };
    const cfg = mapa[semInfo.alertaDesvio] || mapa['sem-dados'];
    this.desvioBadge.textContent = cfg.txt;
    this.desvioBadge.className = cfg.cls;
  }

  _persistirSemanaAtual() {
    if (!this._estadoAtual) return;
    const { lote, resultado } = this._estadoAtual;

    const mortalidadeNova = Math.max(0, Number.parseInt(this.mortalidadeInput?.value || '0', 10) || 0);
    const outrasMort = (lote?.campo?.biometrias || [])
      .filter((b) => Number(b.semana) !== this._semanaAtiva)
      .reduce((acc, b) => acc + Math.max(0, Number(b.mortalidadeFase) || 0), 0);

    const validacao = validarBaixaEstoqueVivo({
      qtdInicial: lote?.qtdPeixes || 0,
      mortalidadeAcumulada: outrasMort,
      vendasAcumuladas: resultado.resumoCampo.vendasTotal,
      novaMortalidade: mortalidadeNova,
    });

    if (!validacao.valido) {
      showToast(validacao.mensagem, 'error');
      return;
    }

    const tratoPayload = {
      semana: this._semanaAtiva,
      viveiroId: this._viveiroAtivo,
    };
    this.dailyGrid?.querySelectorAll('input[data-dia-key]').forEach((inp) => {
      const val = Number.parseFloat(inp.value);
      tratoPayload[inp.dataset.diaKey] = Number.isFinite(val) && val >= 0 ? val : 0;
    });

    const pesoVal = this.pesoMedioInput?.value?.trim();
    const bioPayload = {
      semana: this._semanaAtiva,
      mortalidadeFase: mortalidadeNova,
      dataBiometria: this.dataBiometriaInput?.value || '',
      pesoMedioRealG: pesoVal !== '' && Number.isFinite(Number(pesoVal)) ? Number(pesoVal) : null,
    };

    this._onSave?.({
      tratoPayload,
      bioPayload,
      qtdPeixesAtual: validacao.saldoResultante,
    });
  }

  _renderizarTabelaConfronto(semanas) {
    if (!this.tabelaConfronto) return;
    Dom.limpar(this.tabelaConfronto);

    const comDados = semanas.filter(
      (s) => s.consumoRealKg > 0 || s.mortalidadeFase > 0 || s.pesoMedioRealG !== null
    );
    if (comDados.length === 0) {
      this.tabelaConfronto.appendChild(
        Dom.criar('p', 'Nenhum apontamento real lançado ainda. Selecione a semana acima e salve o trato diário ou biometria.', 'empty-state')
      );
      return;
    }

    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Sem.</th>
          <th>Fase</th>
          <th class="num">Proj. (kg)</th>
          <th class="num">Real (kg)</th>
          <th class="num">% Real.</th>
          <th class="num">Mort.</th>
          <th class="num">PM Real (g)</th>
          <th class="num">FCA Proj.</th>
          <th class="num">FCA Real</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    comDados.forEach((s) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${s.semana}</td>
        <td>${s.nomePeriodo}</td>
        <td class="num">${Formatador.numero(s.consumoProjetadoKg, 1)}</td>
        <td class="num">${Formatador.numero(s.consumoRealKg, 1)}</td>
        <td class="num">${Formatador.percentual(s.pctRealizadoSemana)}</td>
        <td class="num">${Formatador.inteiro(s.mortalidadeFase)}</td>
        <td class="num">${s.pesoMedioRealG !== null ? Formatador.numero(s.pesoMedioRealG, 1) : '—'}</td>
        <td class="num">${Formatador.numero(s.fcaProjetadaAcum, 2)}</td>
        <td class="num">${s.fcaRealAcumulada > 0 ? Formatador.numero(s.fcaRealAcumulada, 2) : '—'}</td>
      `;
      tbody.appendChild(tr);
    });

    wrap.appendChild(table);
    this.tabelaConfronto.appendChild(wrap);
  }
}
