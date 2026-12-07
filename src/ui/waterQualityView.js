import {
  PARAMETROS_AGUA,
  classificarParametroAgua,
  gerarCsvQualidadeAgua,
  resumirSaudeHidrica,
} from '../domain/waterQuality.js';
import { Dom, Formatador, showToast } from './dom.js';

/**
 * View do Módulo M06 — Monitoramento de Qualidade da Água Multi-Tanque (TE 01..N).
 */
export class QualidadeAguaView {
  constructor() {
    this.kpiContainer = document.getElementById('water-kpi-grid');
    this.viveirosHealthGrid = document.getElementById('water-viveiros-health');
    this.viveiroSelect = document.getElementById('water-viveiro-select');
    this.dataInput = document.getElementById('water-data');
    this.periodoSelect = document.getElementById('water-periodo');
    this.parametroSelect = document.getElementById('water-parametro-select');
    this.parametroRefHint = document.getElementById('water-param-ref-hint');
    this.valorInput = document.getElementById('water-valor');
    this.btnAdicionar = document.getElementById('btn-add-water');
    this.btnExportCsv = document.getElementById('btn-export-water-csv');
    this.tabelaContainer = document.getElementById('water-tabela-container');

    this._onAdd = null;
    this._onRemove = null;
    this._contexto = null;
  }

  aoInteragir({ onAdd, onRemove }) {
    this._onAdd = onAdd;
    this._onRemove = onRemove;

    if (this.parametroSelect && this.parametroSelect.options.length === 0) {
      PARAMETROS_AGUA.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.unidade ? `${p.nome} (${p.unidade})` : p.nome;
        this.parametroSelect.appendChild(opt);
      });
    }

    this.parametroSelect?.addEventListener('change', () => this._atualizarHintReferencia());
    this.btnAdicionar?.addEventListener('click', () => this._tentarAdicionar());
    this.btnExportCsv?.addEventListener('click', () => this._exportarCsv());
  }

  _atualizarHintReferencia() {
    if (!this.parametroRefHint || !this.parametroSelect) return;
    const p = PARAMETROS_AGUA.find((item) => item.id === this.parametroSelect.value);
    this.parametroRefHint.textContent = p
      ? `${p.frequencia} · Referência: ${p.referencia}`
      : 'Selecione um parâmetro';
  }

  exibir({ medicoes = [], viveiros = [] }) {
    if (!this.kpiContainer) return;
    this._contexto = { medicoes, viveiros };

    if (this.dataInput && !this.dataInput.value) {
      this.dataInput.value = new Date().toISOString().slice(0, 10);
    }

    if (this.viveiroSelect) {
      const selAtual = this.viveiroSelect.value;
      this.viveiroSelect.innerHTML = '';
      viveiros.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.codigo;
        if (v.id === selAtual) opt.selected = true;
        this.viveiroSelect.appendChild(opt);
      });
    }

    this._atualizarHintReferencia();

    const resumo = resumirSaudeHidrica(medicoes, viveiros);
    this._renderizarKpis(resumo);
    this._renderizarSaudeViveiros(resumo.porViveiro);
    this._renderizarTabela(medicoes, viveiros);
  }

  _renderizarKpis(resumo) {
    Dom.limpar(this.kpiContainer);
    const cards = [
      {
        label: 'Total de Leituras',
        value: Formatador.inteiro(resumo.totalMedicoes),
        sub: `${resumo.porViveiro.length} viveiros monitorados`,
      },
      {
        label: 'Alertas Críticos',
        value: Formatador.inteiro(resumo.totalCriticos),
        sub: 'Ação corretiva imediata recomendada',
      },
      {
        label: 'Alertas de Atenção',
        value: Formatador.inteiro(resumo.totalAtencao),
        sub: 'Fora da faixa ideal, dentro do tolerável',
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

  _renderizarSaudeViveiros(porViveiro) {
    if (!this.viveirosHealthGrid) return;
    Dom.limpar(this.viveirosHealthGrid);

    const rotulos = {
      ideal: '✓ Ideal',
      atencao: '! Atenção',
      critico: '⚠ Crítico',
      'sem-dados': '— Sem dados',
    };

    porViveiro.forEach((v) => {
      const box = Dom.criar('div', '', 'roi-box');
      const badge = Dom.criar(
        'span',
        rotulos[v.statusGeral] || '—',
        `water-badge water-badge--${v.statusGeral}`
      );
      box.append(
        Dom.criar('span', v.codigo, 'roi-label'),
        badge,
        Dom.criar(
          'span',
          `${v.totalMedicoes} leituras · ${v.criticoCount} críticas · ${v.atencaoCount} atenção`,
          'roi-sub'
        )
      );
      this.viveirosHealthGrid.appendChild(box);
    });
  }

  _tentarAdicionar() {
    const viveiroId = this.viveiroSelect?.value || 'viv_te01';
    const data = this.dataInput?.value || new Date().toISOString().slice(0, 10);
    const periodo = this.periodoSelect?.value || 'inicio';
    const parametro = this.parametroSelect?.value || 'ph';
    const valor = Number.parseFloat(this.valorInput?.value || '');

    if (!Number.isFinite(valor)) {
      showToast('Informe um valor numérico válido para a medição.', 'error');
      return;
    }

    const cls = classificarParametroAgua(parametro, valor);
    const medicao = {
      id: `agua_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      viveiroId,
      data,
      periodo,
      parametro,
      valor,
      severidade: cls.severidade,
    };

    if (this.valorInput) this.valorInput.value = '';
    this._onAdd?.(medicao, cls);
  }

  _exportarCsv() {
    if (!this._contexto) return;
    const csv = gerarCsvQualidadeAgua(this._contexto.medicoes, this._contexto.viveiros);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monitoramento_qualidade_agua.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Planilha CSV de Qualidade da Água exportada.', 'success');
  }

  _renderizarTabela(medicoes, viveiros) {
    if (!this.tabelaContainer) return;
    Dom.limpar(this.tabelaContainer);

    if (!medicoes.length) {
      this.tabelaContainer.appendChild(
        Dom.criar('p', 'Nenhuma leitura de qualidade da água registrada ainda.', 'empty-state')
      );
      return;
    }

    const vivMap = new Map(viveiros.map((v) => [v.id, v.codigo]));
    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Data</th>
          <th>Período</th>
          <th>Viveiro</th>
          <th>Parâmetro</th>
          <th class="num">Valor</th>
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');

    [...medicoes].reverse().forEach((m) => {
      const cls = classificarParametroAgua(m.parametro, m.valor);
      const tr = document.createElement('tr');
      const unid = cls.parametro?.unidade ? ` ${cls.parametro.unidade}` : '';
      const periodoLabel = m.periodo === 'fim' ? 'Fim do dia' : 'Início do dia';
      tr.innerHTML = `
        <td>${m.data || '—'}</td>
        <td>${periodoLabel}</td>
        <td>${vivMap.get(m.viveiroId) || m.viveiroId}</td>
        <td>${cls.parametro?.nome || m.parametro}</td>
        <td class="num"><strong>${Formatador.numero(m.valor, 2)}${unid}</strong></td>
        <td><span class="water-badge water-badge--${cls.severidade}">${cls.icone} ${cls.rotulo}</span></td>
        <td class="num"></td>
      `;
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-danger-ghost btn-sm';
      btnDel.textContent = 'Remover';
      btnDel.addEventListener('click', () => this._onRemove?.(m.id));
      tr.lastElementChild.appendChild(btnDel);
      tbody.appendChild(tr);
    });

    wrap.appendChild(table);
    this.tabelaContainer.appendChild(wrap);
  }
}
