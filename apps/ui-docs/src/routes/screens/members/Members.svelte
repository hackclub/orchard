<script lang="ts">
  import {
    AccessMenu,
    Avatar,
    AvatarEdit,
    Badge,
    Breadcrumbs,
    Button,
    Dialog,
    Dropdown,
    EmptyState,
    Field,
    Grid,
    GridCell,
    IconButton,
    Input,
    PageHeader,
    PageLayout,
    Popover,
    SearchField,
    Section,
    SegmentedControl,
    SettingsRail,
    Skeleton,
    Table,
    Textarea,
    Tooltip,
    toasts,
    type TableColumn,
    type TableSort,
    tip,
    lift
  } from '@orchardlabs/ui';
  import { Ban, ChevronsUpDown, Mail, Pencil, UserCheck, UserPlus, Users, X } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Role = 'owner' | 'admin' | 'security_manager' | 'member' | 'guest';
  type Project = { id: string; name: string; role: string };
  type Member = {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: Role;
    projects: Project[];
    off: boolean;
  };
  type Invitation = { email: string; role: Role; image: string | null; sent: number };

  const factLink =
    'inline-block rounded-control underline decoration-edge underline-offset-2 hover:text-fg';
  const DAY = 86_400_000;
  const now = Date.now();
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const ORDER: Role[] = ['owner', 'admin', 'security_manager', 'member', 'guest'];
  const ROLES: Record<Role, { label: string; plural: string; description?: string }> = {
    owner: { label: 'Owner', plural: 'Owners' },
    admin: { label: 'Admin', plural: 'Admins' },
    security_manager: {
      label: 'Security manager',
      plural: 'Security',
      description: 'Can stop any app'
    },
    member: { label: 'Member', plural: 'Members' },
    guest: {
      label: 'Guest',
      plural: 'Guests',
      description: 'Only opens the projects they are added to'
    }
  };

  const groups = [
    {
      label: 'Organization',
      items: [{ id: 'members', label: 'Members', href: '/screens/members' }]
    },
    {
      label: 'Platform',
      items: [
        { id: 'database', label: 'Database defaults', href: '/screens/org-settings?tab=database' },
        {
          id: 'registry',
          label: 'Registry credentials',
          href: '/screens/org-settings?tab=registry'
        },
        { id: 'backups', label: 'Backups', href: '/screens/org-settings?tab=backups' },
        { id: 'status', label: 'Status page', href: '/screens/org-settings?tab=status' }
      ]
    },
    {
      label: 'Access',
      items: [
        { id: 'sso', label: 'SSO', href: '/screens/org-settings?tab=sso' },
        { id: 'scim', label: 'SCIM', href: '/screens/org-settings?tab=scim' }
      ]
    },
    {
      label: 'Activity',
      items: [
        { id: 'usage', label: 'Usage', href: '/screens/usage' },
        { id: 'audit', label: 'Audit log', href: '/screens/org-settings?tab=audit' }
      ]
    }
  ];

  const person = (
    name: string,
    email: string,
    image: string,
    role: Role,
    projects: Project[] = []
  ): Member => ({ id: email, name, email, image, role, projects, off: false });

  const seedMembers = () => {
    const owner = person('Alfie Doe', 'alfd@example.test', '/screens/alfd.webp', 'owner');
    if (view === 'empty') return [owner];
    return [
      owner,
      person('Kai Nakamura', 'kai@example.test', '/screens/kai.svg', 'admin'),
      person('Dana Lund', 'dld@example.test', '/screens/dana.svg', 'member', [
        { id: 'terra', name: 'terra', role: 'Admin' }
      ]),
      person('Max Ward', 'maxw@example.test', '/screens/max.svg', 'member', [
        { id: 'terra', name: 'terra', role: 'Member' }
      ]),
      person('Olive Park', 'olive@example.test', '/screens/olive.svg', 'member', [
        { id: 'terra', name: 'terra', role: 'Member' }
      ])
    ];
  };
  const seedInvitations = (): Invitation[] =>
    view === 'empty'
      ? []
      : [
          {
            email: 'new-hire@example.test',
            role: 'member',
            image: '/screens/new-hire.svg',
            sent: now - DAY
          }
        ];

  const inviteRoles = (['member', 'admin', 'owner'] as Role[]).map((value) => ({
    value,
    label: ROLES[value].label
  }));

  let org = $state({ name: 'YSWS', description: 'You Ship, We Ship programs' });
  let logo = $state<string | null>('/screens/org.webp');
  let members = $state(seedMembers());
  let invitations = $state(seedInvitations());

  let filter = $state('all');
  let search = $state('');
  let sort = $state<TableSort | null>(null);
  let openAccess = $state<string | null>(null);
  const memberColumns = $derived<TableColumn<Member>[]>([
    {
      id: 'member',
      label: 'Member',
      width: 'minmax(0, 1fr)',
      sortable: true,
      sortValue: (member) => member.name.toLowerCase()
    },
    { id: 'access', label: 'Access', width: '9.5rem', from: 'sm' },
    {
      id: 'role',
      label: 'Role',
      width: 'clamp(6.25rem, (100cqi - 30rem) * 100, 9.5rem)',
      sortable: true,
      sortValue: (member) => ORDER.indexOf(member.role)
    },
    { id: 'actions', width: '3rem', align: 'end' }
  ]);
  const inviteColumns = $derived<TableColumn<Invitation>[]>([
    { id: 'member', width: 'minmax(0, 1fr)' },
    { id: 'role', width: '10rem', from: 'sm' },
    { id: 'actions', width: '5rem', align: 'end' }
  ]);

  let inviting = $state(false);
  let invite = $state({ email: '', role: 'member' });
  let inviteError = $state<string | null>(null);
  let inviteField = $state<HTMLInputElement | null>(null);

  let editing = $state(false);
  let draft = $state({ name: '', description: '' });
  let nameError = $state<string | null>(null);
  let nameField = $state<HTMLInputElement | null>(null);

  const ready = $derived(view === 'filled' || view === 'empty');
  const alone = $derived(ready && members.length === 1 && invitations.length === 0);
  const filters = $derived([
    { value: 'all', label: 'All' },
    ...ORDER.filter((role) => members.some((member) => member.role === role)).map((role) => ({
      value: role,
      label: ROLES[role].plural
    }))
  ]);
  const picked = $derived(filters.some((option) => option.value === filter) ? filter : 'all');
  const visible = $derived.by(() => {
    const query = search.trim().toLowerCase();
    return members
      .filter((member) => picked === 'all' || member.role === picked)
      .filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(query))
      .toSorted(
        (a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.name.localeCompare(b.name)
      );
  });

  const find = (id: string) => members.find((member) => member.id === id);
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

  function clearFilters() {
    filter = 'all';
    search = '';
    document.getElementById('member-search')?.focus();
  }

  function rolesFor(member: Member) {
    return ORDER.filter(
      (role) => role !== 'guest' || member.role === 'guest' || member.projects.length > 0
    )
      .toReversed()
      .map((value) => ({
        value,
        label: ROLES[value].label,
        description: ROLES[value].description
      }));
  }

  function setRole(member: Member, role: string) {
    if (role === member.role) return;
    const owners = members.filter((other) => other.role === 'owner' && !other.off);
    if (member.role === 'owner' && owners.length === 1) {
      toasts.add({
        title: 'The organization needs an owner',
        description: 'Make someone else an owner first.',
        color: 'error'
      });
      return;
    }
    const before = member.role;
    member.role = role as Role;
    toasts.add({
      title: 'Role updated',
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          const now = find(member.id);
          if (now) now.role = before;
        }
      }
    });
  }

  function turnOff(member: Member) {
    member.off = true;
    toasts.add({
      title: 'Access turned off',
      description: member.name,
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          const now = find(member.id);
          if (now) now.off = false;
        }
      }
    });
  }

  function turnOn(member: Member) {
    member.off = false;
    toasts.add({ title: 'Access turned back on', description: member.name, color: 'success' });
  }

  function revoke(member: Member, id: string) {
    const at = member.projects.findIndex((project) => project.id === id);
    if (at < 0) return;
    const [gone] = member.projects.splice(at, 1);
    toasts.add({
      title: 'Access revoked',
      description: `${member.name} left ${gone.name}`,
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          const now = find(member.id);
          if (now && !now.projects.some((project) => project.id === id))
            now.projects.splice(at, 0, gone);
        }
      }
    });
  }

  function emailProblem(email: string) {
    if (!email) return 'Enter an email address.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter an address like name@company.com.';
    if (members.some((member) => same(member.email, email))) return `${email} is already a member.`;
    if (invitations.some((other) => same(other.email, email)))
      return `${email} already has an invitation.`;
    return null;
  }

  function sendInvite(event: SubmitEvent) {
    event.preventDefault();
    if (!inviting) return;
    const email = invite.email.trim();
    inviteError = emailProblem(email);
    if (inviteError) {
      inviteField?.focus();
      return;
    }
    inviting = false;
    invitations.push({ email, role: invite.role as Role, image: null, sent: Date.now() });
    invite = { email: '', role: 'member' };
    toasts.add({ title: `Invitation sent to ${email}`, color: 'success' });
  }

  function resend(invitation: Invitation) {
    invitation.sent = Date.now();
    toasts.add({ title: 'Invitation resent', description: invitation.email, color: 'success' });
  }

  function cancel(email: string) {
    const at = invitations.findIndex((invitation) => invitation.email === email);
    if (at < 0) return;
    const [gone] = invitations.splice(at, 1);
    toasts.add({
      title: 'Invitation canceled',
      description: gone.email,
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          if (!emailProblem(gone.email)) invitations.splice(at, 0, gone);
        }
      }
    });
  }

  function edit() {
    draft = { ...org };
    nameError = null;
    editing = true;
  }

  function saveOrg(event: SubmitEvent) {
    event.preventDefault();
    if (!editing) return;
    nameError = draft.name.trim() ? null : 'Enter a name.';
    if (nameError) {
      nameField?.focus();
      return;
    }
    org = { name: draft.name.trim(), description: draft.description.trim() };
    editing = false;
    toasts.add({ title: 'Organization updated', color: 'success' });
  }

  function changeLogo(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      logo = reader.result as string;
      toasts.add({ title: 'Logo updated', color: 'success' });
    };
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    const before = logo;
    logo = null;
    toasts.add({
      title: 'Logo removed',
      color: 'success',
      action: { label: 'Undo', onClick: () => (logo ??= before) }
    });
  }
