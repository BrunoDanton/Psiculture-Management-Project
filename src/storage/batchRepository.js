/**
 * Repositório offline versionado (schemaVersion: 2) para gestão multi-lote e multi-viveiro.
 * Inclui migração automática e sem perda de dados do formato v1 (`piscicultura_planos_v1`)
 * e do formato legado (`dadosPiscicultura`), além de validação de backup JSON.
 */

export const SCHEMA_VERSION = 2;
const V1_STORAGE_KEY = 'piscicultura_planos_v1';
const LEGACY_STORAGE_KEY = 'dadosPiscicultura';

const VIVEIROS_PADRAO = [
  { id: 'viv_te01', codigo: 'TE 01', nome: 'Tanque Escavado 01', volumeM3: 100 },
  { id: 'viv_te02', codigo: 'TE 02', nome: 'Tanque Escavado 02', volumeM3: 100 },
  { id: 'viv_te03', codigo: 'TE 03', nome: 'Tanque Escavado 03', volumeM3: 100 },
  { id: 'viv_te04', codigo: 'TE 04', nome: 'Tanque Escavado 04', volumeM3: 100 },
];

export class BatchRepository {
  constructor(chave = 'piscicultura_gestao_v2', storage = globalThis.localStorage) {
    this.chave = chave;
    this.storage = storage;
  }

