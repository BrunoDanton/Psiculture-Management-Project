import { FormulasAlimentares } from './formulas.js';

/**
 * Fábrica responsável por instanciar a estrutura normalizada de períodos e fases.
 */
export class PeriodoFactory {
  criarFase(faseDeCultivo, indice, dadosDaFase) {
    return {
      produtoRacao: {
        descrição: dadosDaFase.descricaoRacao ?? null,
        granulometria: dadosDaFase.granulometria ?? null,
      },
      faseDeCultivo,
      preçoProjetadoDaRaçãoKg: dadosDaFase.precoRacao ?? null,
      peso: {
        de: dadosDaFase.peso?.de ?? null,
        ate: dadosDaFase.peso?.ate ?? null,
      },
      diasDaFase: dadosDaFase.dias ?? null,
      semanaDeCriacao: indice + 1,
      peixesVivosSemana: null,
      tratos: {
        tratoDiário: dadosDaFase.tratoDiario ?? null,
        QtdTratosPorDia: dadosDaFase.tratosPorDia ?? null,
      },
      raçãoDiariaPorTrato: null,
      raçãoDiariaQtdPeixes: null,
      consumoDeRação: {
        semanalProjetado: null,
        semanalProjetadoAcumulado: null,
      },
      conversaoAlimentar: {
        projetada: null,
        acumuladaProjetada: null,
      },
      custo: {
        custoProjetadoDaRação: null,
        custoTotalDoPeriodo: null,
        percentualDoPrograma: null,
      },
      ganhoDePesoMédioDoPeixe: {
        projetadoSemanaGramas: null,
        acumuladoSemanaGramas: null,
      },
      ganhoBiomassa: {
        projetadaSemanaKg: null,
        acumuladaSemanaKg: null,
      },
    };
  }

  criarFases(nomePeriodo, qtdFases, faseInicial = 0, arraysDeDados) {
    return Array.from({ length: qtdFases }, (_, i) =>
      this.criarFase(nomePeriodo, i + faseInicial, {
        descricaoRacao: arraysDeDados.descriçõesRacao[i],
        granulometria: arraysDeDados.granulometrias[i],
        precoRacao: arraysDeDados.precosRacao[i],
        peso: arraysDeDados.pesos[i],
        dias: arraysDeDados.diasPorFase[i],
        tratoDiario: arraysDeDados.tratosDiarios[i],
        tratosPorDia: arraysDeDados.tratosPorDia[i],
      })
    );
  }

  criarPeriodo(nomePeriodo, qtdFases, faseInicial = 0, arraysDeDados) {
    return {
      nomePeríodo: nomePeriodo,
      fases: this.criarFases(nomePeriodo, qtdFases, faseInicial, arraysDeDados),
    };
  }

  criarPeriodos(listaDePeriodos) {
    return listaDePeriodos.reduce(
      (acc, [nome, qtd, arraysDeDados]) => {
        const faseInicial = acc.totalFases;
        const novoPeriodo = this.criarPeriodo(nome, qtd, faseInicial, arraysDeDados);
        return {
          períodos: [...acc.períodos, novoPeriodo],
          totalFases: faseInicial + qtd,
        };
      },
      { períodos: [], totalFases: 0 }
    ).períodos;
  }
}

/**
 * Serviço de domínio responsável por calcular toda a projeção do programa alimentar,
 * incluindo mortalidade progressiva, compras em sacos e viabilidade financeira (ROI).
 */
export class ProgramaAlimentarCalculator {
  constructor(formulas = FormulasAlimentares, periodoFactory = new PeriodoFactory()) {
    this.formulas = formulas;
    this.periodoFactory = periodoFactory;
  }

  calcular(listaPeriodos, qtdPeixes, opcoes = {}) {
    const mortalidadePct = Math.max(0, Math.min(95, Number(opcoes.mortalidadePct) || 0));
    const estruturaInicial = this.periodoFactory.criarPeriodos(listaPeriodos);
    const totalSemanas = estruturaInicial.reduce((acc, p) => acc + p.fases.length, 0);
    const periodosCalculados = this.calcularPeriodos(
      estruturaInicial,
      qtdPeixes,
      mortalidadePct,
      totalSemanas
    );
    const periodosComPreco = this.adicionarCustoTotalDoPeriodo(periodosCalculados);
    return this.adicionarPercentuais(periodosComPreco);
  }

