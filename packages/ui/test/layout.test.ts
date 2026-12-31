import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
  Grid,
  GridCell,
  PageLayout,
  Section,
  StatGroup,
  meterTone
} from '../src/components/layout';

const FOLDER = join(import.meta.dirname, '..', 'src', 'components', 'layout');
const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

function style(name: string) {
  return readFileSync(join(FOLDER, `${name}.svelte`), 'utf8').split('<style>')[1] ?? '';
}

describe('layout', () => {
  it('stops the page grid at 1344 and a form at 768', () => {
    const css = style('PageLayout');
    expect(css).toMatch(/--page-w: 84rem/);
    expect(css).toMatch(/\.page--form \{\s*--page-w: 48rem/);
    expect(css).toContain('padding: var(--space-4) var(--page-gutter) var(--gap-page-end)');
  });

  it('puts 16 under the title row and 24 between groups', () => {
    const css = style('PageLayout');
    expect(css).toMatch(/\.page \{[^}]*gap: var\(--space-4\)/);
    expect(css).toMatch(/\.body \{[^}]*gap: var\(--gap-group\)/);
  });

  it('lowers rows and padding when compact and keeps the type', () => {
    const out = html(PageLayout, { density: 'compact', children: text('rows') });
    expect(out).toContain('page--compact');
    expect(out).not.toContain('data-density');
    const compact = style('PageLayout').split('.page--compact {')[1].split('}')[0];
    expect(compact).toContain('--row-table: 2rem');
    expect(compact).toContain('--row-list: 2.25rem');
    expect(compact).toContain('--row-list-lg: 3rem');
    expect(compact).not.toMatch(/--text-|--lh-/);
    expect(html(PageLayout, { children: text('rows') })).not.toContain('page--compact');
  });

  it('keeps touch rows at 44 or more when compact', () => {
    const touch = style('PageLayout').split('@media (pointer: coarse)')[1];
    expect(touch).toContain('--row-table: 2.75rem');
    expect(touch).toContain('--row-list: 3rem');
  });

  it('names a section by its title and shows its count', () => {
    const out = html(Section, { title: 'Domains', count: 1280, children: text('rows') });
    const id = out.match(/aria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`<h2 id="${id}"`);
    expect(out).toContain('1,280');
    expect(html(Section, { title: 'Domains', level: 3, children: text('rows') })).toContain('<h3');
  });

  it('gives every section header the height of a small control', () => {
    expect(style('Section')).toMatch(/\.head \{[^}]*min-height: var\(--control-sm\)/);
  });

  it('has 12 columns with 16 between, 6 on a narrow box and 1 on a phone', () => {
    const css = style('Grid');
    expect(css).toMatch(
      /\.grid \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*gap: var\(--gap-card\)/
    );
    expect(css).toMatch(/width >= 30rem\) \{\s*\.grid \{\s*grid-template-columns: repeat\(6,/);
    expect(css).toMatch(/width >= 45rem\) \{\s*\.grid \{\s*grid-template-columns: repeat\(12,/);
    expect(html(Grid, { children: text('cells') })).toContain('grid--stretch');
  });

  it('halves a third or a half on a narrow box and gives the rest a full row', () => {
    const sm = (props: Record<string, unknown>) =>
      html(GridCell, { children: text('cell'), ...props }).match(/--span-sm: ?(\d)/)?.[1];
    expect(sm({ span: 4 })).toBe('3');
    expect(sm({ span: 6 })).toBe('3');
    expect(sm({ span: 3 })).toBe('3');
    expect(sm({ span: 8 })).toBe('6');
    expect(sm({ span: 5 })).toBe('6');
    expect(sm({ span: 4, sm: 6 })).toBe('6');
  });

  it('uses the written span unless md changes it', () => {
    expect(html(GridCell, { span: 4, children: text('cell') })).toMatch(/--span-md: ?4/);
    expect(html(GridCell, { span: 4, md: 6, children: text('cell') })).toMatch(/--span-md: ?6/);
  });

  it('turns a meter amber from 70% and red from 90%', () => {
    expect(meterTone(0.69)).toBe('neutral');
    expect(meterTone(0.7)).toBe('warning');
    expect(meterTone(0.9)).toBe('error');
    expect(meterTone(0.8, 0.8, 0.95)).toBe('warning');
  });

  it('leads with one value and mutes the supporting ones', () => {
    const out = html(StatGroup, {
      label: 'Memory',
      value: '78%',
      unit: 'of 4 GB',
      items: [
        { label: 'CPU', value: '0.4', meter: 0.2 },
        { label: 'Disk', value: '18.6', meter: 0.93 }
      ]
    });
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Memory"');
    expect(out.match(/class="value/g)).toHaveLength(1);
    expect(out).toContain('amount--neutral');
    expect(out).toContain('amount--error');
    const css = style('StatGroup');
    expect(css).toMatch(/\.amount \{[^}]*color: var\(--text-muted\)/);
    expect(css).toMatch(/\.stats--hero \.value \{\s*font-size: 2rem;\s*line-height: 2\.5rem/);
  });

  it('never shows a zero for a value it does not have', () => {
    const out = html(StatGroup, {
      label: 'Requests',
      value: null,
      missing: 'No requests yet',
      items: [{ label: 'CPU', value: null, meter: null }]
    });
    expect(out).toContain('No requests yet');
    expect(out).toContain('Not available');
    expect(out).not.toContain('class="value');
  });

  it('says it is busy while loading', () => {
    const out = html(StatGroup, { label: 'Memory', value: '78%', loading: true });
    expect(out).toContain('aria-busy="true"');
    expect(out).not.toContain('>78%<');
  });
});
