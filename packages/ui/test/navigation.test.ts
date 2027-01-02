import { readFileSync } from 'node:fs';
import { PanelLeft } from '@lucide/svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { NavItem, Sidebar, Table, Tabs } from '../src/components/navigation';
import { factList } from '../src/components/navigation/facts';
import { initial } from '../src/components/navigation/initial';
import { nextIndex, uniqueKeys } from '../src/components/navigation/keys';
import { ariaSort, nextSort, sortRows } from '../src/components/navigation/sort';
import {
  firstSpan,
  onlyOnce,
  placeRows,
  rowKeeper,
  rowTops,
  visibleSpan
} from '../src/components/navigation/window';
import type { TableColumn } from '../src/contracts';

type Row = { name: string; memory: number | null };

const columns: TableColumn<Row>[] = [
  { id: 'name', label: 'Name', sortable: true },
  { id: 'memory', label: 'Memory', numeric: true, sortable: true },
  { id: 'image', label: 'Image' }
];
const rows: Row[] = [
  { name: 'worker 10', memory: 512 },
  { name: 'worker 2', memory: null },
  { name: 'api', memory: 2048 }
];
const names = (list: Row[]) => list.map((row) => row.name);
const tags = (html: string, tag: string) => html.match(new RegExp(`<${tag}\\b[^>]*>`, 'g')) ?? [];

describe('table sort', () => {
  it('cycles a text column through ascending, descending and off', () => {
    const first = nextSort(null, columns[0]);
    expect(first).toEqual({ id: 'name', dir: 'asc' });
    const second = nextSort(first, columns[0]);
    expect(second).toEqual({ id: 'name', dir: 'desc' });
    expect(nextSort(second, columns[0])).toBeNull();
  });

  it('starts a numeric column with the largest first', () => {
    const first = nextSort({ id: 'name', dir: 'desc' }, columns[1]);
    expect(first).toEqual({ id: 'memory', dir: 'desc' });
    expect(nextSort(first, columns[1])).toEqual({ id: 'memory', dir: 'asc' });
  });

  it('orders numbers inside names by value and leaves the input alone', () => {
    expect(names(sortRows(rows, columns, { id: 'name', dir: 'asc' }))).toEqual([
      'api',
      'worker 2',
      'worker 10'
    ]);
    expect(names(rows)).toEqual(['worker 10', 'worker 2', 'api']);
  });

  it('keeps rows without a value last in both directions', () => {
    for (const dir of ['asc', 'desc'] as const)
      expect(names(sortRows(rows, columns, { id: 'memory', dir })).at(-1)).toBe('worker 2');
  });

  it('leaves rows as they are for no sort or an unknown column', () => {
    expect(sortRows(rows, columns, null)).toBe(rows);
    expect(sortRows(rows, columns, { id: 'gone', dir: 'asc' })).toBe(rows);
  });

  it('reports aria-sort only on sortable columns', () => {
    const sort = { id: 'name', dir: 'desc' } as const;
    expect(columns.map((column) => ariaSort(sort, column))).toEqual([
      'descending',
      'none',
      undefined
    ]);
  });
});

describe('Table', () => {
  const draw = (props: Record<string, unknown>) =>
    render(Table, { props: { columns, rows, ...props } as never }).body;

  it('renders sorted rows and marks the sorted header', () => {
    const html = draw({ sort: { id: 'memory', dir: 'asc' } });
    expect(html.indexOf('worker 10')).toBeLessThan(html.indexOf('>api<'));
    expect(tags(html, 'th').filter((tag) => tag.includes('aria-sort="ascending"'))).toHaveLength(1);
  });

  it('leaves the order to the caller when onsort is given', () => {
    const html = draw({ sort: { id: 'name', dir: 'asc' }, onsort: () => {} });
    expect(html.indexOf('worker 10')).toBeLessThan(html.indexOf('>api<'));
  });

  it('lays out only the columns that fit each width, without a script', () => {
    const wide = [
      { id: 'name', label: 'Name', width: '10rem' },
      { id: 'memory', label: 'Memory', width: '5rem', from: 'sm' },
      { id: 'image', label: 'Image', width: '7rem', from: 'lg' }
    ];
    const table = tags(draw({ columns: wide }), 'table')[0];
    expect(table).toMatch(/--cols: ?10rem;/);
    expect(table).toMatch(/--cols-sm: ?10rem 5rem;/);
    expect(table).toMatch(/--cols-md: ?10rem 5rem;/);
    expect(table).toMatch(/--cols-lg: ?10rem 5rem 7rem;/);
    expect(draw({ columns: wide }).match(/data-from="lg"/g)).toHaveLength(rows.length + 1);
    expect(draw({})).not.toContain('--cols');
  });

  it('shows the empty line, and not while loading', () => {
    expect(draw({ rows: [], emptyText: 'No services yet' })).toContain('No services yet');
    const loading = draw({ rows: [], loading: true, loadingRows: 3, emptyText: 'No services yet' });
    expect(loading).not.toContain('No services yet');
    expect(loading).toContain('aria-busy="true"');
    expect(tags(loading, 'tr')).toHaveLength(4);
  });
});

