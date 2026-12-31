import { apiFetch } from '$lib/stores';

export function deploymentQueryOptions(deploymentId: string) {
	return {
		queryKey: ['deployment', deploymentId],
		queryFn: async () => {
			const res = await apiFetch(`/apiv1/deployments/${deploymentId}`);
			if (!res.ok)
				throw new Error(
					res.status === 404 ? 'App not found' : `The server answered ${res.status}.`
				);
			return res.json();
		}
	};
}
