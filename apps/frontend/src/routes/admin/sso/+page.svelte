<script lang="ts">
	import { onMount } from 'svelte';
	import { Building2, KeyRound, MoreHorizontal, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import {
		Alert,
		Badge,
		Button,
		Card,
		EmptyState,
		Menu,
		MenuItem,
		Select,
		Skeleton,
		Spinner,
		StatusBadge,
		statusMeta,
		Switch,
		ToggleRow,
		List,
		ListRow,
		SearchField,
		SettingRow,
		SettingsList,
		Swap,
		ToneTile,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import GroupRulesEditor from '$lib/components/org-settings/GroupRulesEditor.svelte';
	import InstanceIdentityPolicy from '$lib/components/org-settings/InstanceIdentityPolicy.svelte';
	import SsoProviderModal from '$lib/components/org-settings/SsoProviderModal.svelte';
	import ProjectRulesEditor from '$lib/components/org-settings/ProjectRulesEditor.svelte';
	import OrgScimTab from '$lib/components/org-settings/OrgScimTab.svelte';
	import { ProviderIcon } from '$lib/components/login';
	import { draftToPayload } from '$lib/components/org-settings/sso-types';
	import { removeProviderIcon, uploadProviderIcon } from '$lib/components/org-settings/sso-icon';
	import type {
		ProviderDraft,
		SsoProvider,
		SsoProviderPreset
	} from '$lib/components/org-settings/sso-types';
	import { apiFetch, toasts } from '$lib/stores';

	interface OrgSsoStatus {
		organizationId: string;
		name: string;
		slug: string;
		platformEnabled: boolean;
		enabled: boolean;
		enforced: boolean;
		domainCount: number;
		providerCount: number;
		loginUrl: string;
	}

	interface EnvProvider {
		name: string;
		preset: string;
		label: string;
	}

	interface Enforcement {
		enabled: boolean;
		dbValue: boolean;
		envOverride: boolean | null;
		providersAvailable: boolean;
	}

	const SAMPLE_PROVIDERS = ['Okta', 'Google', 'GitHub'].map((name) => ({
		id: `sample-${name}`,
		name,
		preset: 'generic',
		protocol: 'oidc',
		iconUrl: null,
		allowedDomains: ['example.com'],
		usable: true,
		enabled: true
	})) as unknown as SsoProvider[];
	const SAMPLE_ENFORCEMENT: Enforcement = {
		enabled: false,
		dbValue: false,
		envOverride: null,
		providersAvailable: true
	};

	let loaded = $state(false);
	let providers = $state<SsoProvider[]>([]);
	let presets = $state<SsoProviderPreset[]>([]);
	let organizations = $state<OrgSsoStatus[]>([]);
	let envProvider = $state<EnvProvider | null>(null);
	let enforcement = $state<Enforcement | null>(null);
	let togglingEnforcement = $state(false);
	let loadError = $state<string | null>(null);

	let showModal = $state(false);
	let editing = $state<SsoProvider | null>(null);
	let saving = $state(false);
	let modalError = $state<string | null>(null);
	let testing = $state<string | null>(null);
	let testResult = $state<{ id: string; success: boolean; error?: string } | null>(null);
	let toDelete = $state<SsoProvider | null>(null);
	let showDelete = $state(false);
	let togglingOrg = $state<string | null>(null);
	let orgFilter = $state('');
	let filterBox = $state<HTMLElement>();
	let rulesProviderId = $state('');

	const filteredOrgs = $derived.by(() => {
		const q = orgFilter.trim().toLowerCase();
		if (!q) return organizations;
		return organizations.filter(
			(o) => o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q)
		);
	});

	const mappable = $derived(
		providers.filter((p) => p.protocol === 'oidc' || p.protocol === 'saml')
	);
	const rulesProvider = $derived(
		mappable.find((p) => p.id === rulesProviderId) ?? mappable[0] ?? null
	);
	const orgChoices = $derived(organizations.map((o) => ({ id: o.organizationId, name: o.name })));
	type ScimToken = {
		id: string;
		name: string;
		lastUsedAt: string | null;
		expiresAt: string | null;
		createdAt: string;
	};
	let scimLoading = $state(true);
	let scimBaseUrl = $state('');
	let scimTokens = $state<ScimToken[]>([]);
	let scimNewName = $state('');
	let scimCreating = $state(false);
	let scimRevokingId = $state<string | null>(null);
	let scimCreatedToken = $state<{ name: string; token: string } | null>(null);

	async function loadScim() {
		scimLoading = true;
		try {
			const res = await apiFetch('/apiv1/admin/scim/tokens');
			if (res.ok) {
				const data = await res.json();
				scimBaseUrl = data.baseUrl;
				scimTokens = data.tokens;
			}
		} finally {
			scimLoading = false;
		}
	}

	async function createScimToken() {
		const name = scimNewName.trim();
		if (!name) return;
		scimCreating = true;
		try {
			const res = await apiFetch('/apiv1/admin/scim/tokens', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.message || "Couldn't create the token");
			scimCreatedToken = { name: data.name, token: data.token };
			await loadScim();
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't create the token",
				color: 'error'
			});
		} finally {
			scimCreating = false;
		}
	}

	async function revokeScimToken(id: string) {
		scimRevokingId = id;
		try {
			const res = await apiFetch(`/apiv1/admin/scim/tokens/${id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error("Couldn't revoke the token");
			scimTokens = scimTokens.filter((t) => t.id !== id);
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't revoke the token",
				color: 'error'
			});
		} finally {
			scimRevokingId = null;
		}
	}

	onMount(loadScim);

	let instanceProjects = $state<Array<{ id: string; name: string; group: string }>>([]);
	let projectsFor = '';
	$effect(() => {
		const orgs = orgChoices.slice(0, 100);
		const key = orgs.map((o) => o.id).join(',');
		if (!key || key === projectsFor) return;
		projectsFor = key;
		void Promise.all(
			orgs.map(async (org) => {
				const res = await apiFetch(`/apiv1/projects?orgId=${org.id}`).catch(() => null);
				if (!res?.ok) return [];
				const list = (await res.json()) as Array<{ id: string; name: string }>;
				return list.map((p) => ({ id: p.id, name: p.name, group: org.name }));
			})
		).then((lists) => {
			instanceProjects = lists.flat();
		});
	});

	onMount(load);

	async function load() {
		loadError = null;
		try {
			const res = await apiFetch('/apiv1/admin/sso');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			const data = await res.json();
			providers = data.providers ?? [];
			presets = data.presets ?? [];
			organizations = data.organizations ?? [];
			envProvider = data.envProvider ?? null;
			enforcement = data.enforcement ?? null;
		} catch (e) {
			loadError = e instanceof Error ? e.message : 'Request failed';
		} finally {
			loaded = true;
		}
	}

	function retryLoad() {
		loaded = false;
		void load();
	}

	function clearFilter() {
		orgFilter = '';
		filterBox?.querySelector('input')?.focus();
	}

	function providerUrl(id: string) {
		return `/apiv1/admin/sso/providers/${id}`;
	}

	function replaceProvider(updated: SsoProvider) {
		providers = providers.map((p) => (p.id === updated.id ? updated : p));
		if (editing?.id === updated.id) editing = updated;
	}

	async function sendIcon(id: string, file: File) {
		try {
			const updated = await uploadProviderIcon(providerUrl(id), file);
			replaceProvider(updated);
			return updated.iconUrl;
		} catch (e) {
			toasts.add({
				title: "Couldn't upload the icon",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
			return null;
		}
	}

	async function uploadIcon(file: File) {
		return editing ? sendIcon(editing.id, file) : null;
	}

	async function removeIcon() {
		if (!editing) return;
		try {
			replaceProvider(await removeProviderIcon(providerUrl(editing.id)));
		} catch (e) {
			toasts.add({
				title: "Couldn't remove the icon",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
			throw e;
		}
	}

	async function saveProvider(draft: ProviderDraft) {
		saving = true;
		modalError = null;
		const pendingIcon = draft.pendingIcon ?? null;
		try {
			const res = await apiFetch(
				editing ? `/apiv1/admin/sso/providers/${editing.id}` : '/apiv1/admin/sso/providers',
				{
					method: editing ? 'PATCH' : 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(draftToPayload(draft))
				}
			);
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.message || "Couldn't save the provider");
			if (pendingIcon) await sendIcon((data as SsoProvider).id, pendingIcon);
			showModal = false;
			editing = null;
			toasts.add({ title: 'Provider saved', color: 'success' });
			await load();
		} catch (e) {
			modalError = e instanceof Error ? e.message : "Couldn't save the provider";
		} finally {
			saving = false;
		}
	}

	async function deleteProvider() {
		if (!toDelete) return;
		try {
			const res = await apiFetch(`/apiv1/admin/sso/providers/${toDelete.id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error("Couldn't remove the provider");
			toasts.add({ title: 'Provider removed', color: 'success' });
			await load();
		} catch (e) {
			toasts.add({
				title: "Couldn't remove the provider",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			toDelete = null;
		}
	}

	async function testProvider(provider: SsoProvider) {
		testing = provider.id;
		testResult = null;
		try {
			const res = await apiFetch(`/apiv1/admin/sso/providers/${provider.id}/test`, {
				method: 'POST'
			});
			const data = await res.json().catch(() => ({}));
			testResult = { id: provider.id, success: Boolean(data?.success), error: data?.error };
		} catch {
			testResult = { id: provider.id, success: false, error: "Couldn't reach the provider" };
		} finally {
			testing = null;
		}
	}

	async function toggleOrg(org: OrgSsoStatus) {
		togglingOrg = org.organizationId;
		try {
			const res = await apiFetch(`/apiv1/admin/sso/organizations/${org.organizationId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ platformEnabled: !org.platformEnabled })
			});
			if (!res.ok) throw new Error("Couldn't change this organization");
			await load();
		} catch (e) {
			organizations = organizations.map((item) => ({ ...item }));
			toasts.add({
				title: "Couldn't change this organization",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			togglingOrg = null;
		}
	}

	async function toggleEnforcement() {
		if (!enforcement || enforcement.envOverride !== null) return;
		const previous = enforcement;
		const next = !previous.dbValue;
		togglingEnforcement = true;
		try {
			const res = await apiFetch('/apiv1/admin/sso/enforcement', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: next })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.message || "Couldn't change the sign-in policy");
			enforcement = data;
			toasts.add({
				title: next ? 'Single sign-on required' : 'Single sign-on optional',
				color: 'success'
			});
		} catch (e) {
			enforcement = { ...previous };
			toasts.add({
				title: "Couldn't change the sign-in policy",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			togglingEnforcement = false;
		}
	}

	function statusOf(provider: SsoProvider) {
		if (!provider.usable) return statusMeta('warning', 'Incomplete');
		if (!provider.enabled) return statusMeta('neutral', 'Off');
		return statusMeta('success', 'Live');
	}

	function providerDetail(provider: SsoProvider) {
		const protocol = provider.protocol.toUpperCase();
		return provider.allowedDomains.length
			? `${protocol} · ${provider.allowedDomains.join(', ')}`
			: protocol;
	}

	function orgDetail(org: OrgSsoStatus) {
		const parts = [
			`/${org.slug}`,
			`${org.providerCount} ${org.providerCount === 1 ? 'connection' : 'connections'}`
		];
		if (org.domainCount) {
			parts.push(`${org.domainCount} ${org.domainCount === 1 ? 'domain' : 'domains'}`);
		}
		return parts.join(' · ');
	}

	function orgStatus(org: OrgSsoStatus) {
		if (org.enforced) return statusMeta('info', 'Enforced');
		if (org.enabled) return statusMeta('success', 'On');
		return statusMeta('neutral', 'Off');
	}

	function addProvider() {
		editing = null;
		modalError = null;
		showModal = true;
	}

	function editProvider(provider: SsoProvider) {
		editing = provider;
		modalError = null;
		showModal = true;
	}

	function askDelete(provider: SsoProvider) {
		toDelete = provider;
		showDelete = true;
	}
</script>

{#snippet providerList(list: SsoProvider[])}
	<List inset={false} label="Identity providers">
		{#if envProvider}
			<ListRow flush title={envProvider.name} subtitle="Configured through environment variables">
				{#snippet leading()}
					<ToneTile size={32}>
						<ProviderIcon preset={envProvider?.preset ?? 'generic'} size={16} />
					</ToneTile>
				{/snippet}
				{#snippet trailing()}
					<Badge>Read only</Badge>
				{/snippet}
			</ListRow>
		{/if}
		{#each list as provider (provider.id)}
			{@const result = testResult?.id === provider.id ? testResult : null}
			{#snippet detail()}
				{#if testing === provider.id}
					<Spinner size={12} />Testing
				{:else if result}
					<span
						class="line"
						class:ok={result.success}
						class:bad={!result.success}
						{@attach tip(() => (result.success ? undefined : `Test failed: ${result.error}`))}
					>
						{result.success ? 'Reached the provider' : `Test failed: ${result.error}`}
					</span>
				{:else}
					<span class="line" {@attach tip(() => providerDetail(provider))}>
						{providerDetail(provider)}
					</span>
				{/if}
			{/snippet}
			{#snippet controls()}
				<span class="icons">
					<Button
						variant="ghost"
						size="sm"
						icon={Pencil}
						label="Edit {provider.name}"
						onclick={() => editProvider(provider)}
					/>
					<Menu>
						{#snippet trigger(attrs)}
							<Button
								{...attrs}
								variant="ghost"
								size="sm"
								icon={MoreHorizontal}
								label="More for {provider.name}"
							/>
						{/snippet}
						<MenuItem disabled={testing !== null} onclick={() => testProvider(provider)}>
							Test connection
						</MenuItem>
						<MenuItem danger icon={Trash2} onclick={() => askDelete(provider)}>Remove</MenuItem>
					</Menu>
				</span>
			{/snippet}
			<ListRow presence flush pinned title={provider.name} subtitle={detail} actions={controls}>
				{#snippet leading()}
					<ToneTile size={32}>
						<ProviderIcon preset={provider.preset} iconUrl={provider.iconUrl} size={16} />
					</ToneTile>
				{/snippet}
				{#snippet titleSuffix()}
					<StatusBadge meta={statusOf(provider)} variant="plain" />
				{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

{#snippet policy(enforcement: Enforcement)}
	<SettingsList>
		{#if enforcement.envOverride !== null}
			<SettingRow label="Require single sign-on for everyone">
				{#snippet hint()}
					Pinned {enforcement.envOverride ? 'on' : 'off'} by the
					<code>SSO_ENFORCED</code> environment variable.
				{/snippet}
				<Badge>env override</Badge>
			</SettingRow>
		{:else}
			<ToggleRow
				checked={enforcement.dbValue}
				disabled={togglingEnforcement || (!enforcement.dbValue && !enforcement.providersAvailable)}
				label="Require single sign-on for everyone"
				hint={enforcement.providersAvailable
					? "Stops email codes, passkeys and the superadmin password for everyone but superadmins, and signs out sessions that didn't come through a provider."
					: 'Add and enable a working provider first, or nobody but a superadmin could sign in.'}
				onchange={toggleEnforcement}
			/>
		{/if}
	</SettingsList>
{/snippet}

<Swap key={loaded && loadError && !organizations.length ? 'error' : 'ready'}>
	{#if loaded && loadError && !organizations.length}
		<EmptyState
			kind="error"
			title="Couldn't load sign-in settings"
			description={loadError}
			onretry={retryLoad}
		/>
	{:else}
		<Stack>
			{#if loadError}
				<Alert tone="error" title="Couldn't load sign-in settings">{loadError}</Alert>
			{/if}

			<Card
				title="Platform sign-in"
				description="Identity providers on this instance's sign-in page."
			>
				{#snippet actions()}
					{#if !loaded || providers.length || envProvider}
						<Button size="sm" shape="capsule" icon={Plus} disabled={!loaded} onclick={addProvider}
							>Add provider</Button
						>
					{/if}
				{/snippet}
				{#if !loaded}
					<span class="sr-only" role="status">Loading sign-in settings</span>
					<Skeleton>{@render providerList(SAMPLE_PROVIDERS)}</Skeleton>
				{:else if providers.length || envProvider}
					{@render providerList(providers)}
				{:else}
					<EmptyState
						size="sm"
						title="No sign-in providers yet"
						description="Add Google, GitHub, Microsoft, or any OIDC or SAML provider to the sign-in page."
					>
						{#snippet icon()}<Icon icon={KeyRound} />{/snippet}
						<Button size="sm" icon={Plus} onclick={addProvider}>Add provider</Button>
					</EmptyState>
				{/if}
			</Card>

			{#if enforcement || !loaded}
				<Card
					title="Sign-in policy"
					description="Superadmins can always sign in without a provider, so a broken one can't lock you out."
				>
					{#if enforcement}
						{@render policy(enforcement)}
					{:else}
						<Skeleton>{@render policy(SAMPLE_ENFORCEMENT)}</Skeleton>
					{/if}
				</Card>
			{/if}

			{#if rulesProvider}
				{#if mappable.length > 1}
					<Card
						title="Group rules"
						description="Map groups from a provider into organizations on this instance."
					>
						<SettingsList>
							<SettingRow label="Provider" for="sso-rules-provider">
								<Select
									id="sso-rules-provider"
									value={rulesProvider.id}
									onchange={(e: Event) =>
										(rulesProviderId = (e.currentTarget as HTMLSelectElement).value)}
								>
									{#each mappable as provider (provider.id)}
										<option value={provider.id}>{provider.name}</option>
									{/each}
								</Select>
							</SettingRow>
						</SettingsList>
					</Card>
				{/if}
				<GroupRulesEditor
					baseUrl={providerUrl(rulesProvider.id)}
					providerName={rulesProvider.name}
					organizations={orgChoices}
				/>
				<ProjectRulesEditor
					baseUrl={providerUrl(rulesProvider.id)}
					providerName={rulesProvider.name}
					projects={instanceProjects}
				/>
				<InstanceIdentityPolicy {providers} />
			{/if}

			{#if loaded}
				<OrgScimTab
					isOwner
					{scimLoading}
					{scimBaseUrl}
					{scimTokens}
					bind:scimNewName
					{scimCreating}
					{scimRevokingId}
					{scimCreatedToken}
					description="Create and turn off accounts from your company directory. Access to organizations and projects still comes from the group rules."
					onCreateToken={createScimToken}
					onRevokeToken={revokeScimToken}
					onDismissCreatedToken={() => (scimCreatedToken = null)}
				/>

				<Card
					title="Organization access"
					description="Single sign-on stays off for an organization until you allow it here. Turning it off keeps its setup, and its owner can't turn it back on."
				>
					{#snippet actions()}
						{#if organizations.length}
							<span class="filter" bind:this={filterBox}>
								<SearchField size="sm" bind:value={orgFilter} placeholder="Filter organizations" />
							</span>
						{/if}
					{/snippet}
					{#if filteredOrgs.length}
						<List inset={false} label="Organizations">
							{#each filteredOrgs as org (org.organizationId)}
								{@const status = orgStatus(org)}
								{@const switchId = `sso-allow-${org.organizationId}`}
								{#snippet controls()}
									<span class="org-controls">
										<span class="org-status"><StatusBadge meta={status} variant="plain" /></span>
										<label class="allow" for={switchId}>Allowed</label>
										<Switch
											id={switchId}
											checked={org.platformEnabled}
											disabled={togglingOrg === org.organizationId}
											onchange={() => toggleOrg(org)}
										/>
									</span>
								{/snippet}
								<ListRow
									flush
									pinned
									title={org.name}
									subtitle={orgDetail(org)}
									actions={controls}
								/>
							{/each}
						</List>
					{:else if organizations.length}
						<EmptyState
							kind="filtered"
							size="sm"
							title="No organizations match “{orgFilter.trim()}”"
							clearLabel="Clear search"
							onclear={clearFilter}
						/>
					{:else}
						<EmptyState size="sm" title="No organizations yet">
							{#snippet icon()}<Icon icon={Building2} />{/snippet}
							<Button size="sm" href="/admin/organizations">View organizations</Button>
						</EmptyState>
					{/if}
				</Card>
			{/if}
		</Stack>
	{/if}
</Swap>

<SsoProviderModal
	bind:open={showModal}
	{presets}
	{editing}
	{saving}
	error={modalError}
	onSave={saveProvider}
	onIconUpload={uploadIcon}
	onIconRemove={removeIcon}
	instance
	onClose={() => {
		editing = null;
		modalError = null;
	}}
/>

<ConfirmModal
	bind:open={showDelete}
	title="Remove this provider?"
	description="It leaves the sign-in page immediately. Accounts created through it keep working."
	confirmLabel="Remove provider"
	onconfirm={deleteProvider}
	oncancel={() => {
		toDelete = null;
	}}
/>

<style>
	.filter {
		display: block;
		width: 14rem;
	}
	.line {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
	}
	.ok {
		color: var(--status-success);
	}
	.bad {
		color: var(--status-error);
	}
	.icons {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}
	.org-controls {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
	}
	.org-status {
		display: block;
		width: 5rem;
	}
	.allow {
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		cursor: pointer;
	}
</style>
