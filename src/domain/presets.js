/**
 * Modelo de referência (Tilápia — Cantinho São José) para carregamento inicial
 * ou demonstração rápida com um clique.
 */
export function criarPlanoExemplo() {
  return {
    nomeProjeto: 'Cantinho São José',
    qtdPeixes: 10000,
    diasPorFase: 7,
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
  };
}
