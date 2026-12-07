import { describe, expect, test } from 'bun:test';
import { resumirVendas, validarNovaVenda } from '../src/domain/sales.js';

describe('Sales (M05 — Vendas de Peixes e Despescas)', () => {
  test('consolida múltiplas vendas parciais com peso médio e preço ponderado', () => {
    const resumo = resumirVendas([
      { data: '2026-12-01', comprador: 'Cliente A', pesoTotalKg: 1000, qtdPeixes: 1200, precoVendaKg: 20 },
      { data: '2026-12-10', comprador: 'Cliente B', pesoTotalKg: 2000, qtdPeixes: 2300, precoVendaKg: 21 },
    ]);

    expect(resumo.totalVendas).toBe(2);
    expect(resumo.pesoTotalKg).toBe(3000);
    expect(resumo.qtdPeixesVendidos).toBe(3500);
    expect(resumo.faturamentoTotal).toBe(62000);
    expect(resumo.pesoMedioVendaKg).toBeCloseTo(3000 / 3500, 4);
    expect(resumo.precoMedioPonderadoKg).toBeCloseTo(62000 / 3000, 4);
  });

  test('valida nova venda e impede exceder o estoque vivo disponível', () => {
    const ok = validarNovaVenda({
      pesoTotalKg: 850,
      qtdPeixes: 1000,
      precoVendaKg: 20,
      qtdInicial: 10000,
      mortalidadeTotal: 500,
      vendasJaRealizadas: 2000,
    });
    expect(ok.valido).toBe(true);
    expect(ok.saldoResultante).toBe(6500);
    expect(ok.faturamento).toBe(17000);

    const excede = validarNovaVenda({
      pesoTotalKg: 850,
      qtdPeixes: 8000,
      precoVendaKg: 20,
      qtdInicial: 10000,
      mortalidadeTotal: 500,
      vendasJaRealizadas: 2000,
    });
    expect(excede.valido).toBe(false);
  });
});
