import type { Component, Snippet, SvelteComponent } from 'svelte';

export type Size = 'sm' | 'md' | 'lg';
export type Shape = 'rounded' | 'capsule';
export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';
export type StatusKind = Tone | 'progress';
export type IconComponent = Component<any> | (new (options: any) => SvelteComponent<any>);
export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Placement = Side | `${Side}-start` | `${Side}-end`;

export interface StatusMeta {
  kind: StatusKind;
  label: string;
  icon: IconComponent;
  pulse?: boolean;
}

export type DotStep = 'done' | 'active' | 'failed' | 'pending';

export interface ControlBase {
  class?: string;
  tooltip?: string;
  'aria-label'?: string;
  [key: string]: unknown;
}

export interface ButtonProps extends ControlBase {
  variant?: 'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger' | 'media';
  size?: Size;
  shape?: Shape;
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconComponent;
  iconRight?: IconComponent;
  leading?: Snippet;
  label?: string;
  shortcut?: string;
  children?: Snippet;
}

export interface IconButtonProps extends ControlBase {
  icon: IconComponent;
  label: string;
  variant?: 'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger' | 'media';
  size?: Size;
  shape?: Shape;
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  loading?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export interface InputProps extends ControlBase {
  value?: string | number | null;
  element?: HTMLInputElement | null;
  error?: boolean;
  icon?: IconComponent;
  size?: Size;
  shape?: Shape;
  suffix?: string | Snippet;
  mono?: boolean;
  width?: 'full' | 'short';
  label?: string;
  disabled?: boolean;
}

export interface FilePickerProps {
  element?: HTMLInputElement | null;
  accept?: string;
  multiple?: boolean;
  directory?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  onfiles?: (files: File[]) => void;
  onchange?: (event: Event & { currentTarget: HTMLInputElement }) => void;
  trigger?: Snippet<[() => void]>;
}

export interface TextareaProps extends ControlBase {
  value?: string | null;
  rows?: number;
  autoGrow?: boolean;
  maxRows?: number;
  error?: boolean;
  mono?: boolean;
  maxlength?: number;
  counter?: boolean;
  size?: 'md' | 'lg';
  label?: string;
  disabled?: boolean;
}

export interface SelectTriggerProps extends ControlBase {
  prefix?: string;
  value?: string | null;
  placeholder?: string;
  leading?: Snippet;
  open?: boolean;
  loading?: boolean;
  disabled?: boolean;
  size?: Size;
  shape?: Shape;
  block?: boolean;
  mono?: boolean;
  label?: string;
  onclear?: () => void;
}

export interface SelectProps extends ControlBase {
  value?: string;
  size?: Size;
  shape?: Shape;
  label?: string;
  disabled?: boolean;
  options?: DropdownOption[];
  placeholder?: string;
  children?: Snippet;
}

export interface CheckboxProps {
  checked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  label?: string;
  hint?: string;
  align?: 'center' | 'start';
  id?: string;
  name?: string;
  value?: string;
  onchange?: (checked: boolean) => void;
  class?: string;
  tooltip?: string;
  'aria-label'?: string;
}

export interface SwitchProps {
  checked?: boolean;
  disabled?: boolean;
  label?: string;
  id?: string;
  onchange?: (checked: boolean) => void;
  class?: string;
  tooltip?: string;
  'aria-label'?: string;
}

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  meta?: string;
  icon?: IconComponent;
  tone?: StatusKind | 'accent';
  disabled?: boolean;
}

export interface RadioProps {
  options: readonly RadioOption[];
  value?: string;
  label: string;
  name?: string;
  variant?: 'list' | 'cards';
  columns?: number;
  disabled?: boolean;
  onchange?: (value: string) => void;
  extra?: Snippet<[RadioOption]>;
  class?: string;
  tooltip?: string;
}

export interface FieldProps {
  label?: string;
  hint?: string | Snippet;
  error?: string | null;
  for?: string;
  required?: boolean;
  layout?: 'stack' | 'row';
  split?: boolean;
  group?: boolean;
  messageAlign?: 'edge' | 'text';
  class?: string;
  children: Snippet;
}

export interface SegmentedOption {
  value: string;
  label: string;
  hint?: string;
  icon?: IconComponent;
  optionClass?: string;
  disabled?: boolean;
  tip?: string;
}

