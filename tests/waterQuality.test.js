import { describe, expect, test } from 'bun:test';
import {
  PARAMETROS_AGUA,
  classificarParametroAgua,
  gerarCsvQualidadeAgua,
  resumirSaudeHidrica,
} from '../src/domain/waterQuality.js';

describe('WaterQuality (M06 — Monitoramento de Qualidade da Água)', () => {
  test('contempla exatamente os 11 parâmetros físico-químicos da planilha', () => {
    expect(PARAMETROS_AGUA).toHaveLength(11);
  });

  test('classifica corretamente Ideal, Atenção, Crítico e Sem dados', () => {
    expect(classificarParametroAgua('ph', 7.0).severidade).toBe('ideal');
    expect(classificarParametroAgua('ph', 6.2).severidade).toBe('atencao');
    expect(classificarParametroAgua('ph', 8.2).severidade).toBe('critico');

    expect(classificarParametroAgua('temperatura', 28).severidade).toBe('ideal');
    expect(classificarParametroAgua('temperatura', 15).severidade).toBe('critico');

    expect(classificarParametroAgua('oxigenio', 4.5).severidade).toBe('ideal');
    expect(classificarParametroAgua('oxigenio', 3.2).severidade).toBe('atencao');
    expect(classificarParametroAgua('oxigenio', 2.4).severidade).toBe('critico');

    expect(classificarParametroAgua('amonia', 0.05).severidade).toBe('ideal');
    expect(classificarParametroAgua('amonia', 0.15).severidade).toBe('atencao');
    expect(classificarParametroAgua('amonia', 0.25).severidade).toBe('critico');

    expect(classificarParametroAgua('nitrito', 0.35).severidade).toBe('critico');
    expect(classificarParametroAgua('nitrato', 55).severidade).toBe('critico');
    expect(classificarParametroAgua('tds', 350).severidade).toBe('ideal');
    expect(classificarParametroAgua('alcalinidade', 80).severidade).toBe('ideal');
    expect(classificarParametroAgua('dureza', 90).severidade).toBe('ideal');
    expect(classificarParametroAgua('salinidade', 0.5).severidade).toBe('ideal');
    expect(classificarParametroAgua('condutividade', 1.2).severidade).toBe('ideal');

    expect(classificarParametroAgua('ph', null).severidade).toBe('sem-dados');
  });

  test('consolida saúde hídrica por viveiro TE 01..N e gera CSV UTF-8', () => {
    const viveiros = [
      { id: 'viv_te01', codigo: 'TE 01' },
      { id: 'viv_te02', codigo: 'TE 02' },
    ];
    const medicoes = [
      { viveiroId: 'viv_te01', data: '2026-12-01', periodo: 'inicio', parametro: 'ph', valor: 7.0 },
      { viveiroId: 'viv_te02', data: '2026-12-01', periodo: 'inicio', parametro: 'oxigenio', valor: 2.1 },
      { viveiroId: 'viv_te02', data: '2026-12-01', periodo: 'inicio', parametro: 'amonia', valor: 0.12 },
    ];

    const resumo = resumirSaudeHidrica(medicoes, viveiros);
    expect(resumo.totalMedicoes).toBe(3);
    expect(resumo.totalCriticos).toBe(1);
    expect(resumo.totalAtencao).toBe(1);
    expect(resumo.porViveiro[0].statusGeral).toBe('ideal');
    expect(resumo.porViveiro[1].statusGeral).toBe('critico');

    const csv = gerarCsvQualidadeAgua(medicoes, viveiros);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('TE 02');
    expect(csv).toContain('Crítico');
  });
});
