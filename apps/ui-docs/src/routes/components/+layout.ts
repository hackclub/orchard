import { examplesOf } from '$lib/examples';

export const load = async ({ route }: { route: { id: string | null } }) => ({
  examples: await examplesOf(route.id ?? '')
});
