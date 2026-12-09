import { PARAMETROS_AGUA, classificarParametroAgua } from '../domain/waterQuality.js';
import { renderBarListChart, renderDualBarSvgChart, renderLineTrendSvgChart } from './charts.js';
import { Dom, Formatador } from './dom.js';

/**
 * View de relatório zootécnico: KPIs executivos, gráficos SVG e tabelas por fase.
 */
export class RelatorioRenderer {
  constructor() {
    this.kpiContainer = Dom.porId('report-kpi-grid');
    this.fieldCompCard = document.getElementById('report-field-comparison-card');
    this.fieldCompContainer = document.getElementById('report-field-comparison');
    this.consolidatedCard = document.getElementById('report-consolidated-card');
    this.consolidatedContainer = document.getElementById('report-consolidated');
    this.filterFaseSelect = document.getElementById('filter-report-fase');
    this.filterSemIniInput = document.getElementById('filter-report-sem-ini');
    this.filterSemFimInput = document.getElementById('filter-report-sem-fim');
    this.filterViveiroSelect = document.getElementById('filter-report-viveiro');
    this.filterVisaoSelect = document.getElementById('filter-report-visao');
    this.filterGranularidadeSelect = document.getElementById('filter-report-granularidade');
    this.btnResetFiltros = document.getElementById('btn-reset-report-filters');
    this.filterSummaryBadge = document.getElementById('report-filter-summary');
    this.reportCampoChart = document.getElementById('report-campo-chart');
    this.reportVendasChart = document.getElementById('report-vendas-chart');
    this.reportDreChart = document.getElementById('report-dre-chart');
    this.reportCashflowChart = document.getElementById('report-cashflow-chart');
    this.reportWaterStatusChart = document.getElementById('report-water-status-chart');
    this.reportWaterTrendChart = document.getElementById('report-water-trend-chart');
    this.reportWaterParamSelect = document.getElementById('report-water-param-select');
    this._onFilterChange = null;
    this._estadoBruto = null;
    this.roiContainer = Dom.porId('report-roi-container');
    this.bagsContainer = Dom.porId('report-bags-container');
    this.costChartContainer = Dom.porId('report-cost-chart');
    this.weeklyChartContainer = Dom.porId('report-weekly-chart');
    this.tablesContainer = Dom.porId('report-tables-container');
    this.reportSubtitle = Dom.porId('report-project-subtitle');
  }