export interface SegmentedControlProps {
  options: readonly SegmentedOption[];
  value: string;
  label: string;
  onchange?: (value: string) => void;
  grow?: boolean;
  size?: 'sm' | 'md';
  shape?: Shape;
  iconOnly?: boolean;
  truncate?: boolean;
  focusRing?: 'jump' | 'slide';
  disabled?: boolean;
  class?: string;
  tooltip?: string;
}

export interface ToggleRowProps {
  checked?: boolean;
  label: string;
  hint?: string | null;
  disabled?: boolean;
  onchange?: (() => void) | undefined;
  class?: string;
  tooltip?: string;
}

export interface CardProps {
  href?: string;
  onclick?: (e: MouseEvent) => void;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  title?: string;
  description?: string;
  actions?: Snippet;
  footer?: Snippet;
  flush?: boolean;
  fill?: boolean;
  size?: 'sm' | 'md';
  tone?: 'default' | 'danger';
  class?: string;
  children?: Snippet;
}

export interface BadgeProps {
  tone?: Tone | 'accent';
  size?: 'sm' | 'md';
  tooltip?: string;
  class?: string;
  children: Snippet;
}

export interface StatusBadgeProps {
  meta: StatusMeta;
  variant?: 'subtle' | 'plain' | 'solid';
  tone?: 'deploy';
  steps?: DotStep[];
  tooltip?: string;
  class?: string;
}

export interface StatusDotProps {
  meta: StatusMeta;
  size?: number;
  tone?: 'deploy';
  steps?: DotStep[];
  orbit?: number;
  label?: string;
  tooltip?: string;
  class?: string;
}

export interface DividerProps {
  label?: string;
}

export interface AlertProps {
  tone?: 'error' | 'warning' | 'info' | 'success';
  title?: string;
  icon?: Snippet;
  actions?: Snippet;
  children?: Snippet;
  dismissible?: boolean;
  ondismiss?: () => void;
  class?: string;
}

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: IconComponent;
  count?: number;
  href?: string;
  badge?: string | number;
  disabled?: boolean;
  tooltip?: string;
}

export interface TabsProps<T extends string = string> {
  tabs: readonly TabItem<T>[];
  value?: T;
  label?: string;
  onchange?: (value: T) => void;
  variant?: 'pill' | 'underline' | 'toolbar' | 'accent' | 'card';
  icons?: boolean;
  tab?: Snippet<[TabItem<T>, boolean]>;
  class?: string;
}

export interface MenuProps {
  placement?: Placement;
  open?: boolean;
  sameWidth?: boolean;
  size?: 'md' | 'lg';
  width?: number;
  inside?: (target: Element | Window | Document) => boolean;
  trigger: Snippet<[Record<string, unknown>, boolean]>;
  children: Snippet;
  label?: string;
  class?: string;
}

export interface MenuItemProps {
  onclick?: (e: MouseEvent) => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  icon?: IconComponent;
  shortcut?: string;
  trailing?: Snippet;
  checked?: boolean;
  leading?: Snippet;
  plain?: boolean;
  keepOpen?: boolean;
  description?: string;
  wrap?: boolean;
  children?: Snippet;
  tooltip?: string;
  [key: string]: unknown;
}

export interface DropdownOption {
  value: string;
  label: string;
  description?: string;
  mono?: boolean;
  icon?: IconComponent;
  disabled?: boolean;
}

