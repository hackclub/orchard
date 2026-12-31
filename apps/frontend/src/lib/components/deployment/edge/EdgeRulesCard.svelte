<script lang="ts">
	import { Plus, ShieldCheck, X } from '@lucide/svelte';
	import {
		Badge,
		Button,
		Divider,
		EmptyState,
		Icon,
		Radio,
		StatusBadge,
		Tooltip,
		edgeRulesStatus,
		Widget,
		List,
		ListRow,
		SectionTitle
	} from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';
	import EdgeAddRuleModal from './EdgeAddRuleModal.svelte';
	import type { DeploymentEdge, EdgePresets } from './edge-api';
	import { rulesState } from './edge-health';
	import {
		accessRules,
		addRulePatch,
		countryName,
		levelOf,
		levelPatch,
		removeRulePatch,
		type AccessRule,
		type RulesLevel
	} from './rules-levels';

	let {
		edge,
		onSave
	}: {
		edge: DeploymentEdge;
		onSave: (patch: Partial<EdgePresets>) => Promise<boolean>;
	} = $props();

	let adding = $state(false);

	const status = $derived(edgeRulesStatus(rulesState(edge)));
	const level = $derived(levelOf(edge.presets));
	const rules = $derived(accessRules(edge.presets));

	const LEVEL_OPTIONS = [
		{ value: 'off', label: 'Off', description: 'Nothing extra' },
		{ value: 'standard', label: 'Standard', description: 'Bots challenged, 600 req/min per IP' },
		{ value: 'strict', label: 'Strict', description: 'Bots challenged, 120 req/min, OWASP' },
		{ value: 'attack', label: 'Under attack', description: 'Every visitor challenged' }
	];

	function pick(next: string) {
		if (next === level) return;
		void onSave(levelPatch(next as RulesLevel));
	}

	function add(rule: AccessRule) {
		void onSave(addRulePatch(edge.presets, rule));
	}

	function remove(rule: AccessRule) {
		void onSave(removeRulePatch(edge.presets, rule));
	}

	function title(rule: AccessRule) {
		return rule.kind === 'country' ? countryName(rule.value) : rule.value;
	}
</script>

{#snippet head()}
	<Tooltip text={edge.rulesError ?? ''}><StatusBadge meta={status} /></Tooltip>
{/snippet}

{#snippet custom()}<Badge>Custom</Badge>{/snippet}

{#snippet addRule()}
	<span class="add"
		><Button variant="ghost" size="sm" icon={Plus} onclick={() => (adding = true)}>Add rule</Button
		></span
	>
{/snippet}

<Widget title="Firewall" meta={edge.rulesError ? head : undefined}>
	<Stack gap="lg">
		<Stack gap="sm">
			<SectionTitle title="Protection" actions={level ? undefined : custom} />
			<Radio
				label="Protection level"
				variant="cards"
				columns={4}
				options={LEVEL_OPTIONS}
				bind:value={() => level ?? '', pick}
			/>
		</Stack>
		<Divider />
		<Stack gap="sm">
			<SectionTitle title="Access" actions={rules.length ? addRule : undefined} />
			{#if rules.length === 0}
				<EmptyState
					size="sm"
					title="No access rules"
					description="Allow or block visitors by country or IP address."
				>
					{#snippet icon()}<Icon icon={ShieldCheck} />{/snippet}
					<Button size="sm" icon={Plus} onclick={() => (adding = true)}>Add rule</Button>
				</EmptyState>
			{:else}
				<List inset={false} label="Access rules">
					{#each rules as rule (`${rule.kind}:${rule.value}`)}
						<ListRow flush pinned presence title={title(rule)}>
							{#snippet actions()}
								<span class="acts">
									{#if rule.kind === 'allow'}
										<Badge tone="success">Allow</Badge>
									{:else}
										<Badge tone="error">Block</Badge>
									{/if}
									<Button
										variant="ghost"
										size="sm"
										icon={X}
										label="Remove {title(rule)}"
										onclick={() => remove(rule)}
									/>
								</span>
							{/snippet}
						</ListRow>
					{/each}
				</List>
			{/if}
		</Stack>
	</Stack>
</Widget>

<EdgeAddRuleModal bind:open={adding} presets={edge.presets} onAdd={add} />

<style>
	.head {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.add {
		display: inline-flex;
		margin-right: calc(var(--space-2) * -1);
	}
	.acts {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		margin-right: calc(var(--space-2) * -1);
	}
</style>
