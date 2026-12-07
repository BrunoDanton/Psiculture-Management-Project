import { describe, expect, test } from 'bun:test';
import { criarPlanoExemplo } from '../src/domain/presets.js';
import { BatchRepository, SCHEMA_VERSION } from '../src/storage/batchRepository.js';

function criarFakeStorage(inicial = {}) {
  const map = new Map(Object.entries(inicial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('BatchRepository (Schema v2 & Migração)', () => {
  test('migra automaticamente planos do formato v1 para v2 sem perda de dados', () => {
    const { codigoLote: _ignorar, ...baseV1 } = criarPlanoExemplo('tilapia');
    const planoV1 = { ...baseV1, id: 'plano_v1_1', nomeProjeto: 'Lote V1 Migrado' };
    const fakeStorage = criarFakeStorage({
      piscicultura_planos_v1: JSON.stringify({
        activeId: 'plano_v1_1',
        planos: [planoV1],
      }),
    });

    const repo = new BatchRepository('piscicultura_gestao_v2', fakeStorage);
    const lotes = repo.listarLotes();

    expect(lotes).toHaveLength(1);
    expect(lotes[0].nomeProjeto).toBe('Lote V1 Migrado');
    expect(lotes[0].codigoLote).toBe('Lote 1');
    expect(repo.obterLoteAtivoId()).toBe(lotes[0].id);
    expect(repo.exportarBackupCompleto().schemaVersion).toBe(SCHEMA_VERSION);
  });

  test('cria, duplica, arquiva, alterna e remove lotes e viveiros TE 01..N', () => {
    const fakeStorage = criarFakeStorage();
    const repo = new BatchRepository('piscicultura_gestao_v2', fakeStorage);

    expect(repo.listarViveiros().length).toBe(4);
    const te05 = repo.adicionarViveiro({ codigo: 'TE 05', nome: 'Tanque 05', volumeM3: 150 });
    expect(te05.codigo).toBe('TE 05');
    expect(repo.listarViveiros().length).toBe(5);

    const lote1 = repo.criarLote(criarPlanoExemplo('projeto10000'));
    const copia = repo.duplicarLote(lote1.id);
    expect(copia).not.toBeNull();
    expect(repo.listarLotes()).toHaveLength(2);

    const arquivado = repo.arquivarLote(copia.id);
    expect(arquivado?.status).toBe('arquivado');

    const restante = repo.removerLote(copia.id);
    expect(restante?.id).toBe(lote1.id);
    expect(repo.listarLotes()).toHaveLength(1);
  });

  test('exporta e importa backup JSON v2 e rejeita JSON inválido', () => {
    const fakeStorage = criarFakeStorage();
    const repo = new BatchRepository('piscicultura_gestao_v2', fakeStorage);
    repo.criarLote(criarPlanoExemplo('projeto10000'));

    const backup = repo.exportarBackupCompleto();
    expect(repo.validarEstruturaBiblioteca(backup)).toBe(true);

    const outroRepo = new BatchRepository('piscicultura_gestao_v2', criarFakeStorage());
    const res = outroRepo.importarJson(backup);
    expect(res.tipo).toBe('biblioteca');
    expect(res.quantidade).toBe(1);
    expect(() => outroRepo.importarJson({ invalido: true })).toThrow();
  });
});
