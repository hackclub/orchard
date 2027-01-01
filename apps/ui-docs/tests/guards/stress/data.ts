import {
  resourceStatus,
  type ActivityPhase,
  type JobSummary,
  type LiveActivity,
  type RecentBuild,
  type StackAlert
} from '@orchardlabs/ui';

const MINUTE = 60_000;
export const NOW = Date.UTC(2026, 0, 1, 12);
const HOUR = 60 * MINUTE;

export const NAME = 'customer-invoices-export-with-timezones-production-eu-west-1';
export const SHORT = 'Jo';
export const PATH =
  '/api/v1/organizations/northwind-industries/exports/2026/invoices.csv?timezone=Europe/Lisbon';
export const HOST = 'customer-invoices-export.apps.northwind-industries-holdings.example.com';
export const EMAIL = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com';
export const PERSON = 'Aleksandra Wiśniewska-Kowalczyk';
export const SENTENCE =
  'Move every checkout request behind the new edge cache and keep signed-in sessions warm while old pods drain';
export const HUGE = 1_284_906_112;

export const count = (value: number) => value.toLocaleString('en');
export const bytes = (value: number) => `${(value / 1024 ** 2).toFixed(1)} MB`;

const phases: ActivityPhase[] = [
  { id: 'queue', label: 'Queued', ms: 4_000, tone: 'neutral' },
  { id: 'build', label: 'Building the production image', ms: 748_000, tone: 'blue' },
  { id: 'push', label: 'Pushing', ms: 0, tone: 'green' }
];

export const activity = (patch: Partial<LiveActivity> = {}): LiveActivity => ({
  id: 'invoices',
  title: NAME,
  context: 'Northwind Industries Holdings, production',
  status: 'running',
  phase: 'Building the production image',
  tone: 'blue',
  progress: 0.998,
  message: SENTENCE,
  phases,
  ...patch
});

export const activities: LiveActivity[] = [
  activity(),
  activity({ id: 'failed', status: 'error', result: `${NAME} failed` }),
  activity({
    id: 'queued',
    title: 'Storefront',
    context: 'Shop',
    phase: 'Queued',
    tone: 'neutral',
    progress: undefined,
    phases: phases.slice(0, 1)
  }),
  activity({ id: 'short', title: SHORT, context: undefined, message: '', phases: [] })
];

export const builds: RecentBuild[] = [
  {
    id: 'long',
    title: NAME,
    context: 'Northwind Industries Holdings',
    message: SENTENCE,
    branch: 'feature/aleksandra/keep-signed-in-sessions-warm-while-old-pods-drain',
    status: resourceStatus('failed'),
    at: NOW,
    href: '#long',
    duration: '1:12:48'
  },
  {
    id: 'short',
    title: SHORT,
    message: '',
    status: resourceStatus('running'),
    at: NOW,
    href: '#short'
  }
];

export const alerts: StackAlert[] = [
  {
    id: 'memory',
    tone: 'error',
    title: `${NAME} keeps running out of memory`,
    hint: `Restarted ${count(HUGE)} times in the last hour`,
    actions: [{ label: 'Raise the memory limit', primary: true }, { label: 'View the logs' }]
  },
  { id: 'domain', tone: 'warning', title: `${HOST} does not point here`, dismissible: true }
];

export const attention = [
  { id: 'long', title: NAME, reason: `${HOST} does not point here`, href: '#long' },
  { id: 'short', title: SHORT, reason: 'Failed', href: '#short' }
];

export const paths = [
  { id: 'root', label: '/', value: HUGE },
  { id: 'long', label: PATH, value: HUGE / 3 },
  { id: 'checkout', label: '/checkout', value: HUGE / 40 },
  { id: 'none', label: '/healthz', value: 0 },
  { id: 'missing', label: PATH.replace('exports', 'imports'), value: null }
];

export const capacity = [
  { id: 'long', label: NAME, detail: 'eu-west-1', value: 0.998 * HUGE, max: HUGE },
  { id: 'short', label: SHORT, value: 0, max: HUGE },
  { id: 'missing', label: 'postgres', value: null, max: null }
];

export const wave = (scale: number) =>
  Array.from({ length: 61 }, (_, i) => ({
    x: NOW - HOUR + i * MINUTE,
    y: scale * (1 + Math.sin(i / 6) / 3)
  }));

export const series = [
  { id: 'long', label: NAME, points: wave(HUGE) },
  { id: 'short', label: SHORT, points: wave(HUGE / 50) }
];
export const FROM = NOW - HOUR;

export const job: JobSummary = {
  name: NAME,
  description: SENTENCE,
  projectName: 'Northwind Industries Holdings',
  scheduleCron: '*/15 8-18 * 1,4,7,10 1-5',
  timeZone: 'America/Argentina/ComodRivadavia',
  enabled: true,
  lastRun: null,
  recentRuns: []
};