  calcularPeixesVivosNaSemana(qtdInicial, mortalidadePct, semana, totalSemanas) {
    if (!mortalidadePct || totalSemanas <= 0) return qtdInicial;
    const fracaoPerda = (mortalidadePct / 100) * (semana / totalSemanas);
    return Math.max(0, Math.round(qtdInicial * (1 - fracaoPerda)));
  }

  calcularPeriodos(periodosIncompletos, qtdPeixes, mortalidadePct = 0, totalSemanas = 0) {
    return periodosIncompletos.reduce(
      (acumuladorGeral, periodoAtual) => {
        const resultadoFases = periodoAtual.fases.reduce(
          (acumuladorFase, faseAtual) => {
            const peixesVivos = this.calcularPeixesVivosNaSemana(
              qtdPeixes,
              mortalidadePct,
              faseAtual.semanaDeCriacao,
              totalSemanas
            );
            const novaFaseCompleta = this.calcularFase(faseAtual, peixesVivos, acumuladorFase);
            return {
              fasesCompletas: [...acumuladorFase.fasesCompletas, novaFaseCompleta],
              ultimoConsumoAcumulado: novaFaseCompleta.consumoDeRação.semanalProjetadoAcumulado,
              ultimaConversaoAcumulada: novaFaseCompleta.conversaoAlimentar.acumuladaProjetada,
              ultimoGanhoPesoAcumulado: novaFaseCompleta.ganhoDePesoMédioDoPeixe.acumuladoSemanaGramas,
              ultimaBiomassaAcumulada: novaFaseCompleta.ganhoBiomassa.acumuladaSemanaKg,
            };
          },
          {
            fasesCompletas: [],
            ultimoConsumoAcumulado: acumuladorGeral.ultimoConsumoTotal,
            ultimaConversaoAcumulada: acumuladorGeral.ultimaConversaoTotal,
            ultimoGanhoPesoAcumulado: acumuladorGeral.ultimoGanhoPesoTotal,
            ultimaBiomassaAcumulada: acumuladorGeral.ultimaBiomassaTotal,
          }
        );

        return {
          períodosCompletos: [
            ...acumuladorGeral.períodosCompletos,
            { ...periodoAtual, fases: resultadoFases.fasesCompletas },
          ],
          ultimoConsumoTotal: resultadoFases.ultimoConsumoAcumulado,
          ultimaConversaoTotal: resultadoFases.ultimaConversaoAcumulada,
          ultimoGanhoPesoTotal: resultadoFases.ultimoGanhoPesoAcumulado,
          ultimaBiomassaTotal: resultadoFases.ultimaBiomassaAcumulada,
        };
      },
      {
        períodosCompletos: [],
        ultimoConsumoTotal: 0,
        ultimaConversaoTotal: 0,
        ultimoGanhoPesoTotal: 0,
        ultimaBiomassaTotal: 0,
      }
    ).períodosCompletos;
  }

