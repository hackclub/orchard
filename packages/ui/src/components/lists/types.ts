import type { Snippet } from 'svelte';
import type { IconComponent, StatusMeta } from '../../contracts';

export interface HoverAction {
  label: string;
  icon: IconComponent;
  onclick?: (e: MouseEvent) => void;
  href?: string;
  disabled?: boolean;
}

export interface HoverActionsProps {
  actions?: HoverAction[];
  menu?: Snippet;
  label?: string;
  menuLabel?: string;
  layout?: 'corner' | 'inline';
  size?: 'sm' | 'md';
  pinned?: boolean;
  class?: string;
}

export interface ListProps {
  inset?: boolean;
  label?: string;
  class?: string;
  children: Snippet;
}

export interface ListRowProps {
  title: string;
  subtitle?: string | Snippet;
  href?: string;
  onclick?: (e: MouseEvent) => void;
  leading?: Snippet;
  titleSuffix?: Snippet;
  trailing?: string | Snippet;
  actions?: Snippet;
  selected?: boolean;
  pinned?: boolean;
  flush?: boolean;
  presence?: boolean;
}

export interface ItemLabelProps {
  title: string;
  detail?: string | Snippet | null;
  leading?: Snippet;
  mono?: boolean;
  wrap?: boolean;
  done?: boolean;
}

export interface ItemTileProps {
  icon: IconComponent;
  image?: string | null;
  status?: StatusMeta;
  size?: 'md' | 'lg';
}

export interface ItemTag {
  label: string;
  icon?: IconComponent;
  tooltip?: string;
}

interface ItemBase {
  name: string;
  icon: IconComponent;
  status: StatusMeta;
  href?: string;
  onclick?: (e: MouseEvent) => void;
  detail?: string;
  meta?: string | Snippet;
}

export interface ItemRowProps extends ItemBase {
  image?: string | null;
  address?: string;
  tags?: ItemTag[];
  actions?: HoverAction[];
  menu?: Snippet;
  selected?: boolean;
  flush?: boolean;
  presence?: boolean;
}

export interface ItemCardProps extends ItemBase {
  image?: string | null;
  value?: string;
  chart?: Snippet;
  actions?: HoverAction[];
  menu?: Snippet;
}

export interface ItemLineProps extends ItemBase {
  value?: string;
  chart?: Snippet;
}

export interface ItemGroupProps {
  name: string;
  icon: IconComponent;
  image?: string | null;
  leading?: Snippet;
  background?: string | null;
  details?: string[];
  status?: StatusMeta;
  actions?: HoverAction[];
  menu?: Snippet;
  expanded?: boolean;
  layout?: 'cards' | 'dense' | 'rows' | 'lines';
  size?: 'md' | 'sm';
  children: Snippet;
}

export interface WidgetProps {
  title?: string;
  meta?: string | Snippet;
  fill?: boolean;
  class?: string;
  children: Snippet;
}

export interface SectionTitleProps {
  title: string;
  count?: number;
  size?: 'sm' | 'md';
  level?: 2 | 3 | 4;
  actions?: Snippet;
}

export interface DisclosureProps {
  title: string;
  note?: string;
  size?: 'md' | 'lg';
  open?: boolean;
  children: Snippet;
}
