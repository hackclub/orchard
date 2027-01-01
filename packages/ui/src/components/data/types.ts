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
  onretry?: () => void;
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

export type SparklineTone = 'accent' | 'neutral' | 'success' | 'warning' | 'error';

export interface SparklineProps {
  values: readonly (number | null)[];
  variant?: 'area' | 'line' | 'bar' | 'winloss';
  tone?: SparklineTone;
  color?: string;
  height?: number;
  label?: string;
  interactive?: boolean;
  format?: (value: number) => string;
  formatIndex?: (index: number) => string;
  onscrub?: (index: number | null) => void;
  markers?: boolean | readonly ('min' | 'max' | 'last')[];
  band?: readonly [low: number, high: number];
  previous?: readonly (number | null)[];
  base?: number;
  delta?: boolean;
  better?: 'up' | 'down' | 'neither';
  live?: boolean;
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
  tags?: Readonly<Record<string, string>>;
}

export type ChartAggregate =
  | 'avg'
  | 'p50'
  | 'p95'
  | 'p99'
  | 'max'
  | 'min'
  | 'sum'
  | 'rate'
  | 'last';

export interface ChartRange {
  from: number;
  to: number;
}

export interface ChartRangeOption {
  value: string;
  label: string;
  name: string;
  span: number;
}

export interface ChartCompare {
  label: string;
  offset: number;
  series?: readonly ChartSeries[];
}

export interface ChartExpected {
  seriesId: string;
  label?: string;
  points: readonly { x: number; low: number; high: number }[];
}

export interface ChartNote {
  id: string;
  t: number;
  text: string;
  author?: string;
}

export type ChartStatus = 'ready' | 'loading' | 'error' | 'reconnecting';
export type ChartDrag = 'zoom' | 'measure';
export type ChartRenderer = 'auto' | 'svg' | 'canvas';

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
  source?: string;
  seriesCount?: number;
  series: readonly ChartSeries[];
  from?: number;
  to?: number;
  label: string;
  format: (value: number) => string;
  display?: ChartDisplay;
  height?: number;
  legend?: boolean;
  hover?: number | null;
  emphasis?: string | null;
  isolated?: string | null;
  hidden?: readonly string[];
  events?: readonly ChartEvent[];
  findings?: readonly ChartFinding[];
  thresholds?: readonly ChartThreshold[];
  bands?: readonly ChartBand[];
  expected?: readonly ChartExpected[];
  notes?: readonly ChartNote[];
  onnote?: (t: number) => void;
  placing?: boolean;
  compare?: ChartCompare | null;
  peaks?: number;
  integer?: boolean;
  sparse?: boolean;
  zoomable?: boolean;
  drag?: ChartDrag;
  onzoom?: (from: number, to: number) => void;
  ranges?: readonly ChartRangeOption[];
  range?: string | null;
  onrange?: (from: number, to: number, range: string | null) => void;
  live?: boolean;
  paused?: boolean;
  status?: ChartStatus;
  onretry?: () => void;
  empty?: string;
  renderer?: ChartRenderer;
  class?: string;
}

export interface HeatmapCell {
  x: number;
  low: number;
  high: number;
  count: number;
}

export interface HeatmapSelection {
  from: number;
  to: number;
  low: number;
  high: number;
  count: number;
  total: number;
}

export interface HeatmapChartProps {
  cells: readonly HeatmapCell[];
  from?: number;
  to?: number;
  label: string;
  format: (value: number) => string;
  formatCount?: (count: number) => string;
  unit?: string;
  height?: number;
  hover?: number | null;
  quantiles?: readonly number[];
  selection?: HeatmapSelection | null;
  onselect?: (selection: HeatmapSelection | null) => void;
  events?: readonly ChartEvent[];
  bounds?: readonly number[];
  step?: number;
  status?: ChartStatus;
  onretry?: () => void;
  empty?: string;
  class?: string;
}

