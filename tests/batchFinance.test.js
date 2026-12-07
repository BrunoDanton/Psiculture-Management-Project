import { describe, expect, test } from 'bun:test';
import {
  calcularCronogramaMensalRacao,
  calcularDreLote,
  gerarLancamentosRecorrentes,
} from '../src/domain/batchFinance.js';
import { ProgramaAlimentarCalculator } from '../src/domain/calculator.js';
import { calcularAcompanhamentoCampo } from '../src/domain/fieldTracking.js';
import { criarPlanoExemplo } from '../src/domain/presets.js';

describe('BatchFinance (M03 — Cronograma Mensal & DRE do Lote)', () => {
  test('reproduz DRE completa da planilha Projeto 10.000 Tilápias (9 centros de custo)', () => {
    const calc = new ProgramaAlimentarCalculator();
    const plano = criarPlanoExemplo('projeto10000');
    const periodos = calc.calcular(plano.periodos, plano.qtdPeixes);
    const { semanas } = calcularAcompanhamentoCampo({
      periodosCalculados: periodos,
      qtdInicial: plano.qtdPeixes,
      dataPovoamento: plano.dataPovoamento,
    });

    const cronograma = calcularCronogramaMensalRacao({ semanasCampo: semanas, diasPorSemana: 7 });
    expect(cronograma.totalProjetadoKg).toBeCloseTo(13518.787, 1);
    expect(cronograma.totalProjetadoReais).toBeCloseTo(73471.49, 1);

    // Custos da aba 'Custos e resultados do lote':
    // Alevinos: 3000, Mão de obra: 8x1800=14400, Energia: 7x1000=7000, Combustível: 8x500=4000,
    // Manutenção: 7x300=2100, Medicamentos: 3000+3000+2300=8300, Administração: 7x100=700
    const custosManuais = [
      ...gerarLancamentosRecorrentes({ categoria: 'alevinos', valorUnitario: 3000, mesInicio: 1, mesFim: 1 }),
      ...gerarLancamentosRecorrentes({ categoria: 'maoDeObra', valorUnitario: 1800, mesInicio: 1, mesFim: 8 }),
      ...gerarLancamentosRecorrentes({ categoria: 'energia', valorUnitario: 1000, mesInicio: 1, mesFim: 7 }),
      ...gerarLancamentosRecorrentes({ categoria: 'combustivel', valorUnitario: 500, mesInicio: 1, mesFim: 8 }),
      ...gerarLancamentosRecorrentes({ categoria: 'manutencao', valorUnitario: 300, mesInicio: 1, mesFim: 7 }),
      ...gerarLancamentosRecorrentes({ categoria: 'medicamentos', valorUnitario: 3000, mesInicio: 1, mesFim: 1 }),
      ...gerarLancamentosRecorrentes({ categoria: 'medicamentos', valorUnitario: 3000, mesInicio: 3, mesFim: 3 }),
      ...gerarLancamentosRecorrentes({ categoria: 'medicamentos', valorUnitario: 2300, mesInicio: 5, mesFim: 5 }),
      ...gerarLancamentosRecorrentes({ categoria: 'administracao', valorUnitario: 100, mesInicio: 1, mesFim: 7 }),
    ];

    const dre = calcularDreLote({
      cronogramaRacao: cronograma,
      custosManuais,
      resumoVendas: { pesoTotalKg: 0, qtdPeixesVendidos: 0, faturamentoTotal: 0 },
      qtdPeixesInicial: 10000,
      pesoMedioDespescaKg: 0.85,
      precoVendaProjetadoKg: 20,
    });

    expect(dre.totalGeralProjetado).toBeCloseTo(112971.49, 1);
    expect(dre.faturamentoProjetado).toBeCloseTo(170000, 1);
    expect(dre.resultadoProjetado).toBeCloseTo(57028.51, 1);
    expect(dre.unitariosProjetado.custoPorPeixe).toBeCloseTo(11.3, 2);
    expect(dre.unitariosProjetado.custoPorKg).toBeCloseTo(13.29, 2);
    expect(dre.unitariosProjetado.resultadoPorPeixe).toBeCloseTo(5.7, 2);
    expect(dre.unitariosProjetado.resultadoPorKg).toBeCloseTo(6.71, 2);
    expect(dre.centros).toHaveLength(9);

    const racao = dre.centros.find((c) => c.id === 'racao');
    expect(racao?.pctProjetado).toBeCloseTo(65.04, 1);
  });

  test('protege unitários contra divisão por zero quando não há vendas ou peixes', () => {
    const dre = calcularDreLote({
      cronogramaRacao: { totalProjetadoReais: 0, totalRealReais: 0 },
      custosManuais: [],
      qtdPeixesInicial: 0,
    });
    expect(dre.unitariosProjetado.custoPorKg).toBe(0);
    expect(dre.unitariosReal.custoPorKg).toBe(0);
  });
});
