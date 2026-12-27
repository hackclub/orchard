<script lang="ts">
  import {
    Avatar,
    Button,
    Card,
    Checkbox,
    ConfirmDialog,
    Dropdown,
    EmptyState,
    Field,
    Input,
    NavItem,
    PageHeader,
    Radio,
    Skeleton,
    Spinner,
    Textarea,
    ToggleRow,
    toasts
  } from '@orchardlabs/ui';
  import Example, { type View } from '../Example.svelte';
  import LoadError from '../LoadError.svelte';

  type Member = { name: string; email: string; role: string };

  const everyone: Member[] = [
    { name: 'Marlowe Okonkwo-Lindqvist', email: 'marlowe@riverside.example', role: 'owner' },
    { name: 'Priya Raghunathan', email: 'priya@riverside.example', role: 'admin' },
    {
      name: 'Bartholomew Featherstonehaugh',
      email: 'bartholomew.featherstonehaugh@volunteers.riverside.example',
      role: 'member'
    },
    { name: 'Jo Li', email: 'jo@riverside.example', role: 'member' }
  ];
  const sections = [
    { id: 'general', label: 'General' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'members', label: 'Members' },
    { id: 'access', label: 'Access' },
    { id: 'delete', label: 'Delete workspace' }
  ];
  const roles = [
    { value: 'admin', label: 'Admin', description: 'Changes settings and invites people' },
    { value: 'member', label: 'Member', description: 'Deploys and reads logs' }
  ];

  let view = $state<View>('filled');
  let section = $state('general');
  let showSection = $state(false);
  let deleting = $state(false);
  let deleted = $state(false);

  let saved = $state({
    general: {
      name: 'Riverside Community Kitchen',
      address: 'riverside',
      about: 'Meals, deliveries and volunteer shifts for the east side of the river.',
      region: 'helsinki'
    },
    notifications: { email: 'on-call-volunteers@riverside.example' },
    access: { deploy: 'members', twoStep: true, previews: false }
  });
  type Part = keyof typeof saved;
  let draft = $state($state.snapshot(saved));
  let blank = $state({
    general: { name: '', address: '', about: '', region: '' },
    notifications: { email: '' },
    access: { deploy: '', twoStep: false, previews: false }
  });
  let alerts = $state({ failed: true, crashed: true, weekly: false });
  let noAlerts = $state({ failed: false, crashed: false, weekly: false });
  let saving = $state<Record<Part, boolean>>({
    general: false,
    notifications: false,
    access: false
  });
  let teams = $state({ filled: [...everyone], empty: [everyone[0]] });
  let invite = $state('');
  let inviteTried = $state(false);

  const members = $derived(view === 'empty' ? teams.empty : teams.filled);
  const current = $derived(sections.find((item) => item.id === section) ?? sections[0]);
  const loading = $derived(view === 'loading');
  const form = $derived(loading ? blank : draft);
  const sent = $derived(loading ? noAlerts : alerts);
  const dirty = (part: Part) => JSON.stringify(draft[part]) !== JSON.stringify(saved[part]);
  const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
  const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const nameError = $derived(draft.general.name.trim() ? null : 'Use at least one character');
  const addressError = $derived.by(() => {
    const { address } = draft.general;
    if (!/^[a-z0-9-]{3,32}$/.test(address)) {
      return 'Use 3 to 32 lowercase letters, numbers and hyphens';
    }
    return /^-|-$/.test(address) ? 'Start and end with a letter or a number' : null;
  });
  const emailError = $derived(
    isEmail(draft.notifications.email) ? null : 'Use a full address, like team@riverside.example'
  );
  const inviteError = $derived.by(() => {
    if (!inviteTried) return null;
    if (!isEmail(invite)) return 'Use a full address, like team@riverside.example';
    return members.some((member) => sameEmail(member.email, invite))
      ? 'This person is already a member'
      : null;
  });

  $effect(() => {
    if (view === 'empty') section = 'members';
    if (view === 'empty' || view === 'loading') showSection = true;
  });

  function pick(id: string) {
    section = id;
    showSection = true;
  }

  let nameInput = $state<HTMLInputElement | null>(null);
  let addressInput = $state<HTMLInputElement | null>(null);
  let emailInput = $state<HTMLInputElement | null>(null);
  let inviteInput = $state<HTMLInputElement | null>(null);

  function save(event: SubmitEvent, part: Part) {
    event.preventDefault();
    if (saving[part]) return;
    if (part === 'general' && nameError) return nameInput?.focus();
    if (part === 'general' && addressError) return addressInput?.focus();
    if (part === 'notifications' && emailError) return emailInput?.focus();
    const submitted = $state.snapshot(draft[part]);
    const title = `${current.label} saved`;
    saving[part] = true;
    setTimeout(() => {
      Object.assign(saved, { [part]: submitted });
      saving[part] = false;
      toasts.add({ title, color: 'success' });
    }, 900);
  }

  function sendInvite(event: SubmitEvent) {
    event.preventDefault();
    inviteTried = true;
    if (inviteError) return inviteInput?.focus();
    members.push({ name: invite.split('@')[0], email: invite, role: 'member' });
    toasts.add({ title: 'Invitation sent', color: 'success' });
    invite = '';
    inviteTried = false;
  }

  function remove(member: Member) {
    const at = members.findIndex((other) => other.email === member.email);
    const team = members;
    const [gone] = team.splice(at, 1);
    toasts.add({
      title: 'Member removed',
      color: 'success',
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: () => {
          if (!team.some((other) => sameEmail(other.email, gone.email))) team.splice(at, 0, gone);
        }
      }
    });
  }

  function removeWorkspace() {
    deleted = true;
    view = 'filled';
  }

  function restore() {
    deleted = false;
    section = 'general';
    teams = { filled: [...everyone], empty: [everyone[0]] };
  }
