/**
 * Módulo puro de Monitoramento de Qualidade da Água Multi-Tanque (M06):
 * - 11 parâmetros físico-químicos conforme planilha operacional
 * - Classificação zootécnica acessível (Ideal / Atenção / Crítico)
 * - Resumo de saúde hídrica por viveiro (TE 01..N) e exportação CSV
 */

export const PARAMETROS_AGUA = Object.freeze([
  {
    id: 'ph',
    nome: 'pH',
    unidade: '',
    frequencia: 'Diária (início e fim do dia)',
    referencia: 'Entre 6,0 e 7,5 (ideal 6,8 a 7,2)',
    classificar: (v) => (v >= 6.8 && v <= 7.2 ? 'ideal' : v >= 6.0 && v <= 7.5 ? 'atencao' : 'critico'),
  },
  {
    id: 'temperatura',
    nome: 'Temperatura',
    unidade: '°C',
    frequencia: 'Diária (início e fim do dia)',
    referencia: 'Mínimo 17 °C (ideal 26 a 31 °C)',
    classificar: (v) => (v >= 26 && v <= 31 ? 'ideal' : v >= 17 && v <= 33 ? 'atencao' : 'critico'),
  },
  {
    id: 'oxigenio',
    nome: 'Oxigênio Dissolvido (O₂D)',
    unidade: 'mg/L',
    frequencia: 'Diária (início e fim do dia)',
    referencia: 'Mínimo >= 3,0 (ideal >= 4,0 mg/L)',
    classificar: (v) => (v >= 4.0 ? 'ideal' : v >= 3.0 ? 'atencao' : 'critico'),
  },
  {
    id: 'condutividade',
    nome: 'Condutividade',
    unidade: 'mS/cm',
    frequencia: 'Semanal (segunda à tarde)',
    referencia: 'CE < 1,6 a 2,0 mS/cm',
    classificar: (v) => (v <= 1.6 ? 'ideal' : v <= 2.0 ? 'atencao' : 'critico'),
  },
  {
    id: 'salinidade',
    nome: 'Salinidade',
    unidade: 'ppt',
    frequencia: 'Semanal (segunda à tarde)',
    referencia: '<= 1,0 ppt',
    classificar: (v) => (v <= 1.0 ? 'ideal' : v <= 2.0 ? 'atencao' : 'critico'),
  },
  {
    id: 'tds',
    nome: 'TDS',
    unidade: 'ppm',
    frequencia: 'Semanal (segunda à tarde)',
    referencia: '200 < ideal < 500 ppm',
    classificar: (v) => (v >= 200 && v <= 500 ? 'ideal' : v >= 100 && v <= 750 ? 'atencao' : 'critico'),
  },
  {
    id: 'alcalinidade',
    nome: 'Alcalinidade',
    unidade: 'mg/L',
    frequencia: 'Semanal (segunda à tarde)',
    referencia: '50 < A < 120 mg/L',
    classificar: (v) => (v >= 50 && v <= 120 ? 'ideal' : v >= 30 && v <= 150 ? 'atencao' : 'critico'),
  },
  {
    id: 'dureza',
    nome: 'Dureza Cálcica',
    unidade: 'mg/L',
    frequencia: 'Semanal (segunda à tarde)',
    referencia: '50 < D < 120 mg/L',
    classificar: (v) => (v >= 50 && v <= 120 ? 'ideal' : v >= 30 && v <= 150 ? 'atencao' : 'critico'),
  },
  {
    id: 'amonia',
    nome: 'Amônia',
    unidade: 'mg/L',
    frequencia: 'Diária (início do dia)',
    referencia: '< 0,2 mg/L',
    classificar: (v) => (v < 0.1 ? 'ideal' : v < 0.2 ? 'atencao' : 'critico'),
  },
  {
    id: 'nitrito',
    nome: 'Nitrito',
    unidade: 'mg/L',
    frequencia: 'Diária (início do dia)',
    referencia: '< 0,3 mg/L',
    classificar: (v) => (v < 0.15 ? 'ideal' : v < 0.3 ? 'atencao' : 'critico'),
  },
  {
    id: 'nitrato',
    nome: 'Nitrato',
    unidade: 'mg/L',
    frequencia: 'Semanal (segunda início do dia)',
    referencia: '< 50 mg/L',
    classificar: (v) => (v < 25 ? 'ideal' : v < 50 ? 'atencao' : 'critico'),
  },
]);

