import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
  AlertStack,
  AvatarStack,
  FeatureHero,
  IslandSheet,
  LiveIsland,
  Notifier,
  RecentBuilds,
  type LiveActivity,
  type StackAlert
} from '../src/components/activity';
import type { Announced } from '../src/components/activity/types';
import { shareRoom, takenRoom } from '../src/components/overlays/room.svelte';
import {
  LABELS,
  ago,
  alertEvents,
  announce,
  clock,
  elapsed,
  headline,
  phaseAt,
  phaseMiddle,
  phaseShares,
  stateOf
} from '../src/components/activity/phase';

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

const activity = (patch: Partial<LiveActivity> = {}): LiveActivity => ({
  id: 'web',
  title: 'Storefront',
  status: 'running',
  ...patch
});

describe('activity text', () => {
  it('counts seconds, then minutes', () => {
    expect([clock(0), clock(59_999), clock(60_000), clock(605_000)]).toEqual([
      '0s',
      '59s',
      '1:00',
      '10:05'
    ]);
  });

  it('says how long ago', () => {
    const now = Date.UTC(2026, 5, 20);
    const at = (ms: number) => ago(now - ms, now);
    expect([at(30_000), at(300_000), at(7_200_000), at(172_800_000)]).toEqual([
      'just now',
      '5m ago',
      '2h ago',
      '2d ago'
    ]);
  });

  it('stops the clock when the work ends', () => {
    expect(elapsed(activity({ startedAt: 1000 }), 6000)).toBe(5000);
    expect(elapsed(activity({ startedAt: 1000, finishedAt: 3000 }), 6000)).toBe(2000);
    const phases = [
      { id: 'clone', label: 'Cloning', ms: 2000 },
      { id: 'build', label: 'Building', ms: 0, live: true, since: 1000 }
    ];
    expect(elapsed(activity({ phases }), 6000)).toBe(7000);
  });

  it('names the outcome', () => {
    expect(headline(activity(), LABELS)).toBe('Storefront');
    expect(headline(activity({ status: 'error' }), LABELS)).toBe('Storefront failed');
    expect(headline(activity({ status: 'success', result: 'Live' }), LABELS)).toBe('Live');
    expect(stateOf(activity({ phase: 'Pushing' }), LABELS)).toBe('Pushing');
    expect(stateOf(activity(), LABELS)).toBe('Working');
  });
});

describe('activity components', () => {
  const alerts: StackAlert[] = [
    { id: 'a', tone: 'info', title: 'Update available' },
    { id: 'b', tone: 'error', title: 'Out of memory' },
    { id: 'b', tone: 'error', title: 'Out of memory again' }
  ];

  it('puts errors first and drops repeated ids', () => {
    const out = html(AlertStack, { alerts });
    expect(out.indexOf('Out of memory')).toBeLessThan(out.indexOf('Update available'));
    expect(out.match(/>Out of memory/g)).toHaveLength(1);
    expect(out).not.toMatch(/\stitle=/);
  });

  it.each([
    ['AlertStack', () => html(AlertStack, { alerts })],
    ['Notifier', () => html(Notifier, { activities: [activity()] })],
    ['LiveIsland', () => html(LiveIsland, { activities: [activity()] })]
  ])('%s has a polite and an urgent live region', (_, draw) => {
    const out = draw();
    expect(out).toContain('role="status"');
    expect(out).toContain('role="alert"');
  });

  it('counts the people who do not fit', () => {
    const people = ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger'].map((name) => ({ name }));
    const out = html(AvatarStack, { people, max: 4 });
    expect(out).toContain('aria-label="5 people"');
    expect(out).toContain('aria-label="2 more"');
  });

  it('draws one build without an empty list', () => {
    const mark = createRawSnippet(() => ({ render: () => '<i></i>' }));
    const out = html(RecentBuilds, {
      mark,
      builds: [
        {
          id: '1',
          title: 'Storefront',
          message: 'Add gift cards',
          status: { kind: 'success', label: 'Live' } as never,
          at: 0,
          href: '#'
        }
      ]
    });
    expect(out).toContain('Add gift cards');
    expect(out).not.toMatch(/<ul[^>]*>\s*<\/ul>/);
  });
});

