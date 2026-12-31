<script lang="ts">
	import { Crown, FolderInput, Trash2 } from '@lucide/svelte';
	import { Button, Card, ActionRow } from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';
	import RegistryCredentials from './RegistryCredentials.svelte';

	let {
		projectId,
		canEdit = false,
		canDelete = false,
		canTransferOwnership = false,
		canMoveToOrg = false,
		transferPending = false,
		deleting = false,
		onDelete,
		onTransferOwnership,
		onMoveToOrg
	}: {
		projectId: string;
		canEdit?: boolean;
		canDelete?: boolean;
		canTransferOwnership?: boolean;
		canMoveToOrg?: boolean;
		transferPending?: boolean;
		deleting?: boolean;
		onDelete?: () => void;
		onTransferOwnership?: () => void;
		onMoveToOrg?: () => void;
	} = $props();
</script>

<Stack>
	<RegistryCredentials {projectId} {canEdit} />

	{#if canTransferOwnership || canMoveToOrg || canDelete}
		<Card title="Danger zone" tone="danger">
			<Stack gap="sm">
				{#if canTransferOwnership}
					<ActionRow
						label="Transfer ownership"
						hint={transferPending ? 'Waiting on the new owner to accept.' : null}
					>
						<Button
							variant="danger"
							size="sm"
							icon={Crown}
							disabled={transferPending}
							onclick={onTransferOwnership}
						>
							Transfer
						</Button>
					</ActionRow>
				{/if}

				{#if canMoveToOrg}
					<ActionRow label="Move to another organization">
						<Button variant="danger" size="sm" icon={FolderInput} onclick={onMoveToOrg}>Move</Button
						>
					</ActionRow>
				{/if}

				{#if canDelete}
					<ActionRow label="Delete project">
						<Button variant="danger" size="sm" icon={Trash2} loading={deleting} onclick={onDelete}>
							Delete
						</Button>
					</ActionRow>
				{/if}
			</Stack>
		</Card>
	{/if}
</Stack>