export interface DeltaChipProps {
  value: number | null;
  previous: number | null;
  format?: (value: number) => string;
  better?: 'up' | 'down' | 'neither';
  label?: string;
  size?: 'sm' | 'md';
  class?: string;
}

export interface StatProps {
  label: string;
  points: readonly ChartPoint[];
  format: (value: number) => string;
  unit?: string;
  aggregate?: ChartAggregate;
  aggregates?: readonly ChartAggregate[];
  previous?: readonly ChartPoint[];
  offset?: number;
  compareLabel?: string;
  better?: 'up' | 'down' | 'neither';
  thresholds?: readonly ChartThreshold[];
  chart?: 'area' | 'line' | 'bar' | 'none';
  hover?: number | null;
  status?: ChartStatus;
  class?: string;
}

export interface RangePickerProps {
  options?: readonly ChartRangeOption[];
  value?: string | null;
  from?: number;
  to?: number;
  custom?: boolean;
  label?: string;
  onchange?: (value: string) => void;
  oncustom?: (from: number, to: number) => void;
  class?: string;
}

export interface MetricGroupProps {
  source?: string;
  from?: number;
  to?: number;
  label?: string;
  range?: string | null;
  ranges?: readonly ChartRangeOption[];
  onrange?: (from: number, to: number, range: string | null) => void;
  onzoom?: (from: number, to: number) => void;
  compare?: string | null;
  comparable?: boolean;
  live?: boolean;
  paused?: boolean;
  reconnecting?: boolean;
  events?: readonly ChartEvent[];
  toolbar?: boolean;
  columns?: 1 | 2 | 3;
  tools?: Snippet;
  children: Snippet;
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

export interface LatencyRow {
  id: string;
  label: string;
  p50: number;
  p90: number;
  p95: number;
  max: number;
}

export interface LatencyBarsProps {
  items: readonly LatencyRow[];
  label: string;
  format?: (ms: number) => string;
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

export type MetricPanelMode = ChartDisplay | 'top' | 'data';

export type MetricExport = 'csv' | 'png' | 'link';

export interface SeriesRow {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  avg: number | null;
  min: number | null;
  max: number | null;
  value: number | null;
  share?: number | null;
  finding?: string | null;
}

export interface SeriesTableProps {
  rows: readonly SeriesRow[];
  format: (value: number) => string;
  label: string;
  valueLabel?: string;
  avgLabel?: string;
  shares?: boolean;
  sortable?: boolean;
  hideable?: boolean;
  pickable?: boolean;
  emphasis?: string | null;
  isolated?: string | null;
  hidden?: readonly string[];
  class?: string;
}

export interface ChartDataProps {
  series: readonly ChartSeries[];
  from: number;
  to: number;
  format: (value: number) => string;
  label: string;
  height?: number;
  most?: number;
  class?: string;
}

export interface MetricPanelProps {
  source?: string;
  seriesCount?: number;
  title: string;
  description?: string;
  series: readonly ChartSeries[];
  from?: number;
  to?: number;
  format: (value: number) => string;
  mode?: MetricPanelMode;
  modes?: readonly MetricPanelMode[];
  headline?: { value: string; tone?: 'neutral' | 'warning' | 'error' };
  aggregate?: ChartAggregate;
  aggregates?: readonly ChartAggregate[];
  better?: 'up' | 'down' | 'neither';
  combine?: 'sum' | 'avg';
  split?: string | null;
  most?: number;
  share?: boolean;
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
  expected?: readonly ChartExpected[];
  notes?: readonly ChartNote[];
  onnote?: (t: number, text: string) => void;
  compare?: ChartCompare | null;
  peaks?: number;
  sparse?: boolean;
  zoomable?: boolean;
  onzoom?: (from: number, to: number) => void;
  live?: boolean;
  paused?: boolean;
  status?: ChartStatus;
  onretry?: () => void;
  explore?: boolean;
  exports?: readonly MetricExport[];
  link?: (from: number, to: number) => string;
  onexport?: (kind: MetricExport, content: string | Blob) => void;
  renderer?: ChartRenderer;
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
