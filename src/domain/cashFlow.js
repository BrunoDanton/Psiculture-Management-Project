/**
 * Módulo puro de domínio para Fluxo de Desembolso Mensal,
 * Capital de Giro com Juros Compostos e Repasse/ROI do Investidor (M04).
 */
import { CENTROS_DE_CUSTO } from './batchFinance.js';

/**
 * Calcula o fluxo mensal de desembolso, juros compostos e retorno do investidor
 * para um cenário ('projetado' ou 'real').
 */
export function calcularFluxoDesembolso({
  cronogramaRacao,
  custosManuais = [],
  taxaJurosMensal = 0.02,
  percentualRepasse = 0.05,
  resultadoProducao = 0,
  tipo = 'projetado',
}) {
  const taxa = Math.max(0, Number(taxaJurosMensal) || 0);
  const repasse = Math.max(0, Math.min(1, Number(percentualRepasse) || 0));

  const racaoPorMes = new Map();
  let maxMes = 1;
  for (const m of cronogramaRacao?.totaisPorMes || []) {
    const mes = Number(m.mes) || 1;
    if (mes > maxMes) maxMes = mes;
    racaoPorMes.set(mes, tipo === 'real' ? Number(m.realReais) || 0 : Number(m.projReais) || 0);
  }

  const custosPorMesECentro = new Map();
  for (const item of custosManuais) {
    if (!item || item.categoria === 'racao') continue;
    const itemTipo = item.tipo === 'real' ? 'real' : 'projetado';
    if (itemTipo !== tipo) continue;
    const mes = Math.max(1, Number(item.mesCompetencia) || 1);
    if (mes > maxMes) maxMes = mes;

    const total = Number.isFinite(Number(item.total))
      ? Number(item.total)
      : (Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0);

    if (!custosPorMesECentro.has(mes)) {
      custosPorMesECentro.set(mes, new Map());
    }
    const mapMes = custosPorMesECentro.get(mes);
    mapMes.set(item.categoria, (mapMes.get(item.categoria) || 0) + Math.max(0, total));
  }

  let saldoAportesAnteriores = 0;
  let totalDesembolso = 0;
  let totalJuros = 0;

  const meses = [];
  for (let mes = 1; mes <= maxMes; mes += 1) {
    const porCentro = {};
    for (const c of CENTROS_DE_CUSTO) {
      if (c.id === 'racao') {
        porCentro.racao = racaoPorMes.get(mes) || 0;
      } else {
        porCentro[c.id] = custosPorMesECentro.get(mes)?.get(c.id) || 0;
      }
    }

    const desembolsoMes = Object.values(porCentro).reduce((acc, v) => acc + v, 0);
    const saldoTotalAcumulado = desembolsoMes + saldoAportesAnteriores;
    const jurosMes = saldoTotalAcumulado * taxa;
    const aporteAcumuladoComJuros = saldoTotalAcumulado + jurosMes;

    totalDesembolso += desembolsoMes;
    totalJuros += jurosMes;

    meses.push({
      mes,
      porCentro,
      desembolsoMes,
      saldoAportesAnteriores,
      saldoTotalAcumulado,
      jurosMes,
      aporteAcumuladoComJuros,
    });

    saldoAportesAnteriores = aporteAcumuladoComJuros;
  }

  const aporteFinalComJuros = meses.at(-1)?.aporteAcumuladoComJuros ?? 0;
  const resultadoBase = Number(resultadoProducao) || 0;
  const creditoResultadoProducao = resultadoBase * repasse;
  const creditoValoresAportados = aporteFinalComJuros;
  const creditoTotalNegocio = creditoResultadoProducao + creditoValoresAportados;

  const roiBrutoPct =
    totalDesembolso > 0 ? (creditoTotalNegocio / totalDesembolso - 1) * 100 : 0;
  const roiComJurosPct =
    aporteFinalComJuros > 0 ? (creditoTotalNegocio / aporteFinalComJuros - 1) * 100 : 0;

  return {
    tipo,
    taxaJurosMensal: taxa,
    percentualRepasse: repasse,
    meses,
    totalDesembolso,
    totalJuros,
    aporteFinalComJuros,
    creditoResultadoProducao,
    creditoValoresAportados,
    creditoTotalNegocio,
    roiBrutoPct,
    roiComJurosPct,
  };
}

/**
 * Consolida a matriz comparativa (Projetado vs. Real) de desembolso mensal.
 */
export function calcularMatrizDesembolso({
  cronogramaRacao,
  custosManuais = [],
  taxaJurosMensal = 0.02,
  percentualRepasse = 0.05,
  dre,
}) {
  const projetado = calcularFluxoDesembolso({
    cronogramaRacao,
    custosManuais,
    taxaJurosMensal,
    percentualRepasse,
    resultadoProducao: dre?.resultadoProjetado ?? 0,
    tipo: 'projetado',
  });

  const real = calcularFluxoDesembolso({
    cronogramaRacao,
    custosManuais,
    taxaJurosMensal,
    percentualRepasse,
    resultadoProducao: dre?.resultadoReal ?? 0,
    tipo: 'real',
  });

  const totalMeses = Math.max(projetado.meses.length, real.meses.length);
  const comparativoMensal = Array.from({ length: totalMeses }, (_, idx) => {
    const p = projetado.meses[idx];
    const r = real.meses[idx];
    const pVal = p?.desembolsoMes ?? 0;
    const rVal = r?.desembolsoMes ?? 0;
    return {
      mes: idx + 1,
      desembolsoProjetado: pVal,
      desembolsoReal: rVal,
      desvio: rVal - pVal,
      jurosProjetado: p?.jurosMes ?? 0,
      aporteComJurosProjetado: p?.aporteAcumuladoComJuros ?? 0,
      aporteComJurosReal: r?.aporteAcumuladoComJuros ?? 0,
    };
  });

  return {
    projetado,
    real,
    comparativoMensal,
  };
}
