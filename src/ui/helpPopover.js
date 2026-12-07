/**
 * Sistema global de ajuda contextual (padrão DietIA):
 * Adiciona o indicador clicável `?` em títulos de seções, gráficos, KPIs,
 * métricas e rótulos, exibindo um card centralizado minimalista com descrição.
 */

const GLOSSARIO_AJUDA = [
  // Seções e Títulos Principais
  ['parâmetros gerais', 'Define a identidade do lote (código, espécie, data de povoamento), população de peixes e premissas financeiras usadas como base para todo o ciclo.'],
  ['fases de cultivo', 'Divide o ciclo produtivo em etapas (ex.: Alevinos, Recria, Crescimento, Engorda) com evolução semanal de peso, ração, granulometria, % do peso vivo e número de tratos por dia.'],
  ['viveiros / tanques', 'Gerencia os tanques/viveiros (TE 01..N) associados ao lote, permitindo rastrear arraçoamento diário e qualidade da água individualmente por tanque.'],
  ['dimensionamento de povoamento', 'Calcula a quantidade recomendada de peixes com base na biomassa-alvo por tanque, peso médio final de despesca e número de tanques, comparando com a quantidade efetivamente estocada.'],
  ['apontamento semanal de arraçoamento', 'Registra o consumo real diário de ração (segunda a domingo) por viveiro, calculando o total semanal, custo real e o percentual realizado frente à meta projetada.'],
  ['mortalidade & biometria', 'Controla a mortalidade observada na semana (atualizando o estoque vivo real) e o peso médio real (PM) aferido na biometria para apurar ganho de biomassa real e FCA real.'],
  ['confronto semanal', 'Tabela comparativa semana a semana entre o plano projetado e os valores reais de campo (consumo, % realizado, mortalidade, PM real e conversão alimentar).'],
  ['vendas de peixes', 'Registra cada despesca ou venda nominal (data, comprador, peso, unidades e preço/kg), dando baixa automática no estoque vivo do lote e alimentando o faturamento real da DRE.'],
  ['cronograma mensal de custo do arraçoamento', 'Agrupa o consumo e o custo semanal de ração por competência mensal (Mês 01..N), facilitando o planejamento de compras e comparando Projetado vs. Real.'],
  ['dre do lote', 'Demonstrativo de Resultado do Exercício do lote consolidando os 9 centros de custo (Ração, Alevinos, Mão de Obra, Energia, Combustível, Manutenção, Medicamentos, Administração e Outros) e indicadores unitários (R$/peixe e R$/kg).'],
  ['lancar custo', 'Adiciona lançamentos manuais de custo (Projetado ou Real). Preencha "Até Mês" para replicar automaticamente custos mensais recorrentes (ex.: salário ou energia).'],
  ['lançar custo', 'Adiciona lançamentos manuais de custo (Projetado ou Real). Preencha "Até Mês" para replicar automaticamente custos mensais recorrentes (ex.: salário ou energia).'],
  ['fluxo de desembolso', 'Projeta e acompanha o desembolso mensal acumulado, aplicando juros compostos sobre o capital aportado, repasse percentual ao investidor e comparando ROI Bruto vs. ROI com Juros.'],
  ['saúde hídrica por viveiro', 'Semáforo consolidado por tanque (TE 01..N) indicando rapidamente se as medições de qualidade da água estão em nível Ideal (✓), Atenção (!) ou Crítico (⚠).'],
  ['lançamento rápido de medição', 'Registra leituras diárias (início/fim do dia) ou semanais dos 11 parâmetros físico-químicos da água com classificação automática contra as faixas zootécnicas da tilápia.'],
  ['histórico de medições', 'Lista cronológica de todas as leituras físico-químicas registradas nos viveiros, com status zootécnico acessível e opção de exportação em CSV.'],
  ['paleta de cores', 'Personaliza a identidade visual Material Design 3 (4 paletas em modo claro ou escuro), salva automaticamente no dispositivo.'],
  ['portabilidade & backup', 'Permite exportar ou importar o backup completo multi-lote em JSON v2, restaurar o modelo Projeto 10.000 Tilápias ou limpar os dados locais.'],

  // Gráficos & Relatórios
  ['confronto projetado vs. realizado', 'Resume o desempenho real de campo frente ao planejado: estoque vivo real, sobrevivência, consumo acumulado, biomassa real e FCA Real vs. Projetada.'],
  ['resumo executivo consolidado', 'Visão integrada de todo o ciclo (DRE de 9 centros, vendas/despescas, desembolso com juros/ROI e resumo de qualidade da água), pronta para impressão PDF offline.'],
  ['campo: consumo projetado vs. realizado', 'Gráfico de barras duplas comparando a ração projetada (barra esquerda) com a ração efetivamente fornecida em campo (barra direita), por semana ou por mês.'],
  ['vendas & despescas por comprador', 'Mostra a participação de cada entrega/comprador no faturamento total realizado do lote.'],
  ['dre: distribuição dos 9 centros de custo', 'Evidencia o peso percentual de cada centro de custo no orçamento total do lote (na tilapicultura intensiva, a ração costuma representar ~60% a 70%).'],
  ['desembolso mensal: projetado vs. real', 'Compara a necessidade mensal de caixa planejada com os desembolsos reais ocorridos em cada mês do ciclo.'],
  ['qualidade da água: distribuição de status', 'Mostra a proporção de leituras hídricas classificadas como Ideal, Atenção ou Crítico dentro do filtro de viveiro selecionado.'],
  ['qualidade da água: tendência', 'Curva de evolução temporal das últimas medições do parâmetro físico-químico selecionado (pH, O₂D, Temperatura, Amônia, etc.).'],
  ['viabilidade econômica', 'Apresenta receita bruta estimada na despesca, custo total de produção, lucro/prejuízo líquido, margem, ROI e ponto de equilíbrio (R$/kg).'],
  ['previsão de compra de ração', 'Agrupa o consumo total de ração por tipo e granulometria e converte em quantidade inteira de sacos (arredondando para cima) para facilitar o pedido de compra.'],
  ['distribuição de custo por fase', 'Mostra quanto cada fase de cultivo (ex.: Alevinos, Recria, Engorda) representa no custo total de ração do programa.'],
  ['consumo vs. ganho de biomassa', 'Compara a quantidade de ração fornecida (kg) com o ganho de biomassa esperado (kg) em cada semana ou mês. Quanto mais próximas as barras, melhor a conversão alimentar (FCA).'],
  ['consumo vs. biomassa por semana', 'Detalha semanalmente, dentro desta fase específica, o volume de ração ofertada (kg) frente ao ganho de biomassa projetado (kg).'],
  ['curva de peso final por semana', 'Exibe a trajetória de crescimento do peso médio individual (g) ao final de cada semana da fase, sincronizada com o custo semanal de ração.'],

  // KPIs e Métricas
  ['custo total projetado', 'Soma do custo projetado de ração (ou total da DRE) para o período filtrado, junto ao custo médio por kg de biomassa produzida.'],
  ['consumo total de ração', 'Volume acumulado de ração (kg) previsto para alimentar o lote ao longo das semanas exibidas no filtro.'],
  ['ganho de biomassa', 'Acréscimo total de peso vivo (kg) projetado para o lote no intervalo selecionado, calculado pela evolução do peso médio × peixes vivos.'],
  ['conversão alimentar global', 'FCA (Fator de Conversão Alimentar): kg de ração consumidos para produzir 1 kg de peixe. Valores menores indicam maior eficiência zootécnica (referência tilápia: 1,2 a 1,6).'],
  ['receita bruta estimada', 'Faturamento projetado na despesca: biomassa comercial final (kg) multiplicada pelo preço de venda (R$/kg vivo).'],
  ['custo total de produção', 'Soma do custo de ração com custo de alevinos e demais custos operacionais informados no planejamento.'],
  ['lucro líquido projetado', 'Diferença entre a receita bruta estimada e o custo total de produção, acompanhada da margem líquida (%) e do ROI (%).'],
  ['prejuízo projetado', 'Indica que o custo total estimado supera a receita bruta prevista nas premissas atuais de preço de venda e mortalidade.'],
  ['ponto de equilíbrio', 'Preço mínimo de venda (R$/kg vivo) necessário para cobrir 100% dos custos de produção sem lucro nem prejuízo.'],
  ['estoque vivo', 'Quantidade atual de peixes vivos no lote: Quantidade Inicial menos Mortalidade Acumulada menos Vendas Acumuladas.'],
  ['consumo real acumulado', 'Total de ração efetivamente fornecida em campo (kg) e percentual executado em relação ao planejado.'],
  ['biomassa real', 'Biomassa viva estimada com base no estoque vivo atual multiplicado pelo último peso médio real (PM) aferido em biometria.'],
  ['fca real vs. projetada', 'Compara a conversão alimentar efetiva de campo (consumo real / ganho real de biomassa) com a meta projetada no plano alimentar.'],
  ['aporte acumulado c/ juros', 'Soma de todos os desembolsos mensais capitalizados mês a mês pela taxa de juros composta informada.'],
  ['crédito pelo repasse', 'Parcela do resultado líquido da produção destinada ao investidor conforme o percentual de repasse acordado.'],
  ['crédito total do investidor', 'Valor total a receber pelo investidor ao fim do ciclo: devolução dos aportes corrigidos por juros + repasse do resultado.'],
  ['roi bruto vs. roi c/ juros', 'Retorno percentual sobre o capital desembolsado puro (ROI Bruto) comparado ao retorno sobre o capital já corrigido pelos juros compostos (ROI c/ Juros).'],
  ['total de leituras', 'Quantidade total de medições físico-químicas registradas nos viveiros monitorados.'],
  ['alertas críticos', 'Medições fora dos limites de segurança da espécie (ex.: O₂D < 3 mg/L, Amônia ≥ 0,2 mg/L, Temp < 17 °C) que exigem ação corretiva imediata.'],
  ['alertas de atenção', 'Medições fora da faixa ideal, mas ainda dentro da zona tolerável; requerem acompanhamento próximo.'],
  ['consumo da fase', 'Soma de toda a ração projetada (kg) para as semanas que compõem esta fase de cultivo.'],
  ['ca da fase', 'Conversão Alimentar média (kg de ração / kg de ganho) específica desta fase de cultivo.'],
  ['faixa de peso', 'Intervalo de peso médio individual (g) dos peixes desde o início até o término desta fase.'],

  // Campos de Formulário & Filtros
  ['código do lote', 'Identificador curto do lote produtivo (ex.: Lote 1, Lote 2026-A) para diferenciação no histórico e relatórios.'],
  ['espécie', 'Espécie cultivada no lote (ex.: Tilápia, Tambaqui, Pintado), usada para organização e referência zootécnica.'],
  ['data de povoamento', 'Data em que os alevinos/juvenis foram estocados nos tanques; gera automaticamente o calendário semanal (Seg–Dom) do ciclo.'],
  ['quantidade calculada', 'População recomendada pela calculadora de povoamento com base na biomassa-alvo por tanque e peso final desejado.'],
  ['quantidade estocada', 'Número efetivo de peixes colocados nos tanques no povoamento; serve de base para todos os cálculos do programa alimentar.'],
  ['mortalidade estimada', 'Percentual estimado de perda populacional ao longo do ciclo, aplicado progressivamente semana a semana na projeção.'],
  ['peso do saco', 'Peso unitário da embalagem de ração (padrão 25 kg) utilizado para calcular a previsão de compra em sacos inteiros.'],
  ['preço de venda', 'Valor estimado ou praticado de comercialização do peixe vivo (R$/kg) usado no cálculo de receita e ROI.'],
  ['taxa de juros mensal', 'Taxa mensal de remuneração do capital de giro (juros compostos a.m.) aplicada sobre o saldo acumulado de aportes no fluxo de desembolso.'],
  ['repasse do resultado', 'Percentual do resultado líquido da produção repassado ao investidor/sócio além da devolução dos aportes.'],
  ['filtrar por fase', 'Restringe KPIs, gráficos e tabelas do relatório apenas às semanas pertencentes à fase de cultivo selecionada.'],
  ['semana inicial', 'Define a primeira semana do intervalo exibido nos gráficos, KPIs e tabelas do relatório.'],
  ['semana final', 'Define a última semana do intervalo exibido nos gráficos, KPIs e tabelas do relatório.'],
  ['viveiro (campo / água)', 'Filtra os dados de arraçoamento de campo e medições de qualidade da água para um tanque específico (TE 01..N).'],
  ['módulo / visão', 'Alterna a exibição do relatório entre Tudo ou um módulo específico (Zootécnico, Campo, Financeiro & DRE ou Qualidade da Água).'],
  ['agrupamento dos gráficos', 'Alterna a escala horizontal dos gráficos temporais entre visualização Por Semana (S1..S31) e consolidado Por Mês (M01..M07).'],
];

