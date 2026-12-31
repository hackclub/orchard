import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Ring from '../src/components/data/Ring.svelte';
import { movementAllowed } from '../src/components/content/motion';
import {
  Alert,
  Avatar,
  Badge,
  Card,
  EmptyState,
  Progress,
  Skeleton,
  Spinner,
  StatusBadge,
  StatusDot,
  avatarInitials,
  buildRunStatus,
  buildStatusMeta,
  clusterStatus,
  edgeHealthStatus,
  httpStatus,
  podStatus,
  previewStatus,
  resourceStatus,
  runStatus,
  scanStatus,
  statusMeta,
  type StatusKind
} from '../src/components/content';
import { contrastOver } from '../src/tokens/color';
import { parseRules, readToken, scopeVars } from './css';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

describe('status mapping', () => {
  const cases: [
    string,
    { kind: StatusKind; label: string; pulse?: boolean },
    StatusKind,
    string
  ][] = [
    ['running', resourceStatus('running'), 'success', 'Running'],
    ['unhealthy', resourceStatus('unhealthy'), 'warning', 'Unhealthy'],
    ['crashing', resourceStatus('CRASHING'), 'error', 'Crashing'],
    ['stopped', resourceStatus('stopped'), 'neutral', 'Stopped'],
    ['no status', resourceStatus(), 'neutral', 'Unknown'],
    ['build succeeded', buildStatusMeta('succeeded'), 'success', 'Succeeded'],
    ['build scheduled', buildRunStatus('scheduled'), 'info', 'Scheduled'],
    ['run pending', runStatus('pending'), 'neutral', 'Queued'],
    ['run timed out', runStatus('timed_out'), 'error', 'Timed out'],
    ['preview ready', previewStatus('ready'), 'success', 'Live'],
    ['pod succeeded', podStatus('Succeeded'), 'success', 'Succeeded'],
    ['critical scan', scanStatus('vulnerable', 'critical'), 'error', 'Vulnerable'],
    ['low scan', scanStatus('vulnerable', 'low'), 'warning', 'Vulnerable'],
    ['http 204', httpStatus(204), 'success', '204'],
    ['http 302', httpStatus(302), 'info', '302'],
    ['http 404', httpStatus(404), 'warning', '404'],
    ['http 503', httpStatus(503), 'error', '503'],
    ['no response', httpStatus(0), 'neutral', 'No response'],
    ['edge setup', edgeHealthStatus('setup'), 'warning', 'Add DNS records'],
    ['cluster mismatch', clusterStatus('mismatch'), 'error', 'Wrong cluster']
  ];

  it.each(cases)('maps %s', (_, meta, kind, label) => {
    expect(meta.kind).toBe(kind);
    expect(meta.label).toBe(label);
    expect(meta.pulse).toBeFalsy();
  });

  it('pulses only while something runs', () => {
    const running = [
      resourceStatus('running', 'building'),
      resourceStatus('deploying'),
      resourceStatus('deleting'),
      buildRunStatus('building'),
      runStatus('running'),
      previewStatus('deploying'),
      podStatus('Terminating'),
      scanStatus('scanning'),
      edgeHealthStatus('applying'),
      clusterStatus('connecting')
    ];
    for (const meta of running) expect(meta.pulse, meta.label).toBe(true);
  });

  it('draws the turning ring only for a pulsing status', () => {
    expect(html(StatusDot, { meta: resourceStatus('deploying') })).toContain('dot--live');
    const idle = html(StatusDot, { meta: statusMeta('progress', 'Paused') });
    expect(idle).not.toContain('dot--live');
    expect(idle).not.toContain('<svg');
  });

  it('calls a ring without a real reading not measured', () => {
    const ring = html(Ring, { value: NaN });
    expect(ring).toContain('aria-valuetext="Not measured"');
    expect(ring).not.toContain('NaN');
  });

  it('names a dot for screen readers only when it has a label', () => {
    const meta = resourceStatus('running');
    expect(html(StatusDot, { meta, label: 'Running' })).toMatch(/role="img" aria-label="Running"/);
    expect(html(StatusDot, { meta })).toContain('aria-hidden="true"');
  });

  it('always writes the state as text in a badge', () => {
    for (const variant of ['subtle', 'plain', 'solid'] as const) {
      expect(html(StatusBadge, { meta: resourceStatus('failed'), variant })).toContain('Failed');
    }
  });
});

describe('solid status fills', () => {
  const rules = parseRules(readToken('scales.css'));

  it.each([':root', ':root.dark'])('keeps white text readable in %s', (scope) => {
    const vars = scopeVars(rules, scope);
    for (const scale of ['green', 'amber', 'red', 'blue']) {
      const fill = vars[`--${scale}-solid`];
      expect(contrastOver('#ffffff', fill), `${scale} ${fill}`).toBeGreaterThanOrEqual(4.3);
    }
  });
});

