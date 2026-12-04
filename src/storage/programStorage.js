/**
 * Persistência local multi-plano (localStorage) com salvamento automático,
 * migração automática do formato legado e validação de schema JSON.
 */
const LEGACY_KEY = 'dadosPiscicultura';

export class ProgramaStorage {
  constructor(chave = 'piscicultura_planos_v1', storage = globalThis.localStorage) {
    this.chave = chave;
    this.storage = storage;
  }

  gerarId() {
    return `plano_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  normalizarPlano(dados, idExistente = null) {
    return {
      id: idExistente || dados.id || this.gerarId(),
      nomeProjeto: (dados.nomeProjeto || 'Novo Plano Alimentar').trim() || 'Novo Plano Alimentar',
      updatedAt: new Date().toISOString(),
      qtdPeixes: Number(dados.qtdPeixes) || 10000,
      diasPorFase: Number(dados.diasPorFase) || 7,
      mortalidadePct: Number(dados.mortalidadePct) || 0,
      precoVendaKg: Number(dados.precoVendaKg) || 0,
      custoAlevinos: Number(dados.custoAlevinos) || 0,
      outrosCustos: Number(dados.outrosCustos) || 0,
      pesoSacoKg: Number(dados.pesoSacoKg) || 25,
      periodos: Array.isArray(dados.periodos) ? dados.periodos : [],
    };
  }

  _lerBibliotecaBruta() {
    if (!this.storage) return { activeId: null, planos: [] };

    const raw = this.storage.getItem(this.chave);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.planos)) {
          return {
            activeId: parsed.activeId || parsed.planos[0]?.id || null,
            planos: parsed.planos.filter((p) => this.validarEstrutura(p)),
          };
        }
      } catch {
        this.storage.removeItem(this.chave);
      }
    }

    // Migração transparente do formato legado (single-plan 'dadosPiscicultura')
    if (this.chave !== LEGACY_KEY) {
      const legacyRaw = this.storage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        try {
          const legacyParsed = JSON.parse(legacyRaw);
          if (this.validarEstrutura(legacyParsed)) {
            const migrado = this.normalizarPlano(legacyParsed);
            const bib = { activeId: migrado.id, planos: [migrado] };
            this._gravarBiblioteca(bib);
            return bib;
          }
        } catch {
          // ignora legado corrompido
        }
      }
    }

    return { activeId: null, planos: [] };
  }

  _gravarBiblioteca(bib) {
    if (!this.storage) return;
    this.storage.setItem(this.chave, JSON.stringify(bib));
  }

  listarPlanos() {
    return this._lerBibliotecaBruta().planos;
  }

  obterPlanoAtivoId() {
    return this._lerBibliotecaBruta().activeId;
  }

  carregar(planId = null) {
    const bib = this._lerBibliotecaBruta();
    if (!bib.planos.length) return null;
    const alvoId = planId || bib.activeId;
    return bib.planos.find((p) => p.id === alvoId) || bib.planos[0] || null;
  }

  selecionarPlano(planId) {
    const bib = this._lerBibliotecaBruta();
    const encontrado = bib.planos.find((p) => p.id === planId);
    if (!encontrado) return null;
    bib.activeId = encontrado.id;
    this._gravarBiblioteca(bib);
    return encontrado;
  }

  criarPlano(dados) {
    const bib = this._lerBibliotecaBruta();
    const novo = this.normalizarPlano(dados, this.gerarId());
    bib.planos.unshift(novo);
    bib.activeId = novo.id;
    this._gravarBiblioteca(bib);
    return novo;
  }

  salvar(dados) {
    if (!this.storage) return null;
    const bib = this._lerBibliotecaBruta();
    const alvoId = dados.id || bib.activeId;
    const idx = alvoId ? bib.planos.findIndex((p) => p.id === alvoId) : -1;

    if (idx >= 0) {
      const atualizado = this.normalizarPlano(dados, bib.planos[idx].id);
      bib.planos[idx] = atualizado;
      bib.activeId = atualizado.id;
      this._gravarBiblioteca(bib);
      return atualizado;
    }

    const novo = this.normalizarPlano(dados, alvoId || this.gerarId());
    bib.planos.unshift(novo);
    bib.activeId = novo.id;
    this._gravarBiblioteca(bib);
    return novo;
  }

  removerPlano(planId) {
    const bib = this._lerBibliotecaBruta();
    bib.planos = bib.planos.filter((p) => p.id !== planId);
    if (bib.activeId === planId) {
      bib.activeId = bib.planos[0]?.id || null;
    }
    this._gravarBiblioteca(bib);
    return this.carregar();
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