function normalizarTexto(txt) {
  return String(txt || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function obterDescricaoAjuda(titulo) {
  const norm = normalizarTexto(titulo);
  if (!norm) return 'Informação técnica do sistema de gestão de piscicultura.';
  for (const [chave, desc] of GLOSSARIO_AJUDA) {
    if (norm.includes(chave)) return desc;
  }
  return `Indicador ou seção "${titulo.trim()}" pertencente ao ciclo produtivo ativo do lote.`;
}

export class HelpPopoverManager {
  constructor() {
    this.dialog = null;
    this.titleEl = null;
    this.bodyEl = null;
    this._observer = null;
    this._raf = null;
  }

  inicializar() {
    this._garantirDialog();
    this.aprimorarElemento(document.body);

    if (typeof MutationObserver === 'function') {
      this._observer = new MutationObserver(() => {
        if (this._raf) return;
        this._raf = window.requestAnimationFrame(() => {
          this._raf = null;
          this.aprimorarElemento(document.body);
        });
      });
      this._observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  _garantirDialog() {
    let dlg = document.getElementById('modal-term-help');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'modal-term-help';
      dlg.className = 'term-help-dialog no-print';
      dlg.setAttribute('aria-labelledby', 'term-help-dialog-title');
      dlg.innerHTML = `
        <div class="term-help-dialog-inner">
          <div class="term-help-dialog-head">
            <h3 id="term-help-dialog-title"></h3>
            <button type="button" class="btn btn-outline btn-icon term-help-close" aria-label="Fechar explicação">&times;</button>
          </div>
          <p id="term-help-dialog-body" class="term-help-dialog-body"></p>
        </div>
      `;
      document.body.appendChild(dlg);

      dlg.querySelector('.term-help-close')?.addEventListener('click', () => dlg.close());
      dlg.addEventListener('click', (evt) => {
        if (evt.target === dlg) dlg.close();
      });
    }
    this.dialog = dlg;
    this.titleEl = dlg.querySelector('#term-help-dialog-title');
    this.bodyEl = dlg.querySelector('#term-help-dialog-body');
  }

  abrir(titulo, descricao) {
    if (!this.dialog) this._garantirDialog();
    if (this.titleEl) this.titleEl.textContent = titulo;
    if (this.bodyEl) this.bodyEl.textContent = descricao || obterDescricaoAjuda(titulo);
    if (typeof this.dialog.showModal === 'function') {
      if (!this.dialog.open) this.dialog.showModal();
    }
  }

  aprimorarElemento(raiz) {
    if (!raiz || !(raiz instanceof Element)) return;
    const seletores = [
      '.card-title',
      '.phase-chart-title',
      '.kpi-label',
      '.roi-label',
      '.lote-subpanel-title',
      '.phase-kpi-mini > span',
      '.field > label',
    ].join(', ');

    raiz.querySelectorAll(seletores).forEach((el) => {
      if (el.dataset.helpBound === 'true') return;
      if (el.closest('template') || el.closest('#modal-term-help')) return;
      const texto = el.textContent?.trim();
      if (!texto || texto.length < 2) return;

      el.dataset.helpBound = 'true';
      const descricao = el.getAttribute('data-help') || obterDescricaoAjuda(texto);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'term-help-btn';
      btn.title = `Clique para ver a explicação: ${texto}`;
      btn.setAttribute('aria-label', `${texto} — clique para explicação`);

      const txtSpan = document.createElement('span');
      txtSpan.textContent = texto;
      const qIcon = document.createElement('span');
      qIcon.className = 'term-help-icon no-print';
      qIcon.setAttribute('aria-hidden', 'true');
      qIcon.textContent = '?';

      btn.append(txtSpan, qIcon);
      btn.addEventListener('click', (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        this.abrir(texto, descricao);
      });

      el.textContent = '';
      el.appendChild(btn);
    });
  }
}