</script>

{#snippet who(title: string, detail: string, image: string | null, more?: Snippet)}
  <span class="flex min-w-0 items-center gap-3 py-2">
    <span class="flex shrink-0"><Avatar user={{ name: title, imageUrl: image }} size={32} /></span>
    <span class="flex min-w-0 flex-col">
      <span class="truncate text-body font-medium text-fg" {@attach tip(() => title)}>{title}</span>
      <span class="truncate text-callout text-muted" data-truncates {@attach tip(() => detail)}
        >{detail}</span
      >
      {#if more}<span class="flex min-w-0 @[30rem]:hidden">{@render more()}</span>{/if}
    </span>
  </span>
{/snippet}

{#snippet roleFilter()}
  <SegmentedControl
    label="Filter by role"
    size="sm"
    shape="capsule"
    options={filters}
    bind:value={() => picked, (value) => (filter = value)}
  />
{/snippet}

{#snippet inviteForm()}
  <form
    class="flex w-80 max-w-[calc(100vw-3rem)] flex-col gap-3 p-1"
    novalidate
    onsubmit={sendInvite}
  >
    <Field label="Email" for="invite-email" error={inviteError}>
      <Input
        id="invite-email"
        type="email"
        placeholder="name@company.com"
        autocomplete="off"
        data-autofocus
        error={!!inviteError}
        bind:element={inviteField}
        bind:value={invite.email}
        oninput={() => (inviteError = null)}
      />
    </Field>
    <div class="flex items-center justify-between gap-2">
      <div class="w-30">
        <Dropdown
          bind:value={invite.role}
          options={inviteRoles}
          size="sm"
          ariaLabel="Role for the invite"
        />
      </div>
      <Button type="submit" variant="primary" size="sm">Send invite</Button>
    </div>
  </form>
{/snippet}

{#snippet invitePopover(first: boolean)}
  <Popover
    placement={first ? 'bottom' : 'bottom-end'}
    label="Invite someone"
    bind:open={
      () => inviting,
      (open) => {
        inviting = open;
        if (open) inviteError = null;
      }
    }
  >
    {#snippet trigger(attrs)}
      {#if first}
        <Button {...attrs} variant="primary" icon={UserPlus}>Invite people</Button>
      {:else}
        <Button {...attrs} size="sm" shape="capsule" icon={UserPlus} disabled={!ready}
          >Invite</Button
        >
      {/if}
    {/snippet}
    {#snippet children()}{@render inviteForm()}{/snippet}
  </Popover>
{/snippet}

{#snippet access(member: Member, place: 'column' | 'name' = 'column')}
  {@const key = `${place}:${member.id}`}
  {#if member.role === 'owner' || member.role === 'admin'}
    <Tooltip text="Owners and admins can open every project">
      <span class="text-callout whitespace-nowrap text-muted">All projects</span>
    </Tooltip>
  {:else if member.role === 'security_manager'}
    <Tooltip text="Security managers can see every project">
      <span class="text-callout whitespace-nowrap text-muted">All projects</span>
    </Tooltip>
  {:else if member.projects.length || openAccess === key}
    <span class="-ms-2 flex">
      <AccessMenu
        bind:open={
          () => openAccess === key,
          (open) => {
            if (open) openAccess = key;
            else if (openAccess === key) openAccess = null;
          }
        }
        label="Projects {member.name} was added to"
        summary="{member.projects.length} {member.projects.length === 1 ? 'project' : 'projects'}"
        empty="No projects"
        searchPlaceholder="Search projects"
        items={member.projects.map((project) => ({
          ...project,
          href: '/screens/project'
        }))}
        onrevoke={(item) => revoke(member, item.id)}
      />
    </span>
  {:else}
    <span class="text-callout whitespace-nowrap text-faint">No projects</span>
  {/if}
{/snippet}

{#snippet role(member: Member)}
  <span class="-ms-2 flex">
    <Dropdown
      bind:value={() => member.role, (role) => setRole(member, role)}
      options={rolesFor(member)}
      placement="bottom-start"
      ariaLabel="Role for {member.name}"
    >
      {#snippet trigger(attrs)}
        <Button
          {...attrs}
          variant="ghost"
          size="sm"
          iconRight={ChevronsUpDown}
          aria-label="Role for {member.name}: {ROLES[member.role].label}"
        >
          {ROLES[member.role].label}
        </Button>
      {/snippet}
    </Dropdown>
  </span>
{/snippet}

<Shell>
  <PageLayout>
    {#snippet header()}
      <Breadcrumbs
        crumbs={[{ label: 'Home', href: '/screens/your-apps' }, { label: 'Settings' }]}
      />
      <PageHeader title={org.name} collapse={false}>
        {#snippet icon()}
          <AvatarEdit
            label="Change organization logo"
            size={32}
            removable={!!logo}
            onchange={changeLogo}
            onremove={removeLogo}
          >
            <Avatar user={{ name: org.name, imageUrl: logo }} alt={org.name} size={32} />
          </AvatarEdit>
        {/snippet}
        {#snippet badge()}<Badge>Enterprise plan</Badge>{/snippet}
        {#snippet actions()}
          <Button icon={Pencil} onclick={edit}>Edit</Button>
        {/snippet}
        {#snippet meta()}
          <div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <span>ysws</span>
            {#if org.description}<span class="min-w-0 truncate">{org.description}</span>{/if}
            <span>Owner</span>
            {#if ready}
              <a {@attach lift('text')} class={factLink} href="/screens/members"
                >{members.length} {members.length === 1 ? 'member' : 'members'}</a
              >
              {#if invitations.length}
                <a {@attach lift('text')} class={factLink} href="/screens/members"
                  >{invitations.length} pending {invitations.length === 1 ? 'invite' : 'invites'}</a
                >
              {/if}
            {:else if view === 'loading'}
              <Skeleton><span class={factLink}>{members.length} members</span></Skeleton>
              <Skeleton><span class={factLink}>{invitations.length} pending invite</span></Skeleton>
            {/if}
          </div>
        {/snippet}
      </PageHeader>
    {/snippet}

    <Grid align="start">
      <GridCell span={3} sm={6}>
        <SettingsRail {groups} activeId="members" label="Organization settings" />
      </GridCell>
      <GridCell span={7} md={9} sm={6}>
        <div class="flex min-w-0 flex-col gap-(--gap-group)">
          {#if view === 'error'}
            <EmptyState
              kind="error"
              title="Couldn't load members"
              description="Try again. If it keeps failing, tell whoever runs your Orchard."
              onretry={retry}
            />
          {:else}
            <Section title="Members">
              {#snippet actions()}
                {#if !alone}
                  <div class="hidden @3xl:flex">
                    {#if ready}{@render roleFilter()}{:else}
                      <Skeleton class="flex">{@render roleFilter()}</Skeleton>
                    {/if}
                  </div>
                  <div class="w-36 @5xl:w-52">
                    <SearchField
                      id="member-search"
                      size="sm"
                      placeholder="Search members"
                      disabled={!ready}
                      bind:value={search}
                    />
                  </div>
                  {@render invitePopover(false)}
                {/if}
              {/snippet}

              <Table
                columnMin="0"
                columns={memberColumns}
                rows={ready ? visible : []}
                rowKey={(member) => member.id}
                bind:sort
                label="Members"
                loading={!ready}
                sample={visible}
              >
                {#snippet empty()}
                  <EmptyState
                    size="sm"
                    kind="filtered"
                    title={search.trim()
                      ? `No members match “${search.trim()}”`
                      : 'No members with this role'}
                    clearLabel={picked === 'all' ? 'Clear search' : undefined}
                    onclear={clearFilters}
                  />
                {/snippet}
                {#snippet cell(member, column)}
                  {#if column.id === 'member'}
                    {#snippet under()}{@render access(member, 'name')}{/snippet}
                    {@render who(
                      member.name,
                      member.off ? `${member.email} · Access turned off` : member.email,
                      member.image,
                      under
                    )}
                  {:else if column.id === 'access'}
                    {@render access(member)}
                  {:else if column.id === 'role'}
                    {@render role(member)}
                  {:else if member.role !== 'owner'}
                    <IconButton
                      size="sm"
                      icon={member.off ? UserCheck : Ban}
                      label="Turn {member.off ? 'on' : 'off'} access for {member.name}"
                      onclick={() => (member.off ? turnOn(member) : turnOff(member))}
                    />
                  {/if}
                {/snippet}
              </Table>
              {#if alone}
                <EmptyState
                  size="sm"
                  title="Nobody else has joined"
                  description="People you invite can deploy apps and read logs."
                >
                  {#snippet icon()}<Users />{/snippet}
                  {@render invitePopover(true)}
                </EmptyState>
              {/if}
            </Section>

            {#if invitations.length}
              <Section title="Pending invitations">
                <Table
                  columnMin="0"
                  columns={inviteColumns}
                  rows={ready ? invitations : []}
                  loading={!ready}
                  sample={invitations}
                  rowKey={(invitation) => invitation.email}
                  label="Pending invitations"
                >
                  {#snippet cell(invitation, column)}
                    {#if column.id === 'member'}
                      {#snippet under()}
                        <span class="text-callout text-muted">{ROLES[invitation.role].label}</span>
                      {/snippet}
                      {@render who(
                        invitation.email,
                        `Invited ${day.format(invitation.sent)} · expires ${day.format(invitation.sent + 7 * DAY)}`,
                        invitation.image,
                        under
                      )}
                    {:else if column.id === 'role'}
                      <span class="text-callout text-muted">{ROLES[invitation.role].label}</span>
                    {:else if column.id === 'actions'}
                      <span class="flex items-center gap-1">
                        <IconButton
                          size="sm"
                          icon={Mail}
                          label="Resend the invitation to {invitation.email}"
                          onclick={() => resend(invitation)}
                        />
                        <IconButton
                          size="sm"
                          icon={X}
                          label="Cancel the invitation to {invitation.email}"
                          onclick={() => cancel(invitation.email)}
                        />
                      </span>
                    {/if}
                  {/snippet}
                </Table>
              </Section>
            {/if}
          {/if}
        </div>
      </GridCell>
    </Grid>
  </PageLayout>
</Shell>

<Dialog bind:open={editing} size="sm" title="Edit organization">
  <form id="edit-organization" class="flex flex-col gap-4" novalidate onsubmit={saveOrg}>
    <Field label="Name" for="organization-name" error={nameError}>
      <Input
        id="organization-name"
        error={!!nameError}
        bind:element={nameField}
        bind:value={draft.name}
        oninput={() => (nameError = null)}
      />
    </Field>
    <Field label="Description" for="organization-description">
      <Textarea id="organization-description" rows={2} bind:value={draft.description} />
    </Field>
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="edit-organization">Save</Button>
  {/snippet}
</Dialog>