  aoFiltrar(callback) {
    this._onFilterChange = callback;
    [
      this.filterFaseSelect,
      this.filterSemIniInput,
      this.filterSemFimInput,
      this.filterViveiroSelect,
      this.filterVisaoSelect,
      this.filterGranularidadeSelect,
    ]
      .filter(Boolean)
      .forEach((el) => {
        el.addEventListener('input', () => this.aplicarFiltros());
        el.addEventListener('change', () => this.aplicarFiltros());
      });

    this.btnResetFiltros?.addEventListener('click', () => {
      if (this.filterFaseSelect) this.filterFaseSelect.value = '';
      if (this.filterSemIniInput) this.filterSemIniInput.value = '';
      if (this.filterSemFimInput) this.filterSemFimInput.value = '';
      if (this.filterViveiroSelect) this.filterViveiroSelect.value = '';
      if (this.filterVisaoSelect) this.filterVisaoSelect.value = 'tudo';
      if (this.filterGranularidadeSelect) this.filterGranularidadeSelect.value = 'semana';
      this.aplicarFiltros();
    });

    if (this.reportWaterParamSelect && this.reportWaterParamSelect.options.length === 0) {
      PARAMETROS_AGUA.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.unidade ? `${p.nome} (${p.unidade})` : p.nome;
        this.reportWaterParamSelect.appendChild(opt);
      });
    }
    this.reportWaterParamSelect?.addEventListener('change', () => {
      if (this._estadoBruto?.consolidado) {
        this._renderizarGraficosAguaRelatorio(this._estadoBruto.consolidado.medicoesAgua || []);
      }
    });
  }

  popularFiltros(periodosCompletos = [], viveiros = []) {
    if (this.filterFaseSelect) {
      const atual = this.filterFaseSelect.value;
      this.filterFaseSelect.innerHTML = '<option value="">Todas as fases</option>';
      periodosCompletos.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.nomePeríodo;
        opt.textContent = p.nomePeríodo;
        if (p.nomePeríodo === atual) opt.selected = true;
        this.filterFaseSelect.appendChild(opt);
      });
    }
    if (this.filterViveiroSelect) {
      const atualV = this.filterViveiroSelect.value;
      this.filterViveiroSelect.innerHTML = '<option value="">Todos os viveiros</option>';
      viveiros.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.codigo;
        if (v.id === atualV) opt.selected = true;
        this.filterViveiroSelect.appendChild(opt);
      });
    }
  }

  obterFiltros() {
    return {
      fase: this.filterFaseSelect?.value || '',
      semIni: Number.parseInt(this.filterSemIniInput?.value || '', 10) || null,
      semFim: Number.parseInt(this.filterSemFimInput?.value || '', 10) || null,
      viveiroId: this.filterViveiroSelect?.value || '',
      visao: this.filterVisaoSelect?.value || 'tudo',
      granularidade: this.filterGranularidadeSelect?.value || 'semana',
    };
  }

  aplicarFiltros() {
    if (!this._estadoBruto) return;
    if (typeof this._onFilterChange === 'function') {
      this._onFilterChange(this.obterFiltros());
    }
  }

  exibir(
    dadosEntrada,
    periodosCompletos,
    resumo,
    campoResultado = null,
    consolidado = null,
    viveiros = [],
    filtros = null
  ) {
    this._estadoBruto = { dadosEntrada, periodosCompletos, resumo, campoResultado, consolidado, viveiros };
    this.popularFiltros(periodosCompletos, viveiros);

    const f = filtros || this.obterFiltros();
    const periodosFiltrados = periodosCompletos
      .filter((p) => !f.fase || p.nomePeríodo === f.fase)
      .map((p) => ({
        ...p,
        fases: p.fases.filter((fase) => {
          const sem = fase.semanaDeCriacao;
          if (f.semIni && sem < f.semIni) return false;
          if (f.semFim && sem > f.semFim) return false;
          return true;
        }),
      }))
      .filter((p) => p.fases.length > 0);

    const custoFiltradoTotal = periodosFiltrados.reduce(
      (acc, p) => acc + p.fases.reduce((s, fa) => s + (fa.custo.custoProjetadoDaRação || 0), 0),
      0
    );
    const custosPorPeriodoFiltrado = periodosFiltrados.map((p) => {
      const custo = p.fases.reduce((s, fa) => s + (fa.custo.custoProjetadoDaRação || 0), 0);
      return {
        nome: p.nomePeríodo,
        custo,
        percentual: custoFiltradoTotal > 0 ? (custo / custoFiltradoTotal) * 100 : 0,
        semanas: p.fases.length,
      };
    });
    const serieSemanalFiltrada = periodosFiltrados.flatMap((p) =>
      p.fases.map((fa) => ({
        semana: fa.semanaDeCriacao,
        consumoKg: fa.consumoDeRação.semanalProjetado,
        biomassaKg: fa.ganhoBiomassa.projetadaSemanaKg,
        custo: fa.custo.custoProjetadoDaRação,
      }))
    );

    const fasesFiltradasFlat = periodosFiltrados.flatMap((p) => p.fases);
    const consumoFiltradoKg = fasesFiltradasFlat.reduce(
      (acc, fa) => acc + (fa.consumoDeRação.semanalProjetado || 0),
      0
    );
    const biomassaFiltradaKg = fasesFiltradasFlat.reduce(
      (acc, fa) => acc + (fa.ganhoBiomassa.projetadaSemanaKg || 0),
      0
    );
    const diasFiltrados = fasesFiltradasFlat.reduce((acc, fa) => acc + (fa.diasDaFase || 0), 0);
    const resumoFiltrado = {
      ...resumo,
      totalSemanas: fasesFiltradasFlat.length,
      totalDias: diasFiltrados,
      consumoTotalKg: consumoFiltradoKg,
      biomassaTotalKg: biomassaFiltradaKg,
      custoTotalReais: custoFiltradoTotal,
      custoPorKgPeixe: biomassaFiltradaKg > 0 ? custoFiltradoTotal / biomassaFiltradaKg : 0,
      conversaoGlobal: biomassaFiltradaKg > 0 ? consumoFiltradoKg / biomassaFiltradaKg : 0,
      pesoFinalGramas: fasesFiltradasFlat.at(-1)?.peso.ate ?? 0,
    };

    if (this.filterSummaryBadge) {
      const partes = [`${fasesFiltradasFlat.length} de ${resumo.totalSemanas} sem.`];
      if (f.fase) partes.push(`Fase: ${f.fase}`);
      if (f.viveiroId) {
        const viv = viveiros.find((v) => v.id === f.viveiroId);
        if (viv) partes.push(`Viveiro: ${viv.codigo}`);
      }
      if (f.visao && f.visao !== 'tudo') partes.push(`Visão: ${f.visao}`);
      this.filterSummaryBadge.textContent = `Exibindo: ${partes.join(' · ')}`;
    }

    const mortTxt = dadosEntrada.mortalidadePct
      ? ` · ${Formatador.numero(dadosEntrada.mortalidadePct, 1)}% mort. (${Formatador.inteiro(resumo.peixesFinais)} vivos)`
      : '';
    this.reportSubtitle.textContent = `${dadosEntrada.nomeProjeto} · ${Formatador.inteiro(dadosEntrada.qtdPeixes)} peixes${mortTxt} · ${resumoFiltrado.totalSemanas} sem. (${resumoFiltrado.totalDias} dias)`;

    this.renderizarKpis(resumoFiltrado);
    this.renderizarConfrontoCampo(campoResultado);
    this.renderizarConsolidado(consolidado);
    this.renderizarGraficosModulos(campoResultado, consolidado, f, dadosEntrada.diasPorFase || 7);
    this.renderizarRoi(resumo);
    this.renderizarSacos(resumo);
    this.renderizarGraficoCustos(custosPorPeriodoFiltrado);
    this.renderizarGraficoSemanal(serieSemanalFiltrada, f.granularidade, dadosEntrada.diasPorFase || 7);
    this.renderizarTabelas(periodosFiltrados);
    this._aplicarVisibilidadePorVisao(f.visao);
  }

  _agruparPorMes(itens, diasPorSemana, getSemana, mapItem) {
    const mapa = new Map();
    const dias = Math.max(1, Number(diasPorSemana) || 7);
    for (const it of itens) {
      const mes = Math.floor((Math.max(1, Number(getSemana(it)) || 1) - 1) * dias / 30) + 1;
      const atual = mapa.get(mes) || { mes, a: 0, b: 0 };
      const vals = mapItem(it);
      atual.a += vals.a;
      atual.b += vals.b;
      mapa.set(mes, atual);
    }
    return [...mapa.values()].sort((x, y) => x.mes - y.mes);
  }

  renderizarGraficosModulos(campoResultado, consolidado, filtros, diasPorFase = 7) {
    const semanas = (campoResultado?.semanas || []).filter((s) => {
      if (filtros?.semIni && s.semana < filtros.semIni) return false;
      if (filtros?.semFim && s.semana > filtros.semFim) return false;
      return true;
    });

    const dadosCampo =
      filtros?.granularidade === 'mes'
        ? this._agruparPorMes(
            semanas,
            diasPorFase,
            (s) => s.semana,
            (s) => ({ a: s.consumoProjetadoKg, b: s.consumoRealKg })
          ).map((m) => ({ label: `M${String(m.mes).padStart(2, '0')}`, left: m.a, right: m.b }))
        : semanas.map((s) => ({
            label: `S${s.semana}`,
            left: s.consumoProjetadoKg,
            right: s.consumoRealKg,
          }));

    renderDualBarSvgChart(this.reportCampoChart, dadosCampo, {
      leftLabel: 'Projetado',
      rightLabel: 'Realizado',
      unit: 'kg',
      emptyMessage: 'Sem períodos no filtro.',
    });

    const vendas = consolidado?.vendas || [];
    renderBarListChart(
      this.reportVendasChart,
      vendas.map((v, idx) => {
        const fat = Number(v.faturamento) || (Number(v.pesoTotalKg) || 0) * (Number(v.precoVendaKg) || 0);
        return {
          label: `${v.comprador || `Venda #${idx + 1}`} (${v.data || '—'})`,
          value: fat,
          valueLabel: `${Formatador.moeda(fat)} · ${Formatador.numero(v.pesoTotalKg, 1)} kg`,
        };
      }),
      'Nenhuma venda registrada neste lote.'
    );

    const dre = consolidado?.dre;
    renderBarListChart(
      this.reportDreChart,
      (dre?.centros || [])
        .filter((c) => c.projetado > 0 || c.real > 0)
        .map((c) => ({
          label: c.label,
          value: c.projetado,
          percent: c.pctProjetado,
          valueLabel: `${Formatador.moeda(c.projetado)} (${Formatador.percentual(c.pctProjetado)})`,
        })),
      'Sem custos lançados na DRE.'
    );

    const fluxo = consolidado?.fluxo;
    renderDualBarSvgChart(
      this.reportCashflowChart,
      (fluxo?.comparativoMensal || []).map((m) => ({
        label: `M${String(m.mes).padStart(2, '0')}`,
        left: m.desembolsoProjetado,
        right: m.desembolsoReal,
      })),
      { leftLabel: 'Projetado', rightLabel: 'Realizado', unit: 'R$', emptyMessage: 'Sem desembolsos.' }
    );

    this._renderizarGraficosAguaRelatorio(consolidado?.medicoesAgua || []);
  }

  _renderizarGraficosAguaRelatorio(medicoes) {
    let ideal = 0;
    let atencao = 0;
    let critico = 0;
    for (const m of medicoes) {
      const cls = classificarParametroAgua(m.parametro, m.valor);
      if (cls.severidade === 'ideal') ideal += 1;
      else if (cls.severidade === 'atencao') atencao += 1;
      else if (cls.severidade === 'critico') critico += 1;
    }
    const total = Math.max(ideal + atencao + critico, 1);
    renderBarListChart(
      this.reportWaterStatusChart,
      medicoes.length
        ? [
            { label: 'Ideal (✓)', value: ideal, percent: (ideal / total) * 100, valueLabel: `${ideal}`, color: '#16a34a' },
            { label: 'Atenção (!)', value: atencao, percent: (atencao / total) * 100, valueLabel: `${atencao}`, color: '#f59e0b' },
            { label: 'Crítico (⚠)', value: critico, percent: (critico / total) * 100, valueLabel: `${critico}`, color: '#dc2626' },
          ]
        : [],
      'Sem medições de água no filtro selecionado.'
    );

    const paramId = this.reportWaterParamSelect?.value || 'ph';
    const paramMeta = PARAMETROS_AGUA.find((p) => p.id === paramId);
    const filtradas = medicoes.filter((m) => m.parametro === paramId).slice(-15);
    renderLineTrendSvgChart(
      this.reportWaterTrendChart,
      filtradas.map((m) => ({ label: (m.data || '').slice(5) || '—', value: Number(m.valor) || 0 })),
      {
        label: paramMeta ? `${paramMeta.nome}${paramMeta.unidade ? ` (${paramMeta.unidade})` : ''}` : paramId,
        emptyMessage: 'Registre ao menos 2 leituras deste parâmetro.',
      }
    );
  }

  _aplicarVisibilidadePorVisao(visao = 'tudo') {
    const showZoo = visao === 'tudo' || visao === 'zootecnico';
    const showCampo = visao === 'tudo' || visao === 'campo';
    const showFin = visao === 'tudo' || visao === 'financeiro';
    const showAgua = visao === 'tudo' || visao === 'agua';

    document.getElementById('report-section-zootec-global')?.classList.toggle('is-hidden', !showZoo);
    document.getElementById('report-section-fases')?.classList.toggle('is-hidden', !showZoo);
    document
      .querySelectorAll('[data-pdf-group="roi-bags"], [data-pdf-section="global-charts"], #report-tables-container')
      .forEach((el) => el.classList.toggle('is-hidden', !showZoo));

    document.getElementById('report-section-campo-vendas')?.classList.toggle('is-hidden', !showCampo && !showFin);
    document.getElementById('report-extra-charts-campo-vendas')?.classList.toggle('is-hidden', !showCampo && !showFin);
    document.getElementById('report-card-campo-chart')?.classList.toggle('is-hidden', !showCampo);
    document.getElementById('report-card-vendas-chart')?.classList.toggle('is-hidden', !showFin);
    document.getElementById('report-section-fin')?.classList.toggle('is-hidden', !showFin);
    document.getElementById('report-extra-charts-fin')?.classList.toggle('is-hidden', !showFin);
    document.getElementById('report-section-agua')?.classList.toggle('is-hidden', !showAgua);
    document.getElementById('report-extra-charts-agua')?.classList.toggle('is-hidden', !showAgua);

    if (this.fieldCompCard && this._estadoBruto?.campoResultado?.resumoCampo?.semanasComApontamento > 0) {
      this.fieldCompCard.classList.toggle('is-hidden', !showCampo);
    }
    if (this.consolidatedCard && this._estadoBruto?.consolidado) {
      this.consolidatedCard.classList.toggle('is-hidden', !showFin && !showAgua && visao !== 'tudo');
    }
  }

  renderizarConfrontoCampo(campoResultado) {
    if (!this.fieldCompCard || !this.fieldCompContainer) return;
    const rc = campoResultado?.resumoCampo;
    if (!rc || rc.semanasComApontamento <= 0) {
      this.fieldCompCard.classList.add('is-hidden');
      Dom.limpar(this.fieldCompContainer);
      return;
    }

    this.fieldCompCard.classList.remove('is-hidden');
    Dom.limpar(this.fieldCompContainer);

    const grid = Dom.criar('div', '', 'roi-grid');
    const itens = [
      {
        label: 'Estoque Vivo Real',
        val: `${Formatador.inteiro(rc.peixesVivosAtual)} peixes`,
        sub: `Sobrevivência: ${Formatador.percentual(rc.sobrevivenciaPct)} · Mort.: ${Formatador.inteiro(rc.mortalidadeTotal)}`,
      },
      {
        label: 'Consumo Real vs. Projetado',
        val: `${Formatador.numero(rc.consumoRealTotalKg, 1)} kg`,
        sub: `${Formatador.percentual(rc.pctRealizadoGeral)} de ${Formatador.numero(rc.consumoProjetadoTotalKg, 1)} kg (${Formatador.moeda(rc.custoRealTotal)})`,
      },
      {
        label: 'Peso Médio & Biomassa Real',
        val: `${Formatador.numero(rc.biomassaRealAtualKg, 1)} kg`,
        sub: `PM atual: ${Formatador.numero(rc.pesoMedioAtualG, 1)} g`,
      },
      {
        label: 'FCA Real vs. Projetada',
        val: rc.fcaRealGlobal > 0 ? Formatador.numero(rc.fcaRealGlobal, 2) : '—',
        sub: `FCA Projetada: ${Formatador.numero(rc.fcaProjetadaGlobal, 2)}`,
      },
    ];

    itens.forEach((it) => {
      const box = Dom.criar('div', '', 'roi-box');
      box.append(
        Dom.criar('span', it.label, 'roi-label'),
        Dom.criar('strong', it.val, 'roi-val'),
        Dom.criar('span', it.sub, 'roi-sub')
      );
      grid.appendChild(box);
    });

    this.fieldCompContainer.appendChild(grid);
  }

  renderizarConsolidado(consolidado) {
    if (!this.consolidatedCard || !this.consolidatedContainer) return;
    if (!consolidado) {
      this.consolidatedCard.classList.add('is-hidden');
      Dom.limpar(this.consolidatedContainer);
      return;
    }

    this.consolidatedCard.classList.remove('is-hidden');
    Dom.limpar(this.consolidatedContainer);
    const { dre, resumoVendas, fluxo, saudeAgua } = consolidado;
    const grid = Dom.criar('div', '', 'roi-grid');

    const itens = [
      {
        label: 'DRE do Lote (9 Centros)',
        val: Formatador.moeda(dre.totalGeralProjetado),
        sub: `Real: ${Formatador.moeda(dre.totalGeralReal)} · Resultado Proj.: ${Formatador.moeda(dre.resultadoProjetado)}`,
      },
      {
        label: 'Vendas & Despescas',
        val: Formatador.moeda(resumoVendas.faturamentoTotal),
        sub: `${Formatador.inteiro(resumoVendas.qtdPeixesVendidos)} peixes · ${Formatador.numero(resumoVendas.pesoTotalKg, 1)} kg`,
      },
      {
        label: 'Desembolso & Investidor',
        val: `${Formatador.percentual(fluxo.projetado.roiBrutoPct)} / ${Formatador.percentual(fluxo.projetado.roiComJurosPct)}`,
        sub: `Aporte c/ juros: ${Formatador.moeda(fluxo.projetado.aporteFinalComJuros)}`,
      },
      {
        label: 'Qualidade da Água',
        val: `${Formatador.inteiro(saudeAgua.totalMedicoes)} leituras`,
        sub: `${saudeAgua.totalCriticos} críticas · ${saudeAgua.totalAtencao} atenção`,
      },
    ];

    itens.forEach((it) => {
      const box = Dom.criar('div', '', 'roi-box');
      box.append(
        Dom.criar('span', it.label, 'roi-label'),
        Dom.criar('strong', it.val, 'roi-val'),
        Dom.criar('span', it.sub, 'roi-sub')
      );
      grid.appendChild(box);
    });

    this.consolidatedContainer.appendChild(grid);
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

  renderizarGraficoSemanal(serieSemanal, granularidade = 'semana', diasPorFase = 7) {
    Dom.limpar(this.weeklyChartContainer);

    if (!serieSemanal.length) {
      this.weeklyChartContainer.appendChild(
        Dom.criar('p', 'Sem semanas cadastradas para exibir a evolução.', 'empty-state')
      );
      return;
    }

    const seriePlot =
      granularidade === 'mes'
        ? this._agruparPorMes(
            serieSemanal,
            diasPorFase,
            (s) => s.semana,
            (s) => ({ a: s.consumoKg, b: s.biomassaKg })
          ).map((m) => ({
            label: `M${String(m.mes).padStart(2, '0')}`,
            consumoKg: m.a,
            biomassaKg: m.b,
          }))
        : serieSemanal.map((s) => ({
            label: `S${s.semana}`,
            consumoKg: s.consumoKg,
            biomassaKg: s.biomassaKg,
          }));

    const maxRaw = Math.max(
      1,
      ...seriePlot.flatMap((s) => [s.consumoKg, s.biomassaKg])
    );
    const maxVal = this.calcularTetoBonito(maxRaw);
    const barGroupW = 50;
    const padLeft = 58;
    const padRight = 14;
    const svgW = Math.max(320, 12 + padRight + seriePlot.length * barGroupW);
    const svgH = 216;
    const plotH = 152;
    const baseY = 178;

    const ns = 'http://www.w3.org/2000/svg';
    const ySvg = document.createElementNS(ns, 'svg');
    ySvg.setAttribute('viewBox', `0 0 ${padLeft} ${svgH}`);
    ySvg.setAttribute('class', 'chart-y-axis-svg');
    ySvg.style.width = `${padLeft}px`;
    ySvg.style.height = `${svgH}px`;
    this.desenharEixoY(ySvg, { padLeft, svgW: padLeft, baseY, plotH, maxVal, unidade: 'kg', passos: 4 });

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'week-chart-svg');
    svg.style.width = `${svgW}px`;
    svg.style.minWidth = `${svgW}px`;
    svg.style.height = `${svgH}px`;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Evolução de consumo de ração e ganho de biomassa');

    for (let step = 0; step <= 4; step += 1) {
      const y = baseY - (step / 4) * plotH;
      const grid = document.createElementNS(ns, 'line');
      grid.setAttribute('x1', '0');
      grid.setAttribute('y1', String(y));
      grid.setAttribute('x2', String(svgW - padRight));
      grid.setAttribute('y2', String(y));
      grid.setAttribute('stroke', 'var(--outline-variant)');
      grid.setAttribute('stroke-width', step === 0 ? '1' : '0.8');
      if (step > 0) {
        grid.setAttribute('stroke-dasharray', '3 3');
        grid.setAttribute('stroke-opacity', '0.55');
      }
      svg.appendChild(grid);
    }

    seriePlot.forEach((s, i) => {
      const x = 8 + i * barGroupW;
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
      titleC.textContent = `${s.label} — Consumo: ${Formatador.numero(s.consumoKg, 1)} kg`;
      rectC.appendChild(titleC);

      const rectB = document.createElementNS(ns, 'rect');
      rectB.setAttribute('x', String(x + 24));
      rectB.setAttribute('y', String(baseY - hBiomassa));
      rectB.setAttribute('width', '15');
      rectB.setAttribute('height', String(hBiomassa));
      rectB.setAttribute('rx', '3');
      rectB.setAttribute('fill', 'var(--chart-c2)');
      const titleB = document.createElementNS(ns, 'title');
      titleB.textContent = `${s.label} — Biomassa: ${Formatador.numero(s.biomassaKg, 1)} kg`;
      rectB.appendChild(titleB);

      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', String(x + 22));
      label.setAttribute('y', String(baseY + 18));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '11');
      label.setAttribute('fill', 'var(--on-surface-variant)');
      label.textContent = s.label;

      svg.append(rectC, rectB, label);
    });

    const leg = this.criarLegenda([
      { cor: 'var(--chart-c1)', texto: 'Consumo (kg)' },
      { cor: 'var(--chart-c2)', texto: 'Biomassa (kg)' },
    ]);
    const layout = Dom.criar('div', '', 'chart-scroll-layout');
    layout.style.display = 'grid';
    layout.style.gridTemplateColumns = `${padLeft}px minmax(0, 1fr)`;
    layout.style.alignItems = 'start';
    const scrollWrap = Dom.criar('div', '', 'week-chart-scroll');
    scrollWrap.style.minWidth = '0';
    scrollWrap.style.overflowX = 'auto';
    scrollWrap.appendChild(svg);
    layout.append(ySvg, scrollWrap);
    this.weeklyChartContainer.append(leg, layout);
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
    const svgW = Math.max(240, 12 + padRight + fases.length * groupW);
    const svgH = 188;
    const plotH = 126;
    const baseY = 152;
    const ns = 'http://www.w3.org/2000/svg';

    const ySvg = document.createElementNS(ns, 'svg');
    ySvg.setAttribute('viewBox', `0 0 ${padLeft} ${svgH}`);
    ySvg.setAttribute('class', 'chart-y-axis-svg');
    ySvg.style.width = `${padLeft}px`;
    ySvg.style.height = `${svgH}px`;
    this.desenharEixoY(ySvg, { padLeft, svgW: padLeft, baseY, plotH, maxVal, unidade: 'kg', passos: 4 });

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'phase-chart-svg');
    svg.style.width = `${svgW}px`;
    svg.style.minWidth = `${svgW}px`;
    svg.style.height = `${svgH}px`;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Consumo e biomassa por semana em ${periodo.nomePeríodo}`);

    for (let step = 0; step <= 4; step += 1) {
      const y = baseY - (step / 4) * plotH;
      const grid = document.createElementNS(ns, 'line');
      grid.setAttribute('x1', '0');
      grid.setAttribute('y1', String(y));
      grid.setAttribute('x2', String(svgW - padRight));
      grid.setAttribute('y2', String(y));
      grid.setAttribute('stroke', 'var(--outline-variant)');
      grid.setAttribute('stroke-width', step === 0 ? '1' : '0.8');
      if (step > 0) {
        grid.setAttribute('stroke-dasharray', '3 3');
        grid.setAttribute('stroke-opacity', '0.55');
      }
      svg.appendChild(grid);
    }

    fases.forEach((f, i) => {
      const x = 8 + i * groupW;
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

    const layout = Dom.criar('div', '', 'chart-scroll-layout');
    layout.style.display = 'grid';
    layout.style.gridTemplateColumns = `${padLeft}px minmax(0, 1fr)`;
    layout.style.alignItems = 'start';
    const wrap = Dom.criar('div', '', 'week-chart-scroll');
    wrap.style.minWidth = '0';
    wrap.style.overflowX = 'auto';
    wrap.appendChild(svg);
    layout.append(ySvg, wrap);
    box.appendChild(layout);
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
    const svgW = Math.max(240, 12 + padRight + fases.length * groupW);
    const svgH = 194;
    const plotH = 122;
    const baseY = 148;
    const ns = 'http://www.w3.org/2000/svg';

    const ySvg = document.createElementNS(ns, 'svg');
    ySvg.setAttribute('viewBox', `0 0 ${padLeft} ${svgH}`);
    ySvg.setAttribute('class', 'chart-y-axis-svg');
    ySvg.style.width = `${padLeft}px`;
    ySvg.style.height = `${svgH}px`;
    this.desenharEixoY(ySvg, { padLeft, svgW: padLeft, baseY, plotH, maxVal: maxPeso, unidade: 'g', passos: 4 });

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'phase-chart-svg');
    svg.style.width = `${svgW}px`;
    svg.style.minWidth = `${svgW}px`;
    svg.style.height = `${svgH}px`;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Evolução de peso final por semana em ${periodo.nomePeríodo}`);

    for (let step = 0; step <= 4; step += 1) {
      const y = baseY - (step / 4) * plotH;
      const grid = document.createElementNS(ns, 'line');
      grid.setAttribute('x1', '0');
      grid.setAttribute('y1', String(y));
      grid.setAttribute('x2', String(svgW - padRight));
      grid.setAttribute('y2', String(y));
      grid.setAttribute('stroke', 'var(--outline-variant)');
      grid.setAttribute('stroke-width', step === 0 ? '1' : '0.8');
      if (step > 0) {
        grid.setAttribute('stroke-dasharray', '3 3');
        grid.setAttribute('stroke-opacity', '0.55');
      }
      svg.appendChild(grid);
    }

    const pontosPeso = [];

    fases.forEach((f, i) => {
      const cx = 8 + i * groupW + groupW / 2;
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

    const layoutPeso = Dom.criar('div', '', 'chart-scroll-layout');
    layoutPeso.style.display = 'grid';
    layoutPeso.style.gridTemplateColumns = `${padLeft}px minmax(0, 1fr)`;
    layoutPeso.style.alignItems = 'start';
    const wrap = Dom.criar('div', '', 'week-chart-scroll');
    wrap.style.minWidth = '0';
    wrap.style.overflowX = 'auto';
    wrap.appendChild(svg);
    layoutPeso.append(ySvg, wrap);
    box.appendChild(layoutPeso);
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
