import type { Snippet } from 'svelte';
import type { CommandPaletteProps, IconComponent, StatusKind, ToastProps } from '../../contracts';
import type { PaletteLimits } from './palette';

export interface MenuHeaderProps {
  title: string;
  subtitle?: string;
  media?: Snippet;
}

export interface DialogIntroProps {
  id?: string;
  title: string;
  description?: string | Snippet;
  icon?: IconComponent;
  media?: Snippet;
  tone?: StatusKind | 'accent';
  children?: Snippet;
}

export interface ConfirmDialogProps {
  open?: boolean;
  title: string;
  description?: string | Snippet;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  confirmText?: string | null;
  icon?: IconComponent;
  media?: Snippet;
  onconfirm?: () => void;
  oncancel?: () => void;
  children?: Snippet;
}

export type Toast = ToastProps & { id: string };

export type ToastLook = 'capsule' | 'tab' | 'light';

export interface ToastSource {
  subscribe: (run: (toasts: Toast[]) => void) => () => void;
  remove: (id: string) => void;
  pause: () => void;
  resume: () => void;
  hold?: (ids: Iterable<string>) => void;
  lifetime?: (toast: Pick<Toast, 'color' | 'duration'>) => number;
}

export interface ToastViewportProps {
  store?: ToastSource;
  look?: ToastLook;
  label?: string;
  shortcut?: string | null;
  urgent?: readonly Toast['color'][];
  stacked?: boolean;
}

export interface PaletteProps extends CommandPaletteProps {
  shortcut?: string | null;
  loading?: boolean;
  error?: string;
  onretry?: () => void;
  limit?: number | PaletteLimits;
  recentKey?: string;
  joinApps?: boolean;
  answers?: boolean;
  flush?: boolean;
}
