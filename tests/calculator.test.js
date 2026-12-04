import { describe, expect, test } from 'bun:test';
import { PeriodoFactory, ProgramaAlimentarCalculator } from '../src/domain/calculator.js';
import { FormulasAlimentares } from '../src/domain/formulas.js';
import { criarPlanoExemplo } from '../src/domain/presets.js';
import { ProgramaStorage } from '../src/storage/programStorage.js';

describe('ProgramaAlimentarCalculator', () => {
  test('calcula todas as fases do modelo padrão com soma percentual igual a 100%', () => {
    const exemplo = criarPlanoExemplo();
    const calc = new ProgramaAlimentarCalculator(FormulasAlimentares, new PeriodoFactory());

    const periodos = calc.calcular(exemplo.periodos, exemplo.qtdPeixes);
    expect(periodos).toHaveLength(3);

    const somaPercentuais = periodos.reduce(
      (acc, p) => acc + p.fases[0].custo.percentualDoPrograma,
      0
    );
    expect(somaPercentuais).toBeCloseTo(100, 6);

    const resumo = calc.resumir(periodos);
    expect(resumo.totalSemanas).toBe(9);
    expect(resumo.totalDias).toBe(63);
    expect(resumo.pesoFinalGramas).toBe(820);
    expect(resumo.biomassaTotalKg).toBeCloseTo(8150, 4);
    expect(resumo.custoTotalReais).toBeGreaterThan(0);
    expect(resumo.conversaoGlobal).toBeGreaterThan(0);
    expect(resumo.custosPorPeriodo).toHaveLength(3);
    expect(resumo.serieSemanal).toHaveLength(9);
  });

  test('acumula consumo e biomassa continuamente entre períodos distintos', () => {
    const calc = new ProgramaAlimentarCalculator();
    const entrada = [
      [
        'Fase A',
        1,
        {
          descriçõesRacao: ['Inicial'],
          granulometrias: ['2mm'],
          precosRacao: [5],
          pesos: [{ de: 10, ate: 20 }],
          diasPorFase: [7],
          tratosDiarios: [5],
          tratosPorDia: [4],
        },
      ],
      [
        'Fase B',
        1,
        {
          descriçõesRacao: ['Crescimento'],
          granulometrias: ['4mm'],
          precosRacao: [4],
          pesos: [{ de: 20, ate: 40 }],
          diasPorFase: [7],
          tratosDiarios: [4],
          tratosPorDia: [3],
        },
      ],
    ];

    const res = calc.calcular(entrada, 1000);
    const f1 = res[0].fases[0];
    const f2 = res[1].fases[0];

    expect(f1.semanaDeCriacao).toBe(1);
    expect(f2.semanaDeCriacao).toBe(2);
    expect(f2.ganhoBiomassa.acumuladaSemanaKg).toBeCloseTo(
      f1.ganhoBiomassa.projetadaSemanaKg + f2.ganhoBiomassa.projetadaSemanaKg,
      6
    );
    expect(f2.consumoDeRação.semanalProjetadoAcumulado).toBeCloseTo(
      f1.consumoDeRação.semanalProjetado + f2.consumoDeRação.semanalProjetado,
      6
    );
  });
});

describe('ProgramaStorage', () => {
  test('salva, carrega, valida e limpa dados em storage em memória', () => {
    const map = new Map();
    const fakeStorage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    };

    const storage = new ProgramaStorage('test_key', fakeStorage);
    const exemplo = criarPlanoExemplo();
    storage.salvar(exemplo);

    const carregado = storage.carregar();
    expect(carregado?.qtdPeixes).toBe(10000);
    expect(carregado?.periodos).toHaveLength(3);

    storage.limpar();
    expect(storage.carregar()).toBeNull();
  });
});
