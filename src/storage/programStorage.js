/**
 * Persistência local (localStorage) + validação de schema JSON.
 */
export class ProgramaStorage {
  constructor(chave = 'dadosPiscicultura', storage = globalThis.localStorage) {
    this.chave = chave;
    this.storage = storage;
  }

  carregar() {
    if (!this.storage) return null;
    const raw = this.storage.getItem(this.chave);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      return this.validarEstrutura(parsed) ? parsed : null;
    } catch {
      this.storage.removeItem(this.chave);
      return null;
    }
  }

  salvar(dados) {
    if (!this.storage) return;
    this.storage.setItem(
      this.chave,
      JSON.stringify({
        nomeProjeto: dados.nomeProjeto || 'Cantinho São José',
        qtdPeixes: dados.qtdPeixes,
        diasPorFase: dados.diasPorFase,
        mortalidadePct: Number(dados.mortalidadePct) || 0,
        precoVendaKg: Number(dados.precoVendaKg) || 0,
        custoAlevinos: Number(dados.custoAlevinos) || 0,
        outrosCustos: Number(dados.outrosCustos) || 0,
        pesoSacoKg: Number(dados.pesoSacoKg) || 25,
        periodos: dados.periodos,
      })
    );
  }

  limpar() {
    if (!this.storage) return;
    this.storage.removeItem(this.chave);
  }

  validarEstrutura(dados) {
    if (!dados || typeof dados !== 'object') return false;
    if (!Number.isFinite(Number(dados.qtdPeixes)) || Number(dados.qtdPeixes) <= 0) return false;
    if (!Array.isArray(dados.periodos)) return false;
    return true;
  }
}
