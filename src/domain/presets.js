/**
 * Catálogo de modelos de referência por espécie (Tilápia, Tambaqui e Pintado)
 * para carregamento inicial ou simulação comparativa com um clique.
 */
export const PRESETS_ESPECIES = Object.freeze({
  tilapia: {
    id: 'tilapia',
    label: 'Tilápia — Cantinho São José',
    dados: () => ({
      nomeProjeto: 'Cantinho São José (Tilápia)',
      qtdPeixes: 10000,
      diasPorFase: 7,
      mortalidadePct: 8,
      precoVendaKg: 9.5,
      custoAlevinos: 2500,
      outrosCustos: 3500,
      pesoSacoKg: 25,
      periodos: [
        [
          'Fase 1 — Recria',
          3,
          {
            descriçõesRacao: ['Ração Inicial 45% PB', 'Ração Inicial 45% PB', 'Ração Juvenil 40% PB'],
            granulometrias: ['1,7 mm', '2,0 mm', '2,5 mm'],
            precosRacao: [6.8, 6.8, 5.9],
            pesos: [
              { de: 5, ate: 15 },
              { de: 15, ate: 35 },
              { de: 35, ate: 70 },
            ],
            diasPorFase: [7, 7, 7],
            tratosDiarios: [8.0, 6.5, 5.5],
            tratosPorDia: [5, 5, 4],
          },
        ],
        [
          'Fase 2 — Crescimento',
          3,
          {
            descriçõesRacao: ['Ração Crescimento 36% PB', 'Ração Crescimento 36% PB', 'Ração Crescimento 32% PB'],
            granulometrias: ['3,0 mm', '4,0 mm', '4,0 mm'],
            precosRacao: [5.1, 5.1, 4.6],
            pesos: [
              { de: 70, ate: 140 },
              { de: 140, ate: 240 },
              { de: 240, ate: 360 },
            ],
            diasPorFase: [7, 7, 7],
            tratosDiarios: [4.2, 3.6, 3.1],
            tratosPorDia: [4, 3, 3],
          },
        ],
        [
          'Fase 3 — Engorda / Terminação',
          3,
          {
            descriçõesRacao: ['Ração Terminação 32% PB', 'Ração Terminação 28% PB', 'Ração Terminação 28% PB'],
            granulometrias: ['6,0 mm', '6,0 mm', '6,0 mm'],
            precosRacao: [4.4, 4.1, 4.1],
            pesos: [
              { de: 360, ate: 500 },
              { de: 500, ate: 660 },
              { de: 660, ate: 820 },
            ],
            diasPorFase: [7, 7, 7],
            tratosDiarios: [2.6, 2.2, 1.9],
            tratosPorDia: [3, 2, 2],
          },
        ],
      ],
    }),
  },

  tambaqui: {
    id: 'tambaqui',
    label: 'Tambaqui — Semi-intensivo',
    dados: () => ({
      nomeProjeto: 'Lote Tambaqui (Semi-intensivo)',
      qtdPeixes: 5000,
      diasPorFase: 15,
      mortalidadePct: 10,
      precoVendaKg: 12.5,
      custoAlevinos: 2200,
      outrosCustos: 4000,
      pesoSacoKg: 25,
      periodos: [
        [
          'Fase 1 — Recria',
          2,
          {
            descriçõesRacao: ['Ração Onívoros 40% PB', 'Ração Onívoros 36% PB'],
            granulometrias: ['2,0 mm', '3,0 mm'],
            precosRacao: [5.9, 5.2],
            pesos: [
              { de: 10, ate: 50 },
              { de: 50, ate: 150 },
            ],
            diasPorFase: [15, 15],
            tratosDiarios: [6.0, 4.5],
            tratosPorDia: [4, 3],
          },
        ],
        [
          'Fase 2 — Crescimento',
          2,
          {
            descriçõesRacao: ['Ração Onívoros 32% PB', 'Ração Onívoros 32% PB'],
            granulometrias: ['4,0 mm', '6,0 mm'],
            precosRacao: [4.7, 4.6],
            pesos: [
              { de: 150, ate: 380 },
              { de: 380, ate: 720 },
            ],
            diasPorFase: [15, 15],
            tratosDiarios: [3.2, 2.5],
            tratosPorDia: [3, 2],
          },
        ],
        [
          'Fase 3 — Engorda',
          2,
          {
            descriçõesRacao: ['Ração Engorda 28% PB', 'Ração Engorda 28% PB'],
            granulometrias: ['8,0 mm', '8,0 mm'],
            precosRacao: [4.2, 4.2],
            pesos: [
              { de: 720, ate: 1150 },
              { de: 1150, ate: 1650 },
            ],
            diasPorFase: [15, 15],
            tratosDiarios: [1.9, 1.5],
            tratosPorDia: [2, 2],
          },
        ],
      ],
    }),
  },

  pintado: {
    id: 'pintado',
    label: 'Pintado / Surubim — Carnívoro',
    dados: () => ({
      nomeProjeto: 'Lote Pintado (Carnívoro)',
      qtdPeixes: 3000,
      diasPorFase: 15,
      mortalidadePct: 12,
      precoVendaKg: 21.0,
      custoAlevinos: 4800,
      outrosCustos: 5200,
      pesoSacoKg: 25,
      periodos: [
        [
          'Fase 1 — Treinamento & Recria',
          2,
          {
            descriçõesRacao: ['Ração Carnívoros 45% PB', 'Ração Carnívoros 45% PB'],
            granulometrias: ['2,5 mm', '4,0 mm'],
            precosRacao: [8.4, 8.2],
            pesos: [
              { de: 25, ate: 90 },
              { de: 90, ate: 220 },
            ],
            diasPorFase: [15, 15],
            tratosDiarios: [4.5, 3.6],
            tratosPorDia: [4, 3],
          },
        ],
        [
          'Fase 2 — Engorda',
          2,
          {
            descriçõesRacao: ['Ração Carnívoros 40% PB', 'Ração Carnívoros 40% PB'],
            granulometrias: ['6,0 mm', '8,0 mm'],
            precosRacao: [7.5, 7.3],
            pesos: [
              { de: 220, ate: 520 },
              { de: 520, ate: 950 },
            ],
            diasPorFase: [15, 15],
            tratosDiarios: [2.6, 2.0],
            tratosPorDia: [2, 2],
          },
        ],
      ],
    }),
  },
});

export function criarPlanoExemplo(especieId = 'tilapia') {
  const preset = PRESETS_ESPECIES[especieId] || PRESETS_ESPECIES.tilapia;
  return preset.dados();
}
