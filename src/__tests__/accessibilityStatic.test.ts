import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve(process.cwd(), 'src');

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

describe('Static Accessibility & Security Guardrails', () => {
  const tsxFiles = collectTsxFiles(SRC_DIR);

  it('discovers all React TSX component files cleanly', () => {
    assert.ok(tsxFiles.length >= 10, `Expected >= 10 TSX files, found ${tsxFiles.length}`);
  });

  it('forbids unsafe browser patterns (window.alert, window.open, dangerouslySetInnerHTML)', () => {
    for (const file of tsxFiles) {
      const code = fs.readFileSync(file, 'utf8');
      assert.equal(
        /\bwindow\.alert\s*\(/.test(code),
        false,
        `Forbidden window.alert in ${path.relative(SRC_DIR, file)}`
      );
      assert.equal(
        /\bwindow\.open\s*\(/.test(code),
        false,
        `Forbidden window.open in ${path.relative(SRC_DIR, file)}`
      );
      assert.equal(
        code.includes('dangerouslySetInnerHTML'),
        false,
        `Forbidden dangerouslySetInnerHTML in ${path.relative(SRC_DIR, file)}`
      );
    }
  });

  it('ensures any <img> tags declare explicit alt attributes', () => {
    for (const file of tsxFiles) {
      const code = fs.readFileSync(file, 'utf8');
      const imgMatches = code.match(/<img\b[^>]*>/g) ?? [];
      for (const tag of imgMatches) {
        assert.equal(/\balt=/.test(tag), true, `Missing alt attribute in ${file}: ${tag}`);
      }
    }
  });

  it('enforces dialog semantics and focus trapping in App drawers', () => {
    const appCode = fs.readFileSync(path.join(SRC_DIR, 'App.tsx'), 'utf8');
    const dialogMatches = appCode.match(/role="dialog"/g) ?? [];
    const modalMatches = appCode.match(/aria-modal="true"/g) ?? [];
    assert.equal(dialogMatches.length, 2, 'Expected 2 modal drawers in App.tsx');
    assert.equal(modalMatches.length, 2, 'Expected aria-modal="true" on both drawers in App.tsx');
    assert.equal(appCode.includes('useFocusTrap('), true);
  });

  it('defines keyboard focus-visible rings and reduced-motion rules in src/index.css', () => {
    const css = fs.readFileSync(path.join(SRC_DIR, 'index.css'), 'utf8');
    assert.equal(css.includes(':focus-visible'), true);
    assert.equal(css.includes('prefers-reduced-motion'), true);
  });

  it('uses role="alert" for error banners across interactive views', () => {
    const checkedFiles = [
      'components/DiscoverSection.tsx',
      'components/RoadmapSection.tsx',
      'components/LearnSection.tsx',
      'components/BuildSection.tsx',
      'components/OpportunitiesSection.tsx',
      'components/IdentitySection.tsx',
      'components/JobsSection.tsx',
      'components/SignalsSection.tsx',
      'components/AgentPanel.tsx',
      'components/overview/CareerSignalsPreview.tsx',
    ];
    for (const rel of checkedFiles) {
      const code = fs.readFileSync(path.join(SRC_DIR, rel), 'utf8');
      assert.equal(code.includes('role="alert"'), true, `Missing role="alert" in ${rel}`);
    }
  });
});
