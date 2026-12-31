import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');
const DIRS = ['packages/ui/src', 'apps/ui-docs/src', 'apps/frontend/src'];
const ALLOWED = [
  'apps/ui-docs/src/lib/Frame.svelte',
  'packages/ui/src/components/forms/SegmentedControl.svelte',
  'packages/ui/src/components/forms/Switch.svelte',
  'packages/ui/src/components/navigation/Tabs.svelte',
  'packages/ui/src/components/settings/ParamField.svelte',
  'packages/ui/src/components/settings/Slider.svelte',
  'packages/ui/src/components/settings/Stepper.svelte'
];

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
const files = DIRS.flatMap((dir) =>
  globSync('**/*.{svelte,css,ts}', { cwd: join(ROOT, dir) }).map((name) => `${dir}/${name}`)
).filter((file) => !file.includes('/tokens/') && !file.includes('/generated/'));

describe('depth (R-DEPTH-1 to R-DEPTH-5)', () => {
  it('is used by the small physical controls and nothing else', () => {
    expect(files.length).toBeGreaterThan(300);
    expect(files.filter((file) => /--depth-(?!scale)/.test(read(file))).sort()).toEqual(ALLOWED);
  });

  it('is on the thumb of a docs frame and nowhere else in it', () => {
    const css = read('apps/ui-docs/src/lib/Frame.svelte').split('<style>')[1];
    const raised = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /--depth-(?!scale)|gradient\(/.test(body))
      .map(([, selector]) => selector.trim());
    expect(raised).toEqual(['.thumb']);
  });

  it('names each of them in DESIGN.md', () => {
    const design = read('packages/ui/DESIGN.md');
    const list = design.slice(design.indexOf('### Depth'), design.indexOf('### Buttons'));
    for (const file of ALLOWED.filter((name) => name.startsWith('packages/')))
      expect(list).toContain(`\`${file.split('/').at(-1)!.replace('.svelte', '')}\``);
  });

  it('uses only depth tokens that exist', () => {
    const tokens = read('packages/ui/src/tokens/semantic.css');
    const used = new Set(ALLOWED.flatMap((file) => read(file).match(/--depth-[a-z-]+/g) ?? []));
    for (const name of used) expect(tokens, name).toContain(`  ${name}:`);
  });

  it('leaves buttons without a gradient or a shadow', () => {
    const css = read('packages/ui/src/components/forms/Button.svelte').split('<style>')[1];
    expect(css).not.toMatch(/gradient/);
    const shadows = [...css.matchAll(/box-shadow:([^;]+);/g)].map(([, value]) => value);
    expect(shadows.filter((value) => !/none|mark-edge|on-media/.test(value))).toEqual([]);
  });
});
