import { describe, expect, test } from 'bun:test';
import { calcularFluxoDesembolso, calcularMatrizDesembolso } from '../src/domain/cashFlow.js';

describe('CashFlow (M04 — Fluxo de Desembolso, Juros Compostos & ROI)', () => {
  test('reproduz exatamente a aba Desembolso da planilha Projeto 10.000 Tilápias', () => {
    // Valores mensais exatos de desembolso da aba Desembolso (D14..K14)
    const cronogramaRacao = {
      totaisPorMes: [
        { mes: 1, projReais: 666.12, realReais: 0 },
        { mes: 2, projReais: 2618.84, realReais: 0 },
        { mes: 3, projReais: 7507.395, realReais: 0 },
        { mes: 4, projReais: 10410.687, realReais: 0 },
        { mes: 5, projReais: 14107.905, realReais: 0 },
        { mes: 6, projReais: 19066.10125, realReais: 0 },
        { mes: 7, projReais: 19094.4394375, realReais: 0 },
      ],
    };

    const custosManuais = [
      // Mês 1: Alevinos 3000 + Mão obra 1800 + Energia 1000 + Comb 500 + Manut 300 + Med 3000 + Adm 100 = 9700
      { categoria: 'alevinos', tipo: 'projetado', mesCompetencia: 1, total: 3000 },
      { categoria: 'medicamentos', tipo: 'projetado', mesCompetencia: 1, total: 3000 },
      { categoria: 'medicamentos', tipo: 'projetado', mesCompetencia: 3, total: 3000 },
      { categoria: 'medicamentos', tipo: 'projetado', mesCompetencia: 5, total: 2300 },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((m) => ({
        categoria: 'maoDeObra',
        tipo: 'projetado',
        mesCompetencia: m,
        total: 1800,
      })),
      ...[1, 2, 3, 4, 5, 6, 7].map((m) => ({
        categoria: 'energia',
        tipo: 'projetado',
        mesCompetencia: m,
        total: 1000,
      })),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((m) => ({
        categoria: 'combustivel',
        tipo: 'projetado',
        mesCompetencia: m,
        total: 500,
      })),
      ...[1, 2, 3, 4, 5, 6, 7].map((m) => ({
        categoria: 'manutencao',
        tipo: 'projetado',
        mesCompetencia: m,
        total: 300,
      })),
      ...[1, 2, 3, 4, 5, 6, 7].map((m) => ({
        categoria: 'administracao',
        tipo: 'projetado',
        mesCompetencia: m,
        total: 100,
      })),
    ];

    const fluxo = calcularFluxoDesembolso({
      cronogramaRacao,
      custosManuais,
      taxaJurosMensal: 0.02,
      percentualRepasse: 0.05,
      resultadoProducao: 57028.5123125,
      tipo: 'projetado',
    });

    expect(fluxo.meses).toHaveLength(8);
    expect(fluxo.totalDesembolso).toBeCloseTo(112971.49, 1);
    expect(fluxo.totalJuros).toBeCloseTo(9997.97, 1);
    expect(fluxo.aporteFinalComJuros).toBeCloseTo(122969.44, 1);
    expect(fluxo.creditoResultadoProducao).toBeCloseTo(2851.43, 1);
    expect(fluxo.creditoTotalNegocio).toBeCloseTo(125820.87, 1);
    expect(fluxo.roiBrutoPct).toBeCloseTo(11.374, 2);
    expect(fluxo.roiComJurosPct).toBeCloseTo(2.319, 2);
  });

  test('trata taxa de juros 0%, desembolso zerado e prejuízo sem NaN ou Infinity', () => {
    const matriz = calcularMatrizDesembolso({
      cronogramaRacao: { totaisPorMes: [] },
      custosManuais: [],
      taxaJurosMensal: 0,
      percentualRepasse: 0.05,
      dre: { resultadoProjetado: -5000, resultadoReal: 0 },
    });

    expect(matriz.projetado.totalDesembolso).toBe(0);
    expect(matriz.projetado.totalJuros).toBe(0);
    expect(matriz.projetado.roiBrutoPct).toBe(0);
    expect(matriz.projetado.roiComJurosPct).toBe(0);
    expect(Number.isFinite(matriz.projetado.creditoTotalNegocio)).toBe(true);
  });
});