describe('Avatar', () => {
  it('takes initials from the best name it has', () => {
    expect(avatarInitials({ name: 'Ada Lovelace', username: 'zz' })).toBe('AL');
    expect(avatarInitials({ firstName: 'Grace', lastName: 'Hopper' })).toBe('GH');
    expect(avatarInitials({ name: 'Ana Maria de Souza' })).toBe('AS');
    expect(avatarInitials({ username: 'octocat' })).toBe('O');
    expect(avatarInitials({ email: 'alan.turing@example.com' })).toBe('AT');
    expect(avatarInitials(null, 'platform')).toBe('P');
    expect(avatarInitials({ name: 'élodie 🌱' })).toBe('É');
    expect(avatarInitials(null)).toBe('');
  });

  it('skips punctuation and names without letters', () => {
    expect(avatarInitials({ name: 'Jane Doe (Contractor)' })).toBe('JC');
    expect(avatarInitials({ name: 'Ada "Countess"' })).toBe('AC');
    expect(avatarInitials({ name: '   ', username: 'octocat' })).toBe('O');
    expect(avatarInitials({ name: '🚀', email: 'alan.turing@example.com' })).toBe('AT');
    expect(avatarInitials({ name: '—' }, 'platform')).toBe('P');
  });

  it('shows the image when there is one', () => {
    const out = html(Avatar, { user: { name: 'Ada Lovelace', imageUrl: '/ada.png' }, alt: 'Ada' });
    expect(out).toMatch(/<img[^>]*src="\/ada\.png"/);
    expect(out).toContain('alt="Ada"');
  });

  it('sets an inline size only when asked for one', () => {
    const user = { name: 'Ada Lovelace', imageUrl: '/ada.png' };
    expect(html(Avatar, { user })).not.toMatch(/style="[^"]*width:\s*2rem/);
    expect(html(Avatar, { user: { name: 'Ada Lovelace' } })).not.toMatch(
      /style="[^"]*width:\s*2rem/
    );
    expect(html(Avatar, { user, size: 40 })).toMatch(/<img[^>]*style="[^"]*width:40px/);
  });

  it('falls back to named initials, then an icon', () => {
    const out = html(Avatar, { user: { name: 'Ada Lovelace' }, alt: 'Ada Lovelace', size: 40 });
    expect(out).not.toContain('<img');
    expect(out).toMatch(/role="img"[^>]*aria-label="Ada Lovelace"/);
    expect(out.replace(/<[^>]*>/g, '')).toContain('AL');
    expect(out).toContain('width:40px');
    expect(html(Avatar, { user: null })).toContain('<svg');
  });

  it('prefers a custom fallback over initials', () => {
    const out = html(Avatar, { user: { name: 'Ada Lovelace' }, fallback: text('custom') });
    expect(out).toContain('custom');
    expect(out.replace(/<[^>]*>/g, '')).not.toContain('AL');
  });
});

describe('Progress', () => {
  it('reports how far along it is', () => {
    const out = html(Progress, { label: 'Memory', value: 512, max: 1024 });
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-label="Memory"');
    expect(out).toContain('aria-valuemin="0"');
    expect(out).toContain('aria-valuemax="100"');
    expect(out).toContain('aria-valuenow="50"');
    expect(out).not.toContain('aria-busy');
  });

  it.each([
    [150, 100, 100],
    [-5, 100, 0],
    [5, 0, 0],
    [NaN, 100, 0],
    [0, NaN, 0],
    [Infinity, Infinity, 0]
  ])('clamps %d of %d to %d', (value, max, now) => {
    expect(html(Progress, { value, max })).toContain(`aria-valuenow="${now}"`);
  });

  it('never prints NaN', () => {
    expect(html(Progress, { value: NaN, max: 0, showValue: true })).not.toContain('NaN');
  });

  it('keeps a long label readable on hover', () => {
    const out = html(Progress, { label: 'Uploading storefront' });
    expect(out).toContain('>Uploading storefront</span>');
    expect(out).not.toMatch(/\stitle=/);
  });

  it('leaves the value out while it is unknown', () => {
    const out = html(Progress, { label: 'Preparing' });
    expect(out).toContain('aria-busy="true"');
    expect(out).not.toContain('aria-valuenow');
    expect(out).not.toContain('%');
  });

  it('reads the detail out and keeps a hidden label', () => {
    const out = html(Progress, {
      label: 'Memory',
      labelHidden: true,
      value: 1,
      detail: '1 of 4 GB'
    });
    expect(out).toContain('aria-valuetext="1 of 4 GB"');
    expect(out).toContain('aria-label="Memory"');
    expect(out).not.toContain('class="label');
  });
});

