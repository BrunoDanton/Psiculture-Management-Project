/**
 * Módulo puro de Controladoria do Lote (M03):
 * - Cronograma mensal de custo de arraçoamento (Projetado vs. Real)
 * - DRE completa com 9 centros de custo e participação percentual
 * - Indicadores unitários (R$/peixe e R$/kg)
 */

export const CENTROS_DE_CUSTO = Object.freeze([
  { id: 'racao', label: 'Ração', automatico: true },
  { id: 'alevinos', label: 'Alevinos', automatico: false },
  { id: 'maoDeObra', label: 'Mão de Obra', automatico: false },
  { id: 'energia', label: 'Energia', automatico: false },
  { id: 'combustivel', label: 'Combustível', automatico: false },
  { id: 'manutencao', label: 'Manutenção', automatico: false },
  { id: 'medicamentos', label: 'Medicamentos', automatico: false },
  { id: 'administracao', label: 'Administração', automatico: false },
  { id: 'outros', label: 'Outros Custos', automatico: false },
]);

/**
 * Gera lançamentos mensais recorrentes (ex.: salário, energia, combustível) em 1 clique.
 */
export function gerarLancamentosRecorrentes({
  categoria = 'maoDeObra',
  tipo = 'projetado',
  descricao = '',
  unidade = 'vb',
  quantidade = 1,
  valorUnitario = 0,
  mesInicio = 1,
  mesFim = 7,
}) {
  const ini = Math.max(1, Number(mesInicio) || 1);
  const fim = Math.max(ini, Number(mesFim) || ini);
  const qtd = Math.max(0, Number(quantidade) || 0);
  const unit = Math.max(0, Number(valorUnitario) || 0);
  const total = qtd * unit;

  const itens = [];
  for (let m = ini; m <= fim; m += 1) {
    itens.push({
      id: `custo_${m}_${Math.random().toString(36).slice(2, 7)}`,
      categoria,
      tipo,
      mesCompetencia: m,
      descricao: descricao || `Lançamento ${m}º mês`,
      unidade,
      quantidade: qtd,
      valorUnitario: unit,
      total,
    });
  }
  return itens;
}

/**
 * Agrupa o consumo e custo semanal de ração por tipo/granulometria e competência mensal.
 */
export function calcularCronogramaMensalRacao({ semanasCampo = [], diasPorSemana = 7 }) {
  const diasSem = Math.max(1, Number(diasPorSemana) || 7);
  const mapaRacoes = new Map();
  let maxMes = 1;

  for (const sem of semanasCampo) {
    const mes = Math.floor(((Number(sem.semana) - 1) * diasSem) / 30) + 1;
    if (mes > maxMes) maxMes = mes;

    const desc = `${sem.racaoDescricao || 'Ração'} (${sem.granulometria || '—'})`;
    if (!mapaRacoes.has(desc)) {
      mapaRacoes.set(desc, {
        descricao: desc,
        precoKg: Number(sem.precoRacaoKg) || 0,
        meses: new Map(),
        totalProjKg: 0,
        totalProjReais: 0,
        totalRealKg: 0,
        totalRealReais: 0,
      });
    }

    const entry = mapaRacoes.get(desc);
    const projKg = Number(sem.consumoProjetadoKg) || 0;
    const projReais = projKg * (Number(sem.precoRacaoKg) || 0);
    const realKg = Number(sem.consumoRealKg) || 0;
    const realReais = Number(sem.custoRealSemana) || 0;

    const mAtual = entry.meses.get(mes) || { projKg: 0, projReais: 0, realKg: 0, realReais: 0 };
    mAtual.projKg += projKg;
    mAtual.projReais += projReais;
    mAtual.realKg += realKg;
    mAtual.realReais += realReais;
    entry.meses.set(mes, mAtual);

    entry.totalProjKg += projKg;
    entry.totalProjReais += projReais;
    entry.totalRealKg += realKg;
    entry.totalRealReais += realReais;
  }

  const meses = Array.from({ length: maxMes }, (_, i) => i + 1);
  const totaisPorMes = meses.map((m) => {
    let projKg = 0;
    let projReais = 0;
    let realKg = 0;
    let realReais = 0;
    for (const r of mapaRacoes.values()) {
      const mData = r.meses.get(m);
      if (mData) {
        projKg += mData.projKg;
        projReais += mData.projReais;
        realKg += mData.realKg;
        realReais += mData.realReais;
      }
    }
    return { mes: m, projKg, projReais, realKg, realReais };
  });

  const linhasPorRacao = [...mapaRacoes.values()].map((r) => ({
    ...r,
    mesesObj: Object.fromEntries(r.meses),
  }));

  const totalProjetadoKg = linhasPorRacao.reduce((acc, r) => acc + r.totalProjKg, 0);
  const totalProjetadoReais = linhasPorRacao.reduce((acc, r) => acc + r.totalProjReais, 0);
  const totalRealKg = linhasPorRacao.reduce((acc, r) => acc + r.totalRealKg, 0);
  const totalRealReais = linhasPorRacao.reduce((acc, r) => acc + r.totalRealReais, 0);

  return {
    meses,
    linhasPorRacao,
    totaisPorMes,
    totalProjetadoKg,
    totalProjetadoReais,
    totalRealKg,
    totalRealReais,
  };
}

