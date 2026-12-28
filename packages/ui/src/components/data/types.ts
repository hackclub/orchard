import type { Snippet } from 'svelte';
import type { IconComponent } from '../../contracts';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogLine {
  id: string | number;
  text: string;
  time?: number | null;
  level?: LogLevel;
  source?: string | null;
  number?: number;
  raw?: string;
}

export type LogRange = 'all' | '5m' | '15m' | '1h' | '24h' | 'custom';

export interface LogFilters {
  query: string;
  level: 'all' | 'warn' | 'error';
  source: string | null;
  range: LogRange;
  from: number | null;
  to: number | null;
}

export interface LogViewerProps {
  lines: readonly LogLine[];
  label?: string;
  height?: string;
  toolbar?: boolean;
  framed?: boolean;
  precise?: boolean;
  formatTime?: (time: number) => string;
  formatText?: (text: string) => string;
  wrap?: boolean;
  following?: boolean;
  filters?: Partial<LogFilters>;
  onfilter?: (filters: LogFilters) => void;
  loading?: boolean;
  error?: string | null;
  loadingEarlier?: boolean;
  atStart?: boolean;
  onloadearlier?: () => Promise<void> | void;
  onexport?: (format: 'text' | 'ndjson') => void;
  filename?: string;
  sourceLabel?: string;
  caption?: string;
  empty?: Snippet;
  notice?: Snippet;
  expanded?: boolean;
  expandable?: boolean;
  class?: string;
}

export interface LogActionItem {
  label: string;
  icon?: IconComponent;
  checked?: boolean;
  disabled?: boolean;
  onclick: () => void;
}

export interface LogAction {
  id: string;
  label: string;
  icon?: IconComponent;
  value?: string;
  named?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onclick?: () => void;
  items?: readonly LogActionItem[];
  copy?: () => string;
}

export type SyntaxLanguage =
  | 'javascript'
  | 'typescript'
  | 'json'
  | 'yaml'
  | 'toml'
  | 'shell'
  | 'python'
  | 'ruby'
  | 'go'
  | 'rust'
  | 'css'
  | 'html'
  | 'svelte'
  | 'markdown'
  | 'sql'
  | 'dotenv'
  | 'dockerfile'
  | 'prisma';

export interface CodeBlockProps {
  code: string;
  title?: string;
  language?: string;
  syntax?: SyntaxLanguage;
  lineNumbers?: boolean;
  highlight?: readonly number[];
  diff?: boolean;
  wrap?: boolean;
  wrapToggle?: boolean;
  copyable?: boolean;
  label?: string;
  maxHeight?: string;
  fill?: boolean;
  class?: string;
}

export interface SnippetProps {
  command: string;
  prompt?: string;
  label?: string;
  wrap?: boolean;
  class?: string;
}

export interface SparklineProps {
  values: readonly (number | null)[];
  tone?: 'accent' | 'neutral' | 'success' | 'warning' | 'error';
  height?: number;
  label?: string;
  interactive?: boolean;
  format?: (value: number) => string;
  onscrub?: (index: number | null) => void;
  class?: string;
}

export type ChartPoint = { x: number; y: number | null };
export type ChartTone = 'neutral' | 'accent' | 'warning' | 'error' | 'faint';
export type ChartDisplay = 'lines' | 'areas' | 'bars' | 'stacked' | 'stackedAreas';

export interface ChartSeries {
  id: string;
  label?: string;
  points: readonly ChartPoint[];
  tone?: ChartTone;
  color?: string;
  dashed?: boolean;
  projected?: boolean;
}

export interface ChartEvent {
  t: number;
  label: string;
  detail?: string | null;
  actor?: string | null;
  tone?: 'deploy' | 'error' | 'warning' | 'neutral';
}

export interface ChartFinding {
  t: number;
  seriesId: string;
  label: string;
}

export interface ChartThreshold {
  value: number;
  tone: 'warning' | 'error';
  label: string;
}

export interface ChartBand {
  from: number;
  to: number;
  label: string;
  tone?: 'warning' | 'error';
}

export interface TimeChartProps {
  series: readonly ChartSeries[];
  from: number;
  to: number;
  label: string;
  format: (value: number) => string;
  display?: ChartDisplay;
  height?: number;
  legend?: boolean;
  hover?: number | null;
  emphasis?: string | null;
  events?: readonly ChartEvent[];
  findings?: readonly ChartFinding[];
  thresholds?: readonly ChartThreshold[];
  bands?: readonly ChartBand[];
  peaks?: number;
  integer?: boolean;
  sparse?: boolean;
  onzoom?: (from: number, to: number) => void;
  class?: string;
}

export interface RingProps {
  value: number | null;
  max?: number;
  size?: number;
  thickness?: number;
  tone?: 'accent' | 'neutral' | 'success' | 'warning' | 'error' | 'auto';
  label?: string;
  labelHidden?: boolean;
  detail?: string;
  showValue?: boolean;
  children?: Snippet;
  class?: string;
}

export interface CapacityItem {
  id: string;
  label: string;
  detail?: string;
  value: number | null;
  max: number | null;
  format?: (value: number) => string;
}

export interface CapacityListProps {
  items: readonly CapacityItem[];
  format: (value: number) => string;
  label: string;
  warning?: number;
  error?: number;
  marker?: number;
  missing?: string;
  class?: string;
}

export interface TopListItem {
  id: string;
  label: string;
  value: number | null;
  color?: string;
}

export interface TopListProps {
  items: readonly TopListItem[];
  format: (value: number) => string;
  label: string;
  emphasis?: string | null;
  class?: string;
}

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'unknown';

export interface SeverityMeterProps {
  severity: string | null | undefined;
  label?: boolean;
  quiet?: boolean;
  class?: string;
}

export type MetricPanelMode = ChartDisplay | 'top';

export interface MetricPanelProps {
  title: string;
  description?: string;
  series: readonly ChartSeries[];
  from: number;
  to: number;
  format: (value: number) => string;
  mode?: MetricPanelMode;
  modes?: readonly MetricPanelMode[];
  headline?: { value: string; tone?: 'neutral' | 'warning' | 'error' };
  hover?: number | null;
  height?: number;
  table?: boolean;
  sum?: boolean;
  zeroIsData?: boolean;
  empty?: string;
  events?: readonly ChartEvent[];
  findings?: readonly ChartFinding[];
  thresholds?: readonly ChartThreshold[];
  bands?: readonly ChartBand[];
  peaks?: number;
  sparse?: boolean;
  onzoom?: (from: number, to: number) => void;
  note?: Snippet;
  class?: string;
}

export interface SessionTab {
  id: string;
  label: string;
  title?: string;
  icon?: IconComponent;
  closable?: boolean;
  bell?: boolean;
}

export interface SessionTabsProps {
  items: readonly SessionTab[];
  value?: string;
  label: string;
  onselect?: (id: string) => void;
  onclose?: (id: string) => void;
}

export interface ConsoleProps {
  tabs: readonly SessionTab[];
  value?: string;
  label?: string;
  expanded?: boolean;
  animating?: boolean;
  onexpand?: () => void;
  onselect?: (id: string) => void;
  onclose?: (id: string) => void;
  actions?: readonly LogAction[];
  tools?: Snippet;
  notice?: Snippet;
  height?: string;
  element?: HTMLElement | null;
  style?: string;
  class?: string;
  children: Snippet;
}
