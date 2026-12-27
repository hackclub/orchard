import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
  AlertStack,
  AvatarStack,
  LiveIsland,
  Notifier,
  RecentBuilds,
  type LiveActivity,
  type StackAlert
} from '../src/components/activity';
import { LABELS, ago, clock, elapsed, headline, stateOf } from '../src/components/activity/phase';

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
    expect(out.match(/title="Out of memory/g)).toHaveLength(1);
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
