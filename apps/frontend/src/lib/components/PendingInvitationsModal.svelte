<script lang="ts">
	import { rowMotion } from '$lib/utils/rows.svelte';
	import {
		pendingInvitations,
		showPendingInvitationsModal,
		showOnboarding,
		organizations,
		user,
		apiFetch,
		toasts,
		type PendingInvitation
	} from '$lib/stores';
	import { Building2, UserPlus, LogOut } from '@lucide/svelte';
	import { Dialog, Button, Badge, Swap, Icon } from '@orchardlabs/ui';

	let accepting = $state<string | null>(null);
	let declining = $state<string | null>(null);
	let showLogoutWarning = $state(false);

	const invitations = $derived($pendingInvitations);
	const isOpen = $derived($showPendingInvitationsModal);
	const closable = $derived(
		!showLogoutWarning && ($organizations.length > 0 || invitations.length === 0)
	);

	function getRoleTone(role: string): 'warning' | 'info' | 'neutral' {
		switch (role) {
			case 'owner':
				return 'warning';
			case 'admin':
				return 'info';
			default:
				return 'neutral';
		}
	}

	async function handleAccept(invitation: PendingInvitation) {
		if (accepting || declining) return;

		accepting = invitation.id;

		try {
			await pendingInvitations.accept(invitation.id, true);

			const orgsResponse = await apiFetch('/apiv1/organizations/user');
			if (orgsResponse.ok) {
				const orgs = await orgsResponse.json();
				organizations.set(orgs);
				organizations.initializeSelected();
			}

			toasts.add({
				title: 'Invitation accepted',
				description: `You joined ${invitation.organization.name}`,
				color: 'success'
			});

			showPendingInvitationsModal.hide();
			showOnboarding.show();
		} catch (e) {
			toasts.add({
				title: "Couldn't accept invitation",
				description: e instanceof Error ? e.message : "Couldn't accept invitation",
				color: 'error'
			});
		} finally {
			accepting = null;
		}
	}

	async function handleDecline(invitation: PendingInvitation) {
		if (accepting || declining) return;

		declining = invitation.id;

		try {
			await pendingInvitations.decline(invitation.id, true);

			const orgsResponse = await apiFetch('/apiv1/organizations/user');
			if (orgsResponse.ok) {
				const orgs = await orgsResponse.json();
				organizations.set(orgs);

				const remainingInvitations = invitations.filter((inv) => inv.token !== invitation.token);

				if (orgs.length === 0 && remainingInvitations.length === 0) {
					// User has no orgs and no more pending invitations
					showLogoutWarning = true;
					declining = null;
					return;
				}
			}

			toasts.add({
				title: 'Invitation declined',
				color: 'success'
			});

			// If no more invitations, close modal
			const remaining = invitations.filter((inv) => inv.token !== invitation.token);
			if (remaining.length === 0) {
				showPendingInvitationsModal.hide();
			}
		} catch (e) {
			toasts.add({
				title: "Couldn't decline invitation",
				description: e instanceof Error ? e.message : "Couldn't decline invitation",
				color: 'error'
			});
		} finally {
			declining = null;
		}
	}

	function handleLogout() {
		showPendingInvitationsModal.hide();
		user.signOut();
	}

	function handleClose() {
		if (!closable) return;
		showPendingInvitationsModal.hide();
	}

	const moves = rowMotion();
</script>

<Dialog open={isOpen} {closable} size="lg" onclose={handleClose}>
	<Swap key={showLogoutWarning}
		>{#if showLogoutWarning}
			<div class="p-2 text-center">
				<div
					class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
					style="background-color: var(--status-warning-bg);"
				>
					<Icon
						icon={LogOut}
						text="title-2"
						weight="regular"
						style="color: var(--status-warning);"
					/>
				</div>
				<h2 class="text-xl font-semibold" style="color: var(--text-default);">
					No organization access
				</h2>
				<p class="mt-2" style="color: var(--text-muted);">
					You need an organization to use Orchard. You declined all invitations, so Orchard will
					sign you out.
				</p>
				<Button variant="primary" class="mt-6 w-full" onclick={handleLogout}>
					<Icon icon={LogOut} text="body" />
					Sign out
				</Button>
			</div>
		{:else}
			<div
				class="mb-4 flex items-center gap-3 border-b pb-4"
				style="border-color: var(--border-default);"
			>
				<div
					class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 dark:bg-primary-900/30"
				>
					<Icon icon={UserPlus} text="title-3" weight="regular" class="text-primary-600" />
				</div>
				<div>
					<h2 class="font-semibold" style="color: var(--text-default);">Pending invitations</h2>
					<p class="text-sm" style="color: var(--text-muted);">
						{invitations.length} organization{invitations.length === 1 ? '' : 's'} want you to join
					</p>
				</div>
			</div>

			<div class="-m-0.5 max-h-96 space-y-3 overflow-y-auto p-0.5" {@attach moves.reflow}>
				{#each invitations as invitation (invitation.id)}
					<div
						in:moves.arrive
						out:moves.depart
						class="rounded-card bg-sunken p-4 shadow-[var(--shadow-raised)]"
					>
						<div class="flex items-start gap-3">
							<div
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-100 dark:bg-primary-900/30"
							>
								{#if invitation.organization.avatarUrl}
									<img
										src={invitation.organization.avatarUrl}
										alt={invitation.organization.name}
										class="h-12 w-12 rounded-xl object-cover"
									/>
								{:else}
									<Icon icon={Building2} text="title-2" weight="regular" class="text-primary-600" />
								{/if}
							</div>
							<div class="min-w-0 flex-1">
								<div class="flex items-start justify-between gap-2">
									<h3 class="font-semibold" style="color: var(--text-default);">
										{invitation.organization.name}
									</h3>
									<span class="shrink-0 capitalize">
										<Badge tone={getRoleTone(invitation.role)}>{invitation.role}</Badge>
									</span>
								</div>
								<p class="mt-1 text-sm" style="color: var(--text-muted);">
									Invited by {pendingInvitations.getInviterName(invitation.inviter)}
								</p>
								<div class="mt-3 flex gap-2">
									<Button
										variant="secondary"
										size="sm"
										class="flex-1"
										onclick={() => handleDecline(invitation)}
										loading={declining === invitation.id}
										disabled={accepting !== null || declining !== null}
									>
										Decline
									</Button>
									<Button
										variant="primary"
										size="sm"
										class="flex-1"
										onclick={() => handleAccept(invitation)}
										loading={accepting === invitation.id}
										disabled={accepting !== null || declining !== null}
									>
										Accept
									</Button>
								</div>
							</div>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</Swap>
</Dialog>
