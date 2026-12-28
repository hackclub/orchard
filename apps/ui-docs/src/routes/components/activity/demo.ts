import type {
  ActivityPhase,
  DockItem,
  FeatureItem,
  LiveActivity,
  PhaseTone,
  RecentBuild,
  RecentNote,
  StackAlert,
  StackPerson
} from '@orchardlabs/ui';
import { Check, CircleX, Container, Database, GitBranch, Loader, Timer } from 'lucide-svelte';
import { cover } from '../lists/art';

const MINUTE = 60_000;

export const LONG = 'storefront-production-eu-west-1-checkout-and-payments';

const STEPS: { id: string; label: string; ms: number; tone: PhaseTone }[] = [
  { id: 'queue', label: 'Queued', ms: 4_000, tone: 'neutral' },
  { id: 'clone', label: 'Cloning', ms: 7_000, tone: 'violet' },
  { id: 'build', label: 'Building', ms: 48_000, tone: 'blue' },
  { id: 'push', label: 'Pushing', ms: 11_000, tone: 'green' },
  { id: 'rollout', label: 'Rolling out', ms: 9_000, tone: 'green-soft' }
];

export const steps = (count = STEPS.length): ActivityPhase[] =>
  STEPS.slice(0, count).map((step) => ({ ...step }));

export const building: LiveActivity = {
  id: 'storefront',
  title: 'Storefront',
  context: 'Shop',
  status: 'running',
  phase: 'Building',
  tone: 'blue',
  progress: 0.62,
  message: 'Add gift cards to checkout',
  phases: steps(3)
};

export const queued: LiveActivity = {
  id: 'worker',
  title: 'Worker',
  context: 'Shop',
  status: 'running',
  phase: 'Queued',
  tone: 'neutral',
  message: 'Retry failed webhooks',
  phases: steps(1)
};

export const pushing: LiveActivity = {
  id: 'docs',
  title: 'Docs',
  context: 'Website',
  status: 'running',
  phase: 'Pushing',
  tone: 'green',
  progress: 0.88,
  message: 'Fix the install steps',
  phases: steps(4)
};

export const deployed: LiveActivity = {
  ...building,
  status: 'success',
  progress: 1,
  result: 'Storefront deployed',
  phases: steps()
};

export const failed: LiveActivity = {
  ...building,
  status: 'error',
  result: 'Storefront failed',
  message: 'Build ran out of memory at 512 MB',
  phases: steps(3)
};

export const untimed: LiveActivity = {
  id: 'import',
  title: 'Import',
  context: 'Shop',
  status: 'running',
  progress: 0.4,
  message: 'Copy the product photos'
};

export const long: LiveActivity = {
  ...building,
  id: 'long',
  title: LONG,
  context: 'Storefront and payments, production',
  message: 'Move every checkout request behind the new edge cache and keep sessions warm'
};

export const notes = (now = Date.now()): RecentNote[] => [
  { id: 'n1', title: 'Docs deployed', tone: 'success', at: now - 4 * MINUTE },
  { id: 'n2', title: 'Storage is almost full', tone: 'warning', at: now - 32 * MINUTE },
  { id: 'n3', title: 'Worker failed', tone: 'error', at: now - 125 * MINUTE },
  { id: 'n4', title: 'Backup finished', tone: 'info', at: now - 26 * 60 * MINUTE }
];

export const alerts: StackAlert[] = [
  {
    id: 'memory',
    tone: 'error',
    title: 'Storefront keeps running out of memory',
    hint: 'Restarted 6 times in the last hour',
    actions: [{ label: 'Raise memory', primary: true }, { label: 'View logs' }]
  },
  {
    id: 'domain',
    tone: 'warning',
    title: 'shop.example.com does not point here',
    hint: 'Add an A record for 203.0.113.10',
    actions: [{ label: 'Check again' }],
    dismissible: true
  },
  {
    id: 'version',
    tone: 'info',
    title: 'Postgres 17 is available',
    actions: [{ label: 'Upgrade' }],
    dismissible: true
  }
];

export const attention = [
  { id: 'storefront', title: 'Storefront', reason: 'Out of memory', href: '#', icon: Container },
  { id: 'orders', title: 'Orders', reason: 'Storage almost full', href: '#', icon: Database },
  { id: 'cleanup', title: 'Nightly cleanup', reason: 'Last run failed', href: '#', icon: Timer }
];

const done = { kind: 'success', label: 'Live', icon: Check } as const;
const broken = { kind: 'error', label: 'Failed', icon: CircleX } as const;
const busy = { kind: 'progress', label: 'Building', icon: Loader, pulse: true } as const;

export const builds = (now = Date.now()): RecentBuild[] => [
  {
    id: 'b1',
    title: 'Storefront',
    context: 'Shop',
    message: 'Add gift cards to checkout',
    branch: 'main',
    status: busy,
    at: now - MINUTE,
    href: '#',
    eta: '40s left',
    phases: steps(3)
  },
  {
    id: 'b2',
    title: 'Docs',
    context: 'Website',
    message: 'Fix the install steps',
    branch: 'main',
    status: done,
    at: now - 14 * MINUTE,
    href: '#',
    duration: '1:19',
    phases: steps()
  },
  {
    id: 'b3',
    title: 'Worker',
    context: 'Shop',
    message: 'Retry failed webhooks',
    branch: 'retry-webhooks',
    status: broken,
    at: now - 95 * MINUTE,
    href: '#',
    duration: '59s',
    phases: steps(3)
  }
];

export const dock: DockItem[] = [
  {
    id: 'repo',
    label: 'Git repository',
    hint: 'Deploy from your code',
    icon: GitBranch,
    tone: 'ink',
    badge: 'Fastest'
  },
  {
    id: 'image',
    label: 'Docker image',
    hint: 'Run a published container',
    icon: Container,
    tone: 'blue'
  },
  {
    id: 'postgres',
    label: 'Postgres',
    hint: 'With nightly backups',
    icon: Database,
    tone: 'green'
  },
  { id: 'job', label: 'Scheduled job', hint: 'Runs on a timer', icon: Timer, tone: 'amber' }
];

export const features: FeatureItem[] = [
  {
    id: 'ghost',
    title: 'Ghost',
    eyebrow: 'Publishing',
    description: 'A blog and newsletter with members and paid posts.',
    image: cover
  },
  {
    id: 'plausible',
    title: 'Plausible',
    eyebrow: 'Analytics',
    description: 'Page views without cookies.'
  },
  {
    id: 'umami',
    title: 'Umami',
    eyebrow: 'Analytics',
    description: 'Small, fast site statistics.'
  }
];

export const people: StackPerson[] = [
  'Ada Lovelace',
  'Grace Hopper',
  'Alan Turing',
  'Katherine Johnson',
  'Edsger Dijkstra',
  'Barbara Liskov',
  'Donald Knuth'
].map((name) => ({ name, seed: name }));