describe('alerts read out', () => {
  it('reads an alert when it arrives, worsens or returns, not when its number changes', () => {
    let said: Announced[] = [];
    let count = 0;
    const hear = (...alerts: StackAlert[]) => {
      const before = count;
      said = announce(said, alertEvents(alerts), () => ++count);
      return said
        .filter(({ key }) => key > before)
        .map(({ text, urgent }) => `${urgent ? 'alert' : 'status'}: ${text}`);
    };
    const disk = (percent: number, tone: StackAlert['tone'] = 'warning'): StackAlert => ({
      id: 'disk',
      tone,
      title: `Disk is ${percent}% full`
    });
    expect(hear(disk(81))).toEqual(['status: Disk is 81% full']);
    expect(hear(disk(82))).toEqual([]);
    expect(hear(disk(95, 'error'))).toEqual(['alert: Disk is 95% full']);
    expect(hear(disk(96, 'error'))).toEqual([]);
    expect(hear()).toEqual([]);
    expect(hear(disk(96, 'error'))).toEqual(['alert: Disk is 96% full']);
  });
});

describe('room for the islands', () => {
  it('keeps the largest and lets go when none is left', () => {
    const [notifier, island] = [Symbol(), Symbol()];
    shareRoom(notifier, 48);
    shareRoom(island, 200);
    expect(takenRoom()).toBe(200);
    shareRoom(island, 0);
    expect(takenRoom()).toBe(48);
    shareRoom(notifier, 0);
    expect(takenRoom()).toBe(0);
  });
});

describe('feature hero', () => {
  it('marks the shown item when the list got shorter', () => {
    const items = [
      { id: 'a', title: 'Postgres', href: '#a' },
      { id: 'b', title: 'Redis', href: '#b' }
    ];
    const out = html(FeatureHero, { items, index: 5 });
    expect(out.match(/aria-current="true"/g)).toHaveLength(1);
    expect(out).toMatch(/aria-current="true" aria-label="Redis"/);
  });
});

describe('phase bar', () => {
  it('fills only as far as the work has come', () => {
    expect(phaseShares([1000, 3000])).toEqual([0.25, 0.75]);
    expect(phaseShares([1000, 3000], 0.4)).toEqual([0.1, expect.closeTo(0.3)]);
    expect(phaseShares([0, 0], 0.5)).toEqual([0.25, 0.25]);
    const [short] = phaseShares([1, 100_000]);
    expect(short).toBeGreaterThan(0.02);
    const early = phaseShares([1200, 60_000], 0.2);
    expect(early[0]).toBeCloseTo(0.03);
    expect(early[0] + early[1]).toBeCloseTo(0.2);
    const crowd = phaseShares([1, 1, 2000, 100_000, 1], 0.16);
    expect(Math.min(...crowd)).toBeGreaterThanOrEqual(0.03);
    expect(crowd.reduce((sum, share) => sum + share, 0)).toBeCloseTo(0.16);
  });

  it('finds the phase under the pointer', () => {
    expect(phaseAt([0.5, 0.5], 10, 102)).toBe(0);
    expect(phaseAt([0.5, 0.5], 90, 102)).toBe(1);
    expect(phaseAt([0.2, 0.2], 100, 102)).toBe(1);
    expect(phaseAt([], 10, 102)).toBe(-1);
  });

  it('finds the middle of a phase between its gaps', () => {
    expect(phaseMiddle([1, 1], 0, 102)).toBe(25);
    expect(phaseMiddle([1, 1], 1, 102)).toBe(77);
    expect(phaseMiddle([], 0, 100)).toBe(0);
  });
});

