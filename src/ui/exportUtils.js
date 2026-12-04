import { Formatador } from './dom.js';

/**
 * Gera texto estruturado pronto para compartilhamento no WhatsApp com tratadores e sócios.
 */
export function gerarResumoWhatsApp(dadosEntrada, periodosCompletos, resumo) {
  const linhas = [
    `*Plano Alimentar — ${dadosEntrada.nomeProjeto}*`,
    `Lote inicial: ${Formatador.inteiro(dadosEntrada.qtdPeixes)} peixes | Mortalidade est.: ${Formatador.numero(dadosEntrada.mortalidadePct || 0, 1)}% (${Formatador.inteiro(resumo.peixesFinais)} vivos na despesca)`,
    `Ciclo: ${resumo.totalSemanas} semanas (${resumo.totalDias} dias) | Peso final: ${Formatador.numero(resumo.pesoFinalGramas, 0)}g`,
    '',
    '*Resumo Zootécnico:*',
    `- Biomassa na despesca: ${Formatador.numero(resumo.biomassaFinalDespescaKg, 1)} kg`,
    `- Consumo total de ração: ${Formatador.numero(resumo.consumoTotalKg, 1)} kg (${resumo.totalSacos} sacos de ${resumo.pesoSacoKg} kg)`,
    `- Conversão Alimentar Global: ${Formatador.numero(resumo.conversaoGlobal, 2)}`,
    '',
    '*Previsão de Compra por Ração:*',
    ...resumo.previsaoSacos.map(
      (s) =>
        `- ${s.descricao} (${s.granulometria}): ${s.sacos} sacos (${Formatador.numero(s.consumoKg, 1)} kg) — ${Formatador.moeda(s.custoTotal)}`
    ),
  ];

  if (resumo.financeiro.precoVendaKg > 0) {
    linhas.push(
      '',
      '*Viabilidade Financeira (ROI):*',
      `- Receita Bruta (${Formatador.moeda(resumo.financeiro.precoVendaKg)}/kg): ${Formatador.moeda(resumo.financeiro.receitaBruta)}`,
      `- Custo Total de Produção: ${Formatador.moeda(resumo.financeiro.custoProducaoTotal)}`,
      `- Lucro Líquido Estimado: ${Formatador.moeda(resumo.financeiro.lucroLiquido)} (Margem: ${Formatador.percentual(resumo.financeiro.margemLiquidaPct)} | ROI: ${Formatador.percentual(resumo.financeiro.roiPct)})`,
      `- Ponto de Equilíbrio: ${Formatador.moeda(resumo.financeiro.pontoEquilibrioKg)}/kg`
    );
  }

  if (periodosCompletos.length > 0) {
    linhas.push('', '*Resumo por Fase:*');
    periodosCompletos.forEach((p) => {
      const fIni = p.fases[0];
      const fFim = p.fases.at(-1);
      const racaoDia = fIni ? `${Formatador.numero(fIni.raçãoDiariaQtdPeixes / 1000, 1)}–${Formatador.numero((fFim?.raçãoDiariaQtdPeixes || 0) / 1000, 1)} kg/dia` : '—';
      linhas.push(`- ${p.nomePeríodo}: ${p.fases.length} sem. | ${racaoDia}`);
    });
  }

  return linhas.join('\n');
}

/**
 * Gera CSV compatível com Excel PT-BR (UTF-8 BOM + separador ';').
 */
export function gerarCsvRelatorio(periodosCompletos) {
  const cabecalho = [
    'Fase',
    'Semana',
    'Peixes Vivos',
    'Peso De (g)',
    'Peso Ate (g)',
    'Racao',
    'Granulometria',
    'Racao Diaria (g)',
    'Por Trato (g)',
    'Consumo Semana (kg)',
    'Consumo Acum (kg)',
    'Biomassa Semana (kg)',
    'Biomassa Acum (kg)',
    'CA Semana',
    'Custo Semana (R$)',
  ];

  const linhas = [cabecalho.join(';')];
  periodosCompletos.forEach((p) => {
    p.fases.forEach((f) => {
      const cols = [
        `"${(p.nomePeríodo || '').replace(/"/g, '""')}"`,
        f.semanaDeCriacao,
        f.peixesVivosSemana ?? '',
        (f.peso.de ?? 0).toFixed(1).replace('.', ','),
        (f.peso.ate ?? 0).toFixed(1).replace('.', ','),
        `"${(f.produtoRacao.descrição || '').replace(/"/g, '""')}"`,
        `"${(f.produtoRacao.granulometria || '').replace(/"/g, '""')}"`,
        (f.raçãoDiariaQtdPeixes ?? 0).toFixed(0),
        (f.raçãoDiariaPorTrato ?? 0).toFixed(0),
        (f.consumoDeRação.semanalProjetado ?? 0).toFixed(2).replace('.', ','),
        (f.consumoDeRação.semanalProjetadoAcumulado ?? 0).toFixed(2).replace('.', ','),
        (f.ganhoBiomassa.projetadaSemanaKg ?? 0).toFixed(2).replace('.', ','),
        (f.ganhoBiomassa.acumuladaSemanaKg ?? 0).toFixed(2).replace('.', ','),
        (f.conversaoAlimentar.projetada ?? 0).toFixed(3).replace('.', ','),
        (f.custo.custoProjetadoDaRação ?? 0).toFixed(2).replace('.', ','),
      ];
      linhas.push(cols.join(';'));
    });
  });

  return `\uFEFF${linhas.join('\n')}`;
}
