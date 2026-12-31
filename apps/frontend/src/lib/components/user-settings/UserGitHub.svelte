<script lang="ts">
	import { Building2, ExternalLink, GitBranch, Plus } from '@lucide/svelte';
	import {
		Button,
		Card,
		Dialog,
		EmptyState,
		Field,
		GitHostMark,
		Input,
		List,
		ListRow,
		Skeleton,
		ToneTile,
		Icon
	} from '@orchardlabs/ui';
	import { ModalIntro } from '$lib/components/ui';
	import { createGithubApp, installationSettingsUrl } from '$lib/queries/github';
	import { isSuperAdmin, toasts } from '$lib/stores';

	interface GitHubInstallation {
		id: string;
		installationId: string;
		accountLogin: string;
		accountType: string;
		repositorySelection: string;
	}

	const SAMPLE_INSTALLATIONS: GitHubInstallation[] = ['sample-org', 'another-org', 'username'].map(
		(accountLogin) => ({
			id: accountLogin,
			installationId: '',
			accountLogin,
			accountType: 'Organization',
			repositorySelection: 'all'
		})
	);

	let {
		loading,
		loadError = null,
		onRetry,
		githubLinked,
		githubUsername,
		githubInstallations,
		githubAppInstallUrl,
		githubTokenExpired = false,
		appConfigured = true,
		unlinking,
		onLink,
		onUnlink
	}: {
		loading: boolean;
		loadError?: string | null;
		onRetry?: () => void;
		githubLinked: boolean;
		githubUsername: string | null;
		githubInstallations: GitHubInstallation[];
		githubAppInstallUrl: string | null;
		githubTokenExpired?: boolean;
		appConfigured?: boolean;
		unlinking: boolean;
		onLink: () => void;
		onUnlink: () => void;
		index?: number;
	} = $props();

	const uid = $props.id();
	let showSetup = $state(false);
	let organization = $state('');
	let creating = $state(false);

	async function createApp() {
		creating = true;
		try {
			await createGithubApp(organization, '/user/settings');
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't create the GitHub App",
				color: 'error'
			});
			creating = false;
		}
	}

	const showAccess = $derived(
		githubLinked && !githubTokenExpired && (githubInstallations.length > 0 || !!githubAppInstallUrl)
	);
</script>

{#snippet account(username: string | null)}
	<List inset={false} label="GitHub account">
		<ListRow
			flush
			pinned
			title="@{username}"
			subtitle={githubTokenExpired
				? 'Session expired, reconnect to see your repositories'
				: undefined}
		>
			{#snippet leading()}
				<ToneTile size={32} tone={githubTokenExpired ? 'warning' : 'neutral'}>
					<GitHostMark host="github" />
				</ToneTile>
			{/snippet}
			{#snippet actions()}
				{#if githubTokenExpired}
					<Button size="sm" variant="primary" onclick={onLink}>Reconnect</Button>
				{/if}
				<Button size="sm" variant="ghost" loading={unlinking} onclick={onUnlink}>Disconnect</Button>
			{/snippet}
		</ListRow>
	</List>
{/snippet}

{#snippet installation(inst: (typeof githubInstallations)[number])}
	{@const isOrg = inst.accountType === 'Organization'}
	<ListRow
		presence
		flush
		title={inst.accountLogin}
		subtitle="{isOrg ? 'Organization' : 'Personal account'} · {inst.repositorySelection === 'all'
			? 'all repositories'
			: 'selected repositories'}"
	>
		{#snippet leading()}
			<ToneTile size={32}>
				{#if isOrg}<Icon icon={Building2} />{:else}<GitHostMark host="github" />{/if}
			</ToneTile>
		{/snippet}
		{#snippet actions()}
			<Button
				size="sm"
				variant="ghost"
				iconRight={ExternalLink}
				href={installationSettingsUrl(inst)}
				target="_blank"
				rel="noopener noreferrer">Manage</Button
			>
		{/snippet}
	</ListRow>
{/snippet}

<Card
	title="GitHub"
	description={!loading && !loadError && !githubLinked && !appConfigured && !$isSuperAdmin
		? 'An instance admin needs to set up GitHub first'
		: 'Deploy from your repositories'}
>
	{#snippet actions()}
		{#if !loading && !loadError && !githubLinked}
			{#if appConfigured}
				<Button size="sm" variant="primary" onclick={onLink}>Connect</Button>
			{:else if $isSuperAdmin}
				<Button size="sm" variant="primary" onclick={() => (showSetup = true)}>Set up</Button>
			{/if}
		{/if}
	{/snippet}
	{#if loading}
		<Skeleton>{@render account('username')}</Skeleton>
	{:else if loadError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load your GitHub account"
			description={loadError}
			onretry={onRetry}
		/>
	{:else if githubLinked}
		{@render account(githubUsername)}
	{/if}
</Card>

<Dialog bind:open={showSetup} size="md" closable={false} dismissable labelledby="{uid}-title">
	<form
		id="{uid}-form"
		class="setup-form"
		onsubmit={(e) => {
			e.preventDefault();
			createApp();
		}}
	>
		<ModalIntro
			id="{uid}-title"
			icon={GitBranch}
			tone="accent"
			title="Set up GitHub"
			description="This instance has no GitHub App yet. Create one in one click, then connect your account."
		/>
		<Field
			label="GitHub organization"
			for="{uid}-org"
			hint="Leave it blank to create the App on your personal account."
		>
			<Input id="{uid}-org" bind:value={organization} autocomplete="off" spellcheck="false" />
		</Field>
	</form>
	{#snippet footer()}
		<Button variant="ghost" shape="capsule" disabled={creating} onclick={() => (showSetup = false)}>
			Cancel
		</Button>
		<Button variant="primary" shape="capsule" type="submit" form="{uid}-form" loading={creating}>
			Create GitHub App
		</Button>
	{/snippet}
</Dialog>

{#if loading}
	<Card title="Repository access">
		<Skeleton>
			<List inset={false} label="GitHub accounts">
				{#each SAMPLE_INSTALLATIONS as inst (inst.id)}
					{@render installation(inst)}
				{/each}
			</List>
		</Skeleton>
	</Card>
{:else if !loadError && showAccess}
	<Card
		title="Repository access"
		description={githubInstallations.length === 0
			? 'Pick the accounts and organizations Orchard can deploy from'
			: undefined}
	>
		{#snippet actions()}
			{#if githubAppInstallUrl}
				<Button
					size="sm"
					icon={Plus}
					href={githubAppInstallUrl}
					target="_blank"
					rel="noopener noreferrer">Add account</Button
				>
			{/if}
		{/snippet}
		{#if githubInstallations.length > 0}
			<List inset={false} label="GitHub accounts">
				{#each githubInstallations as inst (inst.id)}
					{@render installation(inst)}
				{/each}
			</List>
		{/if}
	</Card>
{/if}

<style>
	.setup-form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
