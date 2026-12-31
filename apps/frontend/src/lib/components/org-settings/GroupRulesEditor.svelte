<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { resize } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Plus, Trash2, Users } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Card,
		EmptyState,
		Input,
		Select,
		Skeleton,
		Textarea,
		FormActions,
		SettingRow,
		SettingsList,
		Icon
	} from '@orchardlabs/ui';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		ROLE_OPTIONS,
		describePreview,
		describeSaveError,
		duplicateValue,
		missingOrganization,
		newRow,
		parseGroupList,
		rowsFromRules,
		rulesFromRows,
		snapshot,
		type RuleRow
	} from './group-rules';
	import type { GroupRulesState, RulePreview } from './sso-types';

	let {
		baseUrl,
		providerName,
		fixedOrganizationId = null,
		organizations = [],
		readonly = false
	}: {
		baseUrl: string;
		providerName: string;
		fixedOrganizationId?: string | null;
		organizations?: Array<{ id: string; name: string }>;
		readonly?: boolean;
	} = $props();

	const uid = $props.id();

	const SAMPLE: RuleRow[] = ['engineering', 'platform-team'].map((value) => ({
		key: value,
		value,
		role: 'member',
		organizationId: ''
	}));

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let groupClaim = $state('groups');
	let rows = $state<RuleRow[]>([]);
	let saved = $state('');
	let saving = $state(false);
	let saveError = $state<string | null>(null);

	let sample = $state('');
	let previewing = $state(false);
	let preview = $state<RulePreview | null>(null);
	let previewError = $state<string | null>(null);

	const dirty = $derived(snapshot(groupClaim, rows, fixedOrganizationId) !== saved);
	const duplicate = $derived(duplicateValue(rows, fixedOrganizationId));
	const needsOrganization = $derived(missingOrganization(rows, fixedOrganizationId));
	const claimMissing = $derived(groupClaim.trim() === '');
	const invalid = $derived(!!duplicate || needsOrganization || claimMissing);
	const hasRules = $derived(rulesFromRows(rows, fixedOrganizationId).length > 0);
	const previewLine = $derived(
		preview
			? describePreview(preview, (id) => organizations.find((o) => o.id === id)?.name ?? null)
			: null
	);

	$effect(() => {
		void load(baseUrl);
	});

	function apply(state: GroupRulesState) {
		groupClaim = state.groupClaim;
		rows = rowsFromRules(state.rules);
		saved = snapshot(groupClaim, rows, fixedOrganizationId);
	}

	async function load(url: string) {
		loading = true;
		loadError = null;
		preview = null;
		try {
			const res = await apiFetch(`${url}/rules`);
			if (!res.ok) throw new Error("Couldn't load the group rules");
			apply((await res.json()) as GroupRulesState);
		} catch (e) {
			loadError = e instanceof Error ? e.message : "Couldn't load the group rules";
		} finally {
			loading = false;
		}
	}

	async function save() {
		if (invalid || saving) return;
		saving = true;
		saveError = null;
		try {
			const res = await apiFetch(`${baseUrl}/rules`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					groupClaim: groupClaim.trim(),
					rules: rulesFromRows(rows, fixedOrganizationId)
				})
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.message || "Couldn't save the rules");
			apply(data as GroupRulesState);
			preview = null;
			toasts.add({ title: 'Group rules saved', color: 'success' });
		} catch (e) {
			saveError = describeSaveError(e instanceof Error ? e.message : "Couldn't save the rules");
		} finally {
			saving = false;
		}
	}

	function discard() {
		void load(baseUrl);
		saveError = null;
	}

	async function runPreview() {
		const groups = parseGroupList(sample);
		previewing = true;
		previewError = null;
		try {
			const res = await apiFetch(`${baseUrl}/rules/preview`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ groups })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.message || "Couldn't run the preview");
			preview = data as RulePreview;
		} catch (e) {
			preview = null;
			previewError = e instanceof Error ? e.message : "Couldn't run the preview";
		} finally {
			previewing = false;
		}
	}

	function addRow() {
		rows = [...rows, newRow({ organizationId: fixedOrganizationId ?? organizations[0]?.id ?? '' })];
	}

	function removeRow(key: string) {
		rows = rows.filter((r) => r.key !== key);
	}

	const moves = rowMotion();
</script>