describe('CellFacts', () => {
  it('shows each fact while its own column is hidden', () => {
    const facts = factList(
      [
        { text: 'Helsinki', until: 'lg' },
        '4 cores',
        null,
        '',
        '18 pods',
        { text: 'Kai', until: 'sm' }
      ],
      'md'
    );
    expect(facts.map(({ text, until, dot }) => [text, until, dot])).toEqual([
      ['Helsinki', 'lg', 'md'],
      ['4 cores', 'md', 'md'],
      ['18 pods', 'md', 'sm'],
      ['Kai', 'sm', undefined]
    ]);
  });

  it('skips a date that is missing', () => {
    expect(factList([{ text: 'seen', date: null }, { text: null }, false], 'md')).toEqual([]);
    expect(factList([{ text: 'seen', date: 0 }], 'lg')).toHaveLength(1);
  });
});

type Rule = { selector: string; decls: Record<string, string> };

function declsOf(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (i === body.length || (body[i] === ';' && depth === 0)) {
      const piece = body.slice(start, i).trim();
      const colon = piece.indexOf(':');
      if (colon > 0)
        out[piece.slice(0, colon).trim()] = piece
          .slice(colon + 1)
          .replace(/\s+/g, ' ')
          .trim();
      start = i + 1;
    }
  }
  return out;
}

function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  let depth = 0;
  let start = 0;
  let head = '';
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{' && depth++ === 0) {
      head = css.slice(start, i).trim().replace(/\s+/g, ' ');
      start = i + 1;
    } else if (css[i] === '}' && --depth === 0) {
      const inner = css.slice(start, i);
      if (head.startsWith('@')) rules.push(...rulesOf(inner));
      else
        for (const selector of head.split(/,\s*(?![^()]*\))/))
          rules.push({ selector, decls: declsOf(inner) });
      start = i + 1;
    }
  }
  return rules;
}

const styleOf = (file: string) => {
  const source = readFileSync(
    new URL(`../src/components/navigation/${file}.svelte`, import.meta.url),
    'utf8'
  );
  const rules = rulesOf(source.slice(source.indexOf('<style>') + 7, source.indexOf('</style>')));
  return {
    source,
    rules,
    rule: (selector: string) => {
      const found = rules.filter((rule) => rule.selector === selector);
      return Object.assign({}, ...found.map((rule) => rule.decls)) as Record<string, string>;
    }
  };
};