describe('Card, Alert, EmptyState, Badge and Spinner', () => {
  it('renders a card as the element its props ask for', () => {
    const children = text('Storefront');
    expect(html(Card, { children })).toMatch(/^<div/);
    expect(html(Card, { children, href: '/a' })).toMatch(/^<a href="\/a"/);
    expect(html(Card, { children, onclick: () => {} })).toMatch(/^<button type="button"/);
  });

  it('names the link of a titled card by its title', () => {
    const out = html(Card, { title: 'Domains', href: '/domains' });
    const id = out.match(/<a [^>]*aria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(out).toMatch(new RegExp(`id="${id}"[^>]*>Domains<`));
  });

  it.each(['description', 'actions', 'footer'])('names an untitled link by its %s', (part) => {
    const value = part === 'description' ? 'Open the logs' : text('Open the logs');
    const out = html(Card, { href: '/logs', [part]: value });
    const id = out.match(/<a [^>]*aria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`id="${id}"`);
  });

  it('announces errors at once and the rest politely', () => {
    expect(html(Alert, { tone: 'error', title: 'Failed' })).toContain('role="alert"');
    expect(html(Alert, { tone: 'info', title: 'Saved' })).toContain('role="status"');
  });

  it('shows Dismiss only on a dismissible alert', () => {
    expect(html(Alert, { title: 'Saved', dismissible: true })).toContain('aria-label="Dismiss"');
    expect(html(Alert, { title: 'Saved' })).not.toContain('Dismiss');
  });

  it('renders only the parts of an empty state it is given', () => {
    const out = html(EmptyState, { title: 'No databases' });
    expect(out).toContain('No databases');
    expect(out).not.toMatch(/<p[ >]/);
    expect(html(EmptyState, { title: 'No databases', children: text('Create') })).toContain(
      'Create'
    );
  });

  it('drops an empty state line that repeats its title', () => {
    const out = html(EmptyState, { title: 'No databases', description: 'No databases.' });
    expect(out.match(/No databases/g)).toHaveLength(1);
    expect(
      html(EmptyState, { title: 'No databases', description: 'Create one to start.' })
    ).toContain('Create one to start.');
  });

  it('offers the way out of a filtered or failed place', () => {
    const none = () => {};
    const filtered = html(EmptyState, { title: 'No apps match', kind: 'filtered', onclear: none });
    expect(filtered).toContain('data-empty="filtered"');
    expect(filtered).toContain('Clear filters');
    expect(filtered).not.toContain('role="alert"');
    expect(
      html(EmptyState, { title: 'No apps match', onclear: none, clearLabel: 'Clear search' })
    ).toContain('Clear search');
    const failed = html(EmptyState, { title: "Couldn't load apps", kind: 'error', onretry: none });
    expect(failed).toContain('role="alert"');
    expect(failed).toContain('Try again');
    expect(html(EmptyState, { title: "Couldn't load apps", kind: 'offline' })).toContain(
      'Reconnect'
    );
    expect(html(EmptyState, { title: 'No apps yet' })).toContain('<svg');
  });

  it('keeps the content a skeleton is shaped from away from people', () => {
    const out = html(Skeleton, { children: text('Someone here') });
    expect(out).toContain('Someone here');
    expect(out).toMatch(/aria-hidden="true"/);
    expect(out).toMatch(/\sinert/);
  });

  it('gives a skeleton line the height of a line of text', () => {
    const out = html(Skeleton, {});
    expect(out).toContain('data-bone');
    expect(html(Skeleton, { height: '2rem' })).toContain('2rem');
  });

  it('labels a spinner, or hides it beside text', () => {
    expect(html(Spinner, { label: 'Loading logs' })).toMatch(
      /role="status" aria-label="Loading logs"/
    );
    expect(html(Spinner, {})).toContain('aria-hidden="true"');
  });

  it('keeps the full text of a badge in its tooltip', () => {
    const out = html(Badge, { children: text('main'), tooltip: 'refs/heads/main' });
    expect(out).toContain('<span>main</span>');
    expect(out).not.toMatch(/\stitle=/);
  });
});

describe('movementAllowed', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [[], false, true],
    [[], true, false],
    [['motion-full'], true, true],
    [['motion-reduce'], false, false],
    [['motion-full', 'motion-reduce'], false, false],
    [['motion-full', 'motion-off'], false, false]
  ])('with classes %j and system reduced %s is %s', (classes, reduced, allowed) => {
    const classList = { contains: (name: string) => (classes as string[]).includes(name) };
    vi.stubGlobal('document', { documentElement: { classList } });
    vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
    expect(movementAllowed()).toBe(allowed);
  });
});
