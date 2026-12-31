<script lang="ts">
	import {
		Alert,
		Button,
		Card,
		Field,
		Input,
		StatusBadge,
		statusMeta,
		FieldGrid,
		FormActions,
		SecretInput,
		EmptyState
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';
	import { Stack } from '$lib/components/ui';
	import type { TunnelSection } from './TunnelCard.svelte';

	let {
		section,
		connected = false,
		draft = $bindable({}),
		saving = false,
		error = null,
		onretry,
		onSave
	}: {
		section: TunnelSection | null;
		connected?: boolean;
		draft: Record<string, string>;
		saving?: boolean;
		error?: string | null;
		onretry: () => void;
		onSave: () => void;
	} = $props();

	const SAMPLE: TunnelSection = {
		id: 'edge',
		configured: false,
		values: {},
		lockedFields: [],
		secretFields: ['vercelToken']
	};

	const FIELDS: Record<string, { label: string; hint: string }> = {
		vercelToken: { label: 'Access token', hint: 'Vercel, Account settings, Tokens' },
		vercelTeamId: { label: 'Team ID', hint: 'Team settings, General' }
	};

	const waiting = $derived(!section);
	const locked = (name: string) => !!section?.lockedFields.includes(name);
	const allLocked = $derived(Object.keys(FIELDS).every(locked));
</script>

{#snippet headerBadge()}
	<StatusBadge meta={statusMeta('success', 'Connected')} />
{/snippet}

<Card title="Vercel" actions={connected ? headerBadge : undefined}>
	<DataPane
		data={section}
		sample={SAMPLE}
		error={section ? null : error}
		label="Loading Vercel settings"
	>
		{#snippet children()}
			{#if allLocked}
				<Alert tone="info" title="Set by the environment">
					Every field here comes from an environment variable, so you can't change it here.
				</Alert>
			{:else}
				<Stack gap="sm">
					<FieldGrid>
						{#each Object.entries(FIELDS) as [name, field] (name)}
							<Field
								label={field.label}
								for={waiting ? undefined : `vercel-${name}`}
								hint={locked(name) ? 'Set by the environment' : field.hint}
							>
								{#if name === 'vercelToken'}
									<SecretInput
										id={waiting ? undefined : `vercel-${name}`}
										disabled={locked(name)}
										placeholder={connected ? 'Unchanged' : ''}
										bind:value={draft[name]}
									/>
								{:else}
									<Input
										id={waiting ? undefined : `vercel-${name}`}
										disabled={locked(name)}
										bind:value={draft[name]}
									/>
								{/if}
							</Field>
						{/each}
					</FieldGrid>
					<FormActions>
						<Button variant="primary" loading={saving} onclick={onSave}>Save</Button>
					</FormActions>
				</Stack>
			{/if}
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load Vercel settings"
				description={error ?? undefined}
				{onretry}
			/>
		{/snippet}
	</DataPane>
</Card>
