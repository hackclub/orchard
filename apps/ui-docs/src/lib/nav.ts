export type NavItem = { href: string; title: string };
export type NavGroup = { id: string; title: string; items: NavItem[] };

const componentPages = import.meta.glob('/src/routes/components/*/*/+page.svelte');
const examplePages = import.meta.glob('/src/routes/examples/*/+page.svelte');

const GROUP_ORDER = ['forms', 'overlays', 'content', 'navigation'];

export function titleCase(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

function routeOf(key: string): string {
  return key.replace('/src/routes', '').replace('/+page.svelte', '');
}

const components = new Map<string, NavItem[]>();
for (const key of Object.keys(componentPages)) {
  const [, , group, name] = routeOf(key).split('/');
  const items = components.get(group) ?? [];
  items.push({ href: routeOf(key), title: titleCase(name) });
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
    title: titleCase(id),
    items: items.sort((a, b) => a.title.localeCompare(b.title))
  }));

export const examples: NavItem[] = Object.keys(examplePages)
  .map((key) => ({ href: routeOf(key), title: titleCase(routeOf(key).split('/')[2]) }))
  .sort((a, b) => a.title.localeCompare(b.title));

export const componentCount = componentGroups.reduce((n, g) => n + g.items.length, 0);
