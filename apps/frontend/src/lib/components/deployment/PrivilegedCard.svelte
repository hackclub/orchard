<script lang="ts">
	import { browser } from '$app/environment';
	import { apiFetch, instanceFeatures, isSuperAdmin, toasts } from '$lib/stores';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { SectionCard } from '$lib/components/ui';
	import ToggleRow from '$lib/components/ui/ToggleRow.svelte';

	let {
		deploymentId,
		privileged = false,
		onSaved
	}: {
		deploymentId: string;
		privileged?: boolean;
		onSaved?: (updated: Record<string, unknown>) => void;
	} = $props();

	if (browser) instanceFeatures.load().catch(() => undefined);

	let saving = $state(false);
	let confirming = $state(false);

	const visible = $derived(privileged || ($isSuperAdmin && $instanceFeatures.privilegedContainers));
	const hint = $derived(
		$isSuperAdmin
			? 'Lets this app run Docker inside its pod. Gives it root access to the node.'
			: 'This app has root access to its node. Only a superadmin can change this.'
	);

	async function save(next: boolean) {
		saving = true;
		try {
			const res = await apiFetch(`/apiv1/deployments/${deploymentId}/privileged`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ privileged: next })
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				throw new Error(err.message || "Couldn't change privileged mode");
			}
			onSaved?.(await res.json());
			toasts.add({
				title: next ? 'Privileged mode on' : 'Privileged mode off',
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
	<SectionCard title="Privileged mode">
		<ToggleRow
			label="Run privileged"
			{hint}
			disabled={saving || !$isSuperAdmin}
			bind:checked={() => privileged, (on) => (on ? (confirming = true) : save(false))}
		/>
	</SectionCard>
{/if}

<ConfirmModal
	bind:open={confirming}
	title="Run this app privileged?"
	description="Anyone who can edit this app gets root access to the node, including other apps' data on it."
	confirmLabel="Run privileged"
	danger={false}
	onconfirm={() => save(true)}
	oncancel={() => {}}
/>
