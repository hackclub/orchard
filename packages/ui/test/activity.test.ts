import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AlertStack,
  AvatarStack,
  FeatureHero,
  IslandSheet,
  LiveIsland,
  LoadingBar,
  Notifier,
  RecentBuilds,
  type LiveActivity,
  type StackAlert
} from '../src/components/activity';
import type { Announced } from '../src/components/activity/types';
import { shareRoom } from '../src/components/activity/motion.svelte';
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

describe('LoadingBar', () => {
  it('says how far along it is', () => {
    const out = html(LoadingBar, { label: 'Usage this week', detail: '3 of 7 days', value: 3 / 7 });
    expect(out).toContain('aria-valuenow="43"');
    expect(out).toContain('aria-valuetext="3 of 7 days"');
    expect(out).toContain('>3 of 7 days<');
    expect(out).toContain('data-meter="sheen"');
  });

  it('shows no value while that is unknown', () => {
    const out = html(LoadingBar, { label: 'Loading usage', detail: '0 of 0' });
    expect(out).not.toContain('0 of 0');
    expect(out).not.toContain('aria-valuenow');
    expect(out).toContain('data-meter="sweep"');
  });

  it('rests once it is done or has failed', () => {
    const done = html(LoadingBar, { value: 1 });
    expect(done).toContain('aria-busy="false"');
    expect(done).not.toContain('data-meter="sheen"');
    expect(html(LoadingBar, { value: 0.4, tone: 'error' })).not.toContain('data-meter="sheen"');
  });
});

describe('LiveIsland', () => {
  const several = ['web', 'worker', 'docs'].map((id) => activity({ id, title: id }));

  it('lists the other activities below the open one', () => {
    const out = html(LiveIsland, { activities: several, open: true });
    expect(out.match(/class="stack-row/g)).toHaveLength(2);
    expect(out).toContain('aria-label="docs, show details"');
  });

  it('can stay quiet for screen readers', () => {
    expect(html(LiveIsland, { activities: several })).toContain('role="status"');
    expect(html(LiveIsland, { activities: several, announce: false })).not.toContain(
      'role="status"'
    );
  });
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
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the largest and lets go when none is left', () => {
    const set = new Map<string, string>();
    const style = {
      setProperty: (name: string, value: string) => set.set(name, value),
      removeProperty: (name: string) => set.delete(name)
    };
    vi.stubGlobal('document', { documentElement: { style } });
    const [notifier, island] = [Symbol(), Symbol()];
    shareRoom(notifier, 48);
    shareRoom(island, 200);
    expect(set.get('--island-room')).toBe('200px');
    shareRoom(island, 0);
    expect(set.get('--island-room')).toBe('48px');
    shareRoom(notifier, 0);
    expect(set.size).toBe(0);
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
