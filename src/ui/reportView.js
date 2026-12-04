import { Dom, Formatador } from './dom.js';

/**
 * View de relatório zootécnico: KPIs executivos, gráficos SVG e tabelas por fase.
 */
export class RelatorioRenderer {
  constructor() {
    this.kpiContainer = Dom.porId('report-kpi-grid');
    this.roiContainer = Dom.porId('report-roi-container');
    this.bagsContainer = Dom.porId('report-bags-container');
    this.costChartContainer = Dom.porId('report-cost-chart');
    this.weeklyChartContainer = Dom.porId('report-weekly-chart');
    this.tablesContainer = Dom.porId('report-tables-container');
    this.reportSubtitle = Dom.porId('report-project-subtitle');
  }

  exibir(dadosEntrada, periodosCompletos, resumo) {
    const mortTxt = dadosEntrada.mortalidadePct
      ? ` · ${Formatador.numero(dadosEntrada.mortalidadePct, 1)}% mort. (${Formatador.inteiro(resumo.peixesFinais)} vivos)`
      : '';
    this.reportSubtitle.textContent = `${dadosEntrada.nomeProjeto} · ${Formatador.inteiro(dadosEntrada.qtdPeixes)} peixes${mortTxt} · ${resumo.totalSemanas} sem. (${resumo.totalDias} dias)`;

    this.renderizarKpis(resumo);
    this.renderizarRoi(resumo);
    this.renderizarSacos(resumo);
    this.renderizarGraficoCustos(resumo.custosPorPeriodo);
    this.renderizarGraficoSemanal(resumo.serieSemanal);
    this.renderizarTabelas(periodosCompletos);
  }

  renderizarRoi(resumo) {
    Dom.limpar(this.roiContainer);
    const fin = resumo.financeiro;

    const grid = Dom.criar('div', '', 'roi-grid');
    const positivo = fin.lucroLiquido >= 0;

    const itens = [
      {
        label: 'Receita Bruta Estimada',
        val: Formatador.moeda(fin.receitaBruta),
        sub: `${Formatador.numero(resumo.biomassaFinalDespescaKg, 1)} kg × ${Formatador.moeda(fin.precoVendaKg)}/kg`,
      },
      {
        label: 'Custo Total de Produção',
        val: Formatador.moeda(fin.custoProducaoTotal),
        sub: `Ração ${Formatador.moeda(fin.custoRacaoTotal)} + Insumos ${Formatador.moeda(fin.custoAlevinos + fin.outrosCustos)}`,
      },
      {
        label: positivo ? 'Lucro Líquido Projetado' : 'Prejuízo Projetado',
        val: Formatador.moeda(fin.lucroLiquido),
        sub: `Margem ${Formatador.percentual(fin.margemLiquidaPct)} · ROI ${Formatador.percentual(fin.roiPct)}`,
        highlight: positivo ? 'roi-positive' : 'roi-negative',
      },
      {
        label: 'Ponto de Equilíbrio',
        val: `${Formatador.moeda(fin.pontoEquilibrioKg)}/kg`,
        sub: 'Preço mínimo por kg vivo p/ empatar',
      },
    ];

    itens.forEach((it) => {
      const box = Dom.criar('div', '', `roi-box${it.highlight ? ` ${it.highlight}` : ''}`);
      box.append(
        Dom.criar('span', it.label, 'roi-label'),
        Dom.criar('strong', it.val, 'roi-val'),
        Dom.criar('span', it.sub, 'roi-sub')
      );
      grid.appendChild(box);
    });

    this.roiContainer.appendChild(grid);
  }