/**
 * Consolida a DRE completa do lote (9 centros de custo, Projetado vs. Real e unitários).
 */
export function calcularDreLote({
  cronogramaRacao,
  custosManuais = [],
  resumoVendas = { pesoTotalKg: 0, qtdPeixesVendidos: 0, faturamentoTotal: 0 },
  qtdPeixesInicial = 0,
  pesoMedioDespescaKg = 0.85,
  precoVendaProjetadoKg = 20,
}) {
  const porCentro = new Map(
    CENTROS_DE_CUSTO.map((c) => [
      c.id,
      {
        ...c,
        projetado: 0,
        real: 0,
        pctProjetado: 0,
        pctReal: 0,
      },
    ])
  );

  const racaoCentro = porCentro.get('racao');
  racaoCentro.projetado = Number(cronogramaRacao?.totalProjetadoReais) || 0;
  racaoCentro.real = Number(cronogramaRacao?.totalRealReais) || 0;

  for (const item of custosManuais) {
    if (!item || !porCentro.has(item.categoria) || item.categoria === 'racao') continue;
    const total = Number.isFinite(Number(item.total))
      ? Number(item.total)
      : (Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0);
    const centro = porCentro.get(item.categoria);
    if (item.tipo === 'real') {
      centro.real += Math.max(0, total);
    } else {
      centro.projetado += Math.max(0, total);
    }
  }

  const centros = [...porCentro.values()];
  const totalGeralProjetado = centros.reduce((acc, c) => acc + c.projetado, 0);
  const totalGeralReal = centros.reduce((acc, c) => acc + c.real, 0);

  centros.forEach((c) => {
    c.pctProjetado = totalGeralProjetado > 0 ? (c.projetado / totalGeralProjetado) * 100 : 0;
    c.pctReal = totalGeralReal > 0 ? (c.real / totalGeralReal) * 100 : 0;
  });

  const qtdProj = Math.max(0, Number(qtdPeixesInicial) || 0);
  const biomassaProjetadaKg = qtdProj * Math.max(0, Number(pesoMedioDespescaKg) || 0);
  const faturamentoProjetado = biomassaProjetadaKg * Math.max(0, Number(precoVendaProjetadoKg) || 0);
  const resultadoProjetado = faturamentoProjetado - totalGeralProjetado;

  const faturamentoReal = Number(resumoVendas?.faturamentoTotal) || 0;
  const resultadoReal = faturamentoReal - totalGeralReal;
  const biomassaRealVendidaKg = Number(resumoVendas?.pesoTotalKg) || 0;
  const peixesVendidosReal = Number(resumoVendas?.qtdPeixesVendidos) || 0;

  return {
    centros,
    totalGeralProjetado,
    totalGeralReal,
    biomassaProjetadaKg,
    faturamentoProjetado,
    resultadoProjetado,
    faturamentoReal,
    resultadoReal,
    unitariosProjetado: {
      custoPorPeixe: qtdProj > 0 ? totalGeralProjetado / qtdProj : 0,
      custoPorKg: biomassaProjetadaKg > 0 ? totalGeralProjetado / biomassaProjetadaKg : 0,
      resultadoPorPeixe: qtdProj > 0 ? resultadoProjetado / qtdProj : 0,
      resultadoPorKg: biomassaProjetadaKg > 0 ? resultadoProjetado / biomassaProjetadaKg : 0,
    },
    unitariosReal: {
      custoPorPeixe: peixesVendidosReal > 0 ? totalGeralReal / peixesVendidosReal : 0,
      custoPorKg: biomassaRealVendidaKg > 0 ? totalGeralReal / biomassaRealVendidaKg : 0,
      resultadoPorPeixe: peixesVendidosReal > 0 ? resultadoReal / peixesVendidosReal : 0,
      resultadoPorKg: biomassaRealVendidaKg > 0 ? resultadoReal / biomassaRealVendidaKg : 0,
    },
  };
}
