import { resumirVendas, validarNovaVenda } from '../domain/sales.js';
import { Dom, Formatador, showToast } from './dom.js';

/**
 * View do Módulo M05 — Gestão de Vendas de Peixes e Despescas.
 */
export class VendasView {
  constructor() {
    this.dataInput = document.getElementById('venda-data');
    this.compradorInput = document.getElementById('venda-comprador');
    this.pesoInput = document.getElementById('venda-peso-kg');
    this.qtdInput = document.getElementById('venda-qtd-peixes');
    this.precoInput = document.getElementById('venda-preco-kg');
    this.btnAdicionar = document.getElementById('btn-add-venda');
    this.resumoBar = document.getElementById('vendas-resumo-bar');
    this.tabelaContainer = document.getElementById('vendas-tabela-container');

    this._onAdd = null;
    this._onRemove = null;
    this._contexto = null;
  }

  aoInteragir({ onAdd, onRemove }) {
    this._onAdd = onAdd;
    this._onRemove = onRemove;
    this.btnAdicionar?.addEventListener('click', () => this._tentarAdicionar());
  }

  exibir({ vendas = [], qtdInicial = 0, mortalidadeTotal = 0 }) {
    this._contexto = { vendas, qtdInicial, mortalidadeTotal };
    const resumo = resumirVendas(vendas);

    if (this.dataInput && !this.dataInput.value) {
      this.dataInput.value = new Date().toISOString().slice(0, 10);
    }

    if (this.resumoBar) {
      this.resumoBar.innerHTML = '';
      this.resumoBar.append(
        Dom.criar(
          'span',
          `${resumo.totalVendas} venda(s) · ${Formatador.inteiro(resumo.qtdPeixesVendidos)} peixes · ${Formatador.numero(resumo.pesoTotalKg, 1)} kg (PM: ${Formatador.numero(resumo.pesoMedioVendaKg, 2)} kg)`
        ),
        Dom.criar(
          'strong',
          `Faturamento: ${Formatador.moeda(resumo.faturamentoTotal)} (${Formatador.moeda(resumo.precoMedioPonderadoKg)}/kg)`
        )
      );
    }

    this._renderizarTabela(vendas);
  }

  _tentarAdicionar() {
    if (!this._contexto) return;
    const resumoAtual = resumirVendas(this._contexto.vendas);
    const data = this.dataInput?.value || new Date().toISOString().slice(0, 10);
    const comprador = this.compradorInput?.value.trim() || 'Comprador não informado';
    const pesoTotalKg = Number.parseFloat(this.pesoInput?.value || '0');
    const qtdPeixes = Number.parseInt(this.qtdInput?.value || '0', 10);
    const precoVendaKg = Number.parseFloat(this.precoInput?.value || '0');

    const validacao = validarNovaVenda({
      pesoTotalKg,
      qtdPeixes,
      precoVendaKg,
      qtdInicial: this._contexto.qtdInicial,
      mortalidadeTotal: this._contexto.mortalidadeTotal,
      vendasJaRealizadas: resumoAtual.qtdPeixesVendidos,
    });

    if (!validacao.valido) {
      showToast(validacao.mensagem, 'error');
      return;
    }

    const novaVenda = {
      id: `venda_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      data,
      comprador,
      pesoTotalKg,
      qtdPeixes,
      precoVendaKg,
      faturamento: validacao.faturamento,
    };

    if (this.compradorInput) this.compradorInput.value = '';
    if (this.pesoInput) this.pesoInput.value = '';
    if (this.qtdInput) this.qtdInput.value = '';

    this._onAdd?.(novaVenda, validacao.saldoResultante);
  }

  _renderizarTabela(vendas) {
    if (!this.tabelaContainer) return;
    Dom.limpar(this.tabelaContainer);

    if (!vendas.length) {
      this.tabelaContainer.appendChild(
        Dom.criar('p', 'Nenhuma despesca ou venda registrada neste lote.', 'empty-state')
      );
      return;
    }

    const wrap = Dom.criar('div', '', 'table-wrap');
    const table = document.createElement('table');
    table.className = 'data-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Data</th>
          <th>Comprador</th>
          <th class="num">Peso (kg)</th>
          <th class="num">Peixes</th>
          <th class="num">Preço (R$/kg)</th>
          <th class="num">Faturamento</th>
          <th></th>
        </tr>
      </thead>
      <tbody></tbody>
    `;

    const tbody = table.querySelector('tbody');
    vendas.forEach((v) => {
      const tr = document.createElement('tr');
      const fat = Number(v.faturamento) || (Number(v.pesoTotalKg) || 0) * (Number(v.precoVendaKg) || 0);
      tr.innerHTML = `
        <td>${v.data || '—'}</td>
        <td>${v.comprador || '—'}</td>
        <td class="num">${Formatador.numero(v.pesoTotalKg, 1)}</td>
        <td class="num">${Formatador.inteiro(v.qtdPeixes)}</td>
        <td class="num">${Formatador.moeda(v.precoVendaKg)}</td>
        <td class="num"><strong>${Formatador.moeda(fat)}</strong></td>
        <td class="num"></td>
      `;
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-danger-ghost btn-sm';
      btnDel.textContent = 'Remover';
      btnDel.addEventListener('click', () => this._onRemove?.(v.id));
      tr.lastElementChild.appendChild(btnDel);
      tbody.appendChild(tr);
    });

    wrap.appendChild(table);
    this.tabelaContainer.appendChild(wrap);
  }
}
