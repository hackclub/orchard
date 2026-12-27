import { writable } from 'svelte/store';
import type { ToastLook } from '@orchardlabs/ui';

export { toasts, type Toast, type ToastInput, type ToastLook } from '@orchardlabs/ui';
export type { ToastColor, ToastPosition } from '@orchardlabs/ui';

export const toastLook = writable<ToastLook>('capsule');
