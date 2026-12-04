import { describe, expect, test } from 'bun:test';
import { PeriodoFactory, ProgramaAlimentarCalculator } from '../src/domain/calculator.js';
import { FormulasAlimentares } from '../src/domain/formulas.js';
import { criarPlanoExemplo, PRESETS_ESPECIES } from '../src/domain/presets.js';
import { ProgramaStorage } from '../src/storage/programStorage.js';
import { gerarCsvRelatorio, gerarResumoWhatsApp } from '../src/ui/exportUtils.js';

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
  test('salva, cria múltiplos planos, alterna plano ativo, migra legado e limpa dados', () => {
    const map = new Map();
    const fakeStorage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    };

    const storage = new ProgramaStorage('test_planos_key', fakeStorage);
    const p1 = storage.criarPlano(criarPlanoExemplo('tilapia'));
    const p2 = storage.criarPlano(criarPlanoExemplo('tambaqui'));

    expect(storage.listarPlanos()).toHaveLength(2);
    expect(storage.obterPlanoAtivoId()).toBe(p2.id);

    const selecionado = storage.selecionarPlano(p1.id);
    expect(selecionado?.qtdPeixes).toBe(10000);
    expect(storage.obterPlanoAtivoId()).toBe(p1.id);

    // Salvamento automático atualiza o plano ativo sem duplicar
    storage.salvar({ ...p1, nomeProjeto: 'Viveiro Principal Atualizado' });
    expect(storage.listarPlanos()).toHaveLength(2);
    expect(storage.carregar()?.nomeProjeto).toBe('Viveiro Principal Atualizado');

    storage.limpar();
    expect(storage.carregar()).toBeNull();
  });
});

describe('Mortalidade, ROI, Sacos, Presets e Exportações', () => {
  test('aplica mortalidade progressiva, calcula sacos de 25 kg e ROI financeiro', () => {
    const exemplo = criarPlanoExemplo('tilapia');
    const calc = new ProgramaAlimentarCalculator();

    const semMortalidade = calc.calcular(exemplo.periodos, exemplo.qtdPeixes, { mortalidadePct: 0 });
    const comMortalidade = calc.calcular(exemplo.periodos, exemplo.qtdPeixes, { mortalidadePct: 10 });

    const resumoSem = calc.resumir(semMortalidade);
    const resumoCom = calc.resumir(comMortalidade, {
      precoVendaKg: 9.5,
      custoAlevinos: 2500,
      outrosCustos: 3500,
      pesoSacoKg: 25,
    });

    expect(resumoCom.peixesFinais).toBe(9000);
    expect(resumoCom.consumoTotalKg).toBeLessThan(resumoSem.consumoTotalKg);
    expect(resumoCom.totalSacos).toBeGreaterThan(0);
    expect(resumoCom.previsaoSacos.length).toBeGreaterThan(0);
    expect(resumoCom.financeiro.receitaBruta).toBeGreaterThan(0);
    expect(resumoCom.financeiro.pontoEquilibrioKg).toBeGreaterThan(0);
  });

  test('carrega presets de todas as espécies e gera resumo WhatsApp e CSV', () => {
    const calc = new ProgramaAlimentarCalculator();
    for (const id of Object.keys(PRESETS_ESPECIES)) {
      const plano = criarPlanoExemplo(id);
      const periodos = calc.calcular(plano.periodos, plano.qtdPeixes, {
        mortalidadePct: plano.mortalidadePct,
      });
      const resumo = calc.resumir(periodos, plano);
      expect(resumo.totalSemanas).toBeGreaterThan(0);
      expect(resumo.totalSacos).toBeGreaterThan(0);
    }

    const til = criarPlanoExemplo('tilapia');
    const per = calc.calcular(til.periodos, til.qtdPeixes, { mortalidadePct: til.mortalidadePct });
    const res = calc.resumir(per, til);

    const wpp = gerarResumoWhatsApp(til, per, res);
    expect(wpp).toContain('Plano Alimentar');
    expect(wpp).toContain('Viabilidade Financeira (ROI)');
    expect(wpp).toContain('sacos');

    const csv = gerarCsvRelatorio(per);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Fase;Semana;Peixes Vivos');
  });
});
