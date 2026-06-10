(() => {
    'use strict';

    // ==========================================================
    // 1. FÓRMULAS PURAS
    // Responsabilidade única: manter as regras matemáticas do sistema.
    // As fórmulas abaixo preservam a lógica original do projeto.
    // ==========================================================

    const FormulasAlimentares = Object.freeze({
        conversaoAlimentarAcumulada: (totalAnterior = 0) => (conversaoAlimentarProjetada) =>
            totalAnterior + conversaoAlimentarProjetada,

        conversaoAlimentarProjetada: (qtdPeixes) => (projecaoConsumoSemanal) => (pesoMinimo, pesoMaximo) => {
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

        ganhoDePesoProjetado: (pesoMinimo, pesoMaximo) =>
            pesoMaximo - pesoMinimo,

        projecaoConsumoAcumulado: (consumoFaseAnterior = 0) => (consumoFaseAtual) =>
            consumoFaseAnterior + consumoFaseAtual,

        projecaoConsumoSemanal: (racaoDiariaQtdPeixes) => (diasDaFase = 7) =>
            (racaoDiariaQtdPeixes * diasDaFase) / 1000,

        racaoDiariaPorTrato: (racaoDiariaQtdPeixes) => (tratosDiarios) =>
            racaoDiariaQtdPeixes / tratosDiarios,

        racaoDiariaQtdPeixes: (pesoMinimo, pesoMaximo) => (qtdPeixes) => (tratoDiario) => {
            const pesoMedio = (pesoMinimo + pesoMaximo) / 2;
            return (pesoMedio * qtdPeixes * tratoDiario) / 100;
        }
    });

    // ==========================================================
    // 2. FÁBRICA DE PERÍODOS E FASES
    // Responsabilidade única: criar a estrutura de dados inicial.
    // ==========================================================

    class PeriodoFactory {
        criarFase(faseDeCultivo, indice, dadosDaFase) {
            return {
                produtoRacao: {
                    descrição: dadosDaFase.descricaoRacao ?? null,
                    granulometria: dadosDaFase.granulometria ?? null
                },

                faseDeCultivo,

                preçoProjetadoDaRaçãoKg: dadosDaFase.precoRacao ?? null,

                peso: {
                    de: dadosDaFase.peso?.de ?? null,
                    ate: dadosDaFase.peso?.ate ?? null
                },

                diasDaFase: dadosDaFase.dias ?? null,

                semanaDeCriacao: indice + 1,

                tratos: {
                    tratoDiário: dadosDaFase.tratoDiario ?? null,
                    QtdTratosPorDia: dadosDaFase.tratosPorDia ?? null
                },

                raçãoDiariaPorTrato: null,
                raçãoDiariaQtdPeixes: null,

                consumoDeRação: {
                    semanalProjetado: null,
                    semanalProjetadoAcumulado: null
                },

                conversaoAlimentar: {
                    projetada: null,
                    acumuladaProjetada: null
                },

                custo: {
                    custoProjetadoDaRação: null,
                    preçoDoPeríodo: null,
                    percentualDoPrograma: null
                },

                ganhoDePesoMédioDoPeixe: {
                    projetadoSemanaGramas: null,
                    acumuladoSemanaGramas: null
                },

                ganhoBiomassa: {
                    projetadaSemanaKg: null,
                    acumuladaSemanaKg: null
                }
            };
        }

        criarFases(nomePeriodo, qtdFases, faseInicial = 0, arraysDeDados) {
            return Array.from({ length: qtdFases }, (_, i) => {
                const dadosDaFaseAtual = {
                    descricaoRacao: arraysDeDados.descriçõesRacao[i],
                    granulometria: arraysDeDados.granulometrias[i],
                    precoRacao: arraysDeDados.precosRacao[i],
                    peso: arraysDeDados.pesos[i],
                    dias: arraysDeDados.diasPorFase[i],
                    tratoDiario: arraysDeDados.tratosDiarios[i],
                    tratosPorDia: arraysDeDados.tratosPorDia[i]
                };

                return this.criarFase(nomePeriodo, i + faseInicial, dadosDaFaseAtual);
            });
        }

        criarPeriodo(nomePeriodo, qtdFases, faseInicial = 0, arraysDeDados) {
            return {
                nomePeríodo: nomePeriodo,
                fases: this.criarFases(nomePeriodo, qtdFases, faseInicial, arraysDeDados)
            };
        }

        criarPeriodos(listaDePeriodos) {
            return listaDePeriodos.reduce((acc, [nome, qtd, arraysDeDados]) => {
                const faseInicial = acc.totalFases;
                const novoPeriodo = this.criarPeriodo(nome, qtd, faseInicial, arraysDeDados);

                return {
                    períodos: [...acc.períodos, novoPeriodo],
                    totalFases: faseInicial + qtd
                };
            }, { períodos: [], totalFases: 0 }).períodos;
        }
    }

    // ==========================================================
    // 3. SERVIÇO DE CÁLCULO
    // Responsabilidade única: aplicar as fórmulas e montar o relatório.
    // ==========================================================

    class ProgramaAlimentarCalculator {
        constructor(formulas, periodoFactory) {
            this.formulas = formulas;
            this.periodoFactory = periodoFactory;
        }

        calcular(listaPeriodos, qtdPeixes) {
            const estruturaInicial = this.periodoFactory.criarPeriodos(listaPeriodos);
            const periodosCalculados = this.calcularPeriodos(estruturaInicial, qtdPeixes);
            const periodosComPreco = this.adicionarCustoTotalDoPeriodo(periodosCalculados);
            return this.adicionarPercentuais(periodosComPreco);
        }

        calcularPeriodos(periodosIncompletos, qtdPeixes) {
            return periodosIncompletos.reduce((acumuladorGeral, periodoAtual) => {
                const resultadoFases = periodoAtual.fases.reduce((acumuladorFase, faseAtual) => {
                    const novaFaseCompleta = this.calcularFase(faseAtual, qtdPeixes, acumuladorFase);

                    return {
                        fasesCompletas: [...acumuladorFase.fasesCompletas, novaFaseCompleta],
                        ultimoConsumoAcumulado: novaFaseCompleta.consumoDeRação.semanalProjetadoAcumulado,
                        ultimaConversaoAcumulada: novaFaseCompleta.conversaoAlimentar.acumuladaProjetada,
                        ultimoGanhoPesoAcumulado: novaFaseCompleta.ganhoDePesoMédioDoPeixe.acumuladoSemanaGramas,
                        ultimaBiomassaAcumulada: novaFaseCompleta.ganhoBiomassa.acumuladaSemanaKg
                    };
                }, {
                    fasesCompletas: [],
                    ultimoConsumoAcumulado: acumuladorGeral.ultimoConsumoTotal,
                    ultimaConversaoAcumulada: acumuladorGeral.ultimaConversaoTotal,
                    ultimoGanhoPesoAcumulado: acumuladorGeral.ultimoGanhoPesoTotal,
                    ultimaBiomassaAcumulada: acumuladorGeral.ultimaBiomassaTotal
                });

                const novoPeriodoCompleto = {
                    ...periodoAtual,
                    fases: resultadoFases.fasesCompletas
                };

                return {
                    períodosCompletos: [...acumuladorGeral.períodosCompletos, novoPeriodoCompleto],
                    ultimoConsumoTotal: resultadoFases.ultimoConsumoAcumulado,
                    ultimaConversaoTotal: resultadoFases.ultimaConversaoAcumulada,
                    ultimoGanhoPesoTotal: resultadoFases.ultimoGanhoPesoAcumulado,
                    ultimaBiomassaTotal: resultadoFases.ultimaBiomassaAcumulada
                };
            }, {
                períodosCompletos: [],
                ultimoConsumoTotal: 0,
                ultimaConversaoTotal: 0,
                ultimoGanhoPesoTotal: 0,
                ultimaBiomassaTotal: 0
            }).períodosCompletos;
        }

        calcularFase(faseAtual, qtdPeixes, acumuladorFase) {
            const racaoQtd = this.formulas.racaoDiariaQtdPeixes(
                faseAtual.peso.de,
                faseAtual.peso.ate
            )(qtdPeixes)(faseAtual.tratos.tratoDiário);

            const consumoSemanal = this.formulas.projecaoConsumoSemanal(racaoQtd)(faseAtual.diasDaFase);

            const conversaoProjetada = this.formulas.conversaoAlimentarProjetada(qtdPeixes)(consumoSemanal)(
                faseAtual.peso.de,
                faseAtual.peso.ate
            );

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
                raçãoDiariaQtdPeixes: racaoQtd,

                // Mantido igual ao código original: divide pelo valor de tratoDiário.
                // Caso queira usar quantidade de tratos/dia, a regra de negócio precisa ser alterada depois.
                raçãoDiariaPorTrato: this.formulas.racaoDiariaPorTrato(racaoQtd)(faseAtual.tratos.tratoDiário),

                consumoDeRação: {
                    semanalProjetado: consumoSemanal,
                    semanalProjetadoAcumulado: consumoAcumulado
                },

                conversaoAlimentar: {
                    projetada: conversaoProjetada,
                    acumuladaProjetada: conversaoAcumulada
                },

                custo: {
                    custoProjetadoDaRação: this.formulas.custoProjetadoDaRacao(
                        faseAtual.preçoProjetadoDaRaçãoKg
                    )(consumoSemanal),
                    preçoDoPeríodo: null,
                    percentualDoPrograma: null
                },

                ganhoDePesoMédioDoPeixe: {
                    projetadoSemanaGramas: ganhoPeso,
                    acumuladoSemanaGramas: ganhoPesoAcumulado
                },

                ganhoBiomassa: {
                    projetadaSemanaKg: biomassaProjetada,
                    acumuladaSemanaKg: biomassaAcumulada
                }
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
                const novasFases = periodo.fases.map((fase) => ({
                    ...fase,
                    custo: {
                        ...fase.custo,
                        custoTotalDoPeriodo: custoTotal
                    }
                }));

                return {
                    ...periodo,
                    fases: novasFases
                };
            });
        }

        adicionarPercentuais(periodos) {
            const custoTotalDoPrograma = periodos.reduce(
                (total, periodo) => total + this.calcularCustoDoPeriodo(periodo),
                0
            );

            return periodos.map((periodo) => {
                const percentual = custoTotalDoPrograma > 0
                    ? (this.calcularCustoDoPeriodo(periodo) / custoTotalDoPrograma) * 100
                    : 0;

                const novasFases = periodo.fases.map((fase) => ({
                    ...fase,
                    custo: {
                        ...fase.custo,
                        percentualDoPrograma: percentual
                    }
                }));

                return {
                    ...periodo,
                    fases: novasFases
                };
            });
        }
    }

    // ==========================================================
    // 4. PERSISTÊNCIA
    // Responsabilidade única: salvar e recuperar dados do localStorage.
    // ==========================================================

    class ProgramaStorage {
        constructor(chave = 'dadosPiscicultura') {
            this.chave = chave;
        }

        carregar() {
            const dadosSalvosJSON = localStorage.getItem(this.chave);
            if (!dadosSalvosJSON) return null;

            try {
                return JSON.parse(dadosSalvosJSON);
            } catch (error) {
                console.error('Erro ao carregar dados salvos:', error);
                localStorage.removeItem(this.chave);
                return null;
            }
        }

        salvar({ qtdPeixes, diasPorFase, periodos }) {
            localStorage.setItem(this.chave, JSON.stringify({
                qtdPeixes,
                diasPorFase,
                periodos
            }));
        }
    }

    // ==========================================================
    // 5. UTILITÁRIOS DE DOM E FORMATAÇÃO
    // Responsabilidade única: operações auxiliares reaproveitáveis.
    // ==========================================================

    const Dom = Object.freeze({
        porId(id) {
            const elemento = document.getElementById(id);
            if (!elemento) {
                throw new Error(`Elemento não encontrado: #${id}`);
            }
            return elemento;
        },

        criar(tag, texto = '') {
            const elemento = document.createElement(tag);
            if (texto !== '') {
                elemento.textContent = texto;
            }
            return elemento;
        },

        limpar(elemento) {
            elemento.innerHTML = '';
        }
    });

    const Formatador = Object.freeze({
        numero(valor, casas = 0) {
            return Number(valor).toFixed(casas);
        },

        inteiro(valor) {
            return Number(valor).toFixed(0);
        },

        moeda(valor) {
            return `R$ ${Number(valor).toFixed(2)}`;
        },

        percentual(valor) {
            return `${Number(valor).toFixed(2)}%`;
        }
    });

    // ==========================================================
    // 6. VIEW DO FORMULÁRIO DINÂMICO
    // Responsabilidade única: ler e montar os campos do formulário.
    // ==========================================================

    class FormularioPlanoAlimentarView {
        constructor() {
            this.qtdPeixesInput = Dom.porId('qtdPeixes');
            this.tamanhoSemanaInput = Dom.porId('tamanhoSemana');
            this.containerPeriodosForm = Dom.porId('container-periodos-form');
            this.btnAdicionarPeriodo = Dom.porId('btn-adicionar-periodo');
            this.btnGerarRelatorio = Dom.porId('btn-gerar-relatorio');
            this.templatePeriodo = Dom.porId('template-periodo');
            this.templateFase = Dom.porId('template-fase');
        }

        aoAdicionarPeriodo(callback) {
            this.btnAdicionarPeriodo.addEventListener('click', callback);
        }

        aoGerarRelatorio(callback) {
            this.btnGerarRelatorio.addEventListener('click', callback);
        }

        aoInteragirComPeriodos() {
            this.containerPeriodosForm.addEventListener('click', (evento) => {
                const alvo = evento.target;

                if (!(alvo instanceof HTMLElement)) return;

                if (alvo.classList.contains('btn-adicionar-fase')) {
                    this.adicionarFaseEmPeriodo(alvo);
                    return;
                }

                if (alvo.classList.contains('btn-remover-fase')) {
                    alvo.parentElement?.remove();
                    return;
                }

                if (alvo.classList.contains('btn-remover-periodo')) {
                    alvo.parentElement?.remove();
                }
            });
        }

        adicionarPeriodo() {
            const novoPeriodoCard = this.templatePeriodo.content.firstElementChild.cloneNode(true);
            this.containerPeriodosForm.appendChild(novoPeriodoCard);
            return novoPeriodoCard;
        }

        adicionarFaseEmPeriodo(botaoAdicionarFase) {
            const containerFases = botaoAdicionarFase.previousElementSibling;
            if (!containerFases) return null;

            const novaFaseCard = this.criarFaseCard();
            const ultimaFase = containerFases.querySelector('.fase-card:last-child');

            if (ultimaFase) {
                this.copiarDadosDaUltimaFase(ultimaFase, novaFaseCard);
            }

            containerFases.appendChild(novaFaseCard);
            return novaFaseCard;
        }

        criarFaseCard() {
            return this.templateFase.content.firstElementChild.cloneNode(true);
        }

        copiarDadosDaUltimaFase(ultimaFase, novaFaseCard) {
            const pesoAteAnterior = ultimaFase.querySelector('.peso-ate').value;
            const inputsAnteriores = [...ultimaFase.querySelectorAll('input')];
            const novosInputs = [...novaFaseCard.querySelectorAll('input')];

            inputsAnteriores.forEach((input, indice) => {
                novosInputs[indice].value = input.value;
            });

            novaFaseCard.querySelector('.peso-de').value = pesoAteAnterior;
            novaFaseCard.querySelector('.peso-ate').value = '';
        }

        restaurarDados(dadosSalvos) {
            if (!dadosSalvos) return;

            this.qtdPeixesInput.value = dadosSalvos.qtdPeixes || 10000;
            this.tamanhoSemanaInput.value = dadosSalvos.diasPorFase || 7;

            if (!Array.isArray(dadosSalvos.periodos)) return;

            dadosSalvos.periodos.forEach(([nome, qtd, dados]) => {
                const periodoCard = this.adicionarPeriodo();
                periodoCard.querySelector('.nome-periodo').value = nome;

                const containerFases = periodoCard.querySelector('.container-fases');

                for (let i = 0; i < qtd; i += 1) {
                    const faseCard = this.criarFaseCard();
                    this.preencherFaseComDadosSalvos(faseCard, dados, i);
                    containerFases.appendChild(faseCard);
                }
            });
        }

        preencherFaseComDadosSalvos(faseCard, dados, indice) {
            faseCard.querySelector('.peso-de').value = dados.pesos[indice].de;
            faseCard.querySelector('.peso-ate').value = dados.pesos[indice].ate;
            faseCard.querySelector('.desc-racao').value = dados.descriçõesRacao[indice];
            faseCard.querySelector('.gran-racao').value = dados.granulometrias[indice];
            faseCard.querySelector('.preco-racao').value = dados.precosRacao[indice];
            faseCard.querySelector('.trato-diario').value = dados.tratosDiarios[indice];
            faseCard.querySelector('.tratos-dia').value = dados.tratosPorDia[indice];
        }

        obterDadosDoFormulario() {
            const qtdPeixes = parseFloat(this.qtdPeixesInput.value);
            const diasPorFase = parseInt(this.tamanhoSemanaInput.value, 10);

            const periodos = [...this.containerPeriodosForm.querySelectorAll('.periodo-card')].map((card) => {
                const nome = card.querySelector('.nome-periodo').value;
                const fasesCards = [...card.querySelectorAll('.fase-card')];
                const qtd = fasesCards.length;

                const dados = {
                    descriçõesRacao: fasesCards.map((fase) => fase.querySelector('.desc-racao').value),
                    granulometrias: fasesCards.map((fase) => fase.querySelector('.gran-racao').value),
                    precosRacao: fasesCards.map((fase) => parseFloat(fase.querySelector('.preco-racao').value)),
                    pesos: fasesCards.map((fase) => ({
                        de: parseFloat(fase.querySelector('.peso-de').value),
                        ate: parseFloat(fase.querySelector('.peso-ate').value)
                    })),
                    diasPorFase: Array(qtd).fill(diasPorFase),
                    tratosDiarios: fasesCards.map((fase) => parseFloat(fase.querySelector('.trato-diario').value)),
                    tratosPorDia: fasesCards.map((fase) => parseInt(fase.querySelector('.tratos-dia').value, 10))
                };

                return [nome, qtd, dados];
            });

            return {
                qtdPeixes,
                diasPorFase,
                periodos
            };
        }
    }

    // ==========================================================
    // 7. RENDERIZAÇÃO DO RELATÓRIO
    // Responsabilidade única: exibir resultados na tela.
    // ==========================================================

    class RelatorioRenderer {
        constructor() {
            this.containerPrincipal = document.querySelector('.container-principal');
            this.containerParametros = Dom.porId('container-parametros');
            this.containerTabelas = Dom.porId('container-tabelas');
        }

        exibir(listaPeriodosEntrada, periodosCompletos, qtdPeixes, diasPorSemana) {
            this.containerPrincipal.style.display = 'flex';
            this.exibirParametrosDeEntrada(listaPeriodosEntrada, qtdPeixes, diasPorSemana);
            this.exibirResultadosNaPagina(periodosCompletos);
        }

        exibirParametrosDeEntrada(listaPeriodos, qtdPeixes, diasPorSemana) {
            Dom.limpar(this.containerParametros);

            this.containerParametros.appendChild(Dom.criar('h2', 'Parâmetros de Entrada'));

            this.containerParametros.appendChild(Dom.criar('h3', 'Geral'));
            const listaGeral = Dom.criar('ul');
            listaGeral.appendChild(Dom.criar('li', `Quantidade de Peixes: ${qtdPeixes.toLocaleString('pt-BR')}`));
            listaGeral.appendChild(Dom.criar('li', `Dias por Semana: ${diasPorSemana}`));
            this.containerParametros.appendChild(listaGeral);

            listaPeriodos.forEach(([nome, qtd, dados]) => {
                this.containerParametros.appendChild(Dom.criar('h3', `Período: ${nome} (${qtd} fases)`));

                const listaPeriodo = Dom.criar('ul');
                listaPeriodo.appendChild(Dom.criar('li', `Preços da Ração: [${dados.precosRacao.join(', ')}]`));
                listaPeriodo.appendChild(Dom.criar('li', `Tratos por Dia: [${dados.tratosPorDia.join(', ')}]`));
                listaPeriodo.appendChild(Dom.criar('li', `% do P.V.: [${dados.tratosDiarios.join(', ')}]`));
                this.containerParametros.appendChild(listaPeriodo);
            });
        }

        exibirResultadosNaPagina(periodosCompletos) {
            Dom.limpar(this.containerTabelas);

            periodosCompletos.forEach((periodo) => {
                this.containerTabelas.appendChild(Dom.criar('h2', periodo.nomePeríodo));
                this.containerTabelas.appendChild(this.criarTabelaDoPeriodo(periodo));

                const quebraDePagina = Dom.criar('div');
                quebraDePagina.classList.add('page-break');
                this.containerTabelas.appendChild(quebraDePagina);
            });
        }

        criarTabelaDoPeriodo(periodo) {
            const tabela = Dom.criar('table');
            const cabecalho = tabela.createTHead();
            const linhaCabecalho = cabecalho.insertRow();

            this.obterCabecalhos().forEach((titulo) => {
                const celula = document.createElement('th');
                celula.textContent = titulo;
                linhaCabecalho.appendChild(celula);
            });

            const corpo = tabela.createTBody();
            periodo.fases.forEach((fase) => {
                const linha = corpo.insertRow();
                this.obterValoresDaFase(fase).forEach((valor) => {
                    linha.insertCell().textContent = valor;
                });
            });

            return tabela;
        }

        obterCabecalhos() {
            return [
                'Semana',
                'Peso (De)',
                'Peso (Até)',
                'Ração Diária Total',
                'Ração por Trato',
                'Ganho de Peso (g)',
                'Ganho de Peso Acum. (g)',
                'Ganho Biomassa Semana (kg)',
                'Biomassa Acum. (kg)',
                'Consumo da Semana (kg)',
                'Consumo Acum. (kg)',
                'Conv. Alimentar',
                'Conv. Alimentar Acum.',
                'Custo Ração Semana (R$)',
                'Custo Total Fase (R$)',
                '% Custo Programa'
            ];
        }

        obterValoresDaFase(fase) {
            return [
                fase.semanaDeCriacao,
                `${Formatador.numero(fase.peso.de, 1)} g`,
                `${Formatador.numero(fase.peso.ate, 1)} g`,
                `${Formatador.inteiro(fase.raçãoDiariaQtdPeixes)} g`,
                `${Formatador.inteiro(fase.raçãoDiariaPorTrato)} g`,
                `${Formatador.numero(fase.ganhoDePesoMédioDoPeixe.projetadoSemanaGramas, 1)} g`,
                `${Formatador.numero(fase.ganhoDePesoMédioDoPeixe.acumuladoSemanaGramas, 1)} g`,
                `${Formatador.numero(fase.ganhoBiomassa.projetadaSemanaKg, 2)} kg`,
                `${Formatador.numero(fase.ganhoBiomassa.acumuladaSemanaKg, 2)} kg`,
                `${Formatador.numero(fase.consumoDeRação.semanalProjetado, 2)} kg`,
                `${Formatador.numero(fase.consumoDeRação.semanalProjetadoAcumulado, 2)} kg`,
                Formatador.numero(fase.conversaoAlimentar.projetada, 3),
                Formatador.numero(fase.conversaoAlimentar.acumuladaProjetada, 3),
                Formatador.moeda(fase.custo.custoProjetadoDaRação),
                Formatador.moeda(fase.custo.custoTotalDoPeriodo),
                Formatador.percentual(fase.custo.percentualDoPrograma)
            ];
        }
    }

    // ==========================================================
    // 8. EXPORTAÇÃO PARA PDF
    // Responsabilidade única: gerar o arquivo PDF do relatório.
    // ==========================================================

    class PdfExporter {
        constructor() {
            this.botaoExportarPdf = Dom.porId('btn-exportar-pdf');
        }

        inicializar() {
            this.botaoExportarPdf.addEventListener('click', () => this.exportar());
        }

        exportar() {
            const elementoParaImprimir = Dom.porId('container-tabelas');

            if (!elementoParaImprimir || elementoParaImprimir.offsetParent === null) {
                alert('⚠️ Gere o relatório antes de exportar para PDF.');
                return;
            }

            if (typeof html2pdf !== 'function') {
                alert('⚠️ A biblioteca de PDF não foi carregada. Verifique sua conexão e tente novamente.');
                return;
            }

            const linkEstiloPrincipal = document.querySelector('link[href="ProgramaAlimentar.css"]');
            const linkEstiloPdf = document.createElement('link');
            const head = document.head;

            linkEstiloPdf.rel = 'stylesheet';
            linkEstiloPdf.href = 'pdf-styles.css';

            const opcoesPdf = {
                margin: 0.1,
                filename: 'relatorio_plano_alimentar.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
            };

            const restaurarTela = () => {
                elementoParaImprimir.style.transform = 'none';
                if (linkEstiloPdf.parentElement) {
                    head.removeChild(linkEstiloPdf);
                }
                if (linkEstiloPrincipal) {
                    linkEstiloPrincipal.disabled = false;
                }
            };

            if (linkEstiloPrincipal) {
                linkEstiloPrincipal.disabled = true;
            }

            linkEstiloPdf.onload = () => {
                elementoParaImprimir.style.transform = 'scale(0.7)';

                html2pdf()
                    .set(opcoesPdf)
                    .from(elementoParaImprimir)
                    .save()
                    .then(restaurarTela)
                    .catch((erro) => {
                        console.error('Erro ao gerar PDF:', erro);
                        restaurarTela();
                        alert('⚠️ Não foi possível exportar o PDF.');
                    });
            };

            linkEstiloPdf.onerror = () => {
                restaurarTela();
                alert('⚠️ Não foi possível carregar os estilos do PDF.');
            };

            head.appendChild(linkEstiloPdf);
        }
    }

    // ==========================================================
    // 9. SERVICE WORKER
    // Responsabilidade única: registrar o PWA quando o navegador suportar.
    // ==========================================================

    class ServiceWorkerManager {
        registrar() {
            if (!('serviceWorker' in navigator)) return;

            window.addEventListener('load', () => {
                navigator.serviceWorker.register('service-worker.js')
                    .then((registration) => {
                        console.log('Service Worker registrado com sucesso:', registration);
                    })
                    .catch((registrationError) => {
                        console.log('Falha ao registrar o Service Worker:', registrationError);
                    });
            });
        }
    }

    // ==========================================================
    // 10. CONTROLADOR DA APLICAÇÃO
    // Responsabilidade única: orquestrar os serviços sem misturar regras.
    // ==========================================================

    class PlanoAlimentarApp {
        constructor({ formularioView, calculator, renderer, storage, pdfExporter, serviceWorkerManager }) {
            this.formularioView = formularioView;
            this.calculator = calculator;
            this.renderer = renderer;
            this.storage = storage;
            this.pdfExporter = pdfExporter;
            this.serviceWorkerManager = serviceWorkerManager;
        }

        inicializar() {
            this.formularioView.restaurarDados(this.storage.carregar());
            this.formularioView.aoAdicionarPeriodo(() => this.formularioView.adicionarPeriodo());
            this.formularioView.aoInteragirComPeriodos();
            this.formularioView.aoGerarRelatorio(() => this.gerarRelatorio());
            this.pdfExporter.inicializar();
            this.serviceWorkerManager.registrar();
        }

        gerarRelatorio() {
            const dadosFormulario = this.formularioView.obterDadosDoFormulario();

            this.storage.salvar(dadosFormulario);

            const resultadoFinal = this.calculator.calcular(
                dadosFormulario.periodos,
                dadosFormulario.qtdPeixes
            );

            this.renderer.exibir(
                dadosFormulario.periodos,
                resultadoFinal,
                dadosFormulario.qtdPeixes,
                dadosFormulario.diasPorFase
            );
        }
    }

    const iniciarAplicacaoNoNavegador = () => {
        const periodoFactory = new PeriodoFactory();

        const app = new PlanoAlimentarApp({
            formularioView: new FormularioPlanoAlimentarView(),
            calculator: new ProgramaAlimentarCalculator(FormulasAlimentares, periodoFactory),
            renderer: new RelatorioRenderer(),
            storage: new ProgramaStorage(),
            pdfExporter: new PdfExporter(),
            serviceWorkerManager: new ServiceWorkerManager()
        });

        app.inicializar();
    };

    const estaExecutandoNoNavegador = typeof window !== 'undefined' && typeof document !== 'undefined';
    const estaExecutandoNoNode = typeof module !== 'undefined' && Boolean(module.exports);

    if (estaExecutandoNoNavegador) {
        document.addEventListener('DOMContentLoaded', iniciarAplicacaoNoNavegador);
    } else if (estaExecutandoNoNode) {
        module.exports = {
            FormulasAlimentares,
            PeriodoFactory,
            ProgramaAlimentarCalculator
        };
    }
})();
