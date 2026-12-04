/**
 * Utilitários seguros de manipulação de DOM, formatação pt-BR e toasts.
 */
export const Dom = Object.freeze({
  porId(id) {
    const el = document.getElementById(id);
    if (!el) {
      throw new Error(`Elemento não encontrado: #${id}`);
    }
    return el;
  },

  criar(tag, texto = '', className = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (texto !== '') el.textContent = texto;
    return el;
  },

  limpar(el) {
    el.innerHTML = '';
  },
});

export const Formatador = Object.freeze({
  numero(valor, casas = 0) {
    const n = Number(valor) || 0;
    return n.toLocaleString('pt-BR', {
      minimumFractionDigits: casas,
      maximumFractionDigits: casas,
    });
  },

  inteiro(valor) {
    return this.numero(valor, 0);
  },

  moeda(valor) {
    const n = Number(valor) || 0;
    return n.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  },

  percentual(valor) {
    return `${this.numero(valor, 1)}%`;
  },
});

export function showToast(mensagem, tipo = 'info', duracaoMs = 3200) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${tipo}`;
  toast.setAttribute('role', 'status');
  toast.textContent = mensagem;
  stack.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, duracaoMs);
}
