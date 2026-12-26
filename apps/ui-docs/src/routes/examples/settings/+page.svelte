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
  let saving = $state(false);
  let deleting = $state(false);
  let deleted = $state(false);

  let saved = $state({
    general: {
      name: 'Riverside Community Kitchen',
      address: 'riverside',
      about: 'Meals, deliveries and volunteer shifts for the east side of the river.',
      region: 'helsinki'
    },
    notifications: {
      failed: true,
      crashed: true,
      weekly: false,
      email: 'on-call-volunteers@riverside.example'
    },
    access: { deploy: 'members', twoStep: true, previews: false }
  });
  let draft = $state($state.snapshot(saved));
  let teams = $state({ filled: [...everyone], empty: [everyone[0]] });
  let invite = $state('');
  let inviteTried = $state(false);

  const members = $derived(view === 'empty' ? teams.empty : teams.filled);
  const current = $derived(sections.find((item) => item.id === section) ?? sections[0]);
  const dirty = (part: keyof typeof saved) =>
    JSON.stringify(draft[part]) !== JSON.stringify(saved[part]);
  const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
  const addressError = $derived(
    /^[a-z0-9-]{3,32}$/.test(draft.general.address)
      ? null
      : 'Use 3 to 32 lowercase letters, numbers and hyphens'
  );
  const emailError = $derived(
    isEmail(draft.notifications.email) ? null : 'Use a full address, like team@riverside.example'
  );
  const inviteError = $derived.by(() => {
    if (!inviteTried) return null;
    if (!isEmail(invite)) return 'Use a full address, like team@riverside.example';
    return members.some((member) => member.email === invite)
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

  let addressInput = $state<HTMLInputElement | null>(null);
  let emailInput = $state<HTMLInputElement | null>(null);
  let inviteInput = $state<HTMLInputElement | null>(null);

  function save(event: SubmitEvent, part: keyof typeof saved) {
    event.preventDefault();
    if (part === 'general' && addressError) return addressInput?.focus();
    if (part === 'notifications' && emailError) return emailInput?.focus();
    saving = true;
    setTimeout(() => {
      Object.assign(saved, { [part]: $state.snapshot(draft[part]) });
      saving = false;
      toasts.add({ title: `${current.label} saved`, color: 'success' });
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
      title: `Removed ${gone.name}`,
      color: 'success',
      duration: 8000,
      action: { label: 'Undo', onClick: () => team.splice(at, 0, gone) }
    });
  }

  function restore() {
    deleted = false;
    section = 'general';
    teams = { filled: [...everyone], empty: [everyone[0]] };
  }
</script>

{#snippet saveBar(part: keyof typeof saved)}
  <Button type="submit" variant="primary" loading={saving} disabled={!dirty(part)}>
    Save changes
  </Button>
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
  {:else if deleted}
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

        {#if view === 'loading'}
          <Card title={current.label}>
            <div class="flex flex-col gap-5">
              {#each ['30%', '22%', '36%'] as width (width)}
                <div class="flex flex-col gap-2">
                  <Skeleton {width} height="0.875rem" />
                  <Skeleton height="2rem" rounded="0.625rem" />
                </div>
              {/each}
            </div>
          </Card>
        {:else if section === 'general'}
          <form novalidate onsubmit={(event) => save(event, 'general')}>
            <Card title="General">
              <div class="flex flex-col gap-5">
                <Field label="Name">
                  <Input bind:value={draft.general.name} autocomplete="organization" />
                </Field>
                <Field label="Address" hint="Every app's address ends with it" error={addressError}>
                  <Input
                    bind:value={draft.general.address}
                    bind:element={addressInput}
                    suffix=".orchard.example"
                    mono
                  />
                </Field>
                <Field label="About" hint="People see this when they accept an invitation">
                  <Textarea bind:value={draft.general.about} rows={3} maxlength={160} counter />
                </Field>
                <Field label="Region" hint="New apps and databases start here">
                  <Dropdown
                    bind:value={draft.general.region}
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
          <form novalidate onsubmit={(event) => save(event, 'notifications')}>
            <Card title="Notifications">
              <div class="flex flex-col gap-5">
                <div class="flex flex-col gap-4">
                  <ToggleRow
                    label="Failed deploys"
                    hint="Sent once per failing commit"
                    bind:checked={draft.notifications.failed}
                  />
                  <ToggleRow
                    label="Crashed apps"
                    hint="Sent after three restarts in a row"
                    bind:checked={draft.notifications.crashed}
                  />
                  <ToggleRow
                    label="Weekly summary"
                    hint="Traffic, storage and cost, every Monday"
                    bind:checked={draft.notifications.weekly}
                  />
                </div>
                <Field label="Send to" error={emailError}>
                  <Input
                    type="email"
                    bind:value={draft.notifications.email}
                    bind:element={emailInput}
                    autocomplete="email"
                  />
                </Field>
              </div>
              {#snippet footer()}{@render saveBar('notifications')}{/snippet}
            </Card>
          </form>
        {:else if section === 'members'}
          <Card title="Invite someone">
            <form class="flex flex-col gap-3" novalidate onsubmit={sendInvite}>
              <Field label="Email" error={inviteError}>
                <Input
                  type="email"
                  bind:value={invite}
                  bind:element={inviteInput}
                  placeholder="sam@riverside.example"
                  autocomplete="off"
                />
              </Field>
              <div class="flex justify-end">
                <Button type="submit" variant="primary">Send invitation</Button>
              </div>
            </form>
          </Card>
          {#if members.length > 1}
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
              />
            </Card>
          {/if}
        {:else if section === 'access'}
          <form novalidate onsubmit={(event) => save(event, 'access')}>
            <Card title="Access">
              <div class="flex flex-col gap-6">
                <Field label="Who can deploy">
                  <Radio
                    label="Who can deploy"
                    bind:value={draft.access.deploy}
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
                    bind:checked={draft.access.twoStep}
                  />
                  <Checkbox
                    label="Make previews public"
                    hint="Anyone with the link can open them"
                    bind:checked={draft.access.previews}
                  />
                </div>
              </div>
              {#snippet footer()}{@render saveBar('access')}{/snippet}
            </Card>
          </form>
        {:else}
          <Card tone="danger" title="Delete workspace">
            <p class="text-callout text-muted">
              Deletes 8 apps, 5 databases and every backup. This can't be undone.
            </p>
            {#snippet footer()}
              <Button variant="danger" onclick={() => (deleting = true)}>Delete workspace</Button>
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
  onconfirm={() => (deleted = true)}
/>
