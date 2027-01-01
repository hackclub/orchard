import type { Snippet } from 'svelte';
import type { Placement, Shape, Size, StatusMeta } from '../../contracts';
import type { Scheme, ThemeMode, ThemeSpec } from '../../tokens/spec';
import type { SyntaxLanguage } from '../data/types';

export interface StepperProps {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  label?: string;
  suffix?: string;
  size?: 'sm' | 'md';
  shape?: Shape;
  id?: string;
  onchange?: (value: number) => void;
}

export interface SliderProps {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  disabled?: boolean;
  ticks?: boolean;
  showValue?: boolean;
  track?: string;
  thumb?: string;
  valueText?: string;
  onchange?: (value: number) => void;
}

export interface AmountSliderProps {
  label: string;
  value?: number | null;
  stops: number[];
  marks?: number[];
  fitMarks?: boolean;
  format: (n: number) => string;
  parse: (text: string) => number | null;
  fallback?: number | null;
  fallbackLabel?: string;
  limit?: number | null;
  limitLabel?: string;
  exhaustedText?: string;
  usage?: number | null;
  recommended?: number | null;
  disabled?: boolean;
  onchange?: (value: number | null) => void;
}

export interface SecretInputProps {
  value?: string | number | null;
  placeholder?: string;
  size?: Size;
  [key: string]: unknown;
}

export interface SecretStringProps {
  masked: string;
  resolve: () => Promise<string | null>;
  label?: string;
  disabled?: boolean;
}

export interface CodeInputProps {
  value?: string;
  length?: number;
  error?: boolean;
  disabled?: boolean;
  id?: string;
  label?: string;
  autofocus?: boolean;
  oncomplete?: (code: string) => void;
}

export interface CodeEditorProps {
  value?: string;
  element?: HTMLTextAreaElement | null;
  syntax?: SyntaxLanguage | null;
  label: string;
  readonly?: boolean;
  error?: boolean;
  minHeight?: string;
  onsave?: () => void;
  class?: string;
}

export interface ColorFieldProps {
  label: string;
  description?: string;
  value: string;
  against?: string;
  againstRole?: 'background' | 'text';
  disabled?: boolean;
  onchange?: (value: string) => void;
}

export type ColorFormat = 'rgb' | 'hsl' | 'oklch';

export interface ColorChoice {
  value: string;
  label: string;
}

export interface ColorPickerProps {
  value?: string;
  label: string;
  format?: ColorFormat;
  alpha?: boolean;
  against?: string;
  againstRole?: 'background' | 'text';
  contrastTarget?: number;
  swatches?: readonly ColorChoice[];
  recentKey?: string | null;
  inline?: boolean;
  open?: boolean;
  size?: Size;
  placement?: Placement;
  disabled?: boolean;
  id?: string;
  name?: string;
  trigger?: Snippet<[Record<string, unknown>, boolean]>;
  onchange?: (value: string) => void;
}

export interface Swatch {
  value: string;
  label: string;
  fill: string;
  dot?: string;
}

export interface SwatchPickerProps {
  options: readonly Swatch[];
  value?: string | null;
  label: string;
  size?: number;
  disabled?: boolean;
  onchange?: (value: string) => void;
}

export interface ThemePickerProps {
  mode?: ThemeMode;
  presetId?: string | null;
  spec?: ThemeSpec;
  scheme?: Scheme;
  onmode?: (mode: ThemeMode) => void;
  onpreset?: (id: string) => void;
  onpreview?: (spec: ThemeSpec) => void;
  onspec?: (spec: ThemeSpec) => void;
  children?: Snippet;
}

export interface ImageFieldProps {
  value?: string | null;
  busy?: boolean;
  upload: (file: File) => Promise<string | null>;
  accept?: string;
  shape?: 'square' | 'wide';
  id?: string;
  disabled?: boolean;
  removable?: boolean;
  unavailable?: string | null;
  fallback?: Snippet;
}

export interface AvatarEditProps {
  label: string;
  size?: number;
  busy?: boolean;
  editable?: boolean;
  removable?: boolean;
  accept?: string;
  onchange: (event: Event) => void;
  onremove?: () => void;
  children: Snippet;
}

export interface EnvVarEditorRow {
  key: string;
  value: string;
  secret?: boolean;
  sealed?: boolean;
}

export interface EnvVarIssue {
  tone: 'error' | 'warning';
  text: string;
}

export interface EnvVarEditorProps {
  stack?: boolean;
  rows?: EnvVarEditorRow[];
  mode?: 'grid' | 'raw';
  raw?: string;
  secrets?: boolean;
  stored?: ReadonlySet<string>;
  issues?: ReadonlyMap<string, EnvVarIssue[]>;
  reference?: (key: string) => string;
  confirmSecret?: boolean;
  minRows?: number;
  disabled?: boolean;
  onedit?: () => void;
  accessory?: Snippet<[EnvVarEditorRow, number]>;
  tokenized?: (row: EnvVarEditorRow) => boolean;
  addon?: Snippet;
}

export interface DnsEntry {
  type: string;
  name: string;
  value: string;
  ttl?: string | number;
  proxied?: boolean | null;
}

export interface DnsRecordProps {
  records: DnsEntry[];
  label?: string;
}

export interface FieldGridProps {
  ratio?: 'even' | 'golden';
  children: Snippet;
}

export interface FormActionsProps {
  hint?: string | Snippet;
  children: Snippet;
}

export interface SettingRowProps {
  label: string;
  hint?: string | Snippet;
  for?: string;
  wide?: boolean;
  stack?: boolean;
  children: Snippet;
}

export interface SettingsListProps {
  label?: string;
  children: Snippet;
}

export interface SettingsRailItem {
  id: string;
  label: string;
  href: string;
}

export interface SettingsRailGroup {
  label: string;
  items: SettingsRailItem[];
}

export interface SettingsRailProps {
  groups: SettingsRailGroup[];
  activeId: string;
  label?: string;
  onselect?: (id: string) => boolean | void;
}

export interface SettingsColumnsProps {
  rail: Snippet;
  wide?: boolean;
  children: Snippet;
}

export interface SettingsShellProps extends SettingsRailProps {
  label: string;
  trail?: Snippet;
  header: Snippet;
  footer?: Snippet;
  children: Snippet;
}

export interface CheckItem {
  id: string;
  label: string;
  detail?: string | null;
  value?: string | null;
  meta: StatusMeta;
  ratio?: number | null;
  href?: string;
}

export interface CheckListProps {
  items: CheckItem[];
  label: string;
}

export type RailStepStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';

export interface RailStep {
  id: string;
  label: string;
  done?: boolean;
  skipped?: boolean;
  status?: RailStepStatus;
  detail?: string;
  durationMs?: number | null;
}

export interface StepRailProps {
  steps: RailStep[];
  current?: string;
  label?: string;
  onselect?: (id: string) => void;
}

export interface ParamDef {
  name: string;
  displayName: string;
  description?: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'secret';
  default?: unknown;
  required?: boolean;
  placeholder?: string;
  unit?: string;
  validation?: {
    pattern?: string;
    message?: string;
    min?: number;
    max?: number;
    bytes?: number;
  };
  options?: { label: string; value: string }[];
}

export interface ParamFieldProps {
  param: ParamDef;
  value?: any;
  error?: string | null;
  disabled?: boolean;
  suggestion?: string | null;
  onblur?: () => void;
}
