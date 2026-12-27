import type { Snippet } from 'svelte';
import type { CommandGroup, DropdownOption, IconComponent } from '../../contracts';

export type PickerEmpty = string | Snippet<[string]>;

export interface SearchFieldProps {
  value?: string;
  placeholder?: string;
  label?: string;
  shortcut?: string;
  size?: 'sm' | 'md';
  loading?: boolean;
  disabled?: boolean;
  class?: string;
  [key: string]: unknown;
}

interface SearchListProps {
  options: DropdownOption[];
  query?: string;
  open?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  label?: string;
  loading?: boolean;
  searching?: boolean;
  filter?: boolean;
  empty?: PickerEmpty;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  mono?: boolean;
  width?: string;
  placement?: 'bottom-start' | 'bottom-end';
  block?: boolean;
  prefix?: string;
  leading?: Snippet;
  optionLeading?: Snippet<[DropdownOption]>;
  trailing?: Snippet<[DropdownOption]>;
  footer?: Snippet<[{ close: () => void }]>;
}

export interface SearchPickerProps extends SearchListProps {
  value?: string;
  creatable?: boolean;
  createLabel?: (query: string) => string;
  oncreate?: (query: string) => void;
  onchange?: (value: string) => void;
  onclear?: () => void;
}

export interface MultiSelectProps extends SearchListProps {
  values?: string[];
  labels?: Record<string, string>;
  clearable?: boolean;
  summary?: (selected: DropdownOption[]) => string;
  onchange?: (values: string[]) => void;
}

export interface ComboboxProps {
  value?: string;
  query?: string;
  options: DropdownOption[];
  placeholder?: string;
  label?: string;
  ariaLabelledby?: string;
  icon?: IconComponent;
  disabled?: boolean;
  loading?: boolean;
  size?: 'md' | 'lg';
  empty?: PickerEmpty;
  creatable?: boolean;
  createLabel?: (query: string) => string;
  trailing?: Snippet<[DropdownOption]>;
  leading?: Snippet<[DropdownOption]>;
  class?: string;
  onchange?: (value: string) => void;
  oncreate?: (query: string) => void;
  onclear?: () => void;
}

export interface TagInputProps {
  values?: string[];
  error?: string | null;
  id?: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  spaces?: boolean;
  normalize?: (value: string) => string;
  validate?: (value: string) => string | null;
  onchange?: (values: string[]) => void;
}

export interface CommandMenuProps {
  groups: CommandGroup[];
  query?: string;
  placeholder?: string;
  loading?: boolean;
  empty?: string;
  toggle?: string[];
  onselect?: (id: string) => void;
  onclose?: () => void;
}

export interface NewMenuItem {
  id: string;
  label: string;
  description?: string;
  icon: IconComponent;
}

export interface LiquidNewButtonProps {
  items: NewMenuItem[];
  label?: string;
  loading?: boolean;
  empty?: string;
  onSelect?: (id: string) => void;
  onIntent?: () => void;
}

export interface AccessItem {
  id: string;
  name: string;
  role?: string;
  href?: string;
}

export interface AccessMenuProps {
  items: AccessItem[];
  label: string;
  summary: string;
  open?: boolean;
  placement?: 'bottom-start' | 'bottom-end';
  size?: 'sm' | 'md';
  loading?: boolean;
  disabled?: boolean;
  search?: boolean;
  searchPlaceholder?: string;
  empty?: string;
  revokeLabel?: string;
  revoking?: string | null;
  onopen?: (item: AccessItem) => void;
  onrevoke?: (item: AccessItem) => void;
}