</script>

{#snippet saveBar(part: Part)}
  <Button type="submit" variant="primary" loading={saving[part]} disabled={loading || !dirty(part)}>
    Save changes
  </Button>
{/snippet}

{#snippet busy()}
  {#if loading}<Spinner size={16} label="Loading settings" />{/if}
{/snippet}

<Example
  page="Settings"
  uses="NavItem, Card, Field, Dropdown, ToggleRow, Radio, Avatar and ConfirmDialog"
  bind:view
>
  {#if view === 'error'}
    <PageHeader title="Settings" />
    <LoadError
      title="Settings did not load"
      code="GET /workspace timed out, request c4419b0e"
      bind:view
    />
  {:else if deleted && view === 'filled'}
    <PageHeader title="Settings" />
    <Card>
      <EmptyState title="Workspace deleted" description="Its apps, databases and backups are gone.">
        <Button onclick={restore}>Restart example</Button>
      </EmptyState>
    </Card>
  {:else}
    <div class={showSection ? 'hidden @3xl:block' : ''}><PageHeader title="Settings" /></div>
    <div class="grid min-w-0 gap-6 @3xl:grid-cols-[11rem_minmax(0,1fr)]">
      <nav
        class={['min-w-0 flex-col gap-1 @3xl:flex', showSection ? 'hidden' : 'flex']}
        aria-label="Settings"
      >
        {#each sections as item (item.id)}
          <NavItem label={item.label} active={section === item.id} onclick={() => pick(item.id)} />
        {/each}
      </nav>

      <div class={['min-w-0 flex-col gap-4 @3xl:flex', showSection ? 'flex' : 'hidden']}>
        <div class="@3xl:hidden">
          <Button size="sm" onclick={() => (showSection = false)}>All settings</Button>
        </div>

        {#if section === 'general'}
          <form novalidate onsubmit={(event) => save(event, 'general')}>
            <Card title="General" actions={busy}>
              <div class="flex flex-col gap-5">
                <Field label="Name" error={loading ? null : nameError} messageAlign="text">
                  <Input
                    bind:value={form.general.name}
                    bind:element={nameInput}
                    disabled={loading}
                    autocomplete="organization"
                  />
                </Field>
                <Field
                  label="Address"
                  hint="Every app's address ends with it"
                  error={loading ? null : addressError}
                  messageAlign="text"
                >
                  <Input
                    bind:value={form.general.address}
                    disabled={loading}
                    bind:element={addressInput}
                    suffix=".orchard.example"
                    mono
                  />
                </Field>
                <Field
                  label="About"
                  hint="People see this when they accept an invitation"
                  messageAlign="text"
                >
                  <Textarea
                    bind:value={form.general.about}
                    disabled={loading}
                    rows={3}
                    maxlength={160}
                    counter
                  />
                </Field>
                <Field label="Region" hint="New apps and databases start here" messageAlign="text">
                  <Dropdown
                    list="control"
                    bind:value={form.general.region}
                    disabled={loading}
                    options={[
                      { value: 'helsinki', label: 'Helsinki', description: 'Finland' },
                      { value: 'ashburn', label: 'Ashburn', description: 'Virginia, USA' }
                    ]}
                  />
                </Field>
              </div>
              {#snippet footer()}{@render saveBar('general')}{/snippet}
            </Card>
          </form>
        {:else if section === 'notifications'}
          <Card title="Emails" actions={busy}>
            <div class="flex flex-col gap-4">
              <ToggleRow
                label="Failed deploys"
                hint="Sent once per failing commit"
                disabled={loading}
                bind:checked={sent.failed}
              />
              <ToggleRow
                label="Crashed apps"
                hint="Sent after three restarts in a row"
                disabled={loading}
                bind:checked={sent.crashed}
              />
              <ToggleRow
                label="Weekly summary"
                hint="Traffic, storage and cost, every Monday"
                disabled={loading}
                bind:checked={sent.weekly}
              />
            </div>
          </Card>
          <form novalidate onsubmit={(event) => save(event, 'notifications')}>
            <Card title="Recipient">
              <Field label="Email" error={loading ? null : emailError} messageAlign="text">
                <Input
                  type="email"
                  bind:value={form.notifications.email}
                  bind:element={emailInput}
                  disabled={loading}
                  autocomplete="email"
                />
              </Field>
              {#snippet footer()}{@render saveBar('notifications')}{/snippet}
            </Card>
          </form>
        {:else if section === 'members'}
          <Card title="Invite someone">
            <form class="flex flex-col gap-3" novalidate onsubmit={sendInvite}>
              <Field label="Email" error={inviteError} messageAlign="text">
                <Input
                  type="email"
                  bind:value={invite}
                  bind:element={inviteInput}
                  disabled={loading}
                  placeholder="sam@riverside.example"
                  autocomplete="off"
                />
              </Field>
              <div class="flex justify-end">
                <Button type="submit" variant="primary" disabled={loading}>Send invitation</Button>
              </div>
            </form>
          </Card>
          {#if loading}
            <Card title="People">
              <div class="flex flex-col gap-6">
                {#each ['45%', '35%', '55%', '25%'] as width (width)}
                  <div class="flex items-center gap-3">
                    <Skeleton width="2rem" height="2rem" rounded="1rem" />
                    <div class="flex min-w-0 flex-1 flex-col gap-2">
                      <Skeleton {width} height="0.875rem" />
                      <Skeleton width="60%" height="0.75rem" />
                    </div>
                  </div>
                {/each}
              </div>
            </Card>
          {:else if members.length > 1}
            <Card title="People">
              <ul class="flex flex-col divide-y divide-edge">
                {#each members as member (member.email)}
                  <li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <div class="flex min-w-0 flex-[1_1_14rem] items-center gap-3">
                      <Avatar user={member} size={32} alt="" />
                      <div class="min-w-0">
                        <p class="text-body font-medium wrap-anywhere">{member.name}</p>
                        <p class="text-callout wrap-anywhere text-muted">{member.email}</p>
                      </div>
                    </div>
                    {#if member.role === 'owner'}
                      <span class="text-callout text-muted">Owner</span>
                    {:else}
                      <div class="flex items-center gap-2">
                        <div class="w-28">
                          <Dropdown
                            list="control"
                            size="sm"
                            ariaLabel="Role for {member.name}"
                            options={roles}
                            bind:value={member.role}
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Remove {member.name}"
                          onclick={() => remove(member)}
                        >
                          Remove
                        </Button>
                      </div>
                    {/if}
                  </li>
                {/each}
              </ul>
            </Card>
          {:else}
            <Card>
              <EmptyState
                title="Only you so far"
                description="People you invite show up here with their role."
              >
                <Button onclick={() => inviteInput?.focus()}>Invite someone</Button>
              </EmptyState>
            </Card>
          {/if}
        {:else if section === 'access'}
          <form novalidate onsubmit={(event) => save(event, 'access')}>
            <Card title="Access" actions={busy}>
              <div class="flex flex-col gap-6">
                <Field label="Who can deploy">
                  <Radio
                    label="Who can deploy"
                    bind:value={form.access.deploy}
                    disabled={loading}
                    options={[
                      { value: 'members', label: 'All members' },
                      {
                        value: 'admins',
                        label: 'Admins only',
                        description: 'Members can still open previews'
                      }
                    ]}
                  />
                </Field>
                <div class="flex flex-col gap-3">
                  <Checkbox
                    label="Require two-step sign-in"
                    hint="People without it are asked to set it up"
                    disabled={loading}
                    bind:checked={form.access.twoStep}
                  />
                  <Checkbox
                    label="Make previews public"
                    hint="Anyone with the link can open them"
                    disabled={loading}
                    bind:checked={form.access.previews}
                  />
                </div>
              </div>
              {#snippet footer()}{@render saveBar('access')}{/snippet}
            </Card>
          </form>
        {:else}
          <Card tone="danger" title="Delete workspace">
            {#if loading}
              <Skeleton width="70%" height="1.125rem" />
            {:else}
              <p class="text-callout text-muted">
                Deletes 8 apps, 5 databases and every backup. This can't be undone.
              </p>
            {/if}
            {#snippet footer()}
              <Button variant="danger" disabled={loading} onclick={() => (deleting = true)}>
                Delete workspace
              </Button>
            {/snippet}
          </Card>
        {/if}
      </div>
    </div>
  {/if}
</Example>

<ConfirmDialog
  bind:open={deleting}
  title="Delete {saved.general.name}"
  description="Every app goes offline right away and no backup is kept."
  confirmLabel="Delete workspace"
  confirmText={saved.general.address}
  onconfirm={removeWorkspace}
/>