const MAPA_PARAMETROS = new Map(PARAMETROS_AGUA.map((p) => [p.id, p]));

const METADADOS_SEVERIDADE = Object.freeze({
  ideal: { severidade: 'ideal', rotulo: 'Ideal', icone: '✓' },
  atencao: { severidade: 'atencao', rotulo: 'Atenção', icone: '!' },
  critico: { severidade: 'critico', rotulo: 'Crítico', icone: '⚠' },
  'sem-dados': { severidade: 'sem-dados', rotulo: 'Sem dados', icone: '—' },
});

/**
 * Classifica o valor medido de um parâmetro físico-químico em Ideal / Atenção / Crítico.
 */
export function classificarParametroAgua(parametroId, valor) {
  const param = MAPA_PARAMETROS.get(parametroId);
  const num = Number(valor);
  if (!param || valor === null || valor === undefined || valor === '' || !Number.isFinite(num)) {
    return { ...METADADOS_SEVERIDADE['sem-dados'], parametro: param || null };
  }
  const sev = param.classificar(num);
  return {
    ...(METADADOS_SEVERIDADE[sev] || METADADOS_SEVERIDADE['sem-dados']),
    parametro: param,
  };
}

/**
 * Consolida o painel de saúde hídrica por viveiro (TE 01..N) e alertas críticos/atenção.
 */
export function resumirSaudeHidrica(medicoes = [], viveiros = []) {
  const lista = Array.isArray(medicoes) ? medicoes : [];
  const porViveiro = new Map(
    viveiros.map((v) => [
      v.id,
      {
        viveiroId: v.id,
        codigo: v.codigo,
        totalMedicoes: 0,
        idealCount: 0,
        atencaoCount: 0,
        criticoCount: 0,
        statusGeral: 'sem-dados',
      },
    ])
  );

  const alertas = [];
  for (const m of lista) {
    if (!m || !m.parametro) continue;
    const cls = classificarParametroAgua(m.parametro, m.valor);
    const viv = porViveiro.get(m.viveiroId);
    if (viv) {
      viv.totalMedicoes += 1;
      if (cls.severidade === 'ideal') viv.idealCount += 1;
      if (cls.severidade === 'atencao') viv.atencaoCount += 1;
      if (cls.severidade === 'critico') viv.criticoCount += 1;
    }
    if (cls.severidade === 'critico' || cls.severidade === 'atencao') {
      alertas.push({
        ...m,
        ...cls,
        viveiroCodigo: viv?.codigo || m.viveiroId,
      });
    }
  }

  for (const v of porViveiro.values()) {
    if (v.criticoCount > 0) v.statusGeral = 'critico';
    else if (v.atencaoCount > 0) v.statusGeral = 'atencao';
    else if (v.idealCount > 0) v.statusGeral = 'ideal';
  }

  return {
    porViveiro: [...porViveiro.values()],
    alertas,
    totalMedicoes: lista.length,
    totalCriticos: alertas.filter((a) => a.severidade === 'critico').length,
    totalAtencao: alertas.filter((a) => a.severidade === 'atencao').length,
  };
}

/**
 * Gera CSV com BOM UTF-8 para histórico de medições de qualidade da água.
 */
export function gerarCsvQualidadeAgua(medicoes = [], viveiros = []) {
  const vivMap = new Map(viveiros.map((v) => [v.id, v.codigo]));
  const cabecalho = ['Data', 'Período', 'Viveiro', 'Parâmetro', 'Valor', 'Unidade', 'Status'];
  const linhas = [cabecalho.join(';')];

  for (const m of medicoes) {
    const cls = classificarParametroAgua(m.parametro, m.valor);
    linhas.push(
      [
        m.data || '',
        m.periodo || '',
        vivMap.get(m.viveiroId) || m.viveiroId || '',
        cls.parametro?.nome || m.parametro,
        String(m.valor ?? '').replace('.', ','),
        cls.parametro?.unidade || '',
        cls.rotulo,
      ].join(';')
    );
  }

  return `\uFEFF${linhas.join('\n')}`;
}