describe("main's look for the feed and the notifier", () => {
  const FOLDER = join(import.meta.dirname, '..', 'src', 'components', 'activity');
  const style = (name: string) =>
    readFileSync(join(FOLDER, `${name}.svelte`), 'utf8').split('<style>')[1];
  const rule = (name: string, selector: string): Record<string, string> => {
    const found: Record<string, string> = {};
    for (const [, head, body] of style(name).matchAll(
      /\n {2}(\S[^{}]*?) \{\n([\s\S]*?)\n {2}\}/g
    )) {
      if (!head.split(/,\s*/).includes(selector)) continue;
      for (const line of body.split(';')) {
        const text = line.replace(/\s+/g, ' ').trim();
        if (text) found[text.slice(0, text.indexOf(':'))] = text.slice(text.indexOf(':') + 2);
      }
    }
    return found;
  };
  const half = 'calc(var(--space-2) + var(--space-1) / 2)';

  it('pads an activity row by 8 all round and lets a one-line row be short', () => {
    const row = rule('ActivityRow', '.ui-arow');
    expect(row['padding']).toBe('var(--arow-inset)');
    expect(row['--arow-inset']).toBe('var(--space-2)');
    expect(row['min-height']).toBeUndefined();
    expect(row['column-gap']).toBe('var(--gap-row)');
    expect(rule('ActivityRow', '.ui-arow-title')['font-weight']).toBe('var(--weight-medium)');
    expect(rule('ActivityRow', '.ui-arow-title')['font-size']).toBe('var(--text-body)');
    expect(rule('ActivityRow', '.ui-arow-meta')['font-size']).toBe('var(--text-callout)');
    expect(rule('ActivityRow', '.ui-arow--selected .ui-arow-title')['font-weight']).toBe(
      'var(--weight-semibold)'
    );
    expect(rule('ActivityGroup', '.ui-agroup')['gap']).toBe('var(--space-2)');
  });

  it('draws marks at 24 and 36', () => {
    expect(rule('ActivityMark', '.mark')['width']).toBe('1.5rem');
    expect(rule('ActivityMark', '.mark')['height']).toBe('1.5rem');
    expect(rule('ActivityMark', '.mark--md')['width']).toBe('2.25rem');
    expect(rule('ActivityMark', '.mark--md')['height']).toBe('2.25rem');
  });

  it('keeps the loading bar label quiet, 8 above the track', () => {
    expect(rule('LoadingBar', '.ui-loadbar')['gap']).toBe('var(--space-2)');
    expect(rule('LoadingBar', '.label')['color']).toBe('var(--text-muted)');
    expect(rule('LoadingBar', '.detail')['color']).toBe('var(--text-faint)');
    expect(style('LoadingBar')).not.toContain('text-box');
  });

  it('writes a problem in regular weight, 6 above its reason', () => {
    expect(rule('NeedsAttention', '.text')['gap']).toBe('var(--gap-label)');
    expect(rule('NeedsAttention', '.name')['font-weight']).toBeUndefined();
    expect(rule('NeedsAttention', '.name')['font-size']).toBe('var(--text-body)');
    expect(rule('NeedsAttention', '.reason')['font-size']).toBe('var(--text-caption)');
  });

  it('gives an alert one small shadow and tints its count by tone', () => {
    const note = rule('AlertStack', '.note');
    expect(note['box-shadow']).toBe(
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 6%, transparent)'
    );
    expect(note['padding']).toBe('0 var(--space-2) 0 var(--inset-strip)');
    expect(note['gap']).toBe('var(--gap-row)');
    expect(rule('AlertStack', '.note--back')['box-shadow']).toBe(
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent)'
    );
    expect(rule('AlertStack', '.alerts--open .note')['box-shadow']).toBe('var(--shadow-floating)');
    expect(rule('AlertStack', '.alerts--many')['margin-bottom']).toBe('var(--gap-control-sm)');
    const counts = rule('AlertStack', '.counts');
    expect(counts['padding']).toBe(`0 ${half}`);
    expect(counts['gap']).toBe(half);
    expect(counts['background']).toBe('color-mix(in oklab, var(--tone) 10%, transparent)');
    expect(rule('AlertStack', '.title')['font-weight']).toBe('var(--weight-semibold)');
    expect(rule('AlertStack', '.text')['font-size']).toBe('var(--text-callout)');
  });

  it('greys a dock tile that has to wait and sets its text 14 under the art', () => {
    const waiting = rule('Dock', ".tile[aria-disabled='true']");
    expect(waiting['opacity']).toBeUndefined();
    expect(rule('Dock', ".tile[aria-disabled='true'] .glyph")['color']).toBe('var(--text-faint)');
    expect(rule('Dock', '.tile')['gap']).toBe('calc(var(--space-3) + var(--space-1) / 2)');
    expect(rule('Dock', '.glyph')['box-shadow']).toBeUndefined();
    expect(rule('Dock', '.shade')['filter']).toContain('drop-shadow(');
  });

  it('draws 7px dots 6 apart under a poster with a long soft shadow', () => {
    expect(rule('FeatureHero', '.dot')['width']).toBe('0.4375rem');
    expect(rule('FeatureHero', '.dot')['height']).toBe('0.4375rem');
    expect(rule('FeatureHero', '.dots')['gap']).toBe('var(--gap-label)');
    expect(rule('FeatureHero', '.poster-tile')['box-shadow']).toBe(
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 6%, transparent), 0 18px 40px -18px color-mix(in oklab, var(--neutral-10) 28%, transparent)'
    );
  });

  it('lists builds in 32px rows, 8 between a 36px mark, the name and the message', () => {
    const row = rule('RecentBuilds', '.row');
    const list = rule('RecentBuilds', '.list');
    expect(row['height']).toBe('2rem');
    expect(list['grid-template-columns']).toMatch(/^calc\(2\.25rem \+ var\(--space-2\)\) /);
    expect(list['column-gap']).toBe('var(--space-2)');
    expect(rule('RecentBuilds', '.row-app')['margin-left']).toBe('var(--space-1)');
    expect(row['font-size']).toBe('var(--text-callout)');
    expect(rule('RecentBuilds', '.list')['padding-top']).toBe(half);
    expect(rule('RecentBuilds', '.live')['gap']).toBe('calc(var(--space-3) + var(--space-1) / 2)');
    expect(rule('RecentBuilds', '.live-app')['letter-spacing']).toBe('var(--track-at-24)');
    expect(rule('RecentBuilds', '.row-when')['color']).toBe('var(--text-faint)');
  });

  it('pads the open notifier by 12, spaces its rows by 10 and tints each status disc', () => {
    expect(rule('Notifier', '.notifier')['--nf-gap']).toBe(half);
    expect(rule('Notifier', '.sheet-in')['padding']).toBe('var(--space-3)');
    expect(rule('Notifier', '.sheet-in')['gap']).toBe('var(--space-4)');
    for (const part of ['.head-row', '.live', '.live-top', '.notes', '.note'])
      expect(rule('Notifier', part)['gap']).toBe('var(--nf-gap)');
    expect(rule('Notifier', '.live')['padding']).toBe('var(--space-2)');
    expect(rule('Notifier', '.head-row')['height']).toBe('2.25rem');
    expect(rule('Notifier', '.recent')['padding-block-end']).toBe('var(--space-1)');
    expect(rule('Notifier', '.phases')['margin-inline-start']).toBe('calc(1.5rem + var(--nf-gap))');
    const disc = rule('Notifier', '.glyph');
    expect(disc['background']).toBe('color-mix(in oklab, var(--tone) 17%, transparent)');
    expect(disc['border-radius']).toBe('50%');
    expect(rule('Notifier', '.notifier')['font-size']).toBe('var(--text-callout)');
    expect(rule('Notifier', '.head-title')['font-weight']).toBe('var(--weight-medium)');
    expect(rule('Notifier', '.live-title')['font-weight']).toBe('var(--weight-medium)');
  });

  it('keeps a short count of hidden people as wide as an avatar', () => {
    expect(rule('AvatarStack', '.more')['padding-inline']).toBe('var(--space-1)');
    expect(rule('AvatarStack', '.more')['min-width']).toBe('var(--size)');
  });
});

