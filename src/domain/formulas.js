/**
 * Regras matemáticas puras do plano alimentar zootécnico.
 *
 * Todas as funções são puras e determinísticas, preservando a lógica
 * matemática original do projeto Cantinho São José.
 */
export const FormulasAlimentares = Object.freeze({
  conversaoAlimentarAcumulada:
    (totalAnterior = 0) =>
    (conversaoAlimentarProjetada) =>
      totalAnterior + conversaoAlimentarProjetada,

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

  racaoDiariaPorTrato: (racaoDiariaQtdPeixes) => (divisorTrato) => {
    if (!divisorTrato || divisorTrato <= 0) {
      return 0;
    }
    return racaoDiariaQtdPeixes / divisorTrato;
  },

  racaoDiariaQtdPeixes:
    (pesoMinimo, pesoMaximo) =>
    (qtdPeixes) =>
    (tratoDiario) => {
      const pesoMedio = (pesoMinimo + pesoMaximo) / 2;
      return (pesoMedio * qtdPeixes * tratoDiario) / 100;
    },
});
