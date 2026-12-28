import { shared } from '@orchardlabs/ui';

export const carryFirst = (key: string | undefined) => (el: HTMLElement) => {
  const first = el.firstElementChild;
  if (key && first instanceof HTMLElement) return shared(key)(first);
};