  calcularFase(faseAtual, qtdPeixes, acumuladorFase) {
    const racaoQtd = this.formulas.racaoDiariaQtdPeixes(
      faseAtual.peso.de,
      faseAtual.peso.ate
    )(qtdPeixes)(faseAtual.tratos.tratoDiário);

    const consumoSemanal = this.formulas.projecaoConsumoSemanal(racaoQtd)(faseAtual.diasDaFase);

    const conversaoProjetada = this.formulas.conversaoAlimentarProjetada(qtdPeixes)(
      consumoSemanal
    )(faseAtual.peso.de, faseAtual.peso.ate);

    const ganhoPeso = this.formulas.ganhoDePesoProjetado(
      faseAtual.peso.de,
      faseAtual.peso.ate
    );

    const biomassaProjetada = this.formulas.ganhoDeBiomassaProjetado(qtdPeixes)(ganhoPeso);

    const consumoAcumulado = this.formulas.projecaoConsumoAcumulado(
      acumuladorFase.ultimoConsumoAcumulado
    )(consumoSemanal);

    const ganhoPesoAcumulado = this.formulas.ganhoDePesoAcumulado(
      acumuladorFase.ultimoGanhoPesoAcumulado,
      ganhoPeso
    );

    const conversaoAcumulada = this.formulas.conversaoAlimentarAcumulada(
      acumuladorFase.ultimaConversaoAcumulada
    )(conversaoProjetada);

    const biomassaAcumulada = this.formulas.ganhoDeBiomassaAcumulado(
      acumuladorFase.ultimaBiomassaAcumulada,
      biomassaProjetada
    );

    return {
      ...faseAtual,
      peixesVivosSemana: qtdPeixes,
      raçãoDiariaQtdPeixes: racaoQtd,
      // Regra preservada do fluxo original (divide por tratoDiário; ver docs/architecture.md).
      raçãoDiariaPorTrato: this.formulas.racaoDiariaPorTrato(racaoQtd)(
        faseAtual.tratos.tratoDiário
      ),
      consumoDeRação: {
        semanalProjetado: consumoSemanal,
        semanalProjetadoAcumulado: consumoAcumulado,
      },
      conversaoAlimentar: {
        projetada: conversaoProjetada,
        acumuladaProjetada: conversaoAcumulada,
      },
      custo: {
        custoProjetadoDaRação: this.formulas.custoProjetadoDaRacao(
          faseAtual.preçoProjetadoDaRaçãoKg
        )(consumoSemanal),
        custoTotalDoPeriodo: null,
        percentualDoPrograma: null,
      },
      ganhoDePesoMédioDoPeixe: {
        projetadoSemanaGramas: ganhoPeso,
        acumuladoSemanaGramas: ganhoPesoAcumulado,
      },
      ganhoBiomassa: {
        projetadaSemanaKg: biomassaProjetada,
        acumuladaSemanaKg: biomassaAcumulada,
      },
    };
  }

  calcularCustoDoPeriodo(periodo) {
    return periodo.fases.reduce(
      (total, fase) => total + (fase.custo.custoProjetadoDaRação || 0),
      0
    );
  }

  adicionarCustoTotalDoPeriodo(periodos) {
    return periodos.map((periodo) => {
      const custoTotal = this.calcularCustoDoPeriodo(periodo);
      return {
        ...periodo,
        fases: periodo.fases.map((fase) => ({
          ...fase,
          custo: {
            ...fase.custo,
            custoTotalDoPeriodo: custoTotal,
          },
        })),
      };
    });
  }

  adicionarPercentuais(periodos) {
    const custoTotalDoPrograma = periodos.reduce(
      (total, periodo) => total + this.calcularCustoDoPeriodo(periodo),
      0
    );

    return periodos.map((periodo) => {
      const percentual =
        custoTotalDoPrograma > 0
          ? (this.calcularCustoDoPeriodo(periodo) / custoTotalDoPrograma) * 100
          : 0;

      return {
        ...periodo,
        fases: periodo.fases.map((fase) => ({
          ...fase,
          custo: {
            ...fase.custo,
            percentualDoPrograma: percentual,
          },
        })),
      };
    });
  }

  /**
   * Agrupa o consumo total de ração por produto + granulometria e calcula
   * a previsão de compra em sacos (padrão 25 kg).
   */
  calcularPrevisaoSacos(periodosCalculados, pesoSacoKg = 25) {
    const sacoKg = Math.max(1, Number(pesoSacoKg) || 25);
    const mapa = new Map();

    periodosCalculados.forEach((p) => {
      p.fases.forEach((f) => {
        const desc = (f.produtoRacao.descrição || 'Ração padrão').trim();
        const gran = (f.produtoRacao.granulometria || '—').trim();
        const chave = `${desc}__${gran}`;
        const atual = mapa.get(chave) || {
          descricao: desc,
          granulometria: gran,
          consumoKg: 0,
          custoTotal: 0,
        };
        atual.consumoKg += f.consumoDeRação.semanalProjetado || 0;
        atual.custoTotal += f.custo.custoProjetadoDaRação || 0;
        mapa.set(chave, atual);
      });
    });

    return [...mapa.values()].map((item) => ({
      ...item,
      sacos: Math.ceil(item.consumoKg / sacoKg),
      pesoSacoKg: sacoKg,
    }));
  }

