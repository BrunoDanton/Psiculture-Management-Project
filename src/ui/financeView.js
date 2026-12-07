import {
  CENTROS_DE_CUSTO,
  calcularCronogramaMensalRacao,
  calcularDreLote,
  gerarLancamentosRecorrentes,
} from '../domain/batchFinance.js';
import { calcularMatrizDesembolso } from '../domain/cashFlow.js';
import { resumirVendas } from '../domain/sales.js';
import { Dom, Formatador, showToast } from './dom.js';

/**
 * View do Módulo M03 — Cronograma Mensal de Ração & DRE do Lote (9 Centros de Custo).
 */
export class FinanceiroView {
  constructor() {
    this.kpiContainer = document.getElementById('finance-kpi-grid');
    this.cronogramaContainer = document.getElementById('finance-cronograma-racao');
    this.dreContainer = document.getElementById('finance-dre-table');
    this.lancamentosContainer = document.getElementById('finance-lancamentos-list');

    this.categoriaSelect = document.getElementById('custo-categoria');
    this.tipoSelect = document.getElementById('custo-tipo');
    this.descricaoInput = document.getElementById('custo-descricao');
    this.mesInput = document.getElementById('custo-mes');
    this.mesFimInput = document.getElementById('custo-mes-fim');
    this.valorInput = document.getElementById('custo-valor');
    this.btnAdicionarCusto = document.getElementById('btn-add-custo');

    this.taxaJurosInput = document.getElementById('cashflow-taxa-juros');
    this.repassePctInput = document.getElementById('cashflow-repasse-pct');
    this.btnSalvarDesembolso = document.getElementById('btn-save-cashflow');
    this.cashflowResumoGrid = document.getElementById('cashflow-roi-grid');
    this.cashflowTableContainer = document.getElementById('cashflow-matrix-table');

    this._onAddCustos = null;
    this._onRemoveCusto = null;
    this._onSaveDesembolso = null;
    this._ultimoContexto = null;
  }