describe("a nav row with main's look", () => {
  const item = styleOf('NavItem');

  it('is as tall, padded and spaced as on main', () => {
    const row = item.rule('.item');
    expect(row.height).toBe('var(--nav-row-h, var(--row-menu))');
    expect(row.padding).toBe('0 var(--space-2) 0 0.375rem');
    expect(row.gap).toBe('var(--float-item-gap)');
    expect(row['font-size']).toBe('var(--text-nav)');
    expect(row['font-weight']).toBe('var(--wt-nav)');
    expect(row['letter-spacing']).toBe('var(--track-nav)');
  });

  it('draws its icon 17px wide with a 1.75 stroke in a 24px tile', () => {
    const html = render(NavItem, { props: { label: 'Jobs', href: '/', icon: PanelLeft } }).body;
    const mark = tags(html, 'svg')[0];
    expect(mark).toContain('width="17"');
    expect(mark).toContain('height="17"');
    expect(mark).toContain('stroke-width="1.75"');
    expect(item.rule('.tile').width).toBe('1.5rem');
    expect(item.rule('.tile').height).toBe('1.5rem');
  });

  it('keeps the weight of its label when it is the open page', () => {
    expect(
      item.rules
        .filter((rule) => rule.selector.includes('.item--active') && 'font-weight' in rule.decls)
        .map((rule) => rule.selector)
    ).toEqual([]);
    expect(item.rule('.item--active').background).toBe('var(--nav-mark, var(--nav-active-bg))');
    expect(item.rule('.item--active').color).toBe('var(--nav-active-fg)');
    expect(item.rule('.item--active')['box-shadow']).toBe(
      'var(--nav-mark-shadow, var(--nav-active-shadow))'
    );
    expect(item.rule('.item--active .tile').color).toBe('var(--nav-active-icon)');
  });

  it('gives way a little under a press, and not at all with reduced motion', () => {
    expect(item.rule('.item:active').scale).toBe('calc(1 - 0.02 * var(--motion-move))');
    expect(item.rule('.item').transition).toContain(
      'scale calc(var(--spring-press-duration) * var(--motion-move)) var(--spring-press)'
    );
  });

  it('colors only the icon of a dangerous row', () => {
    expect(item.rule('.tile--danger').color).toBe('var(--status-error)');
    expect(item.rules.some((rule) => rule.selector.startsWith('.item--danger'))).toBe(false);
  });

  it('leaves its count chip as it is under the pointer, and only makes its text readable', () => {
    const touched = item.rules.filter((rule) => /:(hover|active) \.count/.test(rule.selector));
    expect(touched.map((rule) => rule.decls)).toEqual([{ color: 'inherit' }, { color: 'inherit' }]);
    expect(touched.every((rule) => rule.selector.includes(':not(.item--active)'))).toBe(true);
    expect(touched.every((rule) => rule.selector.endsWith('.count:not(.count--danger)'))).toBe(
      true
    );
    expect(item.rule('.count').height).toBe('1.25rem');
    expect(item.rule('.count')['font-size']).toBe('var(--text-caption)');
    expect(item.rule('.count')['font-weight']).toBe('var(--weight-semibold)');
  });
});

