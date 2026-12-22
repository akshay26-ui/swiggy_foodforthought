import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const ALLOWED_FILES = new Set([path.join(SRC_ROOT, 'theme', 'tokens.ts')]);
const HEX_COLOR_PATTERN =
  /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (
      /\.(ts|tsx|css)$/.test(entry) &&
      !/\.test\.(ts|tsx)$/.test(entry)
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('theme token discipline', () => {
  it('forbids hard-coded hex color literals outside src/theme/tokens.ts', () => {
    const violations: string[] = [];

    for (const filePath of collectSourceFiles(SRC_ROOT)) {
      if (ALLOWED_FILES.has(filePath)) continue;
      const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
        const matches = line.match(HEX_COLOR_PATTERN);
        if (matches) {
          violations.push(
            `${path.relative(SRC_ROOT, filePath)}:${idx + 1} -> ${matches.join(', ')}`,
          );
        }
      });
    }

    expect(
      violations,
      `Found hard-coded hex color literal(s) outside src/theme/tokens.ts:\n${violations.join('\n')}`,
    ).toEqual([]);
  });
});