  aoInteragir({ onAddCustos, onRemoveCusto, onSaveDesembolso }) {
    this._onAddCustos = onAddCustos;
    this._onRemoveCusto = onRemoveCusto;
    this._onSaveDesembolso = onSaveDesembolso;

    const reSimular = () => {
      if (this._ultimoContexto) {
        this._renderizarDesembolso(
          this._ultimoContexto.cronograma,
          this._ultimoContexto.lote,
          this._ultimoContexto.dre
        );
      }
    };
    this.taxaJurosInput?.addEventListener('input', reSimular);
    this.repassePctInput?.addEventListener('input', reSimular);
    this.btnSalvarDesembolso?.addEventListener('click', () => {
      const taxaJurosMensal = Math.max(0, (Number.parseFloat(this.taxaJurosInput?.value || '0') || 0) / 100);
      const percentualRepasse = Math.max(0, (Number.parseFloat(this.repassePctInput?.value || '0') || 0) / 100);
      this._onSaveDesembolso?.({ taxaJurosMensal, percentualRepasse });
    });

    if (this.categoriaSelect && this.categoriaSelect.options.length === 0) {
      CENTROS_DE_CUSTO.filter((c) => !c.automatico).forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label;
        this.categoriaSelect.appendChild(opt);
      });
    }

    this.btnAdicionarCusto?.addEventListener('click', () => this._adicionarLancamento());
  }

  _adicionarLancamento() {
    const categoria = this.categoriaSelect?.value || 'maoDeObra';
    const tipo = this.tipoSelect?.value || 'projetado';
    const descricao = this.descricaoInput?.value.trim() || 'Lançamento operacional';
    const mesInicio = Math.max(1, Number.parseInt(this.mesInput?.value || '1', 10) || 1);
    const mesFimRaw = Number.parseInt(this.mesFimInput?.value || '', 10);
    const mesFim = Number.isFinite(mesFimRaw) && mesFimRaw >= mesInicio ? mesFimRaw : mesInicio;
    const valorUnitario = Number.parseFloat(this.valorInput?.value || '0');

    if (!Number.isFinite(valorUnitario) || valorUnitario <= 0) {
      showToast('Informe um valor (R$) maior que zero.', 'error');
      return;
    }

    const novos = gerarLancamentosRecorrentes({
      categoria,
      tipo,
      descricao,
      unidade: 'vb',
      quantidade: 1,
      valorUnitario,
      mesInicio,
      mesFim,
    });

    if (this.descricaoInput) this.descricaoInput.value = '';
    if (this.valorInput) this.valorInput.value = '';
    if (this.mesFimInput) this.mesFimInput.value = '';

    this._onAddCustos?.(novos);
  }

  exibir({ lote, semanasCampo = [] }) {
    if (!this.kpiContainer) return;

    const cronograma = calcularCronogramaMensalRacao({
      semanasCampo,
      diasPorSemana: lote?.diasPorFase || 7,
    });
    const resumoVendas = resumirVendas(lote?.vendas || []);
    const dre = calcularDreLote({
      cronogramaRacao: cronograma,
      custosManuais: lote?.custos || [],
      resumoVendas,
      qtdPeixesInicial: lote?.qtdPeixes || 0,
      pesoMedioDespescaKg: 0.85,
      precoVendaProjetadoKg: lote?.precoVendaKg || 0,
    });

    if (this.taxaJurosInput && document.activeElement !== this.taxaJurosInput) {
      this.taxaJurosInput.value = String(((lote?.desembolso?.taxaJurosMensal ?? 0.02) * 100).toFixed(2));
    }
    if (this.repassePctInput && document.activeElement !== this.repassePctInput) {
      this.repassePctInput.value = String(((lote?.desembolso?.percentualRepasse ?? 0.05) * 100).toFixed(2));
    }

    this._ultimoContexto = { cronograma, lote, dre };

    this._renderizarKpis(dre, resumoVendas);
    this._renderizarCronograma(cronograma);
    this._renderizarDre(dre);
    this._renderizarDesembolso(cronograma, lote, dre);
    this._renderizarLancamentos(lote?.custos || []);
  }

  _renderizarDesembolso(cronograma, lote, dre) {
    if (!this.cashflowResumoGrid || !this.cashflowTableContainer) return;

    const taxaJurosMensal = Math.max(
      0,
      (Number.parseFloat(this.taxaJurosInput?.value || '2') || 0) / 100
    );
    const percentualRepasse = Math.max(
      0,
      (Number.parseFloat(this.repassePctInput?.value || '5') || 0) / 100
    );

    const matriz = calcularMatrizDesembolso({
      cronogramaRacao: cronograma,
      custosManuais: lote?.custos || [],
      taxaJurosMensal,
      percentualRepasse,
      dre,
    });

    const p = matriz.projetado;
    Dom.limpar(this.cashflowResumoGrid);
    const itens = [
      {
        label: 'Aporte Acumulado c/ Juros',
        val: Formatador.moeda(p.aporteFinalComJuros),
        sub: `Desembolso: ${Formatador.moeda(p.totalDesembolso)} + Juros: ${Formatador.moeda(p.totalJuros)}`,
      },
      {
        label: 'Crédito pelo Repasse (%)',
        val: Formatador.moeda(p.creditoResultadoProducao),
        sub: `${Formatador.percentual(p.percentualRepasse * 100)} sobre resultado de ${Formatador.moeda(dre.resultadoProjetado)}`,
      },
      {
        label: 'Crédito Total do Investidor',
        val: Formatador.moeda(p.creditoTotalNegocio),
        sub: 'Aporte com juros + repasse da produção',
      },
      {
        label: 'ROI Bruto vs. ROI c/ Juros',
        val: `${Formatador.percentual(p.roiBrutoPct)} · ${Formatador.percentual(p.roiComJurosPct)}`,
        sub: `Taxa simulada: ${Formatador.percentual(p.taxaJurosMensal * 100)} a.m.`,
      },
    ];

    itens.forEach((it) => {
      const box = Dom.criar('div', '', 'roi-box');
      box.append(
        Dom.criar('span', it.label, 'roi-label'),
        Dom.criar('strong', it.val, 'roi-val'),
        Dom.criar('span', it.sub, 'roi-sub')
      );
      this.cashflowResumoGrid.appendChild(box);
    });

    Dom.limpar(this.cashflowTableContainer);
    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Mês</th>
          <th class="num">Desembolso Proj.</th>
          <th class="num">Juros Proj.</th>
          <th class="num">Aporte c/ Juros (Proj.)</th>
          <th class="num">Desembolso Real</th>
          <th class="num">Desvio</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    matriz.comparativoMensal.forEach((m) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Mês ${String(m.mes).padStart(2, '0')}</td>
        <td class="num">${Formatador.moeda(m.desembolsoProjetado)}</td>
        <td class="num">${Formatador.moeda(m.jurosProjetado)}</td>
        <td class="num"><strong>${Formatador.moeda(m.aporteComJurosProjetado)}</strong></td>
        <td class="num">${Formatador.moeda(m.desembolsoReal)}</td>
        <td class="num">${Formatador.moeda(m.desvio)}</td>
      `;
      tbody.appendChild(tr);
    });
    wrap.appendChild(table);
    this.cashflowTableContainer.appendChild(wrap);
  }

  _renderizarKpis(dre, resumoVendas) {
    Dom.limpar(this.kpiContainer);
    const cards = [
      {
        label: 'Custo Total Projetado (DRE)',
        value: Formatador.moeda(dre.totalGeralProjetado),
        sub: `${Formatador.moeda(dre.unitariosProjetado.custoPorKg)}/kg · ${Formatador.moeda(dre.unitariosProjetado.custoPorPeixe)}/peixe`,
      },
      {
        label: 'Custo Real Acumulado',
        value: Formatador.moeda(dre.totalGeralReal),
        sub:
          dre.unitariosReal.custoPorKg > 0
            ? `${Formatador.moeda(dre.unitariosReal.custoPorKg)}/kg vendido`
            : 'Sem vendas lançadas',
      },
      {
        label: 'Faturamento (Proj. vs. Real)',
        value: Formatador.moeda(resumoVendas.faturamentoTotal),
        sub: `Projetado: ${Formatador.moeda(dre.faturamentoProjetado)}`,
      },
      {
        label: 'Resultado Projetado do Lote',
        value: Formatador.moeda(dre.resultadoProjetado),
        sub: `${Formatador.moeda(dre.unitariosProjetado.resultadoPorKg)}/kg · ${Formatador.moeda(dre.unitariosProjetado.resultadoPorPeixe)}/peixe`,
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

  _renderizarCronograma(cronograma) {
    if (!this.cronogramaContainer) return;
    Dom.limpar(this.cronogramaContainer);

    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Competência</th>
          <th class="num">Ração Proj. (kg)</th>
          <th class="num">Custo Proj. (R$)</th>
          <th class="num">Ração Real (kg)</th>
          <th class="num">Custo Real (R$)</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    cronograma.totaisPorMes.forEach((m) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Mês ${String(m.mes).padStart(2, '0')}</td>
        <td class="num">${Formatador.numero(m.projKg, 2)}</td>
        <td class="num">${Formatador.moeda(m.projReais)}</td>
        <td class="num">${Formatador.numero(m.realKg, 2)}</td>
        <td class="num">${Formatador.moeda(m.realReais)}</td>
      `;
      tbody.appendChild(tr);
    });

    const trTot = document.createElement('tr');
    trTot.innerHTML = `
      <td><strong>Total Acumulado</strong></td>
      <td class="num"><strong>${Formatador.numero(cronograma.totalProjetadoKg, 2)}</strong></td>
      <td class="num"><strong>${Formatador.moeda(cronograma.totalProjetadoReais)}</strong></td>
      <td class="num"><strong>${Formatador.numero(cronograma.totalRealKg, 2)}</strong></td>
      <td class="num"><strong>${Formatador.moeda(cronograma.totalRealReais)}</strong></td>
    `;
    tbody.appendChild(trTot);

    wrap.appendChild(table);
    this.cronogramaContainer.appendChild(wrap);
  }

  _renderizarDre(dre) {
    if (!this.dreContainer) return;
    Dom.limpar(this.dreContainer);

    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Centro de Custo</th>
          <th class="num">Projetado (R$)</th>
          <th class="num">%</th>
          <th class="num">Real (R$)</th>
          <th class="num">Desvio (R$)</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    dre.centros.forEach((c) => {
      const desvio = c.real - c.projetado;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${c.label}${c.automatico ? ' <em>(automático)</em>' : ''}</td>
        <td class="num">${Formatador.moeda(c.projetado)}</td>
        <td class="num">${Formatador.percentual(c.pctProjetado)}</td>
        <td class="num">${Formatador.moeda(c.real)}</td>
        <td class="num">${Formatador.moeda(desvio)}</td>
      `;
      tbody.appendChild(tr);
    });

    const trTot = document.createElement('tr');
    trTot.innerHTML = `
      <td><strong>Total Geral</strong></td>
      <td class="num"><strong>${Formatador.moeda(dre.totalGeralProjetado)}</strong></td>
      <td class="num"><strong>100,0%</strong></td>
      <td class="num"><strong>${Formatador.moeda(dre.totalGeralReal)}</strong></td>
      <td class="num"><strong>${Formatador.moeda(dre.totalGeralReal - dre.totalGeralProjetado)}</strong></td>
    `;
    tbody.appendChild(trTot);

    wrap.appendChild(table);
    this.dreContainer.appendChild(wrap);
  }

  _renderizarLancamentos(custos) {
    if (!this.lancamentosContainer) return;
    Dom.limpar(this.lancamentosContainer);

    if (!custos.length) {
      this.lancamentosContainer.appendChild(
        Dom.criar('p', 'Nenhum lançamento manual de custo cadastrado ainda.', 'empty-state')
      );
      return;
    }

    const catMap = new Map(CENTROS_DE_CUSTO.map((c) => [c.id, c.label]));
    const list = Dom.criar('div', '', 'bags-list');
    custos.forEach((c) => {
      const row = Dom.criar('div', '', 'bag-row');
      const left = Dom.criar('div', '', 'bag-row-left');
      left.append(
        Dom.criar('strong', `${catMap.get(c.categoria) || c.categoria} — ${c.descricao}`, 'bag-row-title'),
        Dom.criar('span', `Mês ${String(c.mesCompetencia).padStart(2, '0')} · ${c.tipo === 'real' ? 'Real' : 'Projetado'}`, 'bag-row-sub')
      );
      const right = Dom.criar('div', '', 'bag-row-right');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-danger-ghost btn-sm';
      btn.textContent = 'Excluir';
      btn.addEventListener('click', () => this._onRemoveCusto?.(c.id));
      right.append(Dom.criar('span', Formatador.moeda(c.total), 'bag-row-cost'), btn);
      row.append(left, right);
      list.appendChild(row);
    });
    this.lancamentosContainer.appendChild(list);
  }
}
