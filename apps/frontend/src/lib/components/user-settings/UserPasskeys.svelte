<script lang="ts">
	import { tick } from 'svelte';
	import { Fingerprint, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Card,
		Dialog,
		EmptyState,
		Field,
		Input,
		Skeleton,
		List,
		ListRow,
		SecretInput,
		ToneTile,
		RelativeTime,
		Icon
	} from '@orchardlabs/ui';
	import { ModalIntro } from '$lib/components/ui';
	import RenameModal from '$lib/components/RenameModal.svelte';

	interface PasskeyRecord {
		id: string;
		friendlyName?: string | null;
		createdAt: string;
		lastUsedAt?: string | null;
		deviceType?: string | null;
		backedUp?: boolean;
		transports?: string[];
	}

	let {
		passkeys,
		passkeysLoading,
		passkeyListError,
		onRetry,
		passkeyEnvWarning,
		registerLoading,
		showAddPasskey = $bindable(false),
		newPasskeyName = $bindable(''),
		currentPassword = $bindable(''),
		needsCurrent = false,
		stale = false,
		onSignInAgain,
		editingPasskeyId = $bindable<string | null>(null),
		renameValue = $bindable(''),
		renaming,
		deletingPasskeyId,
		onRegister,
		onStartRenaming,
		onCancelRenaming,
		onSavePasskeyName,
		onConfirmDelete
	}: {
		passkeys: PasskeyRecord[];
		passkeysLoading: boolean;
		passkeyListError: string | null;
		onRetry?: () => void;
		passkeyEnvWarning: string | null;
		registerLoading: boolean;
		showAddPasskey: boolean;
		newPasskeyName: string;
		currentPassword?: string;
		needsCurrent?: boolean;
		stale?: boolean;
		onSignInAgain?: () => void;
		editingPasskeyId: string | null;
		renameValue: string;
		renaming: boolean;
		deletingPasskeyId: string | null;
		onRegister: () => void;
		onStartRenaming: (passkey: PasskeyRecord) => void;
		onCancelRenaming: () => void;
		onSavePasskeyName: () => void;
		onConfirmDelete: (passkey: PasskeyRecord) => void;
		formatTimestamp: (value?: string | null) => string;
		index?: number;
	} = $props();

	const uid = $props.id();

	const empty = $derived(!passkeysLoading && !passkeyListError && passkeys.length === 0);

	const SAMPLE: PasskeyRecord[] = ['MacBook Pro', 'iPhone'].map((name) => ({
		id: name,
		friendlyName: name,
		createdAt: '2026-01-01T00:00:00Z',
		lastUsedAt: '2026-01-01T00:00:00Z'
	}));

	const editing = $derived(passkeys.find((p) => p.id === editingPasskeyId) ?? null);

	function focusOnOpen(el: HTMLInputElement) {
		void tick().then(() => el.focus());
	}

	function cancelAdd() {
		showAddPasskey = false;
		newPasskeyName = '';
		currentPassword = '';
	}
</script>

{#snippet passkeyList(list: PasskeyRecord[])}
	<List inset={false} label="Passkeys">
		{#each list as passkey (passkey.id)}
			<ListRow flush presence title={passkey.friendlyName || 'Passkey'}>
				{#snippet leading()}<ToneTile size={32}><Icon icon={Fingerprint} /></ToneTile>{/snippet}
				{#snippet subtitle()}
					<span>
						{#if passkey.lastUsedAt}Used <RelativeTime date={passkey.lastUsedAt} />{:else}Never used{/if}
						· Added <RelativeTime date={passkey.createdAt} />
					</span>
				{/snippet}
				{#snippet actions()}
					<Button
						size="sm"
						variant="ghost"
						icon={Pencil}
						label={`Rename ${passkey.friendlyName || 'passkey'}`}
						onclick={() => onStartRenaming(passkey)}
					/>
					<Button
						size="sm"
						variant="ghost"
						icon={Trash2}
						label={`Remove ${passkey.friendlyName || 'passkey'}`}
						loading={deletingPasskeyId === passkey.id}
						onclick={() => onConfirmDelete(passkey)}
					/>
				{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

<Card title="Passkeys" description="Sign in with Touch ID, Face ID or Windows Hello.">
	{#snippet actions()}
		{#if !empty}
			<Button size="sm" icon={Plus} onclick={() => (showAddPasskey = true)}>Add passkey</Button>
		{/if}
	{/snippet}
	<div class="body">
		{#if passkeyEnvWarning}
			<Alert tone="warning">{passkeyEnvWarning}</Alert>
		{/if}
		{#if passkeyListError && passkeys.length > 0}
			<Alert tone="error">{passkeyListError}</Alert>
		{/if}
		{#if passkeys.length > 0}
			{@render passkeyList(passkeys)}
		{:else if passkeysLoading}
			<Skeleton>{@render passkeyList(SAMPLE)}</Skeleton>
		{:else if passkeyListError}
			<EmptyState
				size="sm"
				kind="error"
				title="Couldn't load passkeys"
				description={passkeyListError}
				onretry={onRetry}
			/>
		{:else}
			<EmptyState
				size="sm"
				title="No passkeys yet"
				description="Add one to skip email codes when you sign in."
			>
				{#snippet icon()}<Icon icon={Fingerprint} />{/snippet}
				<Button size="sm" icon={Plus} onclick={() => (showAddPasskey = true)}>Add passkey</Button>
			</EmptyState>
		{/if}
	</div>
</Card>

<Dialog
	bind:open={showAddPasskey}
	size="sm"
	closable={false}
	dismissable={!registerLoading}
	onclose={() => (newPasskeyName = '')}
	labelledby="{uid}-title"
>
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			onRegister();
		}}
	>
		<ModalIntro
			id="{uid}-title"
			icon={Fingerprint}
			tone="accent"
			title="Add a passkey"
			description="Your browser asks for Touch ID, Face ID or a security key."
		/>
		<Field label="Name" for="{uid}-name" hint="Optional">
			<Input
				id="{uid}-name"
				bind:value={newPasskeyName}
				placeholder="MacBook"
				autocomplete="off"
				{@attach focusOnOpen}
			/>
		</Field>
		{#if needsCurrent}
			<Field label="Current password" for="{uid}-current">
				<SecretInput
					id="{uid}-current"
					bind:value={currentPassword}
					autocomplete="current-password"
				/>
			</Field>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" shape="capsule" disabled={registerLoading} onclick={cancelAdd}
			>Cancel</Button
		>
		{#if stale && onSignInAgain}
			<Button variant="primary" shape="capsule" onclick={onSignInAgain}>Sign in again</Button>
		{:else}
			<Button variant="primary" shape="capsule" loading={registerLoading} onclick={onRegister}
				>Continue</Button
			>
		{/if}
	{/snippet}
</Dialog>

<RenameModal
	bind:open={() => editingPasskeyId !== null, (open) => !open && onCancelRenaming()}
	title="Rename passkey"
	value={editing?.friendlyName || ''}
	placeholder="MacBook"
	saving={renaming}
	onSave={(name) => {
		renameValue = name;
		onSavePasskeyName();
	}}
/>

<style>
	.body,
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