export interface DropdownProps {
  value?: string;
  options: DropdownOption[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  onchange?: (value: string) => void;
  icon?: Snippet<[string]>;
  trigger?: Snippet<[Record<string, unknown>, boolean, DropdownOption | null]>;
  size?: Size;
  shape?: Shape;
  list?: 'panel' | 'control';
  loading?: boolean;
  mono?: boolean;
  ariaLabel?: string;
  ariaLabelledby?: string;
  tooltip?: string;
  class?: string;
}

export interface DialogProps {
  open?: boolean;
  title?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  align?: 'content' | 'viewport';
  closable?: boolean;
  dismissable?: boolean;
  onclose?: () => void;
  labelledby?: string;
  header?: Snippet;
  children: Snippet;
  footer?: Snippet;
  class?: string;
}

export interface SheetProps {
  open?: boolean;
  title?: string;
  description?: string;
  size?: Size;
  side?: 'right' | 'left' | 'bottom';
  dismissable?: boolean;
  onclose?: () => void;
  header?: Snippet;
  children: Snippet;
  footer?: Snippet;
  class?: string;
}

export interface PopoverProps {
  placement?: Placement;
  open?: boolean;
  sameWidth?: boolean;
  class?: string;
  trigger: Snippet<[Record<string, unknown>, boolean]>;
  children: Snippet<[{ close: () => void }]>;
  label?: string;
  [key: string]: unknown;
}

export interface TooltipProps {
  text: string;
  placement?: Placement;
  shortcut?: string;
  delay?: number;
  children: Snippet;
}

export type ToastColor = 'success' | 'error' | 'warning' | 'info' | 'loading';

export type ToastPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface ToastProps {
  id?: string;
  title: string;
  description?: string;
  color: ToastColor;
  duration?: number;
  position?: ToastPosition;
  action?: { label: string; onClick: () => void };
  exiting?: boolean;
  version?: number;
}

export interface TableColumn<T = unknown> {
  id: string;
  label?: string;
  width?: string;
  from?: 'sm' | 'md' | 'lg';
  align?: 'start' | 'end';
  numeric?: boolean;
  sortable?: boolean;
  sortValue?: (item: T) => string | number | null | undefined;
}

export interface TableSort {
  id: string;
  dir: 'asc' | 'desc';
}

export type TableStep = 'sm' | 'md' | 'lg';
export type CellFact =
  | string
  | {
      text?: string | null;
      date?: string | number | Date | null;
      until?: TableStep;
    }
  | null
  | undefined
  | false;
export interface CellFactsProps {
  until?: TableStep;
  indent?: boolean;
  facts?: CellFact[];
  more?: Snippet;
  children: Snippet;
}
export interface TableProps<T = unknown> {
  columns: TableColumn<T>[];
  rows: T[];
  cell?: Snippet<[T, TableColumn<T>, number]>;
  row?: Snippet<[T, number]>;
  rowKey?: (item: T, i: number) => unknown;
  rowHref?: (item: T) => string;
  onRowClick?: (item: T) => void;
  rowActive?: (item: T) => boolean;
  rowLabel?: (item: T) => string;
  rowSelected?: (item: T) => boolean;
  onRowContextMenu?: (item: T, event: MouseEvent) => void;
  sort?: TableSort | null;
  onsort?: (sort: TableSort | null) => void;
  actions?: Snippet<[T, number]>;
  actionsLabel?: string;
  loading?: boolean;
  loadingRows?: number;
  sample?: readonly T[];
  empty?: Snippet;
  emptyText?: string;
  maxHeight?: string;
  dense?: boolean;
  compact?: boolean;
  inset?: boolean;
  columnMin?: string;
  label?: string;
  class?: string;
}

export type EmptyStateKind = 'empty' | 'filtered' | 'error' | 'offline';

export interface EmptyStateProps {
  title: string;
  description?: string;
  kind?: EmptyStateKind;
  size?: 'sm' | 'md';
  icon?: Snippet;
  onretry?: () => void;
  onclear?: () => void;
  clearLabel?: string;
  children?: Snippet;
  class?: string;
}

export interface SkeletonProps {
  width?: string;
  height?: string;
  rounded?: string;
  children?: Snippet;
  class?: string;
}

export interface SpinnerProps {
  size?: number;
  label?: string;
  class?: string;
}

export interface AvatarUser {
  id?: string | null;
  imageUrl?: string | null;
  username?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
}

export interface AvatarProps {
  user?: AvatarUser | null;
  seed?: string;
  mood?: string;
  alive?: boolean | 'always';
  eyes?: (node: Element) => void | (() => void);
  size?: number;
  alt?: string;
  class?: string;
  style?: string;
  loading?: 'eager' | 'lazy';
}

export interface KbdProps {
  keys: string | string[];
  class?: string;
}

export interface PageHeaderProps {
  back?: { label: string; href?: string; onclick?: () => void };
  icon?: Snippet;
  title: string;
  mono?: boolean;
  status?: StatusMeta;
  badge?: Snippet;
  description?: string;
  meta?: Snippet;
  actions?: Snippet;
  collapse?: boolean | 'wrap';
  collapseLabel?: string;
  children?: Snippet;
  class?: string;
}

export interface SidebarItem {
  label: string;
  href: string;
  icon?: IconComponent;
  active?: boolean;
  status?: StatusMeta;
  count?: number;
  kind?: 'deployment' | 'database' | 'job' | 'project';
  image?: string | null;
}

export interface SidebarSection {
  label?: string;
  items: SidebarItem[];
  tiles?: boolean;
}

export interface SidebarProps {
  org: { name: string; plan?: string; avatar?: string | null };
  user?: { handle?: string; name?: string; avatar?: string | null };
  sections?: SidebarSection[];
  onSearch?: () => void;
  searchShortcut?: string;
  liquid?: boolean;
  variant?: 'panel' | 'drawer';
  collapsed?: boolean;
  onToggle?: () => void;
  orgMenu?: Snippet;
  userMenu?: Snippet;
  userAvatar?: Snippet;
  userBadge?: number;
  children?: Snippet;
  label?: string;
  class?: string;
}

export interface NavItemProps {
  label: string;
  href?: string;
  onclick?: (e: MouseEvent) => void;
  icon?: IconComponent;
  active?: boolean;
  tone?: 'default' | 'danger';
  count?: number;
  countTone?: 'default' | 'danger';
  leading?: Snippet;
  trailing?: Snippet;
  liquid?: boolean;
  collapsed?: boolean;
  tooltip?: string;
  class?: string;
  [key: string]: unknown;
}

export interface MetricProps {
  label: string;
  value: string | number;
  unit?: string;
  detail?: string;
  tone?: 'neutral' | 'success' | 'warning' | 'error';
  chart?: Snippet;
  roll?: boolean;
  stretch?: boolean;
  nowrap?: boolean;
  size?: 'sm' | 'md';
  tooltip?: string;
  class?: string;
}

export type ProgressTone =
  | 'accent'
  | 'neutral'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'violet'
  | 'idle'
  | 'success-soft'
  | 'warning-soft';

export interface ProgressTrackProps {
  value?: number | null;
  tone?: ProgressTone;
  shape?: 'bar' | 'ring';
  working?: boolean;
  marker?: number;
  size?: number;
  thickness?: number;
  children?: Snippet;
  class?: string;
}

export interface ProgressProps {
  value?: number | null;
  max?: number;
  size?: Size;
  tone?: ProgressTone;
  label?: string;
  labelHidden?: boolean;
  showValue?: boolean;
  detail?: string;
  working?: boolean;
  marker?: number;
  delay?: number;
  class?: string;
}

export interface CommandItem {
  id: string;
  label: string;
  icon?: IconComponent;
  hint?: string;
  shortcut?: string[];
}

export interface CommandGroup {
  label: string;
  items: CommandItem[];
}

export interface PaletteItem {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'project' | 'deployment' | 'database' | 'job';
  icon?: string | null;
  project?: string;
  projectIcon?: string | null;
  status?: StatusMeta;
  href: string;
  url?: string;
}

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon: IconComponent;
  keywords?: string[];
  shortcut?: string;
  run: () => void;
}

