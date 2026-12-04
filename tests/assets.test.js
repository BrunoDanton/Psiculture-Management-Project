import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

describe('Integridade de Assets & PWA', () => {
  test('todos os arquivos cacheados pelo service-worker.js existem no repositório', () => {
    const swText = readFileSync(join(ROOT, 'service-worker.js'), 'utf-8');
    const matches = [...swText.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]);

    expect(matches.length).toBeGreaterThan(10);
    for (const rel of matches) {
      if (rel === './') continue;
      const abs = join(ROOT, rel.replace(/^\.\//, ''));
      expect(existsSync(abs)).toBe(true);
    }
  });

  test('manifest.json é válido e referencia ícones existentes', () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf-8'));
    expect(manifest.start_url).toBe('./index.html');
    expect(existsSync(join(ROOT, 'index.html'))).toBe(true);
    for (const icon of manifest.icons) {
      expect(existsSync(join(ROOT, icon.src))).toBe(true);
    }
  });

  test('index.html carrega todos os estilos MD3, shell mobile e entrypoint ES module', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('./styles/theme.css');
    expect(html).toContain('./styles/app.css');
    expect(html).toContain('./styles/dashboard.css');
    expect(html).toContain('./styles/pdf-styles.css');
    expect(html).toContain('class="mobile-topbar');
    expect(html).toContain('class="phase-field-label"');
    expect(html).toContain('<h1>Plano Alimentar Projetado</h1>');
    expect(html).toContain('id="btn-abrir-planos"');
    expect(html).toContain('id="modal-plan-picker"');
    expect(html).toContain('id="modal-pdf-custom"');
    expect(html).toContain('data-pdf-section="roi"');
    expect(html).toContain('type="module" src="./src/app.js"');

    const reportJs = readFileSync(join(ROOT, 'src/ui/reportView.js'), 'utf-8');
    expect(reportJs).toContain('criarGraficosDaFase');
    expect(reportJs).toContain('criarGraficoConsumoBiomassaFase');
    expect(reportJs).toContain('criarGraficoPesoCustoFase');
  });
});
