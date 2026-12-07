/**
 * Regras matemáticas puras do plano alimentar zootécnico.
 *
 * Todas as funções são puras e determinísticas, calibradas conforme
 * a planilha operacional (Projeto 10.000 Tilápias) — ver ADR-03.
 */
export const FormulasAlimentares = Object.freeze({
  conversaoAlimentarAcumulada:
    (consumoAcumuladoKg = 0) =>
    (biomassaAcumuladaKg = 0) => {
      if (!biomassaAcumuladaKg || biomassaAcumuladaKg <= 0) {
        return 0;
      }
      return consumoAcumuladoKg / biomassaAcumuladaKg;
    },

  conversaoAlimentarProjetada:
    (qtdPeixes) =>
    (projecaoConsumoSemanal) =>
    (pesoMinimo, pesoMaximo) => {
      const ganhoPesoIndividual = pesoMaximo - pesoMinimo;
      const ganhoBiomassaTotalGramas = ganhoPesoIndividual * qtdPeixes;

      if (ganhoBiomassaTotalGramas <= 0) {
        return 0;
      }

      const ganhoBiomassaTotalKg = ganhoBiomassaTotalGramas / 1000;
      return projecaoConsumoSemanal / ganhoBiomassaTotalKg;
    },

  custoProjetadoDaRacao: (precoDaRacao) => (projecaoConsumoSemanal) =>
    precoDaRacao * projecaoConsumoSemanal,

  ganhoDeBiomassaAcumulado: (totalAnterior = 0, ganhoDeBiomassaProjetado) =>
    totalAnterior + ganhoDeBiomassaProjetado,

  ganhoDeBiomassaProjetado: (qtdPeixes) => (ganhoDePesoProjetado) =>
    (ganhoDePesoProjetado * qtdPeixes) / 1000,

  ganhoDePesoAcumulado: (totalAnterior = 0, ganhoDePesoProjetado) =>
    totalAnterior + ganhoDePesoProjetado,

  ganhoDePesoProjetado: (pesoMinimo, pesoMaximo) => pesoMaximo - pesoMinimo,

  projecaoConsumoAcumulado:
    (consumoFaseAnterior = 0) =>
    (consumoFaseAtual) =>
      consumoFaseAnterior + consumoFaseAtual,

  projecaoConsumoSemanal:
    (racaoDiariaQtdPeixes) =>
    (diasDaFase = 7) =>
      (racaoDiariaQtdPeixes * diasDaFase) / 1000,

  racaoDiariaPorTrato: (racaoDiariaQtdPeixes) => (qtdTratosPorDia) => {
    if (!qtdTratosPorDia || qtdTratosPorDia <= 0) {
      return 0;
    }
    return racaoDiariaQtdPeixes / qtdTratosPorDia;
  },

  racaoDiariaQtdPeixes:
    (pesoMinimo, pesoMaximo) =>
    (qtdPeixes) =>
    (tratoDiario) => {
      const pesoMedio = (pesoMinimo + pesoMaximo) / 2;
      return (pesoMedio * qtdPeixes * tratoDiario) / 100;
    },

  /**
   * Calcula a quantidade recomendada de peixes para povoamento com base
   * na biomassa-alvo por tanque (kg), peso médio final de despesca (kg) e nº de tanques.
   */
  calcularPovoamentoRecomendado: ({
    biomassaPorTanqueKg = 2000,
    pesoMedioFinalKg = 0.85,
    qtdTanques = 4,
  } = {}) => {
    const biomassa = Number(biomassaPorTanqueKg);
    const pesoFinal = Number(pesoMedioFinalKg);
    const tanques = Number(qtdTanques);

    if (!Number.isFinite(biomassa) || !Number.isFinite(pesoFinal) || !Number.isFinite(tanques)) {
      return 0;
    }
    if (biomassa <= 0 || pesoFinal <= 0 || tanques <= 0) {
      return 0;
    }
    return (biomassa / pesoFinal) * tanques;
  },
});
