import { getContext, setContext } from 'svelte';

const KEY = 'ui-docs:sheet';

export const useSheet = () => setContext(KEY, true);
export const inSheet = () => getContext<boolean | undefined>(KEY) ?? false;
