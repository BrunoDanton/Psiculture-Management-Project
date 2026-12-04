/**
 * Gerenciador de tema Claro/Escuro e Paletas MD3 (inspirado no Perfil do DietIA).
 */
export const PALETAS_DISPONIVEIS = Object.freeze([
  {
    id: 'ocean',
    nome: 'Oceano',
    descricao: 'Azul aquático e turquesa (padrão piscicultura)',
    swatches: ['#0b6399', '#0f7b82', '#cde8fa'],
  },
  {
    id: 'salvia',
    nome: 'Sálvia',
    descricao: 'Verde natural de cultivo e folha',
    swatches: ['#216e43', '#3b6951', '#c7ecd6'],
  },
  {
    id: 'amber',
    nome: 'Aveia & Âmbar',
    descricao: 'Paleta assinatura do DietIA',
    swatches: ['#996b10', '#b58318', '#f2df9e'],
  },
  {
    id: 'slate',
    nome: 'Grafite',
    descricao: 'Neutro técnico de alto contraste',
    swatches: ['#3b5578', '#53657d', '#d4e0f0'],
  },
]);

const KEY_MODE = 'piscicultura_theme_mode';
const KEY_PALETTE = 'piscicultura_theme_palette';

export class ThemeManager {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
  }

  inicializar() {
    const modoSalvo = this.storage?.getItem(KEY_MODE);
    const prefereEscuro =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const modo = modoSalvo === 'dark' || modoSalvo === 'light' ? modoSalvo : prefereEscuro ? 'dark' : 'light';
    const paleta = this.storage?.getItem(KEY_PALETTE) || 'ocean';

    this.aplicarModo(modo);
    this.aplicarPaleta(paleta);
    this.renderizarPaletas();
    this.vincularToggleModo();
  }

  aplicarModo(modo) {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(modo);
    this.storage?.setItem(KEY_MODE, modo);

    const texto = modo === 'dark' ? 'Modo Claro' : 'Modo Escuro';
    const btnLabel = document.getElementById('theme-mode-label');
    if (btnLabel) btnLabel.textContent = texto;
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = texto;
    });
  }

  alternarModo() {
    const atual = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    this.aplicarModo(atual === 'dark' ? 'light' : 'dark');
  }

  aplicarPaleta(paletteId) {
    const valida = PALETAS_DISPONIVEIS.some((p) => p.id === paletteId) ? paletteId : 'ocean';
    document.documentElement.setAttribute('data-palette', valida);
    this.storage?.setItem(KEY_PALETTE, valida);

    document.querySelectorAll('.palette-card').forEach((card) => {
      card.classList.toggle('active', card.getAttribute('data-palette-id') === valida);
    });
  }

  renderizarPaletas() {
    const container = document.getElementById('palette-picker-grid');
    if (!container) return;

    const ativa = document.documentElement.getAttribute('data-palette') || 'ocean';
    container.innerHTML = '';

    PALETAS_DISPONIVEIS.forEach((paleta) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `palette-card${paleta.id === ativa ? ' active' : ''}`;
      btn.setAttribute('data-palette-id', paleta.id);

      const swatches = document.createElement('div');
      swatches.className = 'palette-swatches';
      paleta.swatches.forEach((hex) => {
        const dot = document.createElement('span');
        dot.className = 'palette-swatch';
        dot.style.backgroundColor = hex;
        swatches.appendChild(dot);
      });

      const nome = document.createElement('span');
      nome.className = 'palette-name';
      nome.textContent = paleta.nome;

      const desc = document.createElement('span');
      desc.className = 'palette-desc';
      desc.textContent = paleta.descricao;

      btn.append(swatches, nome, desc);
      btn.addEventListener('click', () => this.aplicarPaleta(paleta.id));
      container.appendChild(btn);
    });
  }

  vincularToggleModo() {
    document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
      btn.addEventListener('click', () => this.alternarModo());
    });
  }
}
