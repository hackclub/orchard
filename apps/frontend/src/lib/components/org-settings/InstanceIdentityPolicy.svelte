<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { presence } from '$lib/utils/transitions';
	import { resize } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Plus, Trash2, Users } from '@lucide/svelte';
	import {
		Alert,
		Badge,
		Button,
		Card,
		EmptyState,
		Input,
		Select,
		Skeleton,
		ToggleRow,
		FormActions,
		SettingRow,
		SettingsList,
		Icon
	} from '@orchardlabs/ui';
	import { apiFetch, toasts } from '$lib/stores';
	import { ROLE_OPTIONS, describeSaveError, newRow, type RuleRow } from './group-rules';
	import type { AutoCreateRule, IdentityPolicy, MappableRole, SsoProvider } from './sso-types';

	let {
		providers
	}: {
		providers: SsoProvider[];
	} = $props();

	const uid = $props.id();
	const mappable = $derived(
		providers.filter((p) => p.protocol === 'oidc' || p.protocol === 'saml')
	);

	const SAMPLE_POLICY: IdentityPolicy = {
		autoCreateOrgs: { enabled: false, dbValue: false, envOverride: null },
		superadminRule: null
	};
	const SAMPLE_ROWS: RuleRow[] = ['engineering', 'platform-team'].map((value) => ({
		key: value,
		value,
		role: 'member',
		organizationId: ''
	}));

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let policy = $state<IdentityPolicy | null>(null);
	let toggling = $state(false);

	let ruleProviderId = $state('');
	let ruleGroup = $state('');
	let savedRule = $state('');
	let savingRule = $state(false);
	let ruleError = $state<string | null>(null);

	let autoProviderId = $state('');
	let autoRows = $state<RuleRow[]>([]);
	let autoSaved = $state('');
	let autoLoading = $state(false);
	let autoSaving = $state(false);
	let autoError = $state<string | null>(null);
	let autoLoadError = $state<string | null>(null);

	const autoProvider = $derived(
		mappable.find((p) => p.id === autoProviderId) ?? mappable[0] ?? null
	);
	const ruleDirty = $derived(`${ruleProviderId}\u0000${ruleGroup.trim()}` !== savedRule);
	const autoDirty = $derived(autoSnapshot() !== autoSaved);

	function autoSnapshot() {
		return JSON.stringify(
			autoRows.filter((r) => r.value.trim()).map((r) => [r.value.trim(), r.role])
		);
	}

	$effect(() => {
		void load();
	});

	$effect(() => {
		const id = autoProvider?.id;
		if (id) void loadAuto(id);
	});

	async function load() {
		loading = true;
		loadError = null;
		try {
			const res = await apiFetch('/apiv1/admin/sso/identity-policy');
			if (!res.ok) throw new Error("Couldn't load the identity policy");
			setPolicy((await res.json()) as IdentityPolicy);
		} catch (e) {
			loadError = e instanceof Error ? e.message : "Couldn't load the identity policy";
		} finally {
			loading = false;
		}
	}

	function setPolicy(next: IdentityPolicy) {
		policy = next;
		ruleProviderId = next.superadminRule?.providerId ?? mappable[0]?.id ?? '';
		ruleGroup = next.superadminRule?.value ?? '';
		savedRule = `${next.superadminRule?.providerId ?? mappable[0]?.id ?? ''}\u0000${next.superadminRule?.value ?? ''}`;
	}

	async function patch(body: Record<string, unknown>) {
		const res = await apiFetch('/apiv1/admin/sso/identity-policy', {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data?.message || "Couldn't save");
		setPolicy(data as IdentityPolicy);
	}

	async function toggleAutoCreate() {
		if (!policy || policy.autoCreateOrgs.envOverride !== null) return;
		toggling = true;
		try {
			await patch({ autoCreateOrgs: !policy.autoCreateOrgs.dbValue });
			toasts.add({
				title: policy.autoCreateOrgs.enabled
					? 'Providers can create organizations'
					: 'Providers cannot create organizations',
				color: 'success'
			});
		} catch (e) {
			toasts.add({
				title: "Couldn't save",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
			await load();
		} finally {
			toggling = false;
		}
	}

	async function saveRule() {
		savingRule = true;
		ruleError = null;
		try {
			await patch({
				superadminRule: ruleGroup.trim()
					? { providerId: ruleProviderId, value: ruleGroup.trim() }
					: null
			});
			toasts.add({ title: 'Superadmin rule saved', color: 'success' });
		} catch (e) {
			ruleError = describeSaveError(e instanceof Error ? e.message : "Couldn't save the rule");
		} finally {
			savingRule = false;
		}
	}

	async function clearRule() {
		ruleGroup = '';
		await saveRule();
	}

	async function loadAuto(providerId: string) {
		autoLoading = true;
		autoError = null;
		autoLoadError = null;
		try {
			const res = await apiFetch(`/apiv1/admin/sso/providers/${providerId}/auto-create-rules`);
			if (!res.ok) throw new Error("Couldn't load the organization rules");
			const data = (await res.json()) as { rules: AutoCreateRule[] };
			autoRows = data.rules.map((r) => newRow({ value: r.value, role: r.role }));
			autoSaved = autoSnapshot();
		} catch (e) {
			autoLoadError = e instanceof Error ? e.message : "Couldn't load the organization rules";
		} finally {
			autoLoading = false;
		}
	}

	async function saveAuto() {
		if (!autoProvider) return;
		autoSaving = true;
		autoError = null;
		try {
			const res = await apiFetch(
				`/apiv1/admin/sso/providers/${autoProvider.id}/auto-create-rules`,
				{
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						rules: autoRows
							.filter((r) => r.value.trim())
							.map((r) => ({ value: r.value.trim(), role: r.role }))
					})
				}
			);
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.message || "Couldn't save the organization rules");
			autoRows = (data as { rules: AutoCreateRule[] }).rules.map((r) =>
				newRow({ value: r.value, role: r.role })
			);
			autoSaved = autoSnapshot();
			toasts.add({ title: 'Organization rules saved', color: 'success' });
		} catch (e) {
			autoError = describeSaveError(e instanceof Error ? e.message : "Couldn't save the rules");
		} finally {
			autoSaving = false;
		}
	}

	function addAutoRow() {
		autoRows = [...autoRows, newRow()];
	}

	const moves = rowMotion();