  /**
   * Consolida KPIs executivos, previsão de compras em sacos, viabilidade financeira (ROI)
   * e séries prontas para os gráficos do dashboard.
   */
  resumir(periodosCalculados, financeiro = {}) {
    const todasFases = periodosCalculados.flatMap((p) => p.fases);
    const primeiraFase = todasFases[0];
    const ultimaFase = todasFases.at(-1);

    const totalSemanas = todasFases.length;
    const totalDias = todasFases.reduce((acc, f) => acc + (f.diasDaFase || 0), 0);
    const consumoTotalKg = ultimaFase?.consumoDeRação.semanalProjetadoAcumulado ?? 0;
    const biomassaTotalKg = ultimaFase?.ganhoBiomassa.acumuladaSemanaKg ?? 0;
    const pesoFinalGramas = ultimaFase?.peso.ate ?? 0;
    const peixesFinais = ultimaFase?.peixesVivosSemana ?? 0;
    const biomassaFinalDespescaKg = (peixesFinais * pesoFinalGramas) / 1000;

    const custoRacaoTotal = periodosCalculados.reduce(
      (acc, p) => acc + this.calcularCustoDoPeriodo(p),
      0
    );
    const conversaoGlobal = biomassaTotalKg > 0 ? consumoTotalKg / biomassaTotalKg : 0;
    const custoPorKgPeixe = biomassaTotalKg > 0 ? custoRacaoTotal / biomassaTotalKg : 0;

    // Viabilidade Financeira (ROI)
    const precoVendaKg = Math.max(0, Number(financeiro.precoVendaKg) || 0);
    const custoAlevinos = Math.max(0, Number(financeiro.custoAlevinos) || 0);
    const outrosCustos = Math.max(0, Number(financeiro.outrosCustos) || 0);
    const pesoSacoKg = Math.max(1, Number(financeiro.pesoSacoKg) || 25);

    const biomassaComercialKg =
      biomassaFinalDespescaKg > 0 ? biomassaFinalDespescaKg : biomassaTotalKg;
    const custoProducaoTotal = custoRacaoTotal + custoAlevinos + outrosCustos;
    const receitaBruta = biomassaComercialKg * precoVendaKg;
    const lucroLiquido = receitaBruta - custoProducaoTotal;
    const margemLiquidaPct = receitaBruta > 0 ? (lucroLiquido / receitaBruta) * 100 : 0;
    const roiPct = custoProducaoTotal > 0 ? (lucroLiquido / custoProducaoTotal) * 100 : 0;
    const pontoEquilibrioKg =
      biomassaComercialKg > 0 ? custoProducaoTotal / biomassaComercialKg : 0;

    const previsaoSacos = this.calcularPrevisaoSacos(periodosCalculados, pesoSacoKg);
    const totalSacos = previsaoSacos.reduce((acc, s) => acc + s.sacos, 0);

    const custosPorPeriodo = periodosCalculados.map((p) => {
      const custo = this.calcularCustoDoPeriodo(p);
      const percentual = custoRacaoTotal > 0 ? (custo / custoRacaoTotal) * 100 : 0;
      return {
        nome: p.nomePeríodo,
        custo,
        percentual,
        semanas: p.fases.length,
      };
    });

    const serieSemanal = todasFases.map((f) => ({
      semana: f.semanaDeCriacao,
      consumoKg: f.consumoDeRação.semanalProjetado,
      biomassaKg: f.ganhoBiomassa.projetadaSemanaKg,
      custo: f.custo.custoProjetadoDaRação,
    }));

    return {
      totalSemanas,
      totalDias,
      consumoTotalKg,
      biomassaTotalKg,
      biomassaFinalDespescaKg,
      pesoInicialGramas: primeiraFase?.peso.de ?? 0,
      pesoFinalGramas,
      peixesFinais,
      custoTotalReais: custoRacaoTotal,
      conversaoGlobal,
      custoPorKgPeixe,
      custosPorPeriodo,
      serieSemanal,
      previsaoSacos,
      totalSacos,
      pesoSacoKg,
      financeiro: {
        precoVendaKg,
        custoAlevinos,
        outrosCustos,
        custoRacaoTotal,
        custoProducaoTotal,
        receitaBruta,
        lucroLiquido,
        margemLiquidaPct,
        roiPct,
        pontoEquilibrioKg,
      },
    };
  }
}
