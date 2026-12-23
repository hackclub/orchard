<script lang="ts">
	import { browser } from '$app/environment';
	import { apiFetch, instanceFeatures, isSuperAdmin, toasts } from '$lib/stores';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { SectionCard } from '$lib/components/ui';
	import ToggleRow from '$lib/components/ui/ToggleRow.svelte';

	let {
		deploymentId,
		hostNetwork = false,
		onSaved
	}: {
		deploymentId: string;
		hostNetwork?: boolean;
		onSaved?: (updated: Record<string, unknown>) => void;
	} = $props();

	if (browser) instanceFeatures.load().catch(() => undefined);

	let saving = $state(false);
	let confirming = $state(false);

	const visible = $derived(hostNetwork || ($isSuperAdmin && $instanceFeatures.hostNetworking));
	const hint = $derived(
		$isSuperAdmin
			? "Lets this app reach the LAN directly. Its ports open on the node's own address."
			: "This app is on the node's own network. Only a superadmin can change this."
	);

	async function save(next: boolean) {
		saving = true;
		try {
			const res = await apiFetch(`/apiv1/deployments/${deploymentId}/host-network`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ hostNetwork: next })
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				throw new Error(err.message || "Couldn't change host networking");
			}
			onSaved?.(await res.json());
			toasts.add({
				title: next ? 'Host networking on' : 'Host networking off',
				description: 'Your app restarts to pick it up.',
				color: 'success'
			});
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}
</script>

{#if visible}
	<SectionCard title="Host networking">
		<ToggleRow
			label="Use the host network"
			{hint}
			disabled={saving || !$isSuperAdmin}
			bind:checked={() => hostNetwork, (on) => (on ? (confirming = true) : save(false))}
		/>
	</SectionCard>
{/if}

<ConfirmModal
	bind:open={confirming}
	title="Use the host network?"
	description="Network isolation stops applying to this app. It can reach the LAN, the node's own services and other apps on the node."
	confirmLabel="Use host network"
	danger={false}
	onconfirm={() => save(true)}
	oncancel={() => {}}
/>