  renderizarSacos(resumo) {
    Dom.limpar(this.bagsContainer);

    if (!resumo.previsaoSacos.length) {
      this.bagsContainer.appendChild(
        Dom.criar('p', 'Sem consumo projetado para calcular sacos.', 'empty-state')
      );
      return;
    }

    const totalBanner = Dom.criar('div', '', 'bags-total-bar');
    totalBanner.append(
      Dom.criar('span', `Total estimado (sacos de ${resumo.pesoSacoKg} kg)`),
      Dom.criar('strong', `${resumo.totalSacos} sacos · ${Formatador.numero(resumo.consumoTotalKg, 1)} kg`)
    );

    const list = Dom.criar('div', '', 'bags-list');
    resumo.previsaoSacos.forEach((s) => {
      const row = Dom.criar('div', '', 'bag-row');
      const left = Dom.criar('div', '', 'bag-row-left');
      left.append(
        Dom.criar('strong', s.descricao, 'bag-row-title'),
        Dom.criar('span', `Granulometria: ${s.granulometria} · ${Formatador.numero(s.consumoKg, 1)} kg`, 'bag-row-sub')
      );
      const right = Dom.criar('div', '', 'bag-row-right');
      right.append(
        Dom.criar('span', `${s.sacos} ${s.sacos === 1 ? 'saco' : 'sacos'}`, 'period-badge'),
        Dom.criar('span', Formatador.moeda(s.custoTotal), 'bag-row-cost')
      );
      row.append(left, right);
      list.appendChild(row);
    });

    this.bagsContainer.append(totalBanner, list);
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

  calcularTetoBonito(maxRaw) {
    if (!maxRaw || maxRaw <= 0) return 10;
    const magnitude = 10 ** Math.floor(Math.log10(maxRaw));
    const norm = maxRaw / magnitude;
    if (norm <= 1) return magnitude;
    if (norm <= 1.5) return 1.5 * magnitude;
    if (norm <= 2) return 2 * magnitude;
    if (norm <= 2.5) return 2.5 * magnitude;
    if (norm <= 5) return 5 * magnitude;
    return 10 * magnitude;
  }

  formatarTickLateral(valor, unidade) {
    if (valor >= 1000) {
      const k = valor / 1000;
      const txt = Number.isInteger(k) ? String(k) : Formatador.numero(k, 1);
      return `${txt}k${unidade ? ` ${unidade}` : ''}`;
    }
    const num = Number.isInteger(valor) ? Formatador.inteiro(valor) : Formatador.numero(valor, 1);
    return `${num}${unidade ? ` ${unidade}` : ''}`;
  }

  desenharEixoY(svg, { padLeft, svgW, baseY, plotH, maxVal, unidade = '', passos = 4 }) {
    const ns = 'http://www.w3.org/2000/svg';
    const axisX = padLeft - 6;

    const vLine = document.createElementNS(ns, 'line');
    vLine.setAttribute('x1', String(axisX));
    vLine.setAttribute('y1', String(baseY - plotH));
    vLine.setAttribute('x2', String(axisX));
    vLine.setAttribute('y2', String(baseY));
    vLine.setAttribute('stroke', 'var(--outline-variant)');
    vLine.setAttribute('stroke-width', '1');
    svg.appendChild(vLine);

    for (let step = 0; step <= passos; step += 1) {
      const frac = step / passos;
      const val = maxVal * frac;
      const y = baseY - frac * plotH;

      const grid = document.createElementNS(ns, 'line');
      grid.setAttribute('x1', String(axisX));
      grid.setAttribute('y1', String(y));
      grid.setAttribute('x2', String(svgW - 10));
      grid.setAttribute('y2', String(y));
      grid.setAttribute('stroke', 'var(--outline-variant)');
      grid.setAttribute('stroke-width', step === 0 ? '1' : '0.8');
      if (step > 0) {
        grid.setAttribute('stroke-dasharray', '3 3');
        grid.setAttribute('stroke-opacity', '0.55');
      }
      svg.appendChild(grid);

      const tickLbl = document.createElementNS(ns, 'text');
      tickLbl.setAttribute('x', String(axisX - 6));
      tickLbl.setAttribute('y', String(y + 3.5));
      tickLbl.setAttribute('text-anchor', 'end');
      tickLbl.setAttribute('font-size', '10');
      tickLbl.setAttribute('fill', 'var(--on-surface-variant)');
      tickLbl.textContent = this.formatarTickLateral(val, unidade);
      svg.appendChild(tickLbl);
    }
  }

  renderizarGraficoSemanal(serieSemanal) {
    Dom.limpar(this.weeklyChartContainer);

    if (!serieSemanal.length) {
      this.weeklyChartContainer.appendChild(
        Dom.criar('p', 'Sem semanas cadastradas para exibir a evolução.', 'empty-state')
      );
      return;
    }

    const maxRaw = Math.max(
      1,
      ...serieSemanal.flatMap((s) => [s.consumoKg, s.biomassaKg])
    );
    const maxVal = this.calcularTetoBonito(maxRaw);
    const barGroupW = 50;
    const padLeft = 58;
    const padRight = 14;
    const svgW = Math.max(360, padLeft + padRight + serieSemanal.length * barGroupW);
    const svgH = 216;
    const plotH = 152;
    const baseY = 178;

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'week-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Evolução semanal de consumo de ração e ganho de biomassa');

    this.desenharEixoY(svg, { padLeft, svgW, baseY, plotH, maxVal, unidade: 'kg', passos: 4 });

    serieSemanal.forEach((s, i) => {
      const x = padLeft + i * barGroupW;
      const hConsumo = Math.max(2, (s.consumoKg / maxVal) * plotH);
      const hBiomassa = Math.max(2, (s.biomassaKg / maxVal) * plotH);

      const rectC = document.createElementNS(ns, 'rect');
      rectC.setAttribute('x', String(x + 6));
      rectC.setAttribute('y', String(baseY - hConsumo));
      rectC.setAttribute('width', '15');
      rectC.setAttribute('height', String(hConsumo));
      rectC.setAttribute('rx', '3');
      rectC.setAttribute('fill', 'var(--chart-c1)');
      const titleC = document.createElementNS(ns, 'title');
      titleC.textContent = `Semana ${s.semana} — Consumo: ${Formatador.numero(s.consumoKg, 1)} kg`;
      rectC.appendChild(titleC);

      const rectB = document.createElementNS(ns, 'rect');
      rectB.setAttribute('x', String(x + 24));
      rectB.setAttribute('y', String(baseY - hBiomassa));
      rectB.setAttribute('width', '15');
      rectB.setAttribute('height', String(hBiomassa));
      rectB.setAttribute('rx', '3');
      rectB.setAttribute('fill', 'var(--chart-c2)');
      const titleB = document.createElementNS(ns, 'title');
      titleB.textContent = `Semana ${s.semana} — Biomassa: ${Formatador.numero(s.biomassaKg, 1)} kg`;
      rectB.appendChild(titleB);

      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', String(x + 22));
      label.setAttribute('y', String(baseY + 18));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '11');
      label.setAttribute('fill', 'var(--on-surface-variant)');
      label.textContent = `S${s.semana}`;

      svg.append(rectC, rectB, label);
    });

