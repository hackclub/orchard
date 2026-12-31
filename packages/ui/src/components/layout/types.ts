import type { Snippet } from 'svelte';

export type Density = 'comfortable' | 'compact';
export type GridSpan = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12;
export type StatTone = 'neutral' | 'success' | 'warning' | 'error';

export interface PageLayoutProps {
  width?: 'grid' | 'form';
  density?: Density;
  flush?: boolean;
  fill?: boolean;
  header?: Snippet;
  children: Snippet;
  class?: string;
}

export interface SectionProps {
  title: string;
  level?: 2 | 3 | 4;
  count?: number;
  detail?: string;
  actions?: Snippet;
  children: Snippet;
  class?: string;
}

export interface GridProps {
  align?: 'stretch' | 'start';
  children: Snippet;
  class?: string;
}

export interface GridCellProps {
  span?: GridSpan;
  md?: GridSpan;
  sm?: 3 | 6;
  rows?: 1 | 2 | 3;
  fill?: boolean;
  children: Snippet;
  class?: string;
}

export interface StatItem {
  label: string;
  value: string | number | null;
  unit?: string;
  tone?: StatTone;
  meter?: number | null;
  trend?: readonly (number | null)[];
  missing?: string;
}

export type StatStatus = 'ready' | 'loading' | 'error' | 'stale';

export interface StatGroupProps {
  label: string;
  value: string | number | null;
  unit?: string;
  detail?: string;
  tone?: StatTone;
  size?: 'hero' | 'lead';
  layout?: 'rows' | 'columns';
  items?: readonly StatItem[];
  chart?: Snippet;
  chartHeight?: number;
  meter?: number | null;
  status?: StatStatus;
  onretry?: () => void;
  asOf?: string;
  missing?: string;
  failed?: string;
  warnAt?: number;
  errorAt?: number;
  class?: string;
}