  gerarId(prefixo = 'lote') {
    return `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  _criarBibliotecaBase() {
    return {
      schemaVersion: SCHEMA_VERSION,
      activeLoteId: null,
      viveiros: VIVEIROS_PADRAO.map((v) => ({ ...v })),
      lotes: [],
    };
  }

  normalizarViveiro(dados, idExistente = null) {
    const codigo = (dados?.codigo || 'TE 01').trim() || 'TE 01';
    const nome = (dados?.nome || codigo).trim() || codigo;
    const volumeM3 = Math.max(0, Number(dados?.volumeM3) || 0);
    return {
      id: idExistente || dados?.id || this.gerarId('viv'),
      codigo,
      nome,
      volumeM3,
    };
  }

  normalizarLote(dados, idExistente = null, viveiroIdsPadrao = ['viv_te01']) {
    const qtdInicial = Math.max(1, Number(dados?.qtdPeixes) || 10000);
    const qtdCalculadaRaw = Number(dados?.qtdPeixesCalculada);
    const qtdCalculada =
      Number.isFinite(qtdCalculadaRaw) && qtdCalculadaRaw > 0 ? Math.round(qtdCalculadaRaw) : qtdInicial;
    const qtdAtualRaw = Number(dados?.qtdPeixesAtual);
    const qtdAtual =
      Number.isFinite(qtdAtualRaw) && qtdAtualRaw >= 0 ? Math.round(qtdAtualRaw) : qtdInicial;

    const dataPovoamento =
      typeof dados?.dataPovoamento === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dados.dataPovoamento)
        ? dados.dataPovoamento
        : new Date().toISOString().slice(0, 10);

    const viveiroIds =
      Array.isArray(dados?.viveiroIds) && dados.viveiroIds.length > 0
        ? [...new Set(dados.viveiroIds.filter((id) => typeof id === 'string' && id.trim()))]
        : [...viveiroIdsPadrao];

    const statusValidos = ['ativo', 'encerrado', 'arquivado'];
    const status = statusValidos.includes(dados?.status) ? dados.status : 'ativo';

    return {
      id: idExistente || dados?.id || this.gerarId('lote'),
      codigoLote: (dados?.codigoLote || 'Lote 1').trim() || 'Lote 1',
      especie: (dados?.especie || 'Tilápia').trim() || 'Tilápia',
      nomeProjeto: (dados?.nomeProjeto || 'Novo Lote').trim() || 'Novo Lote',
      dataPovoamento,
      viveiroIds,
      qtdPeixesCalculada: qtdCalculada,
      qtdPeixes: qtdInicial,
      qtdPeixesAtual: qtdAtual,
      diasPorFase: Number(dados?.diasPorFase) || 7,
      mortalidadePct: Math.max(0, Math.min(95, Number(dados?.mortalidadePct) || 0)),
      precoVendaKg: Math.max(0, Number(dados?.precoVendaKg) || 0),
      custoAlevinos: Math.max(0, Number(dados?.custoAlevinos) || 0),
      outrosCustos: Math.max(0, Number(dados?.outrosCustos) || 0),
      pesoSacoKg: Math.max(1, Number(dados?.pesoSacoKg) || 25),
      status,
      updatedAt: new Date().toISOString(),
      periodos: Array.isArray(dados?.periodos) ? dados.periodos : [],
      campo: dados?.campo && typeof dados.campo === 'object'
        ? {
            tratosDiarios: Array.isArray(dados.campo.tratosDiarios) ? dados.campo.tratosDiarios : [],
            biometrias: Array.isArray(dados.campo.biometrias) ? dados.campo.biometrias : [],
          }
        : { tratosDiarios: [], biometrias: [] },
      custos: Array.isArray(dados?.custos) ? dados.custos : [],
      desembolso: dados?.desembolso && typeof dados.desembolso === 'object'
        ? {
            taxaJurosMensal: Number(dados.desembolso.taxaJurosMensal) || 0.02,
            percentualRepasse: Number(dados.desembolso.percentualRepasse) || 0.05,
          }
        : { taxaJurosMensal: 0.02, percentualRepasse: 0.05 },
      vendas: Array.isArray(dados?.vendas) ? dados.vendas : [],
      qualidadeAgua: Array.isArray(dados?.qualidadeAgua) ? dados.qualidadeAgua : [],
    };
  }

  validarEstruturaLote(dados) {
    if (!dados || typeof dados !== 'object') return false;
    if (!Number.isFinite(Number(dados.qtdPeixes)) || Number(dados.qtdPeixes) <= 0) return false;
    if (!Array.isArray(dados.periodos)) return false;
    return true;
  }

  validarEstruturaBiblioteca(dados) {
    if (!dados || typeof dados !== 'object') return false;
    if (Number(dados.schemaVersion) !== SCHEMA_VERSION) return false;
    if (!Array.isArray(dados.lotes)) return false;
    return dados.lotes.every((l) => this.validarEstruturaLote(l));
  }

  _migrarDeV1() {
    if (!this.storage) return null;

    const rawV1 = this.storage.getItem(V1_STORAGE_KEY);
    if (rawV1) {
      try {
        const parsed = JSON.parse(rawV1);
        if (parsed && Array.isArray(parsed.planos) && parsed.planos.length > 0) {
          const base = this._criarBibliotecaBase();
          const validos = parsed.planos.filter((p) => this.validarEstruturaLote(p));
          if (validos.length > 0) {
            base.lotes = validos.map((p, idx) =>
              this.normalizarLote({
                ...p,
                codigoLote: p.codigoLote || `Lote ${idx + 1}`,
              })
            );
            const ativoMatch = base.lotes.find((l) => l.id === parsed.activeId);
            base.activeLoteId = ativoMatch ? ativoMatch.id : base.lotes[0].id;
            this._gravarBiblioteca(base);
            return base;
          }
        }
      } catch {
        // ignora v1 corrompido
      }
    }

    const rawLegacy = this.storage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      try {
        const parsed = JSON.parse(rawLegacy);
        if (this.validarEstruturaLote(parsed)) {
          const base = this._criarBibliotecaBase();
          const lote = this.normalizarLote({ ...parsed, codigoLote: 'Lote 1' });
          base.lotes = [lote];
          base.activeLoteId = lote.id;
          this._gravarBiblioteca(base);
          return base;
        }
      } catch {
        // ignora legado corrompido
      }
    }

    return null;
  }

  _lerBibliotecaBruta() {
    if (!this.storage) return this._criarBibliotecaBase();

    const raw = this.storage.getItem(this.chave);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.lotes)) {
          const viveiros =
            Array.isArray(parsed.viveiros) && parsed.viveiros.length > 0
              ? parsed.viveiros.map((v) => this.normalizarViveiro(v, v.id))
              : VIVEIROS_PADRAO.map((v) => ({ ...v }));
          const lotes = parsed.lotes
            .filter((l) => this.validarEstruturaLote(l))
            .map((l) => this.normalizarLote(l, l.id));
          return {
            schemaVersion: SCHEMA_VERSION,
            activeLoteId: parsed.activeLoteId || lotes[0]?.id || null,
            viveiros,
            lotes,
          };
        }
      } catch {
        this.storage.removeItem(this.chave);
      }
    }

    const migrado = this._migrarDeV1();
    if (migrado) return migrado;

    return this._criarBibliotecaBase();
  }

  _gravarBiblioteca(bib) {
    if (!this.storage) return;
    this.storage.setItem(
      this.chave,
      JSON.stringify({
        ...bib,
        schemaVersion: SCHEMA_VERSION,
      })
    );
  }

  // ---- Gestão de Lotes ----

  listarLotes() {
    return this._lerBibliotecaBruta().lotes;
  }

  obterLoteAtivoId() {
    return this._lerBibliotecaBruta().activeLoteId;
  }

  carregar(loteId = null) {
    const bib = this._lerBibliotecaBruta();
    if (!bib.lotes.length) return null;
    const alvoId = loteId || bib.activeLoteId;
    return bib.lotes.find((l) => l.id === alvoId) || bib.lotes[0] || null;
  }

  selecionarLote(loteId) {
    const bib = this._lerBibliotecaBruta();
    const encontrado = bib.lotes.find((l) => l.id === loteId);
    if (!encontrado) return null;
    bib.activeLoteId = encontrado.id;
    this._gravarBiblioteca(bib);
    return encontrado;
  }

  criarLote(dados) {
    const bib = this._lerBibliotecaBruta();
    const padraoViveiro = bib.viveiros[0]?.id ? [bib.viveiros[0].id] : ['viv_te01'];
    const codigoPadrao = dados?.codigoLote || `Lote ${bib.lotes.length + 1}`;
    const novo = this.normalizarLote(
      { ...dados, codigoLote: codigoPadrao },
      this.gerarId('lote'),
      padraoViveiro
    );
    bib.lotes.unshift(novo);
    bib.activeLoteId = novo.id;
    this._gravarBiblioteca(bib);
    return novo;
  }

  duplicarLote(loteId) {
    const bib = this._lerBibliotecaBruta();
    const origem = bib.lotes.find((l) => l.id === loteId);
    if (!origem) return null;
    const copia = this.normalizarLote(
      {
        ...structuredClone(origem),
        id: undefined,
        codigoLote: `${origem.codigoLote} (Cópia)`,
        nomeProjeto: `${origem.nomeProjeto} (Cópia)`,
        status: 'ativo',
      },
      this.gerarId('lote')
    );
    bib.lotes.unshift(copia);
    bib.activeLoteId = copia.id;
    this._gravarBiblioteca(bib);
    return copia;
  }

  arquivarLote(loteId) {
    const bib = this._lerBibliotecaBruta();
    const idx = bib.lotes.findIndex((l) => l.id === loteId);
    if (idx < 0) return null;
    bib.lotes[idx] = {
      ...bib.lotes[idx],
      status: bib.lotes[idx].status === 'arquivado' ? 'ativo' : 'arquivado',
      updatedAt: new Date().toISOString(),
    };
    this._gravarBiblioteca(bib);
    return bib.lotes[idx];
  }

  salvar(dados) {
    if (!this.storage) return null;
    const bib = this._lerBibliotecaBruta();
    const alvoId = dados?.id || bib.activeLoteId;
    const idx = alvoId ? bib.lotes.findIndex((l) => l.id === alvoId) : -1;

    if (idx >= 0) {
      const existente = bib.lotes[idx];
      const atualizado = this.normalizarLote(
        {
          ...existente,
          ...dados,
        },
        existente.id
      );
      bib.lotes[idx] = atualizado;
      bib.activeLoteId = atualizado.id;
      this._gravarBiblioteca(bib);
      return atualizado;
    }

    return this.criarLote(dados);
  }

  removerLote(loteId) {
    const bib = this._lerBibliotecaBruta();
    bib.lotes = bib.lotes.filter((l) => l.id !== loteId);
    if (bib.activeLoteId === loteId) {
      bib.activeLoteId = bib.lotes[0]?.id || null;
    }
    this._gravarBiblioteca(bib);
    return this.carregar();
  }

  // ---- Gestão de Viveiros (TE 01..N) ----

  listarViveiros() {
    return this._lerBibliotecaBruta().viveiros;
  }

  adicionarViveiro(dados) {
    const bib = this._lerBibliotecaBruta();
    const proximoNumero = String(bib.viveiros.length + 1).padStart(2, '0');
    const novo = this.normalizarViveiro({
      codigo: dados?.codigo || `TE ${proximoNumero}`,
      nome: dados?.nome || `Tanque Escavado ${proximoNumero}`,
      volumeM3: dados?.volumeM3 ?? 100,
    });
    bib.viveiros.push(novo);
    this._gravarBiblioteca(bib);
    return novo;
  }

  removerViveiro(viveiroId) {
    const bib = this._lerBibliotecaBruta();
    if (bib.viveiros.length <= 1) return bib.viveiros;
    bib.viveiros = bib.viveiros.filter((v) => v.id !== viveiroId);
    const fallbackId = bib.viveiros[0].id;
    bib.lotes = bib.lotes.map((l) => {
      const filtrados = l.viveiroIds.filter((id) => id !== viveiroId);
      return {
        ...l,
        viveiroIds: filtrados.length > 0 ? filtrados : [fallbackId],
      };
    });
    this._gravarBiblioteca(bib);
    return bib.viveiros;
  }

  // ---- Backup / Importação / Limpeza ----

  exportarBackupCompleto() {
    return this._lerBibliotecaBruta();
  }

  importarJson(parsed) {
    if (this.validarEstruturaBiblioteca(parsed)) {
      const bib = this._lerBibliotecaBruta();
      const viveirosMap = new Map(bib.viveiros.map((v) => [v.id, v]));
      for (const v of parsed.viveiros || []) {
        const norm = this.normalizarViveiro(v, v.id);
        viveirosMap.set(norm.id, norm);
      }
      const importados = parsed.lotes.map((l) => this.normalizarLote(l, this.gerarId('lote')));
      bib.viveiros = [...viveirosMap.values()];
      bib.lotes = [...importados, ...bib.lotes];
      bib.activeLoteId = importados[0]?.id || bib.activeLoteId;
      this._gravarBiblioteca(bib);
      return { tipo: 'biblioteca', quantidade: importados.length, loteAtivo: this.carregar() };
    }

    if (this.validarEstruturaLote(parsed)) {
      const novo = this.criarLote(parsed);
      return { tipo: 'lote', quantidade: 1, loteAtivo: novo };
    }

    throw new Error('Estrutura JSON inválida para lote ou backup v2');
  }

  limpar() {
    if (!this.storage) return;
    this.storage.removeItem(this.chave);
  }
}
