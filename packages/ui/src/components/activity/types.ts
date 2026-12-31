import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type {
  AvatarUser,
  IconComponent,
  ProgressTone,
  StatusKind,
  StatusMeta
} from '../../contracts';

export type PhaseTone =
  | 'neutral'
  | 'amber-soft'
  | 'amber'
  | 'violet'
  | 'blue'
  | 'green'
  | 'green-soft';

export interface ActivityPhase {
  id: string;
  label: string;
  ms: number;
  tone?: PhaseTone;
  live?: boolean;
  since?: number;
}

export interface LiveActivity {
  id: string;
  title: string;
  context?: string;
  image?: string | null;
  icon?: IconComponent;
  status: 'running' | 'success' | 'error';
  phase?: string;
  tone?: PhaseTone;
  progress?: number;
  result?: string;
  message?: string;
  detail?: string;
  phases?: ActivityPhase[];
  startedAt?: number;
  finishedAt?: number;
}

export interface ActivityLabels {
  success: string;
  error: string;
  running: string;
  open: string;
  dismiss: string;
  cancel: string;
}

export interface Announcement {
  id: string;
  state: string;
  text: string;
  urgent: boolean;
}

export interface Announced extends Announcement {
  key: number;
}

interface LiveActivityBase {
  activities: LiveActivity[];
  open?: boolean;
  mark?: Snippet<[LiveActivity, 'sm' | 'md']>;
  labels?: Partial<ActivityLabels>;
  inline?: boolean;
  offsetLeft?: number;
  onopen?: (id: string) => void;
  ondismiss?: (id: string) => void;
  class?: string;
}

export interface LiveIslandProps extends LiveActivityBase {
  loading?: boolean;
  hold?: number;
  announce?: boolean;
}

export interface RecentNote {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  at: number;
}

export interface NotifierProps extends LiveActivityBase {
  recent?: RecentNote[];
  recentLabel?: string;
}

export type IslandTone = 'ok' | 'warn' | 'bad';

export interface IslandPillProps {
  tone?: IslandTone;
  label: string;
  expanded?: boolean;
  element?: HTMLButtonElement;
  onclick: () => void;
  children: Snippet;
}

export interface IslandSheetProps {
  origin?: HTMLElement | null;
  tone?: IslandTone;
  label: string;
  onclose: () => void;
  children: Snippet;
}

export interface StackAlertAction {
  label: string;
  href?: string;
  external?: boolean;
  onclick?: () => void;
  primary?: boolean;
  loading?: boolean;
}

export interface StackAlert {
  id: string;
  tone: 'error' | 'warning' | 'info';
  title: string;
  hint?: string;
  actions?: StackAlertAction[];
  dismissible?: boolean;
}

export interface AlertStackProps {
  alerts: StackAlert[];
  label?: string;
  open?: boolean;
  ondismiss?: (id: string) => void;
}

export interface AttentionItem {
  id: string;
  title: string;
  reason?: string;
  href: string;
  icon: IconComponent;
  image?: string | null;
}

export interface NeedsAttentionProps {
  items: AttentionItem[];
  title?: string;
  arriving?: string[];
  compact?: boolean;
  actions?: Snippet;
}

export interface RecentBuild {
  id: string;
  title: string;
  context?: string;
  image?: string | null;
  icon?: IconComponent;
  message: string;
  branch?: string;
  status: StatusMeta;
  at: string | number | Date;
  href: string;
  duration?: string;
  eta?: string;
  phases?: ActivityPhase[];
}

export interface RecentBuildsProps {
  builds: RecentBuild[];
  title?: string;
  meta?: string;
  limit?: number;
  mark?: Snippet<[RecentBuild, 'sm' | 'md']>;
}

export type DockTone = 'ink' | 'blue' | 'green' | 'amber' | 'red' | 'accent' | 'paper';

export interface DockItem {
  id: string;
  label: string;
  hint?: string;
  icon?: IconComponent;
  image?: string;
  tone?: DockTone;
  href?: string;
  badge?: string;
}

export interface DockProps {
  items: DockItem[];
  label: string;
  columns?: number;
  busy?: string | null;
  wrapHints?: boolean;
  onselect?: (item: DockItem) => void;
}

export interface FeatureItem {
  id: string;
  title: string;
  eyebrow?: string;
  description?: string;
  image?: string | null;
  href?: string;
}

export interface FeatureHeroProps {
  items: FeatureItem[];
  action?: string;
  label?: string;
  columns?: number;
  interval?: number;
  index?: number;
  onselect?: (item: FeatureItem) => void;
}

export interface ActivityRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  tone?: StatusKind;
  muted?: boolean;
  struck?: boolean;
  pinned?: boolean;
  selected?: boolean;
  class?: string;
  time?: string | Snippet;
  tile: Snippet;
  title: string | Snippet;
  meta?: string | Snippet;
  actions?: Snippet;
}

export interface ActivityGroupProps {
  label?: string;
  class?: string;
  children: Snippet;
}

export interface ActionRowProps {
  label: string;
  hint?: string | null;
  children: Snippet;
}

export interface LoadingBarProps {
  value?: number | null;
  label?: string;
  labelHidden?: boolean;
  detail?: string;
  tone?: ProgressTone;
  delay?: number;
  class?: string;
}

export interface StackPerson {
  user?: AvatarUser | null;
  seed?: string;
  name?: string;
}

export interface AvatarStackProps<Person extends StackPerson = StackPerson> {
  people: Person[];
  size?: number;
  max?: number;
  label?: string;
  avatar?: Snippet<[Person, number]>;
}
