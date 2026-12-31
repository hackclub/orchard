<script lang="ts">
	import { presence, swap } from '$lib/utils/transitions';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Building2, ExternalLink, Unlink } from '@lucide/svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		Badge,
		Button,
		Card,
		Field,
		Input,
		List,
		ListRow,
		ToneTile,
		RemoteImg,
		Icon
	} from '@orchardlabs/ui';

	interface LinkedOrganization {
		id: string;
		organization: { id: string; name: string; slug: string; avatarUrl: string | null };
		email: string;
		disabled: boolean;
		loginUrl: string | null;
	}

	let links = $state<LinkedOrganization[]>([]);
	let removing = $state<string | null>(null);
	let adding = $state(false);
	let slug = $state('');
	let broken = $state<Record<string, boolean>>({});

	onMount(load);

	async function load() {
		const res = await apiFetch('/apiv1/auth/links').catch(() => null);
		if (res?.ok) links = await res.json();
	}

	async function remove(link: LinkedOrganization) {
		removing = link.id;
		try {
			const res = await apiFetch(`/apiv1/auth/links/${link.id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error("Couldn't unlink that organization");
			links = links.filter((l) => l.id !== link.id);
			toasts.add({ title: `Unlinked ${link.organization.name}`, color: 'success' });
		} catch (err) {
			toasts.add({
				title: err instanceof Error ? err.message : "Couldn't unlink that organization",
				color: 'error'
			});
		} finally {
			removing = null;
		}
	}

	function open(link: LinkedOrganization) {
		if (link.loginUrl) window.location.href = link.loginUrl;
	}

	function startAdding() {
		const clean = slug.trim().replace(/^\/+|\/+$/g, '');
		if (!clean) return;
		void goto(`/${encodeURIComponent(clean)}/login`);
	}
</script>

{#if links.length > 0}
	<Card
		title="Work organizations"
		description="Organizations you open with their single sign-on. They never see or control this account."
	>
		{#snippet actions()}
			{#if !adding}
				<span in:swap class="add-link"
					><Button size="sm" onclick={() => (adding = true)}>Add work organization</Button></span
				>
			{/if}
		{/snippet}
		<div class="body">
			{#if adding}
				<form
					in:presence
					out:presence
					class="add"
					onsubmit={(e) => {
						e.preventDefault();
						startAdding();
					}}
				>
					<Field
						label="Organization"
						for="link-org-slug"
						hint="The name in its sign-in link, like acme in orchard.example/acme/login. You'll sign in with its single sign-on."
					>
						<Input id="link-org-slug" bind:value={slug} placeholder="acme" autocomplete="off" />
					</Field>
					<div class="add-actions">
						<Button size="sm" variant="ghost" onclick={() => (adding = false)}>Cancel</Button>
						<Button size="sm" variant="primary" type="submit" disabled={!slug.trim()}
							>Continue</Button
						>
					</div>
				</form>
			{/if}
			<List inset={false} label="Linked organizations">
				{#each links as link (link.id)}
					<ListRow flush presence title={link.organization.name} subtitle={link.email}>
						{#snippet leading()}
							<ToneTile size={32}>
								{#if link.organization.avatarUrl && !broken[link.id]}
									<RemoteImg
										src={link.organization.avatarUrl}
										style="width: 100%; height: 100%; object-fit: cover;"
										onerror={() => (broken[link.id] = true)}
									/>
								{:else}
									<Icon icon={Building2} text="body" />
								{/if}
							</ToneTile>
						{/snippet}
						{#snippet titleSuffix()}
							{#if link.disabled}<Badge>Access turned off</Badge>{:else}<Badge>SSO</Badge>{/if}
						{/snippet}
						{#snippet actions()}
							{#if !link.disabled && link.loginUrl}
								<Button size="sm" variant="ghost" icon={ExternalLink} onclick={() => open(link)}
									>Open</Button
								>
							{/if}
							<Button
								size="sm"
								variant="ghost"
								icon={Unlink}
								label={`Unlink ${link.organization.name}`}
								loading={removing === link.id}
								onclick={() => remove(link)}
							/>
						{/snippet}
					</ListRow>
				{/each}
			</List>
		</div>
	</Card>
{/if}

<style>
	.add-link {
		display: inline-flex;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
	.add {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}
	.add-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--gap-related);
	}
</style>
