import { Dom, Formatador } from './dom.js';

/**
 * View de relatório zootécnico: KPIs executivos, gráficos SVG e tabelas por fase.
 */
export class RelatorioRenderer {
  constructor() {
    this.kpiContainer = Dom.porId('report-kpi-grid');
    this.costChartContainer = Dom.porId('report-cost-chart');
    this.weeklyChartContainer = Dom.porId('report-weekly-chart');
    this.tablesContainer = Dom.porId('report-tables-container');
    this.reportSubtitle = Dom.porId('report-project-subtitle');
  }

  exibir(dadosEntrada, periodosCompletos, resumo) {
    this.reportSubtitle.textContent = `${dadosEntrada.nomeProjeto} · ${Formatador.inteiro(dadosEntrada.qtdPeixes)} peixes · ${resumo.totalSemanas} semanas (${resumo.totalDias} dias)`;

    this.renderizarKpis(resumo);
    this.renderizarGraficoCustos(resumo.custosPorPeriodo);
    this.renderizarGraficoSemanal(resumo.serieSemanal);
    this.renderizarTabelas(periodosCompletos);
  }

  renderizarKpis(resumo) {
    Dom.limpar(this.kpiContainer);

    const kpis = [
      {
        label: 'Custo Total Projetado',
        value: Formatador.moeda(resumo.custoTotalReais),
        sub: `${Formatador.moeda(resumo.custoPorKgPeixe)} por kg de biomassa`,
      },
      {
        label: 'Consumo Total de Ração',
        value: `${Formatador.numero(resumo.consumoTotalKg, 1)} kg`,
        sub: `${resumo.totalSemanas} semanas · ${resumo.totalDias} dias`,
      },
      {
        label: 'Ganho de Biomassa',
        value: `${Formatador.numero(resumo.biomassaTotalKg, 1)} kg`,
        sub: `Peso final projetado: ${Formatador.numero(resumo.pesoFinalGramas, 0)} g`,
      },
      {
        label: 'Conversão Alimentar Global',
        value: Formatador.numero(resumo.conversaoGlobal, 2),
        sub: 'kg de ração / kg de ganho',
      },
    ];

    kpis.forEach((item) => {
      const card = Dom.criar('article', '', 'kpi-card');
      card.append(
        Dom.criar('span', item.label, 'kpi-label'),
        Dom.criar('strong', item.value, 'kpi-value'),
        Dom.criar('span', item.sub, 'kpi-sub')
      );
      this.kpiContainer.appendChild(card);
    });
  }

  renderizarGraficoCustos(custosPorPeriodo) {
    Dom.limpar(this.costChartContainer);

    if (!custosPorPeriodo.length) {
      this.costChartContainer.appendChild(
        Dom.criar('p', 'Adicione fases no Planejamento para visualizar a distribuição de custos.', 'empty-state')
      );
      return;
    }

    const bars = Dom.criar('div', '', 'chart-bars');
    custosPorPeriodo.forEach((p, idx) => {
      const item = Dom.criar('div', '', 'chart-bar-item');
      const meta = Dom.criar('div', '', 'chart-bar-meta');
      meta.append(
        Dom.criar('span', `${p.nome} (${p.semanas} sem.)`, 'chart-bar-name'),
        Dom.criar('span', `${Formatador.moeda(p.custo)} · ${Formatador.percentual(p.percentual)}`, 'chart-bar-val')
      );

      const track = Dom.criar('div', '', 'chart-bar-track');
      const fill = Dom.criar('div', '', 'chart-bar-fill');
      fill.style.width = `${Math.max(2, Math.min(100, p.percentual))}%`;
      fill.style.backgroundColor = `var(--chart-c${(idx % 4) + 1})`;
      track.appendChild(fill);

      item.append(meta, track);
      bars.appendChild(item);
    });

    this.costChartContainer.appendChild(bars);
  }

  renderizarGraficoSemanal(serieSemanal) {
    Dom.limpar(this.weeklyChartContainer);

    if (!serieSemanal.length) {
      this.weeklyChartContainer.appendChild(
        Dom.criar('p', 'Sem semanas cadastradas para exibir a evolução.', 'empty-state')
      );
      return;
    }

    const maxVal = Math.max(
      1,
      ...serieSemanal.flatMap((s) => [s.consumoKg, s.biomassaKg])
    );
    const barGroupW = 54;
    const padLeft = 18;
    const svgW = Math.max(420, padLeft * 2 + serieSemanal.length * barGroupW);
    const svgH = 210;
    const plotH = 152;
    const baseY = 175;

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'week-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Evolução semanal de consumo de ração e ganho de biomassa');

