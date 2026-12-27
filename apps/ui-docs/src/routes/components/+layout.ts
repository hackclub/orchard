import { examplesOf } from '$lib/examples';

export const load = async ({ route }: { route: { id: string | null } }) => ({
  examples: route.id === '/components' ? [] : await examplesOf(route.id ?? '')
});