</script>

{#snippet creation(from: IdentityPolicy)}
	<SettingsList>
		{#if from.autoCreateOrgs.envOverride !== null}
			<SettingRow label="Let providers create organizations">
				{#snippet hint()}
					Pinned {from.autoCreateOrgs.envOverride ? 'on' : 'off'} by the
					<code>IDP_AUTO_CREATE_ORGS</code> environment variable.
				{/snippet}
				<Badge>env override</Badge>
			</SettingRow>
		{:else}
			<ToggleRow
				checked={from.autoCreateOrgs.dbValue}
				disabled={toggling}
				label="Let providers create organizations"
				hint="When a person's group matches an organization rule below, the organization is created once and the group maps into it. Off, those rules do nothing."
				onchange={toggleAutoCreate}
			/>
		{/if}
	</SettingsList>
{/snippet}

{#snippet groups(list: RuleRow[])}
	<ul
		class="rules"
		aria-label="Organizations from groups"
		{@attach moves.reflow}
		{@attach resize()}
	>
		{#each list as row (row.key)}
			<li in:moves.arrive out:moves.depart class="rule">
				<Input
					bind:value={row.value}
					placeholder="Group name"
					aria-label="Group name"
					autocomplete="off"
					spellcheck={false}
				/>
				<Select bind:value={row.role} aria-label="Role">
					{#each ROLE_OPTIONS as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</Select>
				<Button
					variant="ghost"
					size="sm"
					icon={Trash2}
					label="Remove {row.value || 'this group'}"
					onclick={() => (autoRows = autoRows.filter((r) => r.key !== row.key))}
				/>
			</li>
		{/each}
	</ul>
{/snippet}

{#if mappable.length}
	<Card
		title="Identity provider access"
		description="Decide what a group from an instance provider is allowed to create or become."
	>
		{#if loading && !policy}
			<Skeleton>{@render creation(SAMPLE_POLICY)}</Skeleton>
		{:else if loadError || !policy}
			<EmptyState size="sm" kind="error" title="Couldn't load the identity policy" onretry={load} />
		{:else}
			{@render creation(policy)}
		{/if}
	</Card>

	{#if autoProvider}
		<Card
			title="Organizations from groups"
			description="A group on {autoProvider.name} that creates its own organization the first time someone in it signs in. The role is what members of that group get."
		>
			{#snippet actions()}
				{#if autoLoading || (!autoLoadError && autoRows.length)}
					<Button size="sm" shape="capsule" icon={Plus} disabled={autoLoading} onclick={addAutoRow}>
						Add group
					</Button>
				{/if}
			{/snippet}
			{#if mappable.length > 1}
				<SettingsList>
					<SettingRow label="Provider" for="{uid}-auto-provider">
						<Select
							id="{uid}-auto-provider"
							value={autoProvider.id}
							onchange={(e: Event) =>
								(autoProviderId = (e.currentTarget as HTMLSelectElement).value)}
						>
							{#each mappable as provider (provider.id)}
								<option value={provider.id}>{provider.name}</option>
							{/each}
						</Select>
					</SettingRow>
				</SettingsList>
			{/if}
			{#if policy && !policy.autoCreateOrgs.enabled}
				<div in:presence out:presence class="notice">
					<Alert tone="info">Turned off above, so these groups create nothing yet.</Alert>
				</div>
			{/if}
			{#if autoLoading}
				<Skeleton>{@render groups(SAMPLE_ROWS)}</Skeleton>
			{:else if autoLoadError}
				<EmptyState
					size="sm"
					kind="error"
					title="Couldn't load organization rules"
					onretry={() => autoProvider && loadAuto(autoProvider.id)}
				/>
			{:else if autoRows.length}
				<Reveal>
					{@render groups(autoRows)}
				</Reveal>
			{:else}
				<Reveal>
					<EmptyState size="sm" title="No groups yet">
						{#snippet icon()}<Icon icon={Users} />{/snippet}
						<Button size="sm" icon={Plus} onclick={addAutoRow}>Add group</Button>
					</EmptyState>
				</Reveal>
			{/if}
			{#if autoError}
				<Reveal>
					<div class="notice">
						<Alert tone="error">{autoError}</Alert>
					</div>
				</Reveal>
			{/if}
			<div class="save">
				<FormActions>
					<Button
						variant="ghost"
						disabled={!autoDirty || autoLoading || autoSaving}
						onclick={() => autoProvider && loadAuto(autoProvider.id)}
					>
						Discard
					</Button>
					<Button
						variant="primary"
						loading={autoSaving}
						disabled={!autoDirty || autoLoading || !!autoLoadError}
						onclick={saveAuto}
					>
						Save groups
					</Button>
				</FormActions>
			</div>
		</Card>
	{/if}

	{#if policy || loading}
		<Card
			title="Superadmin group"
			description="People in this group on the chosen provider become superadmins at sign-in, and stop being one when they leave it. Organization providers can never do this. The last superadmin is never removed."
		>
			<SettingsList>
				{#if mappable.length > 1}
					<SettingRow label="Provider" for="{uid}-rule-provider">
						<Select id="{uid}-rule-provider" bind:value={ruleProviderId} disabled={!policy}>
							{#each mappable as provider (provider.id)}
								<option value={provider.id}>{provider.name}</option>
							{/each}
						</Select>
					</SettingRow>
				{/if}
				<SettingRow label="Group" for="{uid}-rule-group" wide>
					<Input
						id="{uid}-rule-group"
						bind:value={ruleGroup}
						disabled={!policy}
						placeholder="Leave empty to turn this off"
						autocomplete="off"
						spellcheck={false}
					/>
				</SettingRow>
			</SettingsList>
			{#if ruleError}
				<Reveal>
					<div class="notice">
						<Alert tone="error">{ruleError}</Alert>
					</div>
				</Reveal>
			{/if}
			<div class="save">
				<FormActions>
					{#if policy?.superadminRule}
						<Button variant="ghost" disabled={savingRule} onclick={clearRule}>Turn off</Button>
					{/if}
					<Button
						variant="primary"
						loading={savingRule}
						disabled={!policy || !ruleDirty || !ruleGroup.trim()}
						onclick={saveRule}
					>
						Save group
					</Button>
				</FormActions>
			</div>
		</Card>
	{/if}
{/if}

<style>
	.rules {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		margin: var(--space-4) 0 0;
		padding: 0;
		list-style: none;
	}
	.rule {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 8rem auto;
		align-items: center;
		gap: var(--gap-related);
	}
	.notice {
		margin-top: var(--space-4);
	}
	.save {
		margin-top: var(--space-4);
	}
	code {
		font-family: var(--font-mono);
		font-size: var(--text-caption);
	}
</style>
