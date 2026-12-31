export type NavItem = { href: string; title: string };
export type NavGroup = { id: string; title: string; items: NavItem[] };

const componentPages = import.meta.glob('/src/routes/components/*/*/+page.svelte');

export const foundations: NavItem[] = [
  { href: '/', title: 'Introduction' },
  { href: '/rules', title: 'Rules' },
  { href: '/tokens', title: 'Tokens' },
  { href: '/foundations/typography', title: 'Typography' },
  { href: '/foundations/themes', title: 'Themes' },
  { href: '/foundations/loading', title: 'Loading and empty' },
  { href: '/corners', title: 'Corners' },
  { href: '/motion', title: 'Motion' },
  { href: '/materials', title: 'Materials' },
  { href: '/patterns', title: 'Patterns' },
  { href: '/logs', title: 'Logs' }
];

export const screens: NavItem[] = [
  { href: '/screens/your-apps', title: 'Your apps' },
  { href: '/screens/project', title: 'Project' },
  { href: '/screens/app', title: 'App' },
  { href: '/screens/logs', title: 'Logs' },
  { href: '/screens/database', title: 'Database' },
  { href: '/screens/jobs', title: 'Jobs' },
  { href: '/screens/job', title: 'Job' },
  { href: '/screens/usage', title: 'Usage' },
  { href: '/screens/members', title: 'Members' },
  { href: '/screens/org-settings', title: 'Organization settings' },
  { href: '/screens/user-settings', title: 'User settings' },
  { href: '/screens/new-app', title: 'New app' },
  { href: '/screens/sign-in', title: 'Sign in' },
  { href: '/screens/setup', title: 'Setup' }
];

const GROUP_ORDER = ['forms', 'overlays', 'content', 'metrics', 'navigation', 'shell'];
const GROUP_TITLES: Record<string, string> = { metrics: 'Metrics & charts' };
const FIRST = ['overview'];

const MOVED: Record<string, string> = Object.fromEntries(
  [
    'content/metric',
    'content/progress',
    'data/capacity-list',
    'data/metric-panel',
    'data/ring',
    'data/severity-meter',
    'data/sparkline',
    'data/time-chart',
    'data/top-list'
  ].map((path) => [`/components/${path}`, `/components/metrics/${path.split('/')[1]}`])
);

export const movedTo = (pathname: string) => MOVED[pathname.replace(/\/$/, '')];

export function sentenceCase(slug: string): string {
  const words = slug
    .replace(/\bdns\b/, 'DNS')
    .split('-')
    .filter(Boolean)
    .join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function routeOf(key: string): string {
  return key.replace('/src/routes', '').replace('/+page.svelte', '');
}

const components = new Map<string, NavItem[]>();
for (const key of Object.keys(componentPages)) {
  const [, , group, name] = routeOf(key).split('/');
  if (group.startsWith('[')) continue;
  const items = components.get(group) ?? [];
  items.push({ href: routeOf(key), title: sentenceCase(name) });
  components.set(group, items);
}

export const componentGroups: NavGroup[] = [...components.entries()]
  .sort(([a], [b]) => {
    const ia = GROUP_ORDER.indexOf(a);
    const ib = GROUP_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  })
  .map(([id, items]) => ({
    id,
    title: GROUP_TITLES[id] ?? sentenceCase(id),
    items: items.sort(
      (a, b) =>
        Number(FIRST.some((name) => b.href.endsWith(`/${name}`))) -
          Number(FIRST.some((name) => a.href.endsWith(`/${name}`))) ||
        a.title.localeCompare(b.title)
    )
  }));

export const componentCount = componentGroups.reduce((n, g) => n + g.items.length, 0);

export const allComponents = componentGroups.flatMap((g) => g.items);

export function placeOf(pathname: string) {
  const at = allComponents.findIndex((item) => item.href === pathname);
  const group = componentGroups.find((g) => g.items.some((item) => item.href === pathname));
  return {
    group,
    current: allComponents[at],
    previous: at > 0 ? allComponents[at - 1] : undefined,
    next: at === -1 ? undefined : allComponents[at + 1]
  };
}

export const navGroups: NavGroup[] = [
  { id: 'foundations', title: 'Foundations', items: foundations },
  {
    id: 'components',
    title: 'Components',
    items: [{ href: '/components', title: 'All components' }]
  },
  ...componentGroups,
  { id: 'screens', title: 'Screens', items: screens }
];

export function trailOf(pathname: string): { label: string; href?: string }[] {
  const group = navGroups.find(({ items }) => items.some(({ href }) => href === pathname));
  const item = group?.items.find(({ href }) => href === pathname);
  if (!group || !item) return [];
  const family = componentGroups.includes(group);
  return [
    { label: group.title, href: family ? `/components#${group.id}` : undefined },
    { label: item.title }
  ];
}