    const leg = this.criarLegenda([
      { cor: 'var(--chart-c1)', texto: 'Consumo (kg)' },
      { cor: 'var(--chart-c2)', texto: 'Biomassa (kg)' },
    ]);
    const scrollWrap = Dom.criar('div', '', 'week-chart-scroll');
    scrollWrap.appendChild(svg);
    this.weeklyChartContainer.append(leg, scrollWrap);
  }

  renderizarTabelas(periodosCompletos) {
    Dom.limpar(this.tablesContainer);

    if (!periodosCompletos.length) {
      this.tablesContainer.appendChild(
        Dom.criar('p', 'Nenhuma fase cadastrada. Adicione fases na aba Planejamento.', 'empty-state')
      );
      return;
    }

    periodosCompletos.forEach((periodo) => {
      const card = Dom.criar('section', '', 'md-card page-break');
      card.setAttribute('data-pdf-break', 'section');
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

      const kpiStrip = this.criarKpisDaFase(periodo);
      const chartsGrid = this.criarGraficosDaFase(periodo);
      chartsGrid.setAttribute('data-pdf-section', 'phase-charts');
      const hint = Dom.criar('p', 'Deslize a tabela horizontalmente para ver todas as colunas.', 'table-scroll-hint no-print');
      const tabelaWrap = this.criarTabelaDoPeriodo(periodo);
      tabelaWrap.setAttribute('data-pdf-section', 'phase-tables');

      card.append(head, kpiStrip, chartsGrid, hint, tabelaWrap);
      this.tablesContainer.appendChild(card);
    });
  }

  criarKpisDaFase(periodo) {
    const strip = Dom.criar('div', '', 'phase-kpi-strip');
    const consumoFase = periodo.fases.reduce(
      (acc, f) => acc + (f.consumoDeRação.semanalProjetado || 0),
      0
    );
    const biomassaFase = periodo.fases.reduce(
      (acc, f) => acc + (f.ganhoBiomassa.projetadaSemanaKg || 0),
      0
    );
    const caFase = biomassaFase > 0 ? consumoFase / biomassaFase : 0;
    const pesoInicial = periodo.fases[0]?.peso.de ?? 0;
    const pesoFinal = periodo.fases.at(-1)?.peso.ate ?? 0;

    const itens = [
      { label: 'Consumo da Fase', val: `${Formatador.numero(consumoFase, 1)} kg` },
      { label: 'Ganho de Biomassa', val: `${Formatador.numero(biomassaFase, 1)} kg` },
      { label: 'CA da Fase', val: Formatador.numero(caFase, 2) },
      { label: 'Faixa de Peso', val: `${Formatador.numero(pesoInicial, 0)}g → ${Formatador.numero(pesoFinal, 0)}g` },
    ];

    itens.forEach((it) => {
      const box = Dom.criar('div', '', 'phase-kpi-mini');
      box.append(Dom.criar('span', it.label), Dom.criar('strong', it.val));
      strip.appendChild(box);
    });

    return strip;
  }

  criarGraficosDaFase(periodo) {
    const grid = Dom.criar('div', '', 'phase-charts-grid');
    grid.append(
      this.criarGraficoConsumoBiomassaFase(periodo),
      this.criarGraficoPesoCustoFase(periodo)
    );
    return grid;
  }

  criarLegenda(itens) {
    const leg = Dom.criar('div', '', 'chart-legend');
    itens.forEach(({ cor, texto }) => {
      const item = Dom.criar('span', '', 'chart-legend-item');
      const dot = Dom.criar('span', '', 'chart-legend-dot');
      dot.style.backgroundColor = cor;
      item.append(dot, document.createTextNode(texto));
      leg.appendChild(item);
    });
    return leg;
  }

  criarGraficoConsumoBiomassaFase(periodo) {
    const box = Dom.criar('div', '', 'phase-chart-box');
    box.append(
      Dom.criar('h4', 'Consumo vs. Biomassa por Semana (kg)', 'phase-chart-title'),
      this.criarLegenda([
        { cor: 'var(--chart-c1)', texto: 'Consumo (kg)' },
        { cor: 'var(--chart-c2)', texto: 'Biomassa (kg)' },
      ])
    );

    const fases = periodo.fases;
    const maxRaw = Math.max(
      1,
      ...fases.flatMap((f) => [
        f.consumoDeRação.semanalProjetado || 0,
        f.ganhoBiomassa.projetadaSemanaKg || 0,
      ])
    );
    const maxVal = this.calcularTetoBonito(maxRaw);

    const groupW = 72;
    const padLeft = 58;
    const padRight = 14;
    const svgW = Math.max(280, padLeft + padRight + fases.length * groupW);
    const svgH = 188;
    const plotH = 126;
    const baseY = 152;
    const ns = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'phase-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Consumo e biomassa por semana em ${periodo.nomePeríodo}`);

    this.desenharEixoY(svg, { padLeft, svgW, baseY, plotH, maxVal, unidade: 'kg', passos: 4 });

    fases.forEach((f, i) => {
      const x = padLeft + i * groupW;
      const cKg = f.consumoDeRação.semanalProjetado || 0;
      const bKg = f.ganhoBiomassa.projetadaSemanaKg || 0;
      const hC = Math.max(2, (cKg / maxVal) * plotH);
      const hB = Math.max(2, (bKg / maxVal) * plotH);

      const rectC = document.createElementNS(ns, 'rect');
      rectC.setAttribute('x', String(x + 10));
      rectC.setAttribute('y', String(baseY - hC));
      rectC.setAttribute('width', '22');
      rectC.setAttribute('height', String(hC));
      rectC.setAttribute('rx', '4');
      rectC.setAttribute('fill', 'var(--chart-c1)');
      const tC = document.createElementNS(ns, 'title');
      tC.textContent = `S${f.semanaDeCriacao} Consumo: ${Formatador.numero(cKg, 1)} kg`;
      rectC.appendChild(tC);

      const rectB = document.createElementNS(ns, 'rect');
      rectB.setAttribute('x', String(x + 36));
      rectB.setAttribute('y', String(baseY - hB));
      rectB.setAttribute('width', '22');
      rectB.setAttribute('height', String(hB));
      rectB.setAttribute('rx', '4');
      rectB.setAttribute('fill', 'var(--chart-c2)');
      const tB = document.createElementNS(ns, 'title');
      tB.textContent = `S${f.semanaDeCriacao} Biomassa: ${Formatador.numero(bKg, 1)} kg`;
      rectB.appendChild(tB);

      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', String(x + 34));
      lbl.setAttribute('y', String(baseY + 18));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '11');
      lbl.setAttribute('fill', 'var(--on-surface-variant)');
      lbl.textContent = `S${f.semanaDeCriacao}`;

      svg.append(rectC, rectB, lbl);
    });

    const wrap = Dom.criar('div', '', 'week-chart-scroll');
    wrap.appendChild(svg);
    box.appendChild(wrap);
    return box;
  }

  criarGraficoPesoCustoFase(periodo) {
    const box = Dom.criar('div', '', 'phase-chart-box');
    box.append(
      Dom.criar('h4', 'Curva de Peso Final por Semana (g)', 'phase-chart-title'),
      this.criarLegenda([
        { cor: 'var(--primary)', texto: 'Peso Final (g) — Linha e barras sincronizadas' },
      ])
    );

    const fases = periodo.fases;
    const maxPesoRaw = Math.max(1, ...fases.map((f) => f.peso.ate || 0));
    const maxPeso = this.calcularTetoBonito(maxPesoRaw);

    const groupW = 72;
    const padLeft = 58;
    const padRight = 14;
    const svgW = Math.max(280, padLeft + padRight + fases.length * groupW);
    const svgH = 194;
    const plotH = 122;
    const baseY = 148;
    const ns = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'phase-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Evolução de peso final por semana em ${periodo.nomePeríodo}`);

    this.desenharEixoY(svg, { padLeft, svgW, baseY, plotH, maxVal: maxPeso, unidade: 'g', passos: 4 });

    const pontosPeso = [];

    fases.forEach((f, i) => {
      const cx = padLeft + i * groupW + groupW / 2;
      const custo = f.custo.custoProjetadoDaRação || 0;
      const peso = f.peso.ate || 0;
      const hPeso = Math.max(2, (peso / maxPeso) * plotH);
      const yPeso = baseY - hPeso;

      pontosPeso.push({ cx, yPeso, peso, custo, semana: f.semanaDeCriacao });

      // Retângulo sincronizado com a curva: topo do retângulo coincide exatamente com yPeso
      const bar = document.createElementNS(ns, 'rect');
      bar.setAttribute('x', String(cx - 16));
      bar.setAttribute('y', String(yPeso));
      bar.setAttribute('width', '32');
      bar.setAttribute('height', String(hPeso));
      bar.setAttribute('rx', '4');
      bar.setAttribute('fill', 'var(--primary)');
      bar.setAttribute('fill-opacity', '0.24');
      const tBar = document.createElementNS(ns, 'title');
      tBar.textContent = `S${f.semanaDeCriacao} — Peso: ${Formatador.numero(peso, 0)} g | Custo: ${Formatador.moeda(custo)}`;
      bar.appendChild(tBar);

      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', String(cx));
      lbl.setAttribute('y', String(baseY + 17));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '11');
      lbl.setAttribute('fill', 'var(--on-surface-variant)');
      lbl.textContent = `S${f.semanaDeCriacao}`;

      const custoLbl = document.createElementNS(ns, 'text');
      custoLbl.setAttribute('x', String(cx));
      custoLbl.setAttribute('y', String(baseY + 31));
      custoLbl.setAttribute('text-anchor', 'middle');
      custoLbl.setAttribute('font-size', '9');
      custoLbl.setAttribute('fill', 'var(--on-surface-variant)');
      custoLbl.textContent = Formatador.moeda(custo);

      svg.append(bar, lbl, custoLbl);
    });

    if (pontosPeso.length > 1) {
      const poly = document.createElementNS(ns, 'polyline');
      poly.setAttribute(
        'points',
        pontosPeso.map((p) => `${p.cx},${p.yPeso}`).join(' ')
      );
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', 'var(--primary)');
      poly.setAttribute('stroke-width', '2.5');
      poly.setAttribute('stroke-linecap', 'round');
      poly.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(poly);
    }

    pontosPeso.forEach((p) => {
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', String(p.cx));
      dot.setAttribute('cy', String(p.yPeso));
      dot.setAttribute('r', '4');
      dot.setAttribute('fill', 'var(--primary)');
      const tPeso = document.createElementNS(ns, 'title');
      tPeso.textContent = `S${p.semana} — Peso: ${Formatador.numero(p.peso, 0)} g | Custo: ${Formatador.moeda(p.custo)}`;
      dot.appendChild(tPeso);

      const valLbl = document.createElementNS(ns, 'text');
      valLbl.setAttribute('x', String(p.cx));
      valLbl.setAttribute('y', String(Math.max(12, p.yPeso - 8)));
      valLbl.setAttribute('text-anchor', 'middle');
      valLbl.setAttribute('font-size', '10');
      valLbl.setAttribute('font-weight', '700');
      valLbl.setAttribute('fill', 'var(--on-surface)');
      valLbl.textContent = `${Formatador.numero(p.peso, 0)}g`;

      svg.append(dot, valLbl);
    });

    const wrap = Dom.criar('div', '', 'week-chart-scroll');
    wrap.appendChild(svg);
    box.appendChild(wrap);
    return box;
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
