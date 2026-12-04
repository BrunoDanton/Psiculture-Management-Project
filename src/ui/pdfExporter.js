import { showToast } from './dom.js';

/**
 * Exportação executiva do relatório via impressão nativa / Salvar como PDF
 * (100% offline-first, sem dependência de CDN externo).
 */
export class PdfExporter {
  constructor(onPrepareReport) {
    this.onPrepareReport = onPrepareReport;
  }

  inicializar() {
    document.querySelectorAll('[data-action="export-pdf"]').forEach((btn) => {
      btn.addEventListener('click', () => this.exportar());
    });
  }

  exportar() {
    if (typeof this.onPrepareReport === 'function') {
      this.onPrepareReport();
    }
    showToast('Abrindo visualização de impressão / PDF...', 'info', 2200);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }
}
