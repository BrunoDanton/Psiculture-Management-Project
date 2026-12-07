/**
 * Módulo puro de domínio para Acompanhamento Real de Campo (M02):
 * - Calendário semanal (Seg–Dom) a partir da data de povoamento
 * - Apontamento diário de arraçoamento por viveiro e cálculo de % realizado
 * - Controle dinâmico de mortalidade e estoque vivo do lote
 * - Biometria semanal (PM real), ganho de biomassa real e FCA Real vs. Projetada
 */

export const DIAS_SEMANA = Object.freeze([
  { key: 'segunda', label: 'Seg' },
  { key: 'terca', label: 'Ter' },
  { key: 'quarta', label: 'Qua' },
  { key: 'quinta', label: 'Qui' },
  { key: 'sexta', label: 'Sex' },
  { key: 'sabado', label: 'Sáb' },
  { key: 'domingo', label: 'Dom' },
]);

function adicionarDiasIso(dataIso, dias) {
  if (!dataIso || !/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) return '';
  const [y, m, d] = dataIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

/**
 * Gera o calendário semanal (datas de início/fim e Seg–Dom) para cada semana do ciclo.
 */
export function calcularCalendarioSemanas(dataPovoamento, totalSemanas, diasPorFase = 7) {
  const passo = Math.max(1, Number(diasPorFase) || 7);
  return Array.from({ length: Math.max(0, totalSemanas) }, (_, idx) => {
    const offset = idx * passo;
    const inicio = adicionarDiasIso(dataPovoamento, offset);
    const fim = adicionarDiasIso(dataPovoamento, offset + passo - 1);
    const dias = DIAS_SEMANA.map((d, diaIdx) => ({
      ...d,
      data: adicionarDiasIso(dataPovoamento, offset + diaIdx),
    }));
    return {
      semana: idx + 1,
      inicio,
      fim,
      dias,
    };
  });
}

/**
 * Valida se uma nova baixa (mortalidade ou venda) mantém o estoque vivo >= 0.
 */
export function validarBaixaEstoqueVivo({
  qtdInicial = 0,
  mortalidadeAcumulada = 0,
  vendasAcumuladas = 0,
  novaMortalidade = 0,
  novaVenda = 0,
}) {
  const inicial = Math.max(0, Number(qtdInicial) || 0);
  const mort = Math.max(0, Number(mortalidadeAcumulada) || 0) + Math.max(0, Number(novaMortalidade) || 0);
  const vend = Math.max(0, Number(vendasAcumuladas) || 0) + Math.max(0, Number(novaVenda) || 0);
  const saldoResultante = inicial - mort - vend;

  if (saldoResultante < 0) {
    return {
      valido: false,
      saldoResultante,
      mensagem: `Baixa excede o estoque vivo disponível (${inicial} peixes iniciais).`,
    };
  }

  return {
    valido: true,
    saldoResultante,
    mensagem: '',
  };
}

/**
 * Soma os consumos diários (Seg–Dom) de um registro de trato semanal.
 */
export function somarConsumoDiarioSemana(registro = {}) {
  return DIAS_SEMANA.reduce((acc, d) => {
    const val = Number(registro[d.key]);
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
}

/**
 * Consolida todo o acompanhamento real de campo confrontando Projetado vs. Realizado.
 */
export function calcularAcompanhamentoCampo({
  periodosCalculados = [],
  qtdInicial = 0,
  dataPovoamento = '',
  tratosDiarios = [],
  biometrias = [],
  vendas = [],
  viveiroId = null,
  limiarDesvioPct = 15,
}) {
  const todasFases = periodosCalculados.flatMap((p) =>
    p.fases.map((f) => ({ ...f, nomePeriodo: p.nomePeríodo }))
  );
  const totalSemanas = todasFases.length;
  const calendario = calcularCalendarioSemanas(
    dataPovoamento,
    totalSemanas,
    todasFases[0]?.diasDaFase || 7
  );

  // Indexa tratos por semana (se viveiroId informado, filtra por viveiro; caso contrário soma todos os viveiros da semana)
  const tratosPorSemana = new Map();
  for (const t of tratosDiarios) {
    if (!t || !Number.isFinite(Number(t.semana))) continue;
    if (viveiroId && t.viveiroId && t.viveiroId !== viveiroId) continue;
    const sem = Number(t.semana);
    const list = tratosPorSemana.get(sem) || [];
    list.push(t);
    tratosPorSemana.set(sem, list);
  }

  // Indexa biometrias por semana
  const biometriaPorSemana = new Map();
  for (const b of biometrias) {
    if (!b || !Number.isFinite(Number(b.semana))) continue;
    biometriaPorSemana.set(Number(b.semana), b);
  }

  let consumoProjetadoAcum = 0;
  let consumoRealAcum = 0;
  let custoRealAcum = 0;
  let mortalidadeAcum = 0;
  let vendasAcum = 0;
  let ganhoPesoRealAcum = 0;
  let biomassaRealAcum = 0;
  let ultimoPesoMedioReal = null;
  let semanasComApontamento = 0;

  const semanas = todasFases.map((fase, idx) => {
    const sem = fase.semanaDeCriacao || idx + 1;
    const cal = calendario[idx] || { inicio: '', fim: '', dias: [] };
    const registrosTrato = tratosPorSemana.get(sem) || [];
    const bio = biometriaPorSemana.get(sem) || {};

    const consumoRealSemanaKg = registrosTrato.reduce(
      (acc, r) => acc + somarConsumoDiarioSemana(r),
      0
    );
    const precoKg = Number(fase.preçoProjetadoDaRaçãoKg) || 0;
    const custoRealSemana = consumoRealSemanaKg * precoKg;

    const consumoProjSemanaKg = Number(fase.consumoDeRação?.semanalProjetado) || 0;
    consumoProjetadoAcum += consumoProjSemanaKg;
    consumoRealAcum += consumoRealSemanaKg;
    custoRealAcum += custoRealSemana;

    const pctRealizadoSemana =
      consumoProjSemanaKg > 0 ? (consumoRealSemanaKg / consumoProjSemanaKg) * 100 : 0;
    const pctRealizadoAcumulado =
      consumoProjetadoAcum > 0 ? (consumoRealAcum / consumoProjetadoAcum) * 100 : 0;

    let alertaDesvio = 'sem-dados';
    if (consumoRealSemanaKg > 0 && consumoProjSemanaKg > 0) {
      const diff = pctRealizadoSemana - 100;
      if (diff < -limiarDesvioPct) alertaDesvio = 'subalimentacao';
      else if (diff > limiarDesvioPct) alertaDesvio = 'superalimentacao';
      else alertaDesvio = 'normal';
    }

    const mortalidadeFase = Math.max(0, Number(bio.mortalidadeFase) || 0);
    const vendaFase = Math.max(0, Number(bio.vendaPeixesFase) || 0);
    mortalidadeAcum += mortalidadeFase;
    vendasAcum += vendaFase;

    const peixesVivosReais = Math.max(0, (Number(qtdInicial) || 0) - mortalidadeAcum - vendasAcum);

    const pesoInformado =
      bio.pesoMedioRealG !== undefined &&
      bio.pesoMedioRealG !== null &&
      bio.pesoMedioRealG !== '' &&
      Number.isFinite(Number(bio.pesoMedioRealG))
        ? Number(bio.pesoMedioRealG)
        : null;

    let ganhoPesoRealG = 0;
    if (pesoInformado !== null) {
      const baseAnterior = ultimoPesoMedioReal !== null ? ultimoPesoMedioReal : Number(fase.peso?.de) || 0;
      ganhoPesoRealG = pesoInformado - baseAnterior;
      ultimoPesoMedioReal = pesoInformado;
    }

    ganhoPesoRealAcum += ganhoPesoRealG;
    const ganhoBiomassaRealKg = (ganhoPesoRealG * peixesVivosReais) / 1000;
    biomassaRealAcum += ganhoBiomassaRealKg;

    const fcaRealSemana = ganhoBiomassaRealKg > 0 ? consumoRealSemanaKg / ganhoBiomassaRealKg : 0;
    const fcaRealAcumulada = biomassaRealAcum > 0 ? consumoRealAcum / biomassaRealAcum : 0;

    const temDado =
      consumoRealSemanaKg > 0 || mortalidadeFase > 0 || vendaFase > 0 || pesoInformado !== null;
    if (temDado) semanasComApontamento += 1;

    return {
      semana: sem,
      nomePeriodo: fase.nomePeriodo,
      inicio: cal.inicio,
      fim: cal.fim,
      dias: cal.dias,
      racaoDescricao: fase.produtoRacao?.descrição || '',
      granulometria: fase.produtoRacao?.granulometria || '',
      precoRacaoKg: precoKg,
      pesoProjetadoDeG: Number(fase.peso?.de) || 0,
      pesoProjetadoAteG: Number(fase.peso?.ate) || 0,
      consumoProjetadoKg: consumoProjSemanaKg,
      consumoProjetadoAcumKg: consumoProjetadoAcum,
      fcaProjetadaSemana: Number(fase.conversaoAlimentar?.projetada) || 0,
      fcaProjetadaAcum: Number(fase.conversaoAlimentar?.acumuladaProjetada) || 0,
      consumoRealKg: consumoRealSemanaKg,
      consumoRealAcumKg: consumoRealAcum,
      custoRealSemana,
      custoRealAcum,
      pctRealizadoSemana,
      pctRealizadoAcumulado,
      alertaDesvio,
      mortalidadeFase,
      mortalidadeAcum,
      vendaFase,
      vendasAcum,
      peixesVivosReais,
      dataBiometria: bio.dataBiometria || cal.fim || '',
      pesoMedioRealG: pesoInformado,
      ganhoPesoRealG,
      ganhoPesoRealAcumG: ganhoPesoRealAcum,
      ganhoBiomassaRealKg,
      ganhoBiomassaRealAcumKg: biomassaRealAcum,
      fcaRealSemana,
      fcaRealAcumulada,
    };
  });

  // Se houver vendas nominais externas (M05) não lançadas semana a semana, garante dedução mínima
  const vendasNominaisTotal = Array.isArray(vendas)
    ? vendas.reduce((acc, v) => acc + Math.max(0, Number(v.qtdPeixes) || 0), 0)
    : 0;
  const vendasEfetivas = Math.max(vendasAcum, vendasNominaisTotal);
  const peixesVivosAtual = Math.max(0, (Number(qtdInicial) || 0) - mortalidadeAcum - vendasEfetivas);
  const sobrevivenciaPct =
    qtdInicial > 0 ? ((qtdInicial - mortalidadeAcum) / qtdInicial) * 100 : 0;

  const ultimaSemana = semanas.at(-1);
  const pesoMedioAtualG =
    ultimoPesoMedioReal !== null ? ultimoPesoMedioReal : ultimaSemana?.pesoProjetadoDeG ?? 0;
  const biomassaRealAtualKg = (peixesVivosAtual * pesoMedioAtualG) / 1000;

  return {
    semanas,
    resumoCampo: {
      qtdInicial: Number(qtdInicial) || 0,
      mortalidadeTotal: mortalidadeAcum,
      vendasTotal: vendasEfetivas,
      peixesVivosAtual,
      sobrevivenciaPct,
      consumoProjetadoTotalKg: consumoProjetadoAcum,
      consumoRealTotalKg: consumoRealAcum,
      custoRealTotal: custoRealAcum,
      pctRealizadoGeral:
        consumoProjetadoAcum > 0 ? (consumoRealAcum / consumoProjetadoAcum) * 100 : 0,
      pesoMedioAtualG,
      biomassaRealAtualKg,
      fcaProjetadaGlobal: ultimaSemana?.fcaProjetadaAcum ?? 0,
      fcaRealGlobal: biomassaRealAcum > 0 ? consumoRealAcum / biomassaRealAcum : 0,
      semanasComApontamento,
    },
  };
}