{#snippet claim(field: string | undefined)}
	<SettingsList>
		<SettingRow
			label="Group claim"
			for={field}
			hint="Attribute or ID token claim that carries the groups. A dotted path reaches nested claims."
			wide
		>
			<Input
				id={field}
				bind:value={groupClaim}
				placeholder="groups"
				mono
				autocomplete="off"
				spellcheck={false}
				disabled={readonly}
				error={claimMissing}
			/>
		</SettingRow>
	</SettingsList>
{/snippet}

{#snippet rules(list: RuleRow[])}
	<ul class="rules" aria-label="Group rules" {@attach moves.reflow} {@attach resize()}>
		{#each list as row (row.key)}
			<li
				in:moves.arrive
				out:moves.depart
				class="rule"
				class:rule--org={fixedOrganizationId === null}
			>
				<Input
					bind:value={row.value}
					placeholder="Group name"
					aria-label="Group name"
					autocomplete="off"
					spellcheck={false}
					disabled={readonly}
				/>
				<Select bind:value={row.role} aria-label="Role" disabled={readonly}>
					{#each ROLE_OPTIONS as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</Select>
				{#if fixedOrganizationId === null}
					<Select bind:value={row.organizationId} aria-label="Organization" disabled={readonly}>
						<option value="" disabled>Choose an organization</option>
						{#each organizations as org (org.id)}
							<option value={org.id}>{org.name}</option>
						{/each}
					</Select>
				{/if}
				{#if !readonly}
					<Button
						variant="ghost"
						size="sm"
						icon={Trash2}
						label="Remove rule for {row.value || 'this group'}"
						onclick={() => removeRow(row.key)}
					/>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Card
	title="Group rules"
	description="Map groups from {providerName} to a role. Matching is exact and case sensitive, and the highest role wins."
>
	{#snippet actions()}
		{#if !readonly && (loading || rows.length)}
			<Button size="sm" shape="capsule" icon={Plus} disabled={loading} onclick={addRow}>
				Add rule
			</Button>
		{/if}
	{/snippet}

	{#if loading}
		<Skeleton>{@render claim(undefined)}{@render rules(SAMPLE)}</Skeleton>
	{:else if loadError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load group rules"
			onretry={() => load(baseUrl)}
		/>
	{:else}
		{@render claim(`${uid}-claim`)}

		{#if rows.length}
			<Reveal>
				{@render rules(rows)}
			</Reveal>
		{:else}
			<Reveal>
				<EmptyState
					size="sm"
					title="No rules yet"
					description="Everyone who signs in gets the connection's default role. After the first rule, people who match none are refused."
				>
					{#snippet icon()}<Icon icon={Users} />{/snippet}
					{#if !readonly}
						<Button size="sm" icon={Plus} onclick={addRow}>Add rule</Button>
					{/if}
				</EmptyState>
			</Reveal>
		{/if}

		{#if hasRules}
			<Reveal>
				<div class="notice">
					<Alert tone="info">
						People who match no rule are refused with <code>sso_not_mapped</code>. Roles are
						re-evaluated at every sign-in, and owners are never changed by rules.
					</Alert>
				</div>
			</Reveal>
		{/if}
		{#if duplicate}
			<Reveal>
				<div class="notice">
					<Alert tone="error">“{duplicate}” appears twice for the same organization.</Alert>
				</div>
			</Reveal>
		{/if}
		{#if needsOrganization}
			<Reveal>
				<div class="notice">
					<Alert tone="error">Choose an organization for every rule.</Alert>
				</div>
			</Reveal>
		{/if}
		{#if saveError}
			<Reveal>
				<div class="notice">
					<Alert tone="error">{saveError}</Alert>
				</div>
			</Reveal>
		{/if}

		{#if !readonly}
			<div class="save">
				<FormActions>
					<Button variant="ghost" disabled={!dirty || saving} onclick={discard}>Discard</Button>
					<Button variant="primary" loading={saving} disabled={!dirty || invalid} onclick={save}>
						Save rules
					</Button>
				</FormActions>
			</div>
		{/if}
	{/if}
</Card>

{#if !loadError}
	<Card
		title="Try a sign-in"
		description="Paste the groups a person has, one per line, and see what the saved rules do."
	>
		<SettingsList>
			<SettingRow label="Groups" for="{uid}-sample" wide>
				<Textarea
					id="{uid}-sample"
					bind:value={sample}
					rows={3}
					mono
					placeholder={'platform-admins\neng'}
					spellcheck={false}
				/>
			</SettingRow>
		</SettingsList>
		<div class="save">
			<FormActions>
				<Button loading={previewing} disabled={loading || dirty || previewing} onclick={runPreview}>
					Run preview
				</Button>
			</FormActions>
		</div>
		{#if dirty && !loading}
			<Reveal>
				<p class="quiet">Save your changes first. The preview uses the saved rules.</p>
			</Reveal>
		{/if}
		{#if previewError}
			<Reveal>
				<div class="notice">
					<Alert tone="error">{previewError}</Alert>
				</div>
			</Reveal>
		{:else if previewLine}
			<Reveal>
				<div class="notice">
					<Alert tone={previewLine.tone} title={previewLine.title}>
						{#if previewLine.detail}{previewLine.detail}{/if}
					</Alert>
				</div>
			</Reveal>
		{/if}
	</Card>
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
	.rule--org {
		grid-template-columns: minmax(0, 1fr) 8rem minmax(0, 1fr) auto;
	}
	.quiet {
		margin-top: var(--space-4);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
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