export interface CommandPaletteProps {
  open?: boolean;
  origin?: () => Element | null | undefined;
  items?: PaletteItem[];
  actions?: PaletteAction[];
  groups?: CommandGroup[];
  query?: string;
  onSelect?: (item: PaletteItem) => void;
  oncommand?: (id: string) => void;
  placeholder?: string;
  label?: string;
}

export interface ComponentContracts {
  Button: ButtonProps;
  IconButton: IconButtonProps;
  Input: InputProps;
  FilePicker: FilePickerProps;
  Textarea: TextareaProps;
  Select: SelectProps;
  Checkbox: CheckboxProps;
  Switch: SwitchProps;
  Radio: RadioProps;
  Field: FieldProps;
  SegmentedControl: SegmentedControlProps;
  ToggleRow: ToggleRowProps;
  Card: CardProps;
  Badge: BadgeProps;
  StatusBadge: StatusBadgeProps;
  StatusDot: StatusDotProps;
  Alert: AlertProps;
  Tabs: TabsProps;
  Menu: MenuProps;
  MenuItem: MenuItemProps;
  Dropdown: DropdownProps;
  Dialog: DialogProps;
  Sheet: SheetProps;
  Popover: PopoverProps;
  Tooltip: TooltipProps;
  Toast: ToastProps;
  Table: TableProps;
  CellFacts: CellFactsProps;
  EmptyState: EmptyStateProps;
  Skeleton: SkeletonProps;
  Spinner: SpinnerProps;
  Avatar: AvatarProps;
  Kbd: KbdProps;
  PageHeader: PageHeaderProps;
  Sidebar: SidebarProps;
  NavItem: NavItemProps;
  Metric: MetricProps;
  Progress: ProgressProps;
  ProgressTrack: ProgressTrackProps;
  CommandPalette: CommandPaletteProps;
}

export type ComponentName = keyof ComponentContracts;
