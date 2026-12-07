import { describe, expect, test } from 'bun:test';
import { ProgramaAlimentarCalculator } from '../src/domain/calculator.js';
import {
  calcularAcompanhamentoCampo,
  calcularCalendarioSemanas,
  somarConsumoDiarioSemana,
  validarBaixaEstoqueVivo,
} from '../src/domain/fieldTracking.js';
import { criarPlanoExemplo } from '../src/domain/presets.js';

describe('FieldTracking (M02 — Acompanhamento Real de Campo)', () => {
  test('gera calendário semanal Seg–Dom a partir da data de povoamento', () => {
    const cal = calcularCalendarioSemanas('2026-09-09', 2, 7);
    expect(cal).toHaveLength(2);
    expect(cal[0].inicio).toBe('2026-09-09');
    expect(cal[0].fim).toBe('2026-09-15');
    expect(cal[0].dias).toHaveLength(7);
    expect(cal[0].dias[0].data).toBe('2026-09-09');
    expect(cal[1].inicio).toBe('2026-09-16');
  });

  test('soma consumo diário e impede saldo negativo de estoque vivo', () => {
    const soma = somarConsumoDiarioSemana({
      segunda: 1.5,
      terca: 1.5,
      quarta: 2,
      quinta: 2,
      sexta: 2,
      sabado: 2,
      domingo: 1,
    });
    expect(soma).toBeCloseTo(12, 4);

    const ok = validarBaixaEstoqueVivo({
      qtdInicial: 10000,
      mortalidadeAcumulada: 100,
      vendasAcumuladas: 200,
      novaMortalidade: 50,
    });
    expect(ok.valido).toBe(true);
    expect(ok.saldoResultante).toBe(9650);

    const invalido = validarBaixaEstoqueVivo({
      qtdInicial: 1000,
      mortalidadeAcumulada: 900,
      vendasAcumuladas: 50,
      novaMortalidade: 100,
    });
    expect(invalido.valido).toBe(false);
    expect(invalido.saldoResultante).toBe(-50);
  });

  test('calcula % realizado, alertas de desvio, biomassa real e FCA Real vs Projetada', () => {
    const calc = new ProgramaAlimentarCalculator();
    const plano = criarPlanoExemplo('projeto10000');
    const periodos = calc.calcular(plano.periodos, plano.qtdPeixes);

    const resultado = calcularAcompanhamentoCampo({
      periodosCalculados: periodos,
      qtdInicial: 10000,
      dataPovoamento: '2026-09-09',
      tratosDiarios: [
        // Semana 1 projetado: 3.43 kg -> lancando 3.5 kg (normal)
        {
          semana: 1,
          viveiroId: 'viv_te01',
          segunda: 0.5,
          terca: 0.5,
          quarta: 0.5,
          quinta: 0.5,
          sexta: 0.5,
          sabado: 0.5,
          domingo: 0.5,
        },
        // Semana 2 projetado: 10.78 kg -> lancando 7 kg (subalimentacao > 15%)
        {
          semana: 2,
          viveiroId: 'viv_te01',
          segunda: 1,
          terca: 1,
          quarta: 1,
          quinta: 1,
          sexta: 1,
          sabado: 1,
          domingo: 1,
        },
      ],
      biometrias: [
        { semana: 1, mortalidadeFase: 50, dataBiometria: '2026-09-15', pesoMedioRealG: 0.8 },
        { semana: 2, mortalidadeFase: 50, dataBiometria: '2026-09-22', pesoMedioRealG: 1.6 },
      ],
    });

    const s1 = resultado.semanas[0];
    const s2 = resultado.semanas[1];

    expect(s1.consumoRealKg).toBeCloseTo(3.5, 4);
    expect(s1.alertaDesvio).toBe('normal');
    expect(s1.peixesVivosReais).toBe(9950);
    expect(s1.ganhoPesoRealG).toBeCloseTo(0.8, 4);
    expect(s1.ganhoBiomassaRealKg).toBeCloseTo(7.96, 2);
    expect(s1.fcaRealSemana).toBeCloseTo(3.5 / 7.96, 3);

    expect(s2.consumoRealKg).toBeCloseTo(7, 4);
    expect(s2.alertaDesvio).toBe('subalimentacao');
    expect(s2.peixesVivosReais).toBe(9900);
    expect(s2.ganhoPesoRealG).toBeCloseTo(0.8, 4);
    expect(s2.fcaRealAcumulada).toBeGreaterThan(0);

    expect(resultado.resumoCampo.peixesVivosAtual).toBe(9900);
    expect(resultado.resumoCampo.mortalidadeTotal).toBe(100);
    expect(resultado.resumoCampo.sobrevivenciaPct).toBeCloseTo(99, 2);
    expect(resultado.resumoCampo.semanasComApontamento).toBe(2);
  });
});
