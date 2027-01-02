import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Ring from '../src/components/data/Ring.svelte';
import { movementAllowed } from '../src/components/content/motion';
import {
  Alert,
  Avatar,
  Badge,
  Card,
  Divider,
  EmptyState,
  Metric,
  Progress,
  ProgressTrack,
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

describe("main's look", () => {
  const CONTENT = join(import.meta.dirname, '..', 'src', 'components', 'content');
  const styleOf = (name: string) =>
    readFileSync(join(CONTENT, `${name}.svelte`), 'utf8').split('<style>')[1];
  const rule = (name: string, selector: string) => {
    const css = styleOf(name);
    const at = css.indexOf(`\n  ${selector} {\n`);
    expect(at, `${name} ${selector}`).toBeGreaterThanOrEqual(0);
    const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('\n  }', at));
    return Object.fromEntries(
      body
        .split(';')
        .map((decl) => decl.trim())
        .filter(Boolean)
        .map((decl) => {
          const colon = decl.indexOf(':');
          return [
            decl.slice(0, colon).trim(),
            decl
              .slice(colon + 1)
              .replace(/\s+/g, ' ')
              .trim()
          ];
        })
    );
  };
  const semantic = readToken('semantic.css');

  it('gives a card the raised surface with one edge', () => {
    const surface = rule('Card', '.panel,\n  .section');
    expect(surface['box-shadow']).toBe('var(--shadow-raised)');
    expect(surface.background).toBe('var(--bg-surface)');
    expect(surface.border).toBeUndefined();
    expect(semantic).toContain(
      '--shadow-raised: 0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04);'
    );
    expect(rule('Card', '.panel').padding).toBe('var(--panel-pad)');
    expect(rule('Card', '.panel')['--panel-pad']).toBe('var(--card-pad)');
    expect(rule('Card', '.panel--pad-sm')['--panel-pad']).toBe('var(--card-pad-sm)');
    expect(rule('Card', '.panel--pad-lg')['--panel-pad']).toBe('var(--card-pad-lg)');
  });

  it('sets a card header the way main does', () => {
    expect(rule('Card', '.heading').gap).toBe('var(--gap-related)');
    const title = rule('Card', '.title');
    expect(title['text-box']).toBe('trim-both cap alphabetic');
    expect(title['font-weight']).toBe('var(--weight-semibold)');
    expect(title['font-size']).toBe('var(--text-headline)');
    expect(title['letter-spacing']).toBeUndefined();
    const actions = rule('Card', '.actions');
    expect(actions['--section-control-shift']).toBe('calc(0.5cap - var(--section-control-h) / 2)');
    expect(actions['margin-top']).toBe('var(--section-control-shift)');
    expect(actions['margin-right']).toBe('var(--section-control-shift)');
    expect(actions['min-height']).toBe('var(--section-control-h)');
    const mark = rule('Card', '.actions > :global(:is(.sb, .pill, .ui-badge))');
    expect(mark['min-height']).toBe('var(--section-control-h)');
    expect(mark['padding-inline']).toBe('var(--space-3)');
  });

  it('pads a card body and footer the way main does', () => {
    expect(rule('Card', '.body').padding).toBe(
      'var(--section-title-gap) var(--section-pad) var(--section-pad)'
    );
    expect(rule('Card', '.body--flush,\n  .head + .body--flush').padding).toBe(
      'var(--section-title-gap) 0 0'
    );
    const foot = rule('Card', '.foot');
    expect(foot.padding).toBe('var(--space-3) var(--space-5)');
    expect(foot['border-top']).toBe('1px solid var(--border-default)');
    expect(foot.background).toBe('var(--bg-sunken)');
  });

  it('gives the danger card the same edge and shadow as the rest', () => {
    const danger = rule('Card', '.section--danger');
    expect(danger['box-shadow']).toBeUndefined();
    expect(danger.background).toBe(
      'color-mix(in oklab, var(--status-error) 5%, var(--bg-surface))'
    );
    expect(rule('Card', '.section--danger .title').color).toBe('var(--status-error)');
  });

  it('lets a long card title wrap by the word before it breaks one', () => {
    expect(rule('Card', '.heading')['overflow-wrap']).toBe('break-word');
    expect(rule('Card', '.heading').flex).toBe('1 1 min-content');
    expect(rule('Card', '.actions > :global(.button)')['border-radius']).toBe('var(--radius-pill)');
  });

  it('floats a card under the pointer without growing it', () => {
    const hover = rule('Card', '.panel--interactive,\n  .section--interactive');
    expect(hover['--lift-shadow']).toBe('var(--shadow-floating)');
    expect(hover['--lift-scale']).toBe('1');
  });

  it('lays an alert out the way main does, without a ring', () => {
    const notice = rule('Alert', '.notice');
    expect(notice.padding).toBe('var(--inset-strip)');
    expect(notice['--notice-gap']).toBe('calc(var(--space-2) + var(--space-1) / 2)');
    expect(notice['box-shadow']).toBeUndefined();
    expect(notice.background).toBe('var(--tone-bg)');
    expect(rule('Alert', '.main').gap).toBe('var(--notice-gap)');
    expect(rule('Alert', '.main')['align-self']).toBe('flex-start');
    expect(rule('Alert', '.icon')['margin-top']).toBe('calc(0.5cap - var(--space-2))');
    expect(rule('Alert', '.content').gap).toBe('var(--gap-related)');
    expect(rule('Alert', '.title,\n  .body')['text-box']).toBe('trim-both cap alphabetic');
    expect(rule('Alert', '.title')['font-weight']).toBe('var(--weight-semibold)');
    expect(rule('Alert', '.dismiss').margin).toBe('calc(var(--space-2) * -1)');
  });

  it.each(['accent', 'green', 'amber', 'red', 'blue'])('tints a %s badge with step 3', (scale) => {
    const name = { green: 'success', amber: 'warning', red: 'error', blue: 'info' }[scale] ?? scale;
    const tone = rule('Badge', `.ui-badge--${name}`);
    expect(tone.background).toBe(`var(--${scale}-3)`);
    expect(tone.color).toBe(`var(--${scale}-9)`);
  });

  it('sizes badges and status marks the way main does', () => {
    const badge = rule('Badge', '.ui-badge');
    expect(badge.height).toBe('1.25rem');
    expect(badge.padding).toBe('0 var(--gap-control-sm)');
    expect(badge['font-size']).toBe('var(--text-badge)');
    expect(badge['font-weight']).toBe('var(--wt-badge)');
    expect(semantic).toContain('--text-badge: var(--text-caption);');
    expect(semantic).toContain('--wt-badge: var(--weight-medium);');
    const status = rule('StatusBadge', '.sb');
    expect(status.height).toBe('calc(var(--space-5) + var(--space-1) / 2)');
    expect(status.gap).toBe('var(--gap-control-sm)');
    expect(status['font-weight']).toBe('var(--wt-badge)');
    expect(rule('StatusBadge', '.sb--subtle,\n  .sb--solid').padding).toBe('0 var(--space-2)');
    expect(rule('StatusBadge', '.sb--plain')['min-height']).toBe('1em');
    expect(rule('StatusBadge', '.sb--subtle,\n  .sb--solid')['--ring-scale']).toBe('2');
    expect(rule('Card', '.actions:has(> :global(.seg))')['margin-right']).toBe('0');
    expect(styleOf('Card')).not.toContain('--seg-radius');
    expect(html(Card, { title: 'Domains', actions: text('2 live') })).toContain('data-asymmetric');
    expect(html(Card, { title: 'Domains' })).not.toContain('data-asymmetric');
    expect(rule('StatusBadge', '.sb--solid.sb--success').background).toBe('var(--green-solid)');
    expect(rule('StatusBadge', '.sb--solid.sb--error').background).toBe('var(--red-solid)');
  });

  it('keeps a dot its own size with the ring around it', () => {
    const dot = rule('StatusDot', '.dot');
    expect(dot.width).toBe('var(--dot-size)');
    expect(dot.height).toBe('var(--dot-size)');
    expect(rule('StatusDot', '.gauge').width).toBe(
      'var(--ring-size, calc(var(--dot-size) * var(--ring-scale, 2.25)))'
    );
    expect(styleOf('StatusDot')).not.toContain('scale(0.5)');
    expect(rule('StatusDot', '.dot--success')['--dot-color']).toBe('var(--status-success-solid)');
    const live = html(StatusDot, { meta: resourceStatus('deploying') });
    expect(live).toContain('class="track');
    expect(live).toMatch(/stroke-dasharray="13\.8\d+ /);
    expect(live).toContain('--dot-size: 8px');
  });

  it('sets a metric figure and its lines the way main does', () => {
    const value = rule('Metric', '.value');
    expect(value['font-size']).toBe('var(--text-metric)');
    expect(value['font-weight']).toBe('var(--wt-metric)');
    expect(value['letter-spacing']).toBe('var(--track-metric)');
    expect(semantic).toContain('--text-metric: var(--text-title-2);');
    expect(semantic).toContain('--wt-metric: var(--weight-semibold);');
    expect(semantic).toContain('--track-metric: -0.014em;');
    expect(rule('Metric', '.metric--sm .value')['letter-spacing']).toBeUndefined();
    const detail = rule('Metric', '.detail');
    expect(detail['font-size']).toBe('var(--text-caption)');
    expect(detail['line-height']).toBe('var(--lh-caption)');
    expect(rule('Metric', '.label')['font-size']).toBe('var(--text-callout)');
    expect(rule('Metric', '.metric').gap).toBe('var(--gap-hint)');
    const out = html(Metric, { label: 'Requests', value: '1,284', detail: 'Last hour' });
    expect(out).toContain('Last hour');
  });

  it('draws progress at the thickness and on the track main has', () => {
    expect(rule('Progress', '.progress').gap).toBe('var(--space-2)');
    expect(rule('Progress', '.progress--sm')['--track-height']).toBe(
      'calc(var(--progress-height) / 2)'
    );
    expect(rule('Progress', '.progress--lg')['--track-height']).toBe(
      'calc(var(--progress-height) * 1.5)'
    );
    expect(semantic).toContain('--progress-height: 0.25rem;');
    expect(rule('ProgressTrack', '.well').background).toBe(
      'var(--progress-well, var(--progress-track))'
    );
    expect(rule('ProgressTrack', '.groove').stroke).toBe(
      'var(--progress-well, var(--progress-track))'
    );
    expect(rule('ProgressTrack', '.track')['--progress-track']).toBe(
      'color-mix(in oklab, var(--bg-active) 90%, var(--bg-hover))'
    );
    expect(rule('ProgressTrack', '.fill').background).toBe('var(--tone)');
    expect(html(Progress, { value: 40 })).toContain('--tone: var(--progress-accent)');
    expect(html(Progress, { value: 40, tone: 'error' })).toContain('--tone: var(--progress-error)');
    expect(html(ProgressTrack, { value: 0.4 })).toContain('--tone: var(--progress-neutral)');
    expect(html(ProgressTrack, { value: 0.4 })).toContain('track--neutral');
    expect(html(ProgressTrack, { value: 0.4, shape: 'ring' })).toContain('dial--neutral');
    expect(html(ProgressTrack, { value: 0.4, tone: 'success' })).not.toContain('--neutral');
    expect(rule('ProgressTrack', '.track--neutral,\n  .dial--neutral')['--progress-neutral']).toBe(
      'var(--neutral-8)'
    );
    expect(rule('ProgressTrack', '.arc').stroke).toBe('var(--tone)');
  });

  it('lets each place that sets its own neutral fill keep it', () => {
    const css = styleOf('ProgressTrack');
    const passed = css.slice(css.indexOf(':global('), css.indexOf('\n  .track {'));
    expect(passed.match(/--progress-neutral: inherit;/g)).toHaveLength(2);
    expect(passed).toContain('@media (forced-colors: active)');
    const root = join(import.meta.dirname, '..', 'src');
    const setters = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.(svelte|css)$/.test(file))
      .filter((file) => !file.endsWith('ProgressTrack.svelte'))
      .filter((file) => /--progress-neutral:/.test(readFileSync(join(root, file), 'utf8')))
      .map((file) => file.replaceAll('\\', '/'))
      .sort();
    expect(setters).toEqual([
      'components/activity/LiveIsland.svelte',
      'components/shell/Shelf.svelte',
      'tokens/materials.css',
      'tokens/semantic.css'
    ]);
    const island = readFileSync(join(root, setters[0]), 'utf8');
    expect(island).toMatch(/\n  \.island \{[^}]*--progress-neutral:/);
    expect(passed).toContain('.island,');
    const shelf = readFileSync(join(root, setters[1]), 'utf8');
    expect(shelf).toMatch(/\n  \.art--media \.bar \{[^}]*--progress-neutral:/);
    expect(passed).toContain('.art--media .bar');
    const materials = readFileSync(join(root, setters[2]), 'utf8');
    const scopes = [
      ...materials.matchAll(/\[data-material='(\w+)'\][^{}]*\{[^}]*--progress-neutral:/g)
    ];
    expect(scopes.length).toBeGreaterThan(0);
    for (const name of ['thin', 'regular', 'chrome'])
      expect(passed).toContain(`[data-material='${name}']`);
    expect(materials).not.toMatch(/\[data-material='thick'\][^{}]*\{[^}]*--progress-neutral:/);
  });

  it('rules a divider with the hairline main draws', () => {
    const line = rule('Divider', '.divider');
    expect(line.height).toBe('var(--hairline)');
    expect(line.background).toBe('var(--rule-strong)');
    const labelled = rule('Divider', '.divider--label');
    expect(labelled['font-size']).toBe('var(--text-caption)');
    expect(labelled['line-height']).toBe('var(--lh-caption)');
    expect(labelled.gap).toBe('var(--gap-row)');
    expect(html(Divider, { label: 'or' })).toContain('role="separator"');
  });

  it('keeps an avatar at two rem without an outline', () => {
    const css = styleOf('Avatar');
    expect(css).toMatch(/width: 2rem;\s+height: 2rem;/);
    expect(css).not.toContain('outline');
    expect(css).toContain('font-weight: var(--weight-semibold)');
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
