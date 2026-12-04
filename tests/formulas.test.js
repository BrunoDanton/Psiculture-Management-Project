import { describe, expect, test } from 'bun:test';
import { FormulasAlimentares } from '../src/domain/formulas.js';

describe('FormulasAlimentares', () => {
  test('calcula ração diária total pelo peso médio e percentual do peso vivo', () => {
    // pesoMedio = (10 + 20) / 2 = 15g; 15 * 10000 * 5 / 100 = 7500g
    const result = FormulasAlimentares.racaoDiariaQtdPeixes(10, 20)(10000)(5);
    expect(result).toBe(7500);
  });

  test('calcula projeção de consumo semanal em kg', () => {
    // 7500g/dia * 7 dias / 1000 = 52.5 kg
    expect(FormulasAlimentares.projecaoConsumoSemanal(7500)(7)).toBe(52.5);
  });

  test('calcula ganho de peso e biomassa projetada em kg', () => {
    const ganhoPeso = FormulasAlimentares.ganhoDePesoProjetado(10, 20);
    expect(ganhoPeso).toBe(10);
    expect(FormulasAlimentares.ganhoDeBiomassaProjetado(10000)(ganhoPeso)).toBe(100);
  });

  test('calcula conversão alimentar projetada e protege contra ganho zero', () => {
    expect(FormulasAlimentares.conversaoAlimentarProjetada(10000)(52.5)(10, 20)).toBeCloseTo(0.525, 5);
    expect(FormulasAlimentares.conversaoAlimentarProjetada(10000)(52.5)(20, 20)).toBe(0);
    expect(FormulasAlimentares.conversaoAlimentarProjetada(10000)(52.5)(25, 20)).toBe(0);
  });

  test('calcula custo projetado da ração e protege divisão por zero por trato', () => {
    expect(FormulasAlimentares.custoProjetadoDaRacao(6.5)(100)).toBe(650);
    expect(FormulasAlimentares.racaoDiariaPorTrato(7500)(5)).toBe(1500);
    expect(FormulasAlimentares.racaoDiariaPorTrato(7500)(0)).toBe(0);
  });
});