    serieSemanal.forEach((s, i) => {
      const x = padLeft + i * barGroupW;
      const hConsumo = Math.max(3, (s.consumoKg / maxVal) * plotH);
      const hBiomassa = Math.max(3, (s.biomassaKg / maxVal) * plotH);

      const rectC = document.createElementNS(ns, 'rect');
      rectC.setAttribute('x', String(x + 4));
      rectC.setAttribute('y', String(baseY - hConsumo));
      rectC.setAttribute('width', '16');
      rectC.setAttribute('height', String(hConsumo));
      rectC.setAttribute('rx', '4');
      rectC.setAttribute('fill', 'var(--chart-c1)');
      const titleC = document.createElementNS(ns, 'title');
      titleC.textContent = `Semana ${s.semana} — Consumo: ${Formatador.numero(s.consumoKg, 1)} kg`;
      rectC.appendChild(titleC);

      const rectB = document.createElementNS(ns, 'rect');
      rectB.setAttribute('x', String(x + 23));
      rectB.setAttribute('y', String(baseY - hBiomassa));
      rectB.setAttribute('width', '16');
      rectB.setAttribute('height', String(hBiomassa));
      rectB.setAttribute('rx', '4');
      rectB.setAttribute('fill', 'var(--chart-c2)');
      const titleB = document.createElementNS(ns, 'title');
      titleB.textContent = `Semana ${s.semana} — Biomassa: ${Formatador.numero(s.biomassaKg, 1)} kg`;
      rectB.appendChild(titleB);

      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', String(x + 21));
      label.setAttribute('y', String(baseY + 18));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '11');
      label.setAttribute('fill', 'var(--on-surface-variant)');
      label.textContent = `S${s.semana}`;

      svg.append(rectC, rectB, label);
    });

    const scrollWrap = Dom.criar('div', '', 'week-chart-scroll');
    scrollWrap.appendChild(svg);
    this.weeklyChartContainer.appendChild(scrollWrap);
  }

  renderizarTabelas(periodosCompletos) {
    Dom.limpar(this.tablesContainer);

    if (!periodosCompletos.length) {
      this.tablesContainer.appendChild(
        Dom.criar('p', 'Nenhuma fase cadastrada. Adicione fases na aba Planejamento.', 'empty-state')
      );
      return;
    }

    periodosCompletos.forEach((periodo, idx) => {
      const card = Dom.criar('section', '', `md-card${idx > 0 ? ' page-break' : ''}`);
      const head = Dom.criar('div', '', 'card-header');
      const titleGroup = Dom.criar('div', '', 'card-title-group');
      titleGroup.appendChild(Dom.criar('h3', periodo.nomePeríodo, 'card-title'));

      const custoFase = periodo.fases[0]?.custo.custoTotalDoPeriodo ?? 0;
      const pctFase = periodo.fases[0]?.custo.percentualDoPrograma ?? 0;
      const badge = Dom.criar(
        'span',
        `${Formatador.moeda(custoFase)} (${Formatador.percentual(pctFase)})`,
        'period-badge'
      );

      head.append(titleGroup, badge);
      card.append(head, this.criarTabelaDoPeriodo(periodo));
      this.tablesContainer.appendChild(card);
    });
  }

  criarTabelaDoPeriodo(periodo) {
    const wrap = Dom.criar('div', '', 'table-wrap');
    const tabela = Dom.criar('table', '', 'data-table');
    const cabecalho = tabela.createTHead();
    const linhaCabecalho = cabecalho.insertRow();

    this.obterCabecalhos().forEach((titulo) => {
      const th = document.createElement('th');
      th.textContent = titulo;
      linhaCabecalho.appendChild(th);
    });

    const corpo = tabela.createTBody();
    periodo.fases.forEach((fase) => {
      const linha = corpo.insertRow();
      this.obterValoresDaFase(fase).forEach((valor) => {
        linha.insertCell().textContent = valor;
      });
    });

    wrap.appendChild(tabela);
    return wrap;
  }

  obterCabecalhos() {
    return [
      'Sem.',
      'Peso De',
      'Peso Até',
      'Ração',
      'Ração/Dia',
      'Por Trato',
      'Ganho (g)',
      'Biomassa (kg)',
      'Biom. Acum.',
      'Consumo (kg)',
      'Cons. Acum.',
      'CA Sem.',
      'CA Acum.',
      'Custo Sem.',
    ];
  }

  obterValoresDaFase(fase) {
    return [
      String(fase.semanaDeCriacao),
      `${Formatador.numero(fase.peso.de, 1)} g`,
      `${Formatador.numero(fase.peso.ate, 1)} g`,
      fase.produtoRacao.granulometria || fase.produtoRacao.descrição || '—',
      `${Formatador.inteiro(fase.raçãoDiariaQtdPeixes)} g`,
      `${Formatador.inteiro(fase.raçãoDiariaPorTrato)} g`,
      `${Formatador.numero(fase.ganhoDePesoMédioDoPeixe.projetadoSemanaGramas, 1)} g`,
      `${Formatador.numero(fase.ganhoBiomassa.projetadaSemanaKg, 1)} kg`,
      `${Formatador.numero(fase.ganhoBiomassa.acumuladaSemanaKg, 1)} kg`,
      `${Formatador.numero(fase.consumoDeRação.semanalProjetado, 1)} kg`,
      `${Formatador.numero(fase.consumoDeRação.semanalProjetadoAcumulado, 1)} kg`,
      Formatador.numero(fase.conversaoAlimentar.projetada, 2),
      Formatador.numero(fase.conversaoAlimentar.acumuladaProjetada, 2),
      Formatador.moeda(fase.custo.custoProjetadoDaRação),
    ];
  }
}