describe("a sidebar with main's look", () => {
  const bar = styleOf('Sidebar');
  const org = { name: 'North Pier', plan: 'Team' };
  const html = render(Sidebar, {
    props: {
      org,
      user: { handle: 'marlowe' },
      onSearch: () => {},
      orgMenu: (() => {}) as never,
      sections: [{ label: 'Platform', items: [{ label: 'Jobs', href: '/jobs' }] }]
    }
  }).body;

  it('spaces its parts as main does', () => {
    expect(bar.rule('.bar').gap).toBe('var(--float-item-gap)');
    expect(bar.rule('.bar').padding).toBe('0 var(--nav-pad) var(--nav-pad)');
    expect(bar.rule('.top').padding).toBe('var(--sidebar-top, var(--nav-pad)) var(--nav-pad) 0');
    expect(bar.rule('.top').height).toBe(
      'calc(var(--sidebar-bar, var(--head)) + var(--sidebar-top, var(--nav-pad)))'
    );
    expect(bar.rule('.list').gap).toBe('var(--space-1)');
    expect(bar.rule('.items').gap).toBe('var(--space-1)');
  });

  it('has the depth of main and no outline of its own', () => {
    expect(bar.rule('.bar')['--depth']).toBe(
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 5%, transparent), 0 16px 40px -16px color-mix(in oklab, var(--neutral-10) 20%, transparent)'
    );
    expect(bar.rule('.bar')['box-shadow']).toBe(
      'inset var(--sidebar-edge, 0 0 0 0) var(--material-border), var(--sidebar-shadow, var(--depth))'
    );
    expect(bar.rules.find((rule) => rule.selector === '.bar')!.decls.border).toBe('0');
  });

  it('heads with a 44px row around a 32px mark', () => {
    expect(bar.rule('.head').height).toBe('var(--head)');
    expect(bar.rule('.tile').display).toBe('flex');
    expect(bar.rule('.tile').width).toBeUndefined();
    expect(bar.rule('.state').right).toBe('calc(var(--space-1) / -2)');
    expect(bar.rule('.state').bottom).toBe('calc(var(--space-1) / -2)');
    expect(bar.rule('.bar')['--head']).toBe('calc(var(--control-lg) + var(--space-1))');
    expect(bar.rule('.head').gap).toBe('var(--space-3)');
    expect(bar.rule('.head').padding).toBe('0 var(--space-2) 0 var(--lead)');
    expect(bar.rule('.avatar--org').width).toBe('var(--control-md)');
    expect(bar.rule('.avatar--org').height).toBe('var(--control-md)');
    expect(bar.rule('.avatar--org')['font-size']).toBe('var(--text-headline)');
    expect(bar.rule('.name')['font-weight']).toBe('var(--weight-semibold)');
    expect(bar.rule('.plan').color).toBe('var(--dim)');
    expect(bar.rule('.chev').color).toBe('var(--dim)');
  });

  it('searches from a small field with a 14px glass', () => {
    expect(bar.rule('.search').height).toBe('var(--control-sm)');
    expect(bar.rule('.search').padding).toBe('0 var(--gap-control-sm) 0 var(--control-pad-sm)');
    expect(bar.rule('.search').gap).toBe('var(--gap-control)');
    expect(bar.rule('.search')['font-size']).toBe('var(--text-callout)');
    const glass = html.slice(html.indexOf('class="glass'));
    expect(tags(glass, 'svg')[0]).toContain('width="14"');
    expect(tags(glass, 'svg')[0]).toContain('stroke-width="2"');
  });

  it('labels a section small, semibold, round and dimmed', () => {
    const heading = bar.rule('.heading');
    expect(heading.height).toBe('var(--row)');
    expect(heading.padding).toBe('0 var(--space-2) var(--space-1)');
    expect(heading['align-items']).toBe('flex-end');
    expect(heading.color).toBe('var(--dim)');
    expect(heading['font-size']).toBe('var(--text-section)');
    expect(heading['font-weight']).toBe('var(--wt-section)');
    expect(heading['line-height']).toBe('var(--lh-footnote)');
    expect(heading['--rond']).toBe('var(--rond-label)');
    expect(heading['text-transform']).toBeUndefined();
    expect(bar.rule('.bar')['--dim']).toBe('var(--neutral-8)');
    expect(bar.rule(':global(html.contrast-high) .bar')['--dim']).toBe(
      'var(--material-text-muted)'
    );
  });

  it('gives every section label the same room and no rule when folded', () => {
    expect(bar.source).not.toContain('heading--first');
    expect(bar.rules.some((rule) => rule.selector.includes('.heading::after'))).toBe(false);
    expect(html).toMatch(/<p class="heading[^"]*" id="[^"]+"><span data-allow-clip[^>]*>Platform</);
  });

  it('ends with a 40px account row and a square fold button', () => {
    expect(bar.rule('.me').height).toBe('var(--control-lg)');
    expect(bar.rule('.me').gap).toBe('var(--space-3)');
    expect(bar.rule('.me').padding).toBe('0 var(--lead)');
    expect(bar.rule('.me')['font-size']).toBe('var(--text-callout)');
    expect(bar.rule('.me')['font-weight']).toBeUndefined();
    const fold = bar.rule('.fold');
    expect(fold.width).toBe('var(--cell)');
    expect(fold.height).toBe('var(--row)');
    expect(fold['border-radius']).toBe('var(--nav-radius)');
    const button = html.slice(html.indexOf('class="fold'));
    expect(tags(button, 'svg')[0]).toContain('width="16"');
    expect(tags(button, 'svg')[0]).toContain('stroke-width="2"');
  });

  it('folds to a rail with the fold button above the account', () => {
    expect(bar.rule('.list')['--nav-row-w']).toBe('100%');
    expect(
      bar.rules.some(
        (rule) =>
          /collapsed \.(head|search|me|list|item)/.test(rule.selector) && 'width' in rule.decls
      )
    ).toBe(false);
    expect(bar.rule('.bar--collapsed .search').height).toBe('var(--row)');
    expect(bar.rule('.bar--collapsed .me').height).toBe('var(--face)');
    expect(bar.rule('.bar--collapsed .foot .me').height).toBe('var(--row)');
    expect(bar.rule('.bar')['--face']).toBe('1.5rem');
    expect(bar.rule('.bar--collapsed .foot:not(.foot--alone) .fold').top).toBe('0');
    expect(bar.rule('.bar--collapsed .fold').right).toBe('calc(100% - var(--cell))');
  });

  it('glides every size that changes when it folds, with the colours in the same list', () => {
    const tint = 'var(--tint)';
    expect(bar.rule('.bar')['--tint']).toBe(
      'background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out)'
    );
    expect(bar.rule('.bar')['--glide']).toBe(
      'calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide)'
    );
    expect(bar.rule('.head').transition).toBe(`padding var(--glide), ${tint}`);
    expect(bar.rule('.search').transition).toBe(
      `height var(--glide), padding var(--glide), ${tint}`
    );
    expect(bar.rule('.me').transition).toBe(`height var(--glide), ${tint}`);
    expect(bar.rule('.fold').transition).toBe(`top var(--glide), right var(--glide), ${tint}`);
    for (const selector of ['button.head', 'button.me', 'button.search'])
      expect(bar.rule(selector).transition).toBeUndefined();
  });
});

