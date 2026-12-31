<script lang="ts">
	import { LogOut, Monitor, Smartphone } from '@lucide/svelte';
	import {
		Alert,
		Badge,
		Button,
		Card,
		EmptyState,
		List,
		ListRow,
		ToneTile,
		RelativeTime,
		Icon
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	interface SessionRecord {
		id: string;
		ipAddress?: string | null;
		deviceName?: string | null;
		location?: string | null;
		authMethod?: string | null;
		lastActiveAt: string;
		createdAt: string;
		isCurrent: boolean;
	}

	let {
		sessions,
		sessionsLoading,
		sessionsError,
		onRetry,
		revokingSessionId,
		onConfirmRevokeSession,
		onShowRevokeAll
	}: {
		sessions: SessionRecord[];
		sessionsLoading: boolean;
		sessionsError: string | null;
		onRetry?: () => void;
		revokingSessionId: string | null;
		onConfirmRevokeSession: (session: SessionRecord) => void;
		onShowRevokeAll: () => void;
		index?: number;
	} = $props();

	const ordered = $derived([...sessions].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent)));

	const SAMPLE_SESSIONS: SessionRecord[] = [
		{
			id: 's1',
			deviceName: 'MacBook Pro',
			ipAddress: '192.0.2.10',
			location: 'San Francisco',
			authMethod: null,
			lastActiveAt: '2024-01-01T00:00:00Z',
			createdAt: '2024-01-01T00:00:00Z',
			isCurrent: true
		},
		{
			id: 's2',
			deviceName: 'iPhone',
			ipAddress: '192.0.2.11',
			location: 'San Francisco',
			authMethod: null,
			lastActiveAt: '2024-01-01T00:00:00Z',
			createdAt: '2024-01-01T00:00:00Z',
			isCurrent: false
		}
	];

	function isMobile(deviceName?: string | null): boolean {
		if (!deviceName) return false;
		const lower = deviceName.toLowerCase();
		return (
			lower.includes('iphone') ||
			lower.includes('android') ||
			lower.includes('mobile') ||
			lower.includes('ipad')
		);
	}
</script>

<Card title="Devices">
	{#snippet actions()}
		{#if sessions.length > 1}
			<Button size="sm" icon={LogOut} onclick={onShowRevokeAll}>Sign out others</Button>
		{/if}
	{/snippet}
	<div class="body">
		{#if sessionsError && sessions.length > 0}
			<Alert tone="error">{sessionsError}</Alert>
		{/if}
		<DataPane
			data={sessionsLoading && sessions.length === 0 ? null : ordered}
			sample={SAMPLE_SESSIONS}
			empty={!sessionsLoading && !sessionsError && sessions.length === 0}
			error={sessions.length === 0 ? (sessionsError ?? undefined) : undefined}
			label="Loading signed-in devices"
		>
			{#snippet children(rows: SessionRecord[])}
				<List inset={false} label="Signed-in devices">
					{#each rows as session (session.id)}
						<ListRow flush presence title={session.deviceName || 'Unknown device'}>
							{#snippet leading()}
								<ToneTile size={32}>
									{#if isMobile(session.deviceName)}<Icon icon={Smartphone} />{:else}<Icon
											icon={Monitor}
										/>{/if}
								</ToneTile>
							{/snippet}
							{#snippet titleSuffix()}
								{#if session.isCurrent}<Badge>This device</Badge>{/if}
							{/snippet}
							{#snippet subtitle()}
								{@const where = [session.location, session.ipAddress].filter(Boolean).join(' · ')}
								<span>
									{where ? `${where} · ` : ''}{#if session.isCurrent}Active now{:else}Active
										<RelativeTime date={session.lastActiveAt} />{/if}
								</span>
							{/snippet}
							{#snippet actions()}
								{#if !session.isCurrent}
									<Button
										size="sm"
										variant="ghost"
										icon={LogOut}
										label={`Sign out ${session.deviceName || 'this device'}`}
										loading={revokingSessionId === session.id}
										onclick={() => onConfirmRevokeSession(session)}
									/>
								{/if}
							{/snippet}
						</ListRow>
					{/each}
				</List>
			{/snippet}
			{#snippet emptyMessage()}
				<EmptyState size="sm" title="No signed-in devices">
					{#snippet icon()}<Monitor />{/snippet}
				</EmptyState>
			{/snippet}
			{#snippet errorMessage()}
				<EmptyState
					size="sm"
					kind="error"
					title="Couldn't load signed-in devices"
					description={sessionsError ?? undefined}
					onretry={onRetry}
				/>
			{/snippet}
		</DataPane>
	</div>
</Card>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