describe('shapes', () => {
  const alerts: StackAlert[] = Array.from({ length: 20 }, (_, i) => ({
    id: `${i}`,
    tone: 'warning',
    title: `Problem ${i + 1}`
  }));

  it('counts twenty alerts and shows five', () => {
    const out = html(AlertStack, { alerts, open: true });
    expect(out.match(/class="note /g)).toHaveLength(5);
    expect(out).toContain('16 more');
  });

  it('draws a sheet without a pill at full size', () => {
    const children = createRawSnippet(() => ({ render: () => '<i>Details</i>' }));
    const out = html(IslandSheet, { label: 'web-1', onclose: () => {}, children });
    expect(out).toMatch(/class="shell[^"]*"[^>]*inset:\s*0\.00px 0\.00px 0\.00px 0\.00px/);
    expect(out).toContain('Details');
  });
});

describe("main's look for the island", () => {
  const block = (name: string, selector: string) => {
    const file = join(import.meta.dirname, '..', 'src', 'components', 'activity', name);
    const style = readFileSync(file, 'utf8').split('<style>')[1];
    const at = style.indexOf(`\n  ${selector} {\n`);
    expect(at, `${name} ${selector}`).toBeGreaterThan(-1);
    return style.slice(at, style.indexOf('\n  }', at)).replace(/\s+/g, ' ');
  };

  it('draws phases 6 tall, edge to edge, 2 apart', async () => {
    const { PHASE_BAR } = await import('../src/components/activity/phase');
    expect(PHASE_BAR).toEqual({ height: 6, inset: 0, gap: 2 });
  });

  it('spaces the closed island by 10 and the open one by 14', () => {
    const row = block('LiveIsland.svelte', '.face-row');
    expect(row).toContain('--face-gap: calc(var(--space-5) / 2);');
    expect(row).toContain('gap: var(--face-gap);');
    expect(row).toContain('height: 2.25rem;');
    expect(row).toContain(
      'padding-inline: 0.375rem calc(var(--space-3) + var(--space-4) + var(--face-gap));'
    );
    expect(block('LiveIsland.svelte', '.island')).toContain(
      '--island-pad: calc(var(--space-1) * 3.5);'
    );
    const sheet = block('LiveIsland.svelte', '.sheet');
    expect(sheet).toContain('gap: var(--island-pad);');
    expect(sheet).toContain('padding: var(--island-pad);');
    expect(block('LiveIsland.svelte', '.canvas')).toContain(
      'filter: drop-shadow(0 0 0.6px var(--island-edge)) drop-shadow(0 8px 18px var(--island-shadow));'
    );
  });

  it('puts the outcome on a tinted disc before the words, the mark after', () => {
    const out = html(LiveIsland, {
      inline: true,
      activities: [activity({ status: 'success', result: 'Storefront deployed' })]
    });
    const lead = out.indexOf('glyph glyph--success');
    expect(lead).toBeGreaterThan(-1);
    expect(lead).toBeLessThan(out.indexOf('Storefront deployed'));
    expect(out.indexOf('end--mark')).toBeGreaterThan(out.indexOf('Storefront deployed'));
    expect(block('LiveIsland.svelte', '.glyph--success')).toContain(
      'background: color-mix(in oklab, var(--island-ok) 22%, transparent);'
    );
    expect(block('LiveIsland.svelte', '.glyph')).toContain('width: 1.5rem;');
    const running = html(LiveIsland, { inline: true, activities: [activity()] });
    expect(running).not.toContain('glyph');
  });

  it('pads the pill 12 and 14 and the sheet 16, both on the raised shadow', () => {
    const pill = block('IslandPill.svelte', '.pill');
    expect(pill).toContain('padding: 0 calc(var(--space-1) * 3.5) 0 var(--space-3);');
    expect(pill).toContain('gap: calc(var(--space-5) / 2);');
    expect(pill).toContain('height: 2.25rem;');
    expect(pill).toContain('box-shadow: var(--elev-1);');
    expect(block('IslandSheet.svelte', '.content')).toContain('padding: var(--space-4);');
    expect(block('IslandSheet.svelte', '.shell')).toContain('box-shadow: var(--elev-1);');
  });
});