describe('active nav item', () => {
  it('marks the open page on a link and nothing otherwise', () => {
    const on = render(NavItem, { props: { label: 'Jobs', href: '/jobs', active: true } }).body;
    const off = render(NavItem, { props: { label: 'Jobs', href: '/jobs' } }).body;
    expect(tags(on, 'a')[0]).toContain('aria-current="page"');
    expect(off).not.toContain('aria-current');
  });

  it('is a button without an href', () => {
    const html = render(NavItem, { props: { label: 'Alerts', active: true } }).body;
    expect(tags(html, 'button')[0]).toContain('aria-current="true"');
  });

  it('keeps its name for screen readers when collapsed', () => {
    const html = render(NavItem, { props: { label: 'Jobs', href: '/', collapsed: true } }).body;
    expect(html).toContain('>Jobs<');
  });

  it('is the only current item in a sidebar', () => {
    const html = render(Sidebar, {
      props: {
        org: { name: 'Flavortown' },
        user: { handle: 'marlowe' },
        sections: [
          { items: [{ label: 'Projects', href: '/' }] },
          { label: 'Projects', items: [{ label: 'mercury', href: '/mercury', active: true }] }
        ]
      }
    }).body;
    const current = tags(html, 'a').filter((tag) => tag.includes('aria-current="page"'));
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/mercury"');
  });
});

