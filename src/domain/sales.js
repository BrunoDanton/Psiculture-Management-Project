/**
 * Módulo puro de domínio para Gestão de Vendas de Peixes e Despescas (M05).
 */
import { validarBaixaEstoqueVivo } from './fieldTracking.js';

/**
 * Consolida todas as vendas/despescas nominais do lote.
 */
export function resumirVendas(vendas = []) {
  const validas = Array.isArray(vendas) ? vendas : [];
  let pesoTotalKg = 0;
  let qtdPeixesVendidos = 0;
  let faturamentoTotal = 0;

  for (const v of validas) {
    const peso = Math.max(0, Number(v?.pesoTotalKg) || 0);
    const qtd = Math.max(0, Number(v?.qtdPeixes) || 0);
    const preco = Math.max(0, Number(v?.precoVendaKg) || 0);
    const fat = Number.isFinite(Number(v?.faturamento)) && Number(v.faturamento) > 0
      ? Number(v.faturamento)
      : peso * preco;

    pesoTotalKg += peso;
    qtdPeixesVendidos += qtd;
    faturamentoTotal += fat;
  }

  const pesoMedioVendaKg = qtdPeixesVendidos > 0 ? pesoTotalKg / qtdPeixesVendidos : 0;
  const precoMedioPonderadoKg = pesoTotalKg > 0 ? faturamentoTotal / pesoTotalKg : 0;

  return {
    totalVendas: validas.length,
    pesoTotalKg,
    qtdPeixesVendidos,
    faturamentoTotal,
    pesoMedioVendaKg,
    precoMedioPonderadoKg,
  };
}

/**
 * Valida uma nova venda antes de gravar, garantindo que não exceda o estoque vivo.
 */
export function validarNovaVenda({
  pesoTotalKg,
  qtdPeixes,
  precoVendaKg,
  qtdInicial,
  mortalidadeTotal = 0,
  vendasJaRealizadas = 0,
}) {
  const peso = Number(pesoTotalKg);
  const qtd = Number(qtdPeixes);
  const preco = Number(precoVendaKg);

  if (!Number.isFinite(peso) || peso <= 0) {
    return { valido: false, mensagem: 'Informe um peso vendido (kg) maior que zero.' };
  }
  if (!Number.isFinite(qtd) || qtd <= 0) {
    return { valido: false, mensagem: 'Informe a quantidade de peixes vendidos maior que zero.' };
  }
  if (!Number.isFinite(preco) || preco < 0) {
    return { valido: false, mensagem: 'O preço de venda (R$/kg) não pode ser negativo.' };
  }

  const baixa = validarBaixaEstoqueVivo({
    qtdInicial,
    mortalidadeAcumulada: mortalidadeTotal,
    vendasAcumuladas: vendasJaRealizadas,
    novaVenda: qtd,
  });

  if (!baixa.valido) {
    return { valido: false, mensagem: baixa.mensagem };
  }

  return {
    valido: true,
    saldoResultante: baixa.saldoResultante,
    faturamento: peso * preco,
    mensagem: '',
  };
}
