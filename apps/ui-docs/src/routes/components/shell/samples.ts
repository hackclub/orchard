import {
  resourceStatus,
  type PaletteItem,
  type ProjectSpotlightItem,
  type ShelfItem
} from '@orchardlabs/ui';
import { cover } from '../lists/art';

const drawing = (body: string) => `data:image/svg+xml,${encodeURIComponent(body)}`;

export const logo = '/favicon.svg';

export const dusk =
  drawing(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" preserveAspectRatio="none">
<rect width="400" height="240" fill="oklch(0.34 0.09 300)"/>
<ellipse cx="320" cy="210" rx="190" ry="120" fill="oklch(0.62 0.17 45)"/>
<ellipse cx="80" cy="60" rx="150" ry="90" fill="oklch(0.5 0.14 330)"/>
</svg>`);

export const reef =
  drawing(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" preserveAspectRatio="none">
<rect width="400" height="240" fill="oklch(0.45 0.09 220)"/>
<ellipse cx="90" cy="200" rx="180" ry="110" fill="oklch(0.66 0.12 180)"/>
<ellipse cx="330" cy="50" rx="130" ry="90" fill="oklch(0.55 0.13 260)"/>
</svg>`);

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const templates: ShelfItem[] = [
  {
    id: 'ghost',
    title: 'Ghost',
    subtitle: 'Publishing',
    description: 'A blog and newsletter with its own editor.',
    href: '#ghost',
    icon: logo,
    background: cover
  },
  {
    id: 'umami',
    title: 'Umami',
    subtitle: 'Analytics',
    description: 'Counts visits without cookies.',
    href: '#umami',
    background: reef
  },
  {
    id: 'postgres',
    title: 'Postgres',
    subtitle: 'Database',
    description: 'One database with nightly backups.',
    href: '#postgres',
    kind: 'database',
    background: dusk
  },
  {
    id: 'uptime',
    title: 'Uptime Kuma',
    subtitle: 'Monitoring',
    description: 'Checks your sites and tells you when one stops.',
    href: '#uptime',
    background: cover
  }
];

export const recents: ShelfItem[] = [
  {
    id: 'storefront',
    title: 'storefront',
    subtitle: 'North Pier',
    href: '#storefront',
    status: 'Building',
    tone: 'progress',
    progress: 0.6
  },
  {
    id: 'orders',
    title: 'orders-primary',
    subtitle: 'North Pier',
    href: '#orders',
    kind: 'database',
    status: 'Running',
    tone: 'success',
    get at() {
      return ago(12);
    }
  },
  {
    id: 'worker',
    title: 'mail-worker',
    subtitle: 'Riverside',
    href: '#worker',
    status: 'Failed',
    tone: 'error',
    get at() {
      return ago(190);
    }
  },
  {
    id: 'report',
    title: 'nightly-report',
    subtitle: 'Riverside',
    href: '#report',
    kind: 'job',
    status: 'Stopped',
    tone: 'neutral',
    get at() {
      return ago(2900);
    }
  }
];

export const projects: ProjectSpotlightItem[] = [
  {
    id: 'north-pier',
    name: 'North Pier',
    description: 'Tickets and tide times for the pier.',
    href: '#north-pier',
    url: '#visit-north-pier',
    image: logo,
    owner: 'Harbour Trust',
    status: 'mail-worker stopped 4 minutes ago',
    tone: 'error',
    apps: [
      { name: 'storefront' },
      { name: 'orders-primary', kind: 'database' },
      { name: 'nightly-report', kind: 'job' }
    ]
  },
  {
    id: 'riverside',
    name: 'Riverside',
    href: '#riverside',
    owner: 'Harbour Trust',
    status: 'All 6 apps running',
    tone: 'success',
    apps: [{ name: 'web' }, { name: 'api' }]
  },
  {
    id: 'lantern',
    name: 'Lantern',
    href: '#lantern',
    owner: 'Night Market',
    status: 'api is building',
    tone: 'progress',
    apps: [{ name: 'api' }]
  }
];

export const pictured: ProjectSpotlightItem = {
  id: 'terra',
  name: 'Terra',
  href: '#terra',
  image: '/screens/terra.webp',
  background: '/screens/terra-banner.webp',
  owner: 'Night Market',
  status: 'All 3 apps running',
  tone: 'success',
  apps: [{ name: 'web' }, { name: 'worker' }, { name: 'orders', kind: 'database' }]
};

export const things: PaletteItem[] = [
  {
    id: 'storefront',
    label: 'storefront',
    sublabel: 'shop.example.com',
    kind: 'deployment',
    status: resourceStatus('running'),
    href: '#storefront',
    url: 'https://example.com'
  },
  {
    id: 'mail-worker',
    label: 'mail-worker',
    sublabel: 'Riverside',
    kind: 'deployment',
    status: resourceStatus('failed'),
    href: '#mail-worker'
  },
  {
    id: 'orders',
    label: 'orders-primary',
    sublabel: 'North Pier',
    kind: 'database',
    status: resourceStatus('running'),
    href: '#orders'
  },
  {
    id: 'north-pier',
    label: 'North Pier',
    sublabel: '3 apps',
    kind: 'project',
    href: '#north-pier'
  },
  { id: 'riverside', label: 'Riverside', sublabel: '6 apps', kind: 'project', href: '#riverside' }
];
