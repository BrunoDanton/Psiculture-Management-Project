/**
 * Gerenciador de cards expandíveis e comprimíveis no estilo Document Canvas.
 * Converte automaticamente todas as seções `.md-card` com `.card-header` em blocos
 * retráteis com seta rotativa à esquerda e controle global por aba.
 */
export class CollapsibleCardManager {
  constructor() {
    this._observer = null;
  }

  inicializar() {
    this.aprimorarTodos();
    this._vincularDelegacao();
    this._observarNovosCards();
  }

  aprimorarTodos(raiz = document) {
    raiz.querySelectorAll('.md-card').forEach((card) => this._aprimorarCard(card));
    raiz.querySelectorAll('.tab-page').forEach((tab) => this._garantirBotaoGlobal(tab));
  }

  _aprimorarCard(card) {
    if (!card || card.dataset.collapsibleReady === 'true') return;
    if (card.classList.contains('report-filter-bar') || card.dataset.noCollapse === 'true') return;

    const header = card.querySelector(':scope > .card-header');
    if (!header) return;

    card.dataset.collapsibleReady = 'true';
    if (!card.hasAttribute('data-card-collapsed')) {
      card.setAttribute('data-card-collapsed', 'true');
    }
    const colapsado = card.getAttribute('data-card-collapsed') === 'true';

    const titleGroup = header.querySelector('.card-title-group') || header;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'canvas-toggle-btn no-print';
    toggleBtn.setAttribute('aria-expanded', colapsado ? 'false' : 'true');
    toggleBtn.setAttribute('aria-label', 'Expandir ou recolher seção');
    toggleBtn.title = colapsado ? 'Expandir seção' : 'Recolher seção';
    toggleBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>';

    titleGroup.prepend(toggleBtn);

    const statusPill = document.createElement('button');
    statusPill.type = 'button';
    statusPill.className = 'canvas-state-pill no-print';
    statusPill.setAttribute('data-card-toggle-pill', 'true');
    statusPill.textContent = colapsado ? 'Expandir' : 'Recolher';
    header.appendChild(statusPill);
  }

  _garantirBotaoGlobal(tab) {
    if (!tab || tab.dataset.canvasBulkReady === 'true') return;
    const actions = tab.querySelector(':scope > .page-header .header-actions');
    const cards = [...tab.querySelectorAll('.md-card')].filter(
      (c) => !c.classList.contains('report-filter-bar') && c.querySelector(':scope > .card-header')
    );
    if (!actions || cards.length < 2) return;

    tab.dataset.canvasBulkReady = 'true';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-sm canvas-bulk-btn no-print';
    btn.setAttribute('data-action', 'toggle-all-cards');
    btn.textContent = 'Expandir seções';
    actions.prepend(btn);
    this._atualizarRotuloBotaoGlobal(tab);
  }

  alternarCard(card, forcarColapsado = null) {
    if (!card) return;
    const atual = card.getAttribute('data-card-collapsed') === 'true';
    const proximo = forcarColapsado === null ? !atual : Boolean(forcarColapsado);
    card.setAttribute('data-card-collapsed', proximo ? 'true' : 'false');

    const btn = card.querySelector(':scope > .card-header .canvas-toggle-btn');
    if (btn) {
      btn.setAttribute('aria-expanded', proximo ? 'false' : 'true');
      btn.title = proximo ? 'Expandir seção' : 'Recolher seção';
    }

    const pill = card.querySelector(':scope > .card-header [data-card-toggle-pill]');
    if (pill) {
      pill.textContent = proximo ? 'Expandir' : 'Recolher';
    }

    const tab = card.closest('.tab-page');
    if (tab) this._atualizarRotuloBotaoGlobal(tab);
  }

  _atualizarRotuloBotaoGlobal(tab) {
    const bulkBtn = tab.querySelector(':scope > .page-header [data-action="toggle-all-cards"]');
    if (!bulkBtn) return;
    const cards = this._obterCardsVisiveis(tab);
    const todosColapsados =
      cards.length > 0 && cards.every((c) => c.getAttribute('data-card-collapsed') === 'true');
    bulkBtn.textContent = todosColapsados ? 'Expandir seções' : 'Recolher seções';
  }

  _obterCardsVisiveis(tab) {
    return [...tab.querySelectorAll('.md-card[data-collapsible-ready="true"]')].filter(
      (c) => !c.classList.contains('is-hidden')
    );
  }

  _vincularDelegacao() {
    document.addEventListener('click', (evt) => {
      const bulkBtn = evt.target.closest('[data-action="toggle-all-cards"]');
      if (bulkBtn) {
        const tab = bulkBtn.closest('.tab-page');
        if (!tab) return;
        const cards = this._obterCardsVisiveis(tab);
        const todosColapsados =
          cards.length > 0 && cards.every((c) => c.getAttribute('data-card-collapsed') === 'true');
        cards.forEach((c) => this.alternarCard(c, !todosColapsados));
        return;
      }

      const toggleBtn = evt.target.closest('.canvas-toggle-btn, [data-card-toggle-pill]');
      if (toggleBtn) {
        evt.stopPropagation();
        const card = toggleBtn.closest('.md-card');
        this.alternarCard(card);
        return;
      }

      // Clicar na área livre do cabeçalho do card (fora de botões, inputs ou textos de ajuda ?)
      const header = evt.target.closest('.md-card[data-collapsible-ready="true"] > .card-header');
      if (
        header &&
        !evt.target.closest('button, a, input, select, textarea, label, .term-help-btn, [data-help-trigger]')
      ) {
        const card = header.closest('.md-card');
        this.alternarCard(card);
      }
    });
  }

  _observarNovosCards() {
    if (typeof MutationObserver === 'undefined') return;
    this._observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches('.md-card')) {
            this._aprimorarCard(node);
          } else {
            node.querySelectorAll?.('.md-card').forEach((c) => this._aprimorarCard(c));
          }
        });
      }
    });
    this._observer.observe(document.body, { childList: true, subtree: true });
  }
}
