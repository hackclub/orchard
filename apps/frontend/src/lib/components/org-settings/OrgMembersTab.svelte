<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		Ban,
		ChevronsUpDown,
		Link2,
		Mail,
		Unlink,
		UserCheck,
		UserPlus,
		Users,
		X
	} from '@lucide/svelte';
	import {
		CellFacts,
		ItemLabel,
		AccessMenu,
		Badge,
		Button,
		Card,
		Dropdown,
		EmptyState,
		Field,
		Input,
		Popover,
		SegmentedControl,
		Table,
		type TableColumn,
		type TableSort,
		Tooltip,
		SearchField,
		Icon
	} from '@orchardlabs/ui';
	import { Avatar } from '$lib/components/ui';
	import { apiFetch, toasts, user } from '$lib/stores';

	type MemberRole = 'owner' | 'admin' | 'security_manager' | 'member' | 'guest';

	interface MemberProject {
		projectMemberId: string;
		id: string;
		name: string;
		slug: string;
		role: string;
	}

	interface Member {
		id: string;
		role: 'owner' | 'admin' | 'member' | 'guest';
		status?: 'active' | 'disabled';
		source?: 'invite' | 'sso' | 'scim' | 'rule' | 'direct' | null;
		scimManaged?: boolean;
		extraRoles?: { role: string; managed: boolean }[];
		projects?: MemberProject[];
		user: {
			id: string;
			firstName?: string;
			lastName?: string;
			email: string;
			imageUrl?: string;
			username?: string;
			homeOrganizationId?: string | null;
			linkedAccount?: { createdAt: string } | null;
		};
	}

	async function unlink(member: Member) {
		const res = await apiFetch(`/apiv1/organizations/${organizationId}/members/${member.id}/link`, {
			method: 'DELETE'
		}).catch(() => null);
		if (!res?.ok) {
			toasts.add({ title: "Couldn't unlink that account", color: 'error' });
			return;
		}
		member.user.linkedAccount = null;
		toasts.add({ title: 'Account unlinked', color: 'success' });
	}

	function memberRole(member: Member): MemberRole {
		return member.extraRoles?.some((r) => r.role === 'security_manager')
			? 'security_manager'
			: member.role;
	}

	function mayDisable(member: Member): boolean {
		if (canInvite) return member.role !== 'owner';
		const role = memberRole(member);
		return (role === 'member' || role === 'guest') && member.status !== 'disabled';
	}

	function memberDetail(member: Member): string {
		const parts = [member.user.email];
		if (member.user.homeOrganizationId) {
			parts.push(
				member.source === 'scim' || member.scimManaged ? 'From SCIM' : 'From single sign-on'
			);
			if (member.user.linkedAccount) parts.push('Linked to an Orchard account');
		}
		if (member.status === 'disabled') parts.push('Access turned off');
		return parts.join(' · ');
	}

	interface Invitation {
		delivery?: 'email' | 'link';
		id: string;
		email: string;
		role: 'owner' | 'admin' | 'member' | 'guest';
		createdAt: string;
		expiresAt: string;
		inviter: {
			firstName?: string;
			lastName?: string;
			username?: string;
			email: string;
		};
	}

	const SAMPLE: Member[] = (['owner', 'admin', 'member', 'member'] as const).map((role, i) => ({
		id: String(i),
		role,
		user: { id: String(i), firstName: 'Someone', lastName: 'Here', email: 'someone@example.com' }
	}));

	let {
		loading = false,
		members,
		invitations,
		canInvite,
		canDisable = canInvite,
		isOwner,
		newMemberEmail = $bindable(''),
		newMemberRole = $bindable<'member' | 'admin' | 'owner'>('member'),
		addingMember,
		resendingInvitationId,
		cancellingInvitationId,
		removingMemberId = null,
		organizationSlug = '',
		organizationId = '',
		revokingAccessId = null,
		onRevokeProjectAccess = undefined,
		onAddMember,
		onRemoveMember,
		onUpdateMemberRole,
		onResendInvitation,
		onCancelInvitation
	}: {
		loading?: boolean;
		members: Member[];
		invitations: Invitation[];
		canInvite: boolean;
		canDisable?: boolean;
		isOwner: boolean;
		newMemberEmail: string;
		newMemberRole: 'member' | 'admin' | 'owner';
		addingMember: boolean;
		resendingInvitationId: string | null;
		cancellingInvitationId: string | null;
		removingMemberId?: string | null;
		organizationSlug?: string;
		organizationId?: string;
		revokingAccessId?: string | null;
		onRevokeProjectAccess?: (projectId: string, projectMemberId: string) => void;
		onAddMember: () => void;
		onRemoveMember: (memberId: string) => void;
		onUpdateMemberRole: (memberId: string, role: MemberRole) => void;
		onResendInvitation: (id: string, email: string) => void;
		onCancelInvitation: (id: string) => void;
	} = $props();

	type OrgRole = 'member' | 'admin' | 'owner';
	type RoleFilter = 'all' | MemberRole;

	const uid = $props.id();

	const roleOptions: Array<{ value: OrgRole; label: string }> = [
		{ value: 'member', label: 'Member' },
		{ value: 'admin', label: 'Admin' },
		{ value: 'owner', label: 'Owner' }
	];

	const securityManagerOption = {
		value: 'security_manager',
		label: 'Security manager',
		description: 'Can stop any app'
	};

	const guestOption = {
		value: 'guest',
		label: 'Guest',
		description: 'Only opens the projects they are added to'
	};

	const memberRoleOptions = [roleOptions[0], securityManagerOption, ...roleOptions.slice(1)];

	function roleOptionsFor(member: Member) {
		return member.role === 'guest' || member.projects?.length
			? [...memberRoleOptions, guestOption]
			: memberRoleOptions;
	}

	const ROLE_ORDER: Record<MemberRole, number> = {
		owner: 0,
		admin: 1,
		security_manager: 2,
		member: 3,
		guest: 4
	};

	const ROLE_TABS: Array<{ value: RoleFilter; label: string }> = [
		{ value: 'all', label: 'All' },
		{ value: 'owner', label: 'Owners' },
		{ value: 'admin', label: 'Admins' },
		{ value: 'security_manager', label: 'Security' },
		{ value: 'member', label: 'Members' },
		{ value: 'guest', label: 'Guests' }
	];

	const ACCESS_WIDTH = '9.5rem';
	const stepAt = (width: string, from: string, to: string) =>
		`clamp(${from}, (100cqi - ${width}) * 100, ${to})`;

	const canUnlink = $derived(
		canInvite && members.some((m) => m.user.homeOrganizationId && m.user.linkedAccount)
	);

	const memberColumns: TableColumn<Member>[] = $derived([
		{
			id: 'member',
			label: 'Member',
			width: 'minmax(0, 1fr)',
			sortable: true,
			sortValue: (m) => (memberName(m) || m.user.email).toLowerCase()
		},
		{ id: 'access', label: 'Access', width: ACCESS_WIDTH, from: 'lg' },
		{
			id: 'role',
			label: 'Role',
			width: stepAt('40rem', 'clamp(6rem, 30cqi, 10rem)', '10rem'),
			sortable: true,
			sortValue: (m) => ROLE_ORDER[memberRole(m)]
		},
		{
			id: 'actions',
			width: stepAt('60rem', canUnlink ? '5.25rem' : '3.25rem', '11rem'),
			align: 'end'
		}
	]);

	const inviteColumns: TableColumn<Invitation>[] = [
		{ id: 'member', width: 'minmax(0, 1fr)' },
		{ id: 'role', width: stepAt('40rem', '6rem', '10rem'), from: 'sm' },
		{ id: 'actions', width: '5.25rem', align: 'end' }
	];

	let search = $state('');
	let searchBox = $state<HTMLElement>();
	let accessOpen = $state<Record<string, boolean>>({});
	let roleFilter = $state<RoleFilter>('all');
	let sort = $state<TableSort | null>(null);

	function clearFilters() {
		search = '';
		roleFilter = 'all';
		searchBox?.querySelector('input')?.focus();
	}

	function revokeAccess(projects: NonNullable<Member['projects']>, projectMemberId: string) {
		const project = projects.find((proj) => proj.projectMemberId === projectMemberId);
		if (project) onRevokeProjectAccess?.(project.id, projectMemberId);
	}

	function setRole(member: Member, role: string) {
		if (role !== memberRole(member)) onUpdateMemberRole(member.id, role as MemberRole);
	}

	function formatRole(role: string) {
		if (role === 'security_manager') return 'Security manager';
		return role.charAt(0).toUpperCase() + role.slice(1);
	}

	function memberName(m: Member) {
		return `${m.user.firstName ?? ''} ${m.user.lastName ?? ''}`.trim() || m.user.username || '';
	}

	function shortDate(value: string) {
		return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	const roleCounts = $derived.by(() => {
		const known = loading ? SAMPLE : members;
		const c: Record<string, number> = { all: known.length };
		for (const m of known) c[memberRole(m)] = (c[memberRole(m)] ?? 0) + 1;
		return c;
	});

	const filterOptions = $derived(
		ROLE_TABS.filter((t) => t.value === 'all' || t.value === roleFilter || roleCounts[t.value])
	);

	const visibleMembers = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return members
			.filter((m) => {
				if (roleFilter !== 'all' && memberRole(m) !== roleFilter) return false;
				if (!q) return true;
				return (
					memberName(m).toLowerCase().includes(q) ||
					m.user.email.toLowerCase().includes(q) ||
					(m.user.username ?? '').toLowerCase().includes(q)
				);
			})
			.sort(
				(a, b) =>
					ROLE_ORDER[memberRole(a)] - ROLE_ORDER[memberRole(b)] ||
					memberName(a).localeCompare(memberName(b))
			);
	});

	const hasAccessColumn = $derived(members.some((m) => m.role === 'member' || m.role === 'guest'));