describe('sidebar items', () => {
  it('draws two links to the same place', () => {
    const items = ['Home', 'Projects'].map((label) => ({ label, href: '/' }));
    const props = {
      org: { name: 'Flavortown' },
      user: { handle: 'marlowe' },
      sections: [{ items }]
    };
    expect(tags(render(Sidebar, { props }).body, 'a')).toHaveLength(2);
    expect(uniqueKeys(['/', '/usage', '/', '/'])).toEqual(['/', '/usage', '/ 1', '/ 2']);
  });

  it('shows a name, a handle or nobody at the bottom', () => {
    const org = { name: 'Flavortown' };
    const body = (user?: object) => render(Sidebar, { props: { org, user } }).body;
    expect(body({ name: 'Front desk' })).toContain('>Front desk<');
    expect(body({ handle: 'marlowe' })).toContain('>@marlowe<');
    expect(tags(body(), 'div').filter((tag) => /class="me /.test(tag))).toHaveLength(0);
  });

  it('takes the whole first character for an initial', () => {
    expect(['mercury', '🚀 launch', '👩‍🚀 crew', ' élan', ''].map(initial)).toEqual([
      'M',
      '🚀',
      '👩‍🚀',
      'É',
      ''
    ]);
  });
});

describe('arrow keys', () => {
  it('wraps at both ends and jumps with Home and End', () => {
    expect(nextIndex('ArrowRight', 2, 3, 'horizontal')).toBe(0);
    expect(nextIndex('ArrowLeft', 0, 3, 'horizontal')).toBe(2);
    expect(nextIndex('Home', 2, 3, 'horizontal')).toBe(0);
    expect(nextIndex('End', 0, 3, 'horizontal')).toBe(2);
  });

  it('skips disabled entries and ignores the other axis', () => {
    expect(nextIndex('ArrowDown', 0, 3, 'vertical', (i) => i === 1)).toBe(2);
    expect(nextIndex('ArrowRight', 0, 3, 'vertical')).toBeNull();
    expect(nextIndex('ArrowDown', 0, 2, 'vertical', () => true)).toBeNull();
  });

  it('puts one tab in the tab order', () => {
    const html = render(Tabs, {
      props: {
        tabs: [
          { id: 'a', label: 'A', disabled: true },
          { id: 'b', label: 'B' },
          { id: 'c', label: 'C' }
        ]
      }
    }).body;
    const stops = tags(html, 'button').filter((tag) => tag.includes('tabindex="0"'));
    expect(stops).toHaveLength(1);
    expect(html.indexOf(stops[0])).toBeLessThan(html.indexOf('>B<'));
  });
});

describe('the table draws only what is in view', () => {
  const even = rowTops(500, () => 40);

  it('draws every row of a short list and a slice of a long one', () => {
    expect(firstSpan(12)).toEqual({ start: 0, end: 12 });
    const span = visibleSpan(8000, 400, even);
    expect(span.start).toBeLessThanOrEqual(200);
    expect(span.end).toBeGreaterThanOrEqual(210);
    expect(span.end - span.start).toBeLessThan(40);
  });

  it('reaches the last row and never runs past it', () => {
    expect(visibleSpan(1e6, 400, even).end).toBe(500);
    expect(visibleSpan(0, 400, even).start).toBe(0);
  });

  it('starts on an even row, so stripes and lines stay put while scrolling', () => {
    for (let top = 0; top < 2000; top += 37) expect(visibleSpan(top, 400, even).start % 2).toBe(0);
  });

  it('keeps a row under the same key when the order changes', () => {
    const keysOf = rowKeeper();
    const [a, b, c] = rows;
    const before = keysOf([a, b, c]);
    expect(new Set(before).size).toBe(3);
    expect(keysOf([c, a, b])).toEqual([before[2], before[0], before[1]]);
    expect(new Set(keysOf([a, a])).size).toBe(2);
  });

  it('keeps every key when the same list is loaded again', () => {
    const keysOf = rowKeeper();
    const before = keysOf(rows);
    expect(keysOf(rows.map((row) => ({ ...row })))).toEqual(before);
    const [first, ...rest] = keysOf([{ name: 'new', memory: 1 }, ...rows]);
    expect(rest).not.toContain(first);
  });

  it('finds the rows in view when some are taller', () => {
    const tops = rowTops(500, (i) => (i < 100 ? 80 : 40));
    const span = visibleSpan(8000, 400, tops);
    expect(span.start).toBe(90);
    expect(span.end).toBeGreaterThanOrEqual(110);
  });

  it('keeps the focused row drawn, with the space around it unchanged', () => {
    const places = placeRows({ start: 100, end: 120 }, even, 5);
    expect(places.map((one) => one.index)).toEqual([
      5,
      ...Array.from({ length: 20 }, (_, i) => 100 + i)
    ]);
    expect(places.slice(0, 3).map((one) => one.before)).toEqual([200, 94 * 40, 0]);
    expect(placeRows({ start: 0, end: 20 }, even, 50).at(-1)).toEqual({ index: 50, before: 1200 });
  });

  it('lets only a name that is there once travel', () => {
    expect([...onlyOnce(['web', '', 'api', 'web', 'web', ''])]).toEqual(['api']);
  });

  it('tells screen readers how many rows there are', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ name: `app ${i}`, memory: i }));
    const { body } = render(Table, { props: { columns, rows: many, maxHeight: '20rem' } as never });
    expect(body).toContain('aria-rowcount="501"');
    expect(tags(body, 'tr').length).toBeLessThan(100);
  });
});

describe('sidebar material', () => {
  const org = { name: 'North Pier' };
  const material = (props: object) =>
    tags(render(Sidebar, { props: { org, ...props } as never }).body, 'nav')[0];

  it('is chrome beside the page and thick over it', () => {
    expect(material({})).toContain('data-material="chrome"');
    expect(material({ variant: 'drawer' })).toContain('data-material="thick"');
  });

  it('has one marker for the open page, whichever way it is used', () => {
    for (const liquid of [true, false]) {
      const { body } = render(Sidebar, { props: { org, liquid } as never });
      expect(body.match(/class="plate\b/g)).toHaveLength(1);
    }
  });
});
