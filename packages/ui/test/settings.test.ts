import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import {
  EnvVarEditor,
  ParamField,
  SecretInput,
  SecretString,
  envVarsToRaw,
  formatStepDuration,
  looksSecretKey,
  matchesPattern,
  paramProblem,
  rawToEnvVars,
  type ParamDef
} from '../src/components/settings';
import { rowKeys } from '../src/components/settings/keys';

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

describe('secrets start masked', () => {
  it('SecretInput is a password field', () => {
    const body = html(SecretInput, { value: 'demo-secret' });
    expect(body).toMatch(/<input[^>]*type="password"/);
    expect(body).toContain('autocomplete="off"');
  });

  it('SecretString asks for nothing until someone does', () => {
    const resolve = vi.fn(async () => 'demo-secret');
    const body = html(SecretString, { masked: '••••', resolve });
    expect(resolve).not.toHaveBeenCalled();
    expect(body).toContain('••••');
    expect(body).toContain('ph-no-capture');
    expect(body).not.toContain('demo-secret');
  });

  it('EnvVarEditor masks secret values, and every value without secrets', () => {
    const rows = [
      { key: 'PORT', value: '8080', secret: false },
      { key: 'API_TOKEN', value: 'demo-secret', secret: true }
    ];
    const types = (secrets: boolean) =>
      [...html(EnvVarEditor, { rows, secrets }).matchAll(/<input[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) => tag.includes('Value of'))
        .map((tag) => tag.match(/type="(\w+)"/)![1]);
    expect(types(true)).toEqual(['text', 'password']);
    expect(types(false)).toEqual(['password', 'password']);
  });

  it('EnvVarEditor keeps a saved secret out of the page', () => {
    const body = html(EnvVarEditor, {
      rows: [{ key: 'DATABASE_URL', value: '', secret: true }],
      secrets: true,
      stored: new Set(['DATABASE_URL'])
    });
    expect(body).toContain('Hidden');
    expect(body).not.toMatch(/aria-label="Value of DATABASE_URL"/);
  });
});

describe('env helpers', () => {
  it('reads .env text and writes it back', () => {
    const vars = rawToEnvVars('# note\nPORT=8080\n\nURL = a=b\nbroken\n=x');
    expect(vars).toEqual([
      { key: 'PORT', value: '8080' },
      { key: 'URL', value: 'a=b' }
    ]);
    expect(envVarsToRaw([...vars, { key: ' ', value: 'x' }])).toBe('PORT=8080\nURL=a=b');
  });

  it.each([
    ['API_TOKEN', true],
    ['DATABASE_URL', true],
    ['NEXT_PUBLIC_API_KEY', false],
    ['PORT', false],
    ['', false]
  ])('looksSecretKey(%s) is %s', (key, secret) => {
    expect(looksSecretKey(key)).toBe(secret);
  });
});

describe('ParamField', () => {
  const param: ParamDef = { name: 'size', displayName: 'Size', type: 'number' };

  it.each(['string', 'number', 'boolean', 'select', 'secret'] as const)(
    'renders a %s with no value yet',
    (type) => {
      expect(html(ParamField, { param: { ...param, type, options: [] } })).toContain('Size');
    }
  );

  it('finds the problem with a value', () => {
    const ranged = { ...param, required: true, validation: { min: 2, max: 4 } };
    expect(paramProblem(ranged, '')).toBe('Size is required');
    expect(paramProblem(ranged, 'x')).toBe('Enter a number');
    expect(paramProblem(ranged, 1)).toBe('At least 2');
    expect(paramProblem(ranged, 5)).toBe('At most 4');
    expect(paramProblem(ranged, 3)).toBeNull();
    expect(paramProblem(param, '')).toBeNull();
  });

  it('checks a pattern', () => {
    const named = { ...param, type: 'string' as const, validation: { pattern: '^[a-z]+$' } };
    expect(matchesPattern('^[a-z]+$', 'abc')).toBe(true);
    expect(matchesPattern('^[a-z]+$', 'ABC')).toBe(false);
    expect(paramProblem(named, 'abc')).toBeNull();
    expect(paramProblem(named, 'ABC')).toBe("This value isn't valid");
  });

  it.each(['', 'abc'])('reports a pattern the browser cannot read, given "%s"', (value) => {
    const broken = { ...param, type: 'string' as const, validation: { pattern: '(?i)abc' } };
    expect(matchesPattern('(?i)abc', value)).toBeNull();
    expect(paramProblem(broken, value)).toBe("The template's rule for this value is broken");
  });
});

it.each([
  [900, '900ms'],
  [1200, '1.2s'],
  [42000, '42s'],
  [84000, '1m 24s']
])('formatStepDuration(%i) is %s', (ms, text) => {
  expect(formatStepDuration(ms)).toBe(text);
});

describe('row keys', () => {
  it('forgets what a row was allowed once its value or name is replaced', () => {
    type Row = { key: string; value: string };
    const { keysOf, plan, fresh, stateOf } = rowKeys<Row>(
      (row, before) => row.key === before.key && row.value === before.value
    );
    const rows = [
      { key: 'API_TOKEN', value: 'a' },
      { key: 'REGION', value: 'b' },
      { key: '', value: '' }
    ];
    const before = keysOf(rows);
    expect(rows.map(stateOf)).toEqual(before);
    rows[1].value = 'typed';
    const next = [
      { key: 'API_TOKEN', value: 'other' },
      { key: 'REGION', value: 'typed' },
      { key: '', value: '' }
    ];
    expect(keysOf(next)).toEqual(before);
    expect(before).not.toContain(stateOf(next[0]));
    expect(next.slice(1).map(stateOf)).toEqual(before.slice(1));
    const renamed = next.map((row) => ({ ...row, key: `${row.key}_2` }));
    const held = next.map(stateOf);
    expect(keysOf(renamed)).toEqual(before);
    for (const row of renamed) expect(held).not.toContain(stateOf(row));
    const planned = [fresh(), fresh()];
    plan(planned);
    const own = [
      { key: 'A', value: '1' },
      { key: 'B', value: '2' }
    ];
    expect(keysOf(own)).toEqual(planned);
    expect(own.map(stateOf)).toEqual(planned);
  });

  it('forget a row object once it is gone, so bringing it back starts over', () => {
    type Row = { key: string; value: string };
    const { keysOf, stateOf } = rowKeys<Row>(
      (row, before) => row.key === before.key && row.value === before.value
    );
    const staging = [{ key: 'API_TOKEN', value: 'a' }];
    const production = [{ key: 'DATABASE_PASSWORD', value: 'b' }];
    keysOf(staging);
    const first = stateOf(staging[0]);
    keysOf(production);
    const second = stateOf(production[0]);
    keysOf(staging);
    expect([first, second]).not.toContain(stateOf(staging[0]));
    const both = keysOf([staging[0], production[0]]);
    expect(new Set(both).size).toBe(2);
    const third = stateOf(staging[0]);
    keysOf([]);
    keysOf(staging);
    expect(stateOf(staging[0])).not.toBe(third);
  });

  it('follow a row when it moves, and stay when a row is replaced in place', () => {
    const { keysOf, plan } = rowKeys<{ key: string }>();
    const rows = ['a', 'b', 'c'].map((key) => ({ key }));
    const [a, b, c] = keysOf(rows);
    expect(new Set([a, b, c]).size).toBe(3);
    expect(keysOf([rows[2], rows[0], rows[1]])).toEqual([c, a, b]);
    expect(keysOf([rows[2], { key: 'edited' }, rows[1]])).toEqual([c, a, b]);
    expect(keysOf([rows[2], rows[1]])).toEqual([c, b]);
    plan([b, c]);
    expect(keysOf([{ key: 'b' }, { key: 'c' }])).toEqual([b, c]);
  });
});

describe("main's look", () => {
  const source = (name: string) =>
    readFileSync(join(import.meta.dirname, '../src/components/settings', `${name}.svelte`), 'utf8');
  const styles = (name: string) =>
    [
      ...source(name)
        .match(/<style>([\s\S]*)<\/style>/)![1]
        .matchAll(/\n {2}([^\s@}][^{}]*?)\s*\{([^{}]*)\}/g)
    ].map(([, head, body]) => ({
      selectors: head.split(/,\s*(?![^()]*\))/).map((selector) => selector.trim()),
      decls: Object.fromEntries(
        body
          .split(/;\s*(?:\n|$)/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const at = line.indexOf(':');
            return [
              line.slice(0, at).trim(),
              line
                .slice(at + 1)
                .replace(/\s+/g, ' ')
                .trim()
            ];
          })
      )
    }));
  const decls = (name: string, selector: string) => {
    const found = styles(name).filter((rule) => rule.selectors.includes(selector));
    expect(found.length, `${name} ${selector}`).toBeGreaterThan(0);
    return Object.assign({}, ...found.map((rule) => rule.decls)) as Record<string, string>;
  };

  it('SettingsList draws rows without side padding, a hover plate or a line of their own', () => {
    expect(decls('SettingsList', '.settings')['margin-block']).toBe('calc(var(--space-3) * -1)');
    const row = decls('SettingsList', '.settings > :global(*)');
    expect(row).toMatchObject({
      'min-height': 'var(--row-list-lg)',
      'padding-block': 'var(--space-3)'
    });
    expect(row.padding).toBeUndefined();
    expect(decls('SettingsList', '.settings > :global(* + *)')['box-shadow']).toBe(
      'inset 0 1px 0 var(--border-default)'
    );
    expect(source('SettingsList')).not.toMatch(/group\(|::after|border-radius/);
  });

  it('SettingRow sets its label, hint and gaps', () => {
    expect(decls('SettingRow', '.setting').gap).toBe('var(--space-2) var(--space-4)');
    expect(decls('SettingRow', '.info').gap).toBe('calc(var(--space-1) / 2)');
    expect(decls('SettingRow', '.label')).toMatchObject({
      'font-size': 'var(--text-body)',
      'line-height': 'var(--lh-body)',
      'font-weight': 'var(--weight-medium)'
    });
    expect(decls('SettingRow', '.hint')).toMatchObject({
      'font-size': 'var(--text-callout)',
      'line-height': 'var(--lh-callout)'
    });
    expect(decls('SettingRow', '.setting--stack').gap).toBe('var(--space-2)');
    expect(decls('SettingRow', '.control').gap).toBe('var(--space-2)');
  });

  it('FieldGrid, FormActions and ParamField keep their gaps', () => {
    expect(decls('FieldGrid', '.grid').gap).toBe('var(--space-4) var(--space-3)');
    expect(decls('FormActions', '.actions')).toMatchObject({
      gap: 'var(--space-2)',
      'padding-top': 'var(--space-2)'
    });
    expect(decls('FormActions', '.hint').color).toBe('var(--text-faint)');
    expect(decls('ParamField', '.suggest')['padding-top']).toBe('var(--space-2)');
    expect(source('ParamField')).not.toMatch(/--(?:field|select)-(?:depth|fill|sheen)/);
  });

  it('Stepper and Slider are flat raised controls', () => {
    expect(decls('Stepper', '.stepper')).toMatchObject({
      height: 'var(--control-md)',
      padding: 'var(--stepper-pad)',
      '--stepper-pad': '0.125rem',
      background: 'var(--bg-raised)',
      'box-shadow': 'var(--shadow-raised)'
    });
    expect(decls('Stepper', '.field').padding).toBe('0 calc(var(--space-3) / 2)');
    expect(decls('Stepper', '.stepper--disabled').opacity).toBeUndefined();
    expect(decls('Slider', '.knob').background).toBe('white');
    expect(decls('Slider', '.knob')['box-shadow']).toBe(
      '0 1px 2px color-mix(in oklab, black 14%, transparent), 0 3px 8px color-mix(in oklab, black 10%, transparent)'
    );
    expect(decls('Slider', '.groove')['box-shadow']).toBe(
      'inset 0 0.5px 1px color-mix(in oklab, var(--neutral-10) 10%, transparent)'
    );
    expect(decls('Slider', '.slider--disabled .hit').opacity).toBe('0.45');
    for (const name of ['Stepper', 'Slider', 'AmountSlider', 'ParamField'])
      expect(source(name), name).not.toMatch(/var\(--depth-/);
  });

  it('SettingsRail and SettingsShell keep their sizes', () => {
    expect(decls('SettingsRail', '.rail').gap).toBe('var(--space-5)');
    expect(decls('SettingsRail', '.link')).toMatchObject({
      'min-height': 'var(--control-md)',
      padding: '0 var(--space-2)',
      'font-size': 'var(--text-callout)',
      'line-height': 'var(--lh-callout)',
      'font-weight': 'calc((var(--weight-medium) + var(--weight-semibold)) / 2)',
      'letter-spacing': 'var(--track-body)'
    });
    expect(decls('SettingsRail', '.link--active')['font-weight']).toBeUndefined();
    expect(decls('SettingsRail', '.title')).toMatchObject({
      'font-weight': 'calc((var(--weight-medium) + var(--weight-semibold)) / 2)',
      color: 'var(--text-faint)'
    });
    const here = decls('SettingsRail', '.here');
    expect(here.background).toBe('var(--fill-medium)');
    expect(here['box-shadow']).toBeUndefined();
    expect(decls('SettingsShell', '.shell')).toMatchObject({
      gap: 'var(--space-5)',
      padding: 'min(var(--page-gutter), var(--space-6))'
    });
    expect(decls('SettingsShell', '.grid')).toMatchObject({
      'grid-template-columns': '12rem minmax(0, 1fr)',
      gap: 'var(--space-6)'
    });
    expect(decls('SettingsShell', '.stack').gap).toBe('var(--space-4)');
    expect(decls('SettingsShell', '.sections').gap).toBe('var(--space-4)');
    expect(decls('SettingsShell', '.foot')).toMatchObject({
      'padding-top': 'var(--space-4)',
      'font-size': 'var(--text-caption)'
    });
    expect(source('SettingsColumns')).toContain('grid-template-columns: 12rem minmax(0, 1fr)');
  });

  it('lists, records and editors keep their row sizes and type', () => {
    expect(decls('CheckList', '.check + .check')['box-shadow']).toBe(
      'inset 0 1px 0 var(--border-default)'
    );
    expect(decls('CheckList', '.row')).toMatchObject({
      'min-height': 'var(--row-menu)',
      'font-size': 'var(--text-callout)',
      'column-gap': 'calc(var(--space-5) / 2)'
    });
    expect(decls('StepRail', '.step')).toMatchObject({
      'min-height': 'var(--row-table)',
      padding: 'var(--space-2) 0'
    });
    expect(decls('StepRail', '.label')['font-size']).toBe('var(--text-callout)');
    expect(decls('DnsRecord', '.dns')).toMatchObject({ background: 'var(--bg-sunken)' });
    expect(decls('DnsRecord', '.dns')['box-shadow']).toBeUndefined();
    expect(decls('DnsRecord', '.row')).toMatchObject({
      'min-height': 'var(--row-table)',
      padding: '0 calc(var(--space-3) / 2) 0 var(--space-4)'
    });
    expect(decls('DnsRecord', '.head')).toMatchObject({
      'min-height': 'var(--control-md)',
      'font-size': 'var(--text-caption)'
    });
    expect(decls('EnvVarEditor', '.row')).toMatchObject({
      'min-height': 'var(--control-lg)',
      'padding-right': 'var(--space-1)'
    });
    expect(decls('EnvVarEditor', '.cell').height).toBe('var(--control-lg)');
    expect(decls('CodeEditor', '.editor')['font-size']).toBe('var(--text-caption)');
    expect(decls('SecretString', '.secret')).toMatchObject({
      '--secret-pad': 'calc(var(--space-3) / 2)',
      background: 'var(--console-bg)'
    });
    expect(decls('ColorField', '.label')).toMatchObject({
      'font-size': 'var(--text-callout)',
      'font-weight': 'calc((var(--weight-medium) + var(--weight-semibold)) / 2)'
    });
    expect(decls('ColorField', '.root').padding).toBe('var(--control-pad-sm) var(--space-3)');
    expect(decls('ImageField', '.well').height).toBe('calc(var(--space-10) + var(--space-1))');
  });
});
