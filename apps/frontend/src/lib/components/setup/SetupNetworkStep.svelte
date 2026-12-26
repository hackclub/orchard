<script lang="ts">
	import { Button, Field, Input } from '@orchardlabs/ui';
	import { Pending } from './pending.svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { dashboardHost, parentDomain, type SetupOverview } from './setup-overview';

	let {
		overview,
		onDone,
		onSkip
	}: {
		overview: SetupOverview;
		onDone: () => Promise<void> | void;
		onSkip: () => Promise<void> | void;
	} = $props();

	const uid = $props.id();
	const skipping = new Pending();
	const host = dashboardHost(overview);

	let publicIp = $state(overview.publicIp ?? '');
	let appDomain = $state(overview.appDomain ?? (host ? `apps.${parentDomain(host)}` : ''));
	let cname = $state(overview.cname ?? host);
	let saving = $state(false);

	async function put(section: string, body: Record<string, string>) {
		const response = await apiFetch(`/apiv1/admin/instance-config/${section}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (!response.ok) {
			const failure = await response.json().catch(() => ({}));
			throw new Error(failure?.message || "Couldn't save");
		}
	}

	async function save() {
		if (saving) return;
		saving = true;
		try {
			if (!overview.locked.publicIp && publicIp.trim() !== (overview.publicIp ?? '')) {
				await put('network', { publicIp: publicIp.trim() });
			}
			if (!overview.locked.appDomain && appDomain.trim() !== (overview.appDomain ?? '')) {
				await put('wildcard', { appDomain: appDomain.trim() });
			}
			if (!overview.locked.cname && cname.trim() !== (overview.cname ?? '')) {
				await put('ingress', { cname: cname.trim() });
			}
			await onDone();
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't save", color: 'error' });
		} finally {
			saving = false;
		}
	}
</script>

<section class="setup-step">
	<h2>Confirm your network</h2>
	<p>This instance wasn't installed with the script, so check these before you deploy.</p>

	<div class="setup-body setup-fields">
		<Field
			label="Public IP"
			for="{uid}-ip"
			hint="Public ports and databases use it. Leave blank to keep them unavailable."
		>
			<Input
				id="{uid}-ip"
				size="lg"
				bind:value={publicIp}
				disabled={overview.locked.publicIp}
				placeholder="203.0.113.10"
				autocomplete="off"
				spellcheck="false"
			/>
		</Field>
		<Field label="Apps domain" for="{uid}-apps">
			{#snippet hint()}
				Needs a wildcard DNS record, *.{appDomain || 'apps.example.com'}. If blank, apps get no URL.
				<a
					href="https://docs.orchard.hackclub.com/operate/wildcard-certificates/"
					target="_blank"
					rel="noreferrer">Set up wildcard certificates</a
				>
			{/snippet}
			<Input
				id="{uid}-apps"
				size="lg"
				bind:value={appDomain}
				disabled={overview.locked.appDomain}
				placeholder="apps.example.com"
				autocomplete="off"
				spellcheck="false"
			/>
		</Field>
		<Field
			label="Custom domains target"
			for="{uid}-cname"
			hint="People point a CNAME here. If blank, Orchard can't check their domains."
		>
			<Input
				id="{uid}-cname"
				size="lg"
				bind:value={cname}
				disabled={overview.locked.cname}
				placeholder="orchard.example.com"
				autocomplete="off"
				spellcheck="false"
			/>
		</Field>
	</div>

	<div class="setup-acts">
		<Button
			variant="primary"
			size="lg"
			shape="capsule"
			loading={saving}
			disabled={skipping.active}
			onclick={save}
		>
			Save and continue
		</Button>
		<Button
			variant="ghost"
			size="lg"
			shape="capsule"
			loading={skipping.active}
			disabled={saving}
			onclick={() => skipping.run(onSkip)}
		>
			Skip for now
		</Button>
	</div>
</section>