</script>

{#snippet access(member: Member, place: 'column' | 'name')}
	{@const projects = member.projects ?? []}
	{@const key = `${place}:${member.id}`}
	{#if member.role === 'owner' || member.role === 'admin'}
		<Tooltip text="Owners and admins can open every project">
			<span class="quiet">All projects</span>
		</Tooltip>
	{:else if projects.length > 0 || key in accessOpen}
		<span class="pull">
			<AccessMenu
				bind:open={() => accessOpen[key] ?? false, (open) => (accessOpen[key] = open)}
				label="Projects {memberName(member) || member.user.email} was added to"
				summary={memberRole(member) === 'security_manager'
					? 'All projects'
					: `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
				empty="No projects"
				searchPlaceholder="Search projects"
				items={projects.map((proj) => ({
					id: proj.projectMemberId,
					name: proj.name,
					role: formatRole(proj.role),
					href: `/${organizationSlug}/projects/${proj.slug}`
				}))}
				revoking={revokingAccessId}
				onrevoke={canInvite ? (item) => revokeAccess(projects, item.id) : undefined}
			/>
		</span>
	{:else if memberRole(member) === 'security_manager'}
		<Tooltip text="Security managers can see every project">
			<span class="quiet">All projects</span>
		</Tooltip>
	{:else if hasAccessColumn}
		<span class="faint">No projects</span>
	{/if}
{/snippet}

<Card title="Members" flush>
	{#snippet actions()}
		<div class="filters">
			<SegmentedControl
				label="Filter by role"
				size="sm"
				shape="capsule"
				options={filterOptions}
				bind:value={() => roleFilter, (v) => (roleFilter = v as RoleFilter)}
			/>
		</div>
		<div class="search" bind:this={searchBox}>
			<SearchField size="sm" placeholder="Search members" bind:value={search} />
		</div>
		{#if canInvite}
			<Popover placement="bottom-end">
				{#snippet trigger(attrs)}
					<Button {...attrs} size="sm" shape="capsule" icon={UserPlus} disabled={loading}
						>Invite</Button
					>
				{/snippet}
				{#snippet children({ close })}
					<form
						class="invite"
						onsubmit={(e) => {
							e.preventDefault();
							if (!newMemberEmail) return;
							onAddMember();
							close();
						}}
					>
						<Field label="Email" for="{uid}-email">
							<Input
								id="{uid}-email"
								type="email"
								placeholder="name@company.com"
								autocomplete="off"
								bind:value={newMemberEmail}
							/>
						</Field>
						<div class="invite-row">
							<div class="invite-role">
								<Dropdown
									bind:value={() => newMemberRole, (v) => (newMemberRole = v as OrgRole)}
									options={roleOptions}
									size="sm"
									ariaLabel="Role for the invite"
								/>
							</div>
							<Button
								type="submit"
								variant="primary"
								size="sm"
								loading={addingMember}
								disabled={!newMemberEmail}
							>
								Send invite
							</Button>
						</div>
					</form>
				{/snippet}
			</Popover>
		{/if}
	{/snippet}

	<Table
		columnMin="0"
		columns={memberColumns}
		rows={visibleMembers}
		rowKey={(m) => m.user.id}
		bind:sort
		inset={false}
		label="Members"
		{loading}
		sample={SAMPLE}
	>
		{#snippet empty()}
			{#if members.length}
				<EmptyState size="sm" kind="filtered" title="No members match" onclear={clearFilters} />
			{:else}
				<EmptyState size="sm" title="No members yet">
					{#snippet icon()}<Icon icon={Users} />{/snippet}
				</EmptyState>
			{/if}
		{/snippet}
		{#snippet cell(member, col)}
			{#if col.id === 'member'}
				<CellFacts indent until="lg"
					><ItemLabel title={memberName(member) || member.user.email} detail={memberDetail(member)}>
						{#snippet leading()}
							<Avatar
								user={member.user}
								alive
								mood={member.user.id === $user?.id ? 'wink' : 'idle'}
								size={32}
							/>
						{/snippet}
					</ItemLabel>{#snippet more()}{@render access(member, 'name')}{/snippet}</CellFacts
				>
			{:else if col.id === 'access'}
				{@render access(member, 'column')}
			{:else if col.id === 'role'}
				{#if isOwner}
					<span class="pull">
						<Dropdown
							bind:value={() => memberRole(member), (v) => setRole(member, v)}
							options={roleOptionsFor(member)}
							placement="bottom-start"
							ariaLabel="Role for {memberName(member) || member.user.email}"
						>
							{#snippet trigger(attrs, _open, selected)}
								<Button
									{...attrs}
									variant="ghost"
									size="sm"
									iconRight={ChevronsUpDown}
									aria-label="Role for {memberName(member) ||
										member.user.email}: {selected?.label ?? formatRole(memberRole(member))}"
								>
									{selected?.label ?? formatRole(memberRole(member))}
								</Button>
							{/snippet}
						</Dropdown>
					</span>
				{:else if member.role === 'guest'}
					<Tooltip text="Guests only open the projects they are added to">
						<Badge tone="warning">Guest</Badge>
					</Tooltip>
				{:else}
					<span class="quiet">{formatRole(memberRole(member))}</span>
				{/if}
			{:else if canDisable && mayDisable(member)}
				{@const off = member.status === 'disabled'}
				{@const act = off ? 'Turn on access' : 'Turn off access'}
				{#if canInvite && member.user.homeOrganizationId && member.user.linkedAccount}
					<Button
						variant="ghost"
						size="sm"
						icon={Unlink}
						label="Unlink the Orchard account from {memberName(member) || member.user.email}"
						disabled={removingMemberId !== null}
						onclick={() => unlink(member)}
					/>
				{/if}
				{#snippet words()}{act}{/snippet}
				{#snippet toggle(children?: Snippet)}
					<Button
						variant="ghost"
						size="sm"
						icon={off ? UserCheck : Ban}
						label="{act} for {memberName(member) || member.user.email}"
						loading={removingMemberId === member.id}
						disabled={removingMemberId !== null}
						onclick={() => onRemoveMember(member.id)}
						{children}
					/>
				{/snippet}
				<span class="worded">{@render toggle(words)}</span>
				<span class="bare">{@render toggle()}</span>
			{/if}
		{/snippet}
	</Table>
</Card>

{#if canInvite && invitations.length > 0}
	<Card title="Pending invitations" flush>
		<Table
			columnMin="0"
			columns={inviteColumns}
			rows={invitations}
			rowKey={(inv) => inv.id}
			inset={false}
			label="Pending invitations"
		>
			{#snippet cell(invitation, col)}
				{#if col.id === 'member'}
					<CellFacts indent until="sm" facts={[formatRole(invitation.role)]}
						><ItemLabel
							title={invitation.email}
							detail="Invited {shortDate(invitation.createdAt)} · expires {shortDate(
								invitation.expiresAt
							)}"
						>
							{#snippet leading()}<Avatar
									seed={invitation.email}
									mood="sleepy"
									size={32}
								/>{/snippet}
						</ItemLabel></CellFacts
					>
				{:else if col.id === 'role'}
					<span class="quiet">{formatRole(invitation.role)}</span>
				{:else if col.id === 'actions'}
					<span class="icons">
						<Button
							variant="ghost"
							size="sm"
							icon={invitation.delivery === 'link' ? Link2 : Mail}
							label={invitation.delivery === 'link'
								? `Create a new link for ${invitation.email}. The old link stops working`
								: `Resend the invitation to ${invitation.email}`}
							loading={resendingInvitationId === invitation.id}
							disabled={resendingInvitationId === invitation.id}
							onclick={() => onResendInvitation(invitation.id, invitation.email)}
						/>
						<Button
							variant="ghost"
							size="sm"
							icon={X}
							label="Cancel the invitation to {invitation.email}"
							loading={cancellingInvitationId === invitation.id}
							disabled={cancellingInvitationId === invitation.id}
							onclick={() => onCancelInvitation(invitation.id)}
						/>
					</span>
				{/if}
			{/snippet}
		</Table>
	</Card>
{/if}

<style>
	.filters {
		display: flex;
	}
	.search {
		width: 13rem;
	}
	.invite {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		width: min(20rem, calc(100vw - 3rem));
		padding: var(--space-1);
	}
	.invite-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--gap-related);
	}
	.invite-role {
		width: 7.5rem;
	}
	.name,
	.quiet,
	.faint {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		white-space: nowrap;
	}
	.quiet {
		color: var(--text-muted);
	}
	.faint {
		color: var(--text-faint);
	}
	.pull {
		display: flex;
		margin-inline-start: calc(var(--space-2) * -1);
	}
	.bare {
		display: none;
		margin-inline-end: calc((var(--space-4) - var(--control-sm)) / 2);
	}
	@container (width < 60rem) {
		.worded {
			display: none;
		}
		.bare {
			display: flex;
		}
	}
	.icons {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}
	@media (max-width: 64rem) {
		.filters {
			display: none;
		}
	}
	@media (max-width: 40rem) {
		.search {
			width: 9rem;
		}
		.invite {
			width: 100%;
		}
	}
</style>
