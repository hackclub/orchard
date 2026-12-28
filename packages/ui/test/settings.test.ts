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
