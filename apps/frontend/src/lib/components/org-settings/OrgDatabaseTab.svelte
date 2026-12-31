<script lang="ts">
	import {
		Button,
		Card,
		Input,
		Switch,
		FormActions,
		Skeleton,
		SettingRow,
		SettingsList,
		ActionRow
	} from '@orchardlabs/ui';

	let {
		loading = false,
		canEditOrg,
		publicIp = $bindable(''),
		publicIpSaving,
		instanceDefaultPublicIp = null,
		onSavePublicIp,
		postgresAutoUpdate,
		postgresAutoUpdateAllowed = true,
		postgresAutoUpdateSaving = false,
		onTogglePostgresAutoUpdate
	}: {
		loading?: boolean;
		canEditOrg: boolean;
		publicIp: string;
		publicIpSaving: boolean;
		instanceDefaultPublicIp?: string | null;
		onSavePublicIp: () => void;
		postgresAutoUpdate: boolean;
		postgresAutoUpdateAllowed?: boolean;
		postgresAutoUpdateSaving?: boolean;
		onTogglePostgresAutoUpdate: (enabled: boolean) => void;
		index?: number;
	} = $props();

	const autoHint = $derived(
		!postgresAutoUpdateAllowed
			? 'Turned off for this whole instance by its operator.'
			: postgresAutoUpdate
				? 'Orchard moves databases to the newest minor release a few at a time each morning (UTC), restarting instances one at a time.'
				: 'Databases stay on their current release until someone updates them from the Security tab.'
	);
</script>

{#snippet updates()}
	<SettingsList>
		<ActionRow label="Apply minor updates automatically" hint={autoHint}>
			<Switch
				label="Apply minor updates automatically"
				checked={postgresAutoUpdate}
				disabled={!postgresAutoUpdateAllowed || postgresAutoUpdateSaving}
				onchange={onTogglePostgresAutoUpdate}
			/>
		</ActionRow>
	</SettingsList>
{/snippet}

{#snippet address(field: string | undefined)}
	<form
		onsubmit={(e) => {
			e.preventDefault();
			onSavePublicIp();
		}}
	>
		<SettingsList>
			<SettingRow
				label="Address"
				for={field}
				hint="Public databases share it, each on its own port"
				wide
			>
				<Input
					id={field}
					mono
					placeholder={instanceDefaultPublicIp || '203.0.113.10'}
					bind:value={publicIp}
					autocomplete="off"
					spellcheck="false"
				/>
			</SettingRow>
		</SettingsList>
		<div class="save">
			<FormActions
				hint={instanceDefaultPublicIp
					? `Leave it blank to use this instance's default, ${instanceDefaultPublicIp}`
					: undefined}
			>
				<Button type="submit" variant="primary" loading={publicIpSaving}>Save</Button>
			</FormActions>
		</div>
	</form>
{/snippet}

<Card title="Postgres updates">
	{#if loading}
		<Skeleton>{@render updates()}</Skeleton>
	{:else if canEditOrg}
		{@render updates()}
	{:else}
		<p class="quiet">Only admins and owners can change this.</p>
	{/if}
</Card>

<Card title="Public database IP">
	{#if loading}
		<Skeleton>{@render address(undefined)}</Skeleton>
	{:else if canEditOrg}
		{@render address('public-ip')}
	{:else}
		<p class="quiet">Only admins and owners can change this.</p>
	{/if}
</Card>

<style>
	.save {
		margin-top: var(--space-4);
	}
	.quiet {
		margin: 0;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
</style>
