import type { Snippet } from 'svelte';
import type { Change } from '../../motion/index';
import type { IconComponent, PaletteItem, StatusKind } from '../../contracts';

export type AppKind = 'deployment' | 'database' | 'job' | 'project';

export interface AppFrameProps {
  sidebar: Snippet;
  topbar?: Snippet<[boolean]>;
  backdrop?: Snippet;
  collapsed?: boolean;
  open?: boolean;
  wideBar?: boolean;
  path?: string;
  children: Snippet;
}

export interface AppIconProps {
  name: string;
  kind?: AppKind;
  icon?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export interface AsciiVineProps {
  class?: string;
  seed?: number;
  band?: [number, number];
  bloom?: boolean;
}

export interface AuraProps {
  src?: string | null;
  name?: string;
  class?: string;
}

export interface AuthShellProps {
  title?: string;
  bloom?: boolean;
  landed?: boolean;
  seed?: number;
  brand?: string | null;
  ground?: string | null;
  headline?: Snippet;
  wordmark?: Snippet;
  tagline?: string | null;
  guides?: Snippet;
  children: Snippet;
  footer?: Snippet;
}

export interface Crumb {
  label: string;
  href?: string;
  icon?: IconComponent;
}

export interface BreadcrumbsProps {
  crumbs: Crumb[];
  label?: string;
  mono?: boolean;
}

export interface FrameworkIconProps {
  framework: string | null | undefined;
  size?: number;
}

export interface IconTileProps {
  src?: string | null;
  alt?: string;
  class?: string;
  tint?: string;
  eager?: boolean;
  onerror?: () => void;
  fallback?: Snippet;
}

export interface MiddleTruncateProps {
  text: string;
  tail?: number;
  mono?: boolean;
  side?: 'top' | 'bottom';
}

export interface MonogramProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export interface PageProps {
  title: string;
  hero?: Snippet;
  header?: Snippet;
  description?: string;
  width?: 'narrow' | 'default' | 'wide';
  eyebrow?: Snippet;
  meta?: Snippet;
  actions?: Snippet;
  tools?: Snippet;
  aside?: Snippet;
  footer?: Snippet;
  children: Snippet;
}

export interface ProductHeaderProps {
  title: string;
  layout?: 'poster' | 'hero';
  eyebrow?: string | Snippet;
  description?: string;
  icon?: string | null;
  meta?: string | Snippet;
  actions?: Snippet;
}

export interface ProjectBackdropProps {
  name: string;
  image?: string | null;
}

export interface ProjectSpotlightItem {
  id: string;
  name: string;
  description?: string | null;
  href: string;
  url?: string | null;
  image?: string | null;
  background?: string | null;
  owner?: string;
  status: string;
  tone: 'success' | 'progress' | 'error' | 'neutral';
  apps?: { name: string; kind?: AppKind }[];
}

export interface ProjectSpotlightProps {
  items: ProjectSpotlightItem[];
  variant?: 'spotlight' | 'banner';
  primary?: { label: string; href?: string; icon?: IconComponent };
  tools?: Snippet;
  size?: 'lg' | 'md';
  label?: string;
}

export interface RelativeTimeProps {
  date: string | number | Date | null | undefined;
}

export interface RemoteImgProps {
  src: string;
  alt?: string;
  class?: string;
  style?: string;
  eager?: boolean;
  onerror?: () => void;
}

export interface ResourceHeaderProps {
  title: string;
  leading?: Snippet;
  badges?: Snippet;
  actions?: Snippet;
  facts?: Snippet;
}

export interface SetupCardProps {
  total: number;
  index: number;
  children: Snippet;
}

export interface SetupStepProps {
  title: string;
  status?: string;
  text?: string | Snippet;
  address?: string;
  fields?: boolean;
  busy?: boolean;
  children?: Snippet;
  result?: Snippet;
  actions?: Snippet;
  note?: Snippet;
}

export interface SetupChecklistItem {
  id: string;
  title: string;
  detail?: string;
  href?: string;
  done: boolean;
  severity?: 'normal' | 'warning';
}

export interface SetupChecklistProps {
  items: readonly SetupChecklistItem[];
  loading?: boolean;
  description?: string;
  doneTitle?: string;
}

export interface SetupSceneProps {
  onSettled?: () => void;
  instant?: boolean;
  word?: string;
}

export type ShelfTone = 'success' | 'progress' | 'error' | 'neutral';

export interface ShelfItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  href: string;
  kind?: AppKind;
  icon?: string | null;
  background?: string | null;
  status?: string;
  tone?: ShelfTone;
  progress?: number;
  at?: string;
}

export interface ShelfProps {
  items: ShelfItem[];
  title: string;
  seeAllHref?: string;
  columns?: number;
  plain?: boolean;
  autoScroll?: boolean;
  compact?: boolean;
  onSelect?: (item: ShelfItem) => void;
}

export interface SpotlightSearchProps {
  items: readonly PaletteItem[];
  placeholder?: string;
  shortcut?: string;
  onSelect?: (item: PaletteItem) => void;
  width?: string;
}

export interface SwapProps {
  key: unknown;
  change?: Change;
  children: Snippet;
}

export type GitHost = 'github' | 'gitlab' | 'codeberg' | 'gitea' | 'bitbucket' | 'generic';

export interface GitHostMarkProps {
  host: GitHost;
  size?: number;
}

export interface ToneTileProps {
  tone?: StatusKind | 'accent';
  size?: number;
  solid?: boolean;
  class?: string;
  label?: string;
  children: Snippet;
}

export interface TopBarProps {
  org: { name: string; avatar?: string | null };
  scrolled?: boolean;
  attached?: boolean;
  onMenu: () => void;
  onSearch?: () => void;
  children?: Snippet;
  actions?: Snippet;
}
