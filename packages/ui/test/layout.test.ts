import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { Grid, GridCell, PageLayout, Section, StatGroup } from '../src/components/layout';
import { capacityTone } from '../src/components/data/capacity';

const FOLDER = join(import.meta.dirname, '..', 'src', 'components', 'layout');
const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

function style(name: string) {
  return readFileSync(join(FOLDER, `${name}.svelte`), 'utf8').split('<style>')[1] ?? '';
}

describe('layout', () => {
  it('stops the page at 1600 with its gutters and a form at 768', () => {
    const css = style('PageLayout');
    expect(css).toMatch(/\.page \{\s*--page-w: 97rem/);
    expect(css).not.toContain('84rem');
    expect(css).toContain('max-width: calc(var(--page-w) + var(--page-gutter) * 2)');
    expect(css).toMatch(/\.page--form \{\s*--page-w: 48rem/);
    expect(css).toContain('padding: var(--space-4) var(--page-gutter) var(--gap-page-end)');
  });

  it('pads a wide page by 24 and puts 20 under the title row and between groups', () => {
    const css = style('PageLayout');
    const wide = css.split('@media (width >= 80rem) {')[1];
    expect(wide).toMatch(/\.page \{\s*--page-gutter: var\(--space-6\);\s*gap: var\(--space-5\);/);
    expect(wide).toMatch(/\.page:not\(\.page--flush\) \{\s*padding-block: var\(--space-6\);/);
    expect(wide).toMatch(/\.body \{\s*gap: var\(--space-5\);/);
  });

  it('keeps 16 under the title row and 24 between groups on a narrow page', () => {
    const css = style('PageLayout').split('@media (width >= 80rem)')[0];
    expect(css).toMatch(/\.page \{[^}]*gap: var\(--space-4\)/);
    expect(css).toMatch(/\.body \{[^}]*gap: var\(--gap-group\)/);
  });

  it('lowers rows when compact and keeps the type and the padding', () => {
    const out = html(PageLayout, { density: 'compact', children: text('rows') });
    expect(out).toContain('page--compact');
    expect(out).not.toContain('data-density');
    const compact = style('PageLayout').split('.page:not(.page--comfortable) {')[1].split('}')[0];
    expect(compact).toContain('--row-table: 2rem');
    expect(compact).toContain('--row-list: 2.25rem');
    expect(compact).toContain('--row-list-lg: 3rem');
    expect(compact).not.toMatch(/--text-|--lh-|--inset-|--card-pad/);
    expect(html(PageLayout, { children: text('rows') })).not.toContain('page--compact');
  });

  it('follows the app-wide density unless the screen says otherwise', () => {
    expect(style('PageLayout')).toContain(
      ":global([data-layout-density='compact']) .page:not(.page--comfortable)"
    );
    expect(html(PageLayout, { density: 'comfortable', children: text('rows') })).toContain(
      'page--comfortable'
    );
    expect(html(PageLayout, { children: text('rows') })).not.toContain('page--comfortable');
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

  it('lets a long title give way before its count and its actions', () => {
    const css = style('Section');
    expect(css).toMatch(/\.title \{[^}]*flex: 1 1 6rem;[^}]*min-width: 0/);
    expect(css).toMatch(/\.name \{[^}]*text-overflow: ellipsis/);
    expect(css).toMatch(/\.count \{[^}]*flex-shrink: 0/);
    expect(css).toMatch(/\.actions \{[^}]*flex-shrink: 0/);
    const out = html(Section, { title: 'Domains', count: 2, children: text('rows') });
    expect(out).toMatch(/<span class="name[^"]*"[^>]*>Domains<\/span><span\s+class="count/);
  });

  it('turns a meter amber and red where rings and capacity lists do', () => {
    const tones = (ratio: number) => {
      const out = html(StatGroup, {
        label: 'Memory',
        value: '1',
        items: [{ label: 'Disk', value: '1', meter: ratio }]
      });
      return out.match(/amount--(\w+)/)?.[1];
    };
    for (const ratio of [0.5, 0.75, 0.8, 0.89, 0.9, 1.2])
      expect(tones(ratio)).toBe(capacityTone(ratio));
    expect(tones(0.75)).toBe('neutral');
    expect(tones(0.8)).toBe('warning');
    expect(tones(0.9)).toBe('error');
  });

  it('takes a screen its own limits', () => {
    const out = html(StatGroup, {
      label: 'Memory',
      value: '1',
      warnAt: 0.75,
      items: [{ label: 'Disk', value: '1', meter: 0.76 }]
    });
    expect(out).toContain('amount--warning');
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
    expect(css).toMatch(/\.stats--hero \.value \{\s*font-size: var\(--text-display\)/);
  });

  it('says nothing yet in words and never shows a zero for it', () => {
    const out = html(StatGroup, {
      label: 'Requests',
      value: null,
      missing: 'No requests yet',
      chart: text('plot'),
      items: [
        { label: 'CPU', value: null, meter: null },
        { label: 'Errors', value: null, missing: 'No errors yet' }
      ]
    });
    expect(out).toContain('No requests yet');
    expect(out).toContain('No errors yet');
    expect(out).not.toContain('Not available');
    expect(out).not.toContain('class="value');
    expect(out).not.toContain('plot');
    expect(out).toContain('min-height: 48px');
  });

  it('shows a real zero as a zero', () => {
    const out = html(StatGroup, { label: 'Errors', value: 0 });
    expect(out).toMatch(/class="value[^"]*"[^>]*>0</);
  });

  it('says a failed load failed and offers to try again', () => {
    const out = html(StatGroup, {
      label: 'Requests',
      value: '214',
      status: 'error',
      onretry: () => {},
      chart: text('plot'),
      chartHeight: 120,
      items: [{ label: 'CPU', value: '0.4', meter: 0.2 }]
    });
    expect(out).toContain('role="alert"');
    expect(out).toContain("Couldn't load requests");
    expect(out).toContain('Try again');
    expect(out).toContain('Not available');
    expect(out).not.toContain('>214<');
    expect(out).not.toContain('plot');
    expect(out).toContain('min-height: 120px');
  });

  it('mutes a stale value and says when it was read', () => {
    const out = html(StatGroup, {
      label: 'Requests',
      value: '214',
      status: 'stale',
      asOf: '23:41',
      detail: '12% more',
      chart: text('plot'),
      items: [{ label: 'Disk', value: '19', meter: 0.95 }]
    });
    expect(out).toContain('stats--stale');
    expect(out).toContain('as of 23:41');
    expect(out).not.toContain('12% more');
    expect(out).toContain('plot');
    expect(out).toContain('amount--neutral');
    expect(style('StatGroup')).toMatch(/\.stats--stale \.value,[^}]*color: var\(--text-muted\)/s);
  });

  it('keeps the box of the chart while loading', () => {
    const out = html(StatGroup, {
      label: 'Memory',
      value: '78%',
      status: 'loading',
      chart: text('plot')
    });
    expect(out).toContain('aria-busy="true"');
    expect(out).not.toContain('>78%<');
    expect(out).not.toContain('plot');
    expect(out).toContain('min-height: 48px');
  });

  it('reaches the bottom of the window when asked to fill', () => {
    const out = html(PageLayout, { fill: true, children: text('log') });
    expect(out).toContain('page--fill');
    expect(html(PageLayout, { children: text('log') })).not.toContain('page--fill');
    expect(style('PageLayout')).toMatch(/\.page--fill \{\s*min-height: 100%/);
    expect(style('PageLayout')).toMatch(/\.page--fill > \.body \{\s*flex: 1 1 auto/);
  });

  it('draws a meter under the lead, toned by the same limits', () => {
    const calm = html(StatGroup, { label: 'Disk', value: '24%', meter: 0.24 });
    const full = html(StatGroup, { label: 'Disk', value: '95%', meter: 0.95 });
    const own = html(StatGroup, { label: 'Disk', value: '80%', meter: 0.8, warnAt: 0.75 });
    expect(calm).toContain('class="gauge');
    expect(calm).toContain(`--progress-${capacityTone(0.24)}`);
    expect(full).toContain(`--progress-${capacityTone(0.95)}`);
    expect(own).toContain(`--progress-${capacityTone(0.8, 0.75, 0.9)}`);
    expect(html(StatGroup, { label: 'Disk', value: null, meter: 0.2 })).not.toContain(
      '--progress-'
    );
  });

  it('puts the meter under its label when the group is narrow', () => {
    const narrow = style('StatGroup').split('@container stats (width < 17rem)')[1];
    expect(narrow).toMatch(/\.stats--rows \.shape \{\s*grid-column: 1 \/ -1;\s*grid-row: 2/);
    expect(style('StatGroup')).toMatch(/\.line \{[^}]*flex-wrap: wrap/);
  });
});
