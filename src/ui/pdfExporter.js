import { showToast } from './dom.js';

const TODAS_SECOES = ['kpis', 'roi', 'bags', 'global-charts', 'phase-charts', 'phase-tables'];

/**
 * Exportação executiva personalizada (PDF via @media print):
 * permite ao usuário escolher quais seções incluir e dividir por páginas/seções.
 */
export class PdfExporter {
  constructor(onPrepareReport) {
    this.onPrepareReport = onPrepareReport;
    this.dialog = null;
  }

  inicializar() {
    this.dialog = document.getElementById('modal-pdf-custom');

    document.querySelectorAll('[data-action="export-pdf"]').forEach((btn) => {
      btn.addEventListener('click', () => this.abrirModal());
    });

    document.getElementById('btn-fechar-pdf-modal')?.addEventListener('click', () => this.fecharModal());
    document.getElementById('btn-cancelar-pdf-modal')?.addEventListener('click', () => this.fecharModal());
    document.getElementById('btn-confirmar-pdf')?.addEventListener('click', () => this.confirmarExportacao());

    window.addEventListener('afterprint', () => this.limparClassesImpressao());
  }

  abrirModal() {
    if (typeof this.onPrepareReport === 'function') {
      this.onPrepareReport();
    }
    if (this.dialog && typeof this.dialog.showModal === 'function') {
      this.dialog.showModal();
    } else {
      this.executarImpressao(TODAS_SECOES, true);
    }
  }

  fecharModal() {
    if (this.dialog?.open) {
      this.dialog.close();
    }
  }

  confirmarExportacao() {
    const selecionadas = [
      ...document.querySelectorAll('#form-pdf-custom input[name="pdf-sec"]:checked'),
    ].map((el) => el.value);

    if (selecionadas.length === 0) {
      showToast('Selecione pelo menos uma seção para gerar o PDF.', 'error');
      return;
    }

    const usarQuebras = Boolean(document.getElementById('opt-pdf-page-breaks')?.checked);
    this.fecharModal();
    this.executarImpressao(selecionadas, usarQuebras);
  }

  executarImpressao(secoesIncluidas, usarQuebras = true) {
    this.limparClassesImpressao();

    const conjunto = new Set(secoesIncluidas);
    TODAS_SECOES.forEach((sec) => {
      if (!conjunto.has(sec)) {
        document.body.classList.add(`pdf-hide-${sec}`);
      }
    });

    if (usarQuebras) {
      document.body.classList.add('pdf-page-breaks');
    }

    showToast('Preparando PDF personalizado...', 'info', 2000);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }

  limparClassesImpressao() {
    document.body.classList.remove('pdf-page-breaks');
    TODAS_SECOES.forEach((sec) => {
      document.body.classList.remove(`pdf-hide-${sec}`);
    });
  }
}
