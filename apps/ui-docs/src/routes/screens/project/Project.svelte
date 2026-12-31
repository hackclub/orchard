<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    ActionRow,
    Alert,
    AppIcon,
    Avatar,
    Badge,
    Button,
    Card,
    Combobox,
    ConfirmDialog,
    Dialog,
    Dropdown,
    EmptyState,
    EnvVarEditor,
    Field,
    FieldGrid,
    FormActions,
    Grid,
    GridCell,
    ImageField,
    Input,
    ItemRow,
    ItemTile,
    List,
    ListRow,
    Menu,
    MenuItem,
    MenuLabel,
    MenuSeparator,
    PageHeader,
    PageLayout,
    ProjectBackdrop,
    Radio,
    RecentBuilds,
    RelativeTime,
    SearchField,
    SecretInput,
    SectionTitle,
    SegmentedControl,
    SelectTrigger,
    Skeleton,
    Sparkline,
    StatusDot,
    Swap,
    Table,
    Tabs,
    Textarea,
    ToneTile,
    envVarsToRaw,
    rawToEnvVars,
    resourceStatus,
    statusMeta,
    toasts,
    type EnvVarEditorRow,
    type EnvVarIssue,
    type RecentBuild,
    tip
  } from '@orchardlabs/ui';
  import {
    Box,
    Check,
    Crown,
    Database,
    Ellipsis,
    ExternalLink,
    Eye,
    Flag,
    FolderInput,
    KeyRound,
    Layers,
    LayoutTemplate,
    Palette,
    Pencil,
    Plus,
    RotateCw,
    Settings2,
    ShieldCheck,
    Star,
    Trash2,
    UserPlus,
    X
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Environment = { id: string; name: string; namespace: string };
  type Resource = {
    id: string;
    name: string;
    kind: 'app' | 'database';
    status: string;
    at: number;
    env: string;
    host?: string;
    detail?: string;
    stack?: string;
    template?: string;
  };
  type Stack = {
    id: string;
    name: string;
    status: string;
    at: number;
    services: { name: string; status: string }[];
    source: string;
    repo: string;
    error?: string;
  };
  type Role = 'admin' | 'member' | 'viewer';
  type Person = { name: string; email: string; imageUrl?: string };
  type Member = Person & { role: Role; owner?: boolean };
  type Invitation = { email: string; role: Role };
  type Credential = { registry: string; username: string };

  const now = Date.now();
  const ago = (minutes: number) => now - minutes * 60_000;
  const DAY = 1440;

  const seedEnvironments = (): Environment[] => [
    { id: 'production', name: 'Production', namespace: 'ysws-terra' },
    { id: 'preview', name: 'Preview', namespace: 'ysws-terra-preview' }
  ];

  const seedResources = (): Resource[] => [
    {
      id: 'worker',
      name: 'worker',
      kind: 'app',
      status: 'crashing',
      host: 'worker-arcade-leaderboard.orchard.my',
      detail: 'main',
      at: ago(13),
      env: 'production',
      stack: 'leaderboard'
    },
    {
      id: 'terra-client',
      name: 'terra-client',
      kind: 'app',
      status: 'running',
      host: 'terra.hackclub.com',
      detail: 'main',
      at: ago(5 * 60 + 5),
      env: 'production'
    },
    {
      id: 'game-server',
      name: 'game-server',
      kind: 'app',
      status: 'running',
      detail: 'ghcr.io/hackclub/terra-game-server:1.8.2',
      at: ago(2 * 60 + 5),
      env: 'production'
    },
    {
      id: 'terra-nephthys',
      name: 'terra-nephthys',
      kind: 'app',
      status: 'running',
      host: 'nephthys.hackclub.com',
      at: ago(20 * 60 + 5),
      env: 'production',
      template: 'Nephthys'
    },
    {
      id: 'leaderboard',
      name: 'leaderboard',
      kind: 'database',
      status: 'ready',
      detail: 'Postgres 16',
      at: ago(120 * DAY),
      env: 'production'
    },
    {
      id: 'terra-nephthys-db',
      name: 'terra-nephthys-db',
      kind: 'database',
      status: 'ready',
      detail: 'Postgres 16',
      at: ago(120 * DAY),
      env: 'production',
      template: 'Nephthys'
    },
    {
      id: 'terra-client-preview',
      name: 'terra-client',
      kind: 'app',
      status: 'running',
      host: 'preview.terra.hackclub.com',
      detail: 'next',
      at: ago(41),
      env: 'preview'
    }
  ];

  const cpuOf = ({ id, status }: Resource) => {
    const seed = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
    return Array.from({ length: 24 }, (_, i) =>
      status === 'crashing'
        ? (i + seed) % 6 < 4
          ? 180 + ((i * 37) % 60)
          : 0
        : Math.round(30 + (seed % 90) + 18 * Math.sin((i + seed) / 3) + ((seed * (i + 7)) % 14))
    );
  };
  const cpu = Object.fromEntries(seedResources().map((resource) => [resource.id, cpuOf(resource)]));

  const seedVariables = (): Record<string, EnvVarEditorRow[]> => ({
    production: [
      { key: 'NODE_ENV', value: 'production', secret: false },
      { key: 'SENTRY_DSN', value: '', secret: true }
    ],
    preview: [{ key: 'NODE_ENV', value: 'development', secret: false }]
  });

  const seedStacks = (): Stack[] => [
    {
      id: 'arcade',
      name: 'arcade',
      status: 'running',
      at: ago(41),
      services: [
        { name: 'web', status: 'running' },
        { name: 'api', status: 'running' },
        { name: 'redis', status: 'running' }
      ],
      source: 'hackclub/arcade · main · docker-compose.yml',
      repo: 'https://github.com/hackclub/arcade'
    },
    {
      id: 'leaderboard',
      name: 'leaderboard',
      status: 'building',
      at: ago(1),
      services: [
        { name: 'web', status: 'deploying' },
        { name: 'worker', status: 'running' },
        { name: 'scheduler', status: 'running' }
      ],
      source: 'hackclub/terra-leaderboard · next · deploy/compose.yaml',
      repo: 'https://github.com/hackclub/terra-leaderboard'
    },
    {
      id: 'metrics',
      name: 'metrics',
      status: 'failed',
      at: ago(DAY + 30),
      services: [{ name: 'grafana', status: 'failed' }],
      source: 'hackclub/metrics · main · compose.yaml',
      repo: 'https://github.com/hackclub/metrics',
      error: 'grafana: image grafana/grafana:11.9 not found'
    }
  ];

  const seedMembers = (): Member[] => [
    {
      name: 'Olive Park',
      email: 'olive@example.test',
      imageUrl: '/screens/olive.svg',
      role: 'admin',
      owner: true
    },
    {
      name: 'Alfie Doe',
      email: 'alfd@example.test',
      imageUrl: '/screens/alfd.webp',
      role: 'member'
    },
    {
      name: 'Kai Nakamura',
      email: 'kai@example.test',
      imageUrl: '/screens/kai.svg',
      role: 'member'
    }
  ];

  const colleagues: Person[] = [
    { name: 'Max Wofford', email: 'maxw@example.test', imageUrl: '/screens/max.svg' },
    { name: 'David Lin', email: 'dld@example.test' },
    { name: 'Nora Reyes', email: 'nora@example.test' }
  ];

  const builds: RecentBuild[] = [
    {
      id: 'b1',
      title: 'worker',
      context: 'terra',
      message: 'Retry Slack posts on 429',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(13),
      duration: '1m 12s',
      href: '/screens/app'
    },
    {
      id: 'b2',
      title: 'game-server',
      context: 'terra',
      message: 'Manual deploy',
      status: statusMeta('success', 'Succeeded'),
      at: ago(15),
      href: '/screens/app'
    },
    {
      id: 'b3',
      title: 'terra-client',
      context: 'terra',
      message: 'Bump prisma to 6.4',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(26),
      href: '/screens/app'
    }
  ];

  const roles = [
    {
      value: 'admin',
      label: 'Admin',
      description: 'Manage members and all resources',
      icon: ShieldCheck
    },
    {
      value: 'member',
      label: 'Member',
      description: 'Create and edit project resources',
      icon: Pencil
    },
    { value: 'viewer', label: 'Viewer', description: 'Read-only access', icon: Eye }
  ];
  const roleOptions = roles.map(({ value, label, icon }) => ({ value, label, icon }));

  const registries = [
    { value: 'ghcr.io', label: 'GitHub Packages (ghcr.io)' },
    { value: 'docker.io', label: 'Docker Hub' },
    { value: 'registry.gitlab.com', label: 'GitLab (registry.gitlab.com)' },
    { value: 'custom', label: 'Another registry' }
  ];

  const versionColumns = [
    { id: 'name', label: 'Database', width: 'minmax(11rem, 1fr)', sortable: true },
    { id: 'version', label: 'Version', width: 'minmax(11rem, 0.6fr)' },
    { id: 'vulnerabilities', label: 'Vulnerabilities', width: 'minmax(8rem, 0.6fr)' },
    { id: 'action', label: 'Update', width: 'minmax(8rem, 0.4fr)' }
  ];

  const uid = $props.id();
  const filled = () => view !== 'empty';

  let project = $state({
    name: 'terra',
    description: 'Arcade leaderboard and game servers',
    owner: 'YSWS',
    image: '/screens/terra.webp' as string | null,
    background: '/screens/terra-banner.webp' as string | null
  });
  let environments = $state(seedEnvironments());
  let defaultEnv = $state('production');
  let env = $state('production');
  let resources = $state(filled() ? seedResources() : []);
  let saved = $state<Record<string, EnvVarEditorRow[]>>(filled() ? seedVariables() : {});
  let stacks = $state(filled() ? seedStacks() : []);
  let members = $state(filled() ? seedMembers() : seedMembers().slice(0, 1));
  let invitations = $state<Invitation[]>([]);
  let credentials = $state<Credential[]>([]);
  let transferTo = $state<string | null>(null);
  let deleted = $state(false);

  let tab = $state('overview');
  let query = $state('');

  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (work: () => void) => timers.push(setTimeout(work, 2500));
  onDestroy(() => timers.forEach(clearTimeout));

  const done = (title: string, undo?: () => void) =>
    toasts.add({
      title,
      color: 'success',
      action: undo && { label: 'Undo', onClick: undo }
    });

  const envName = $derived(environments.find(({ id }) => id === env)?.name ?? '');
  const inEnv = $derived(resources.filter((resource) => resource.env === env));
  const wanted = $derived(query.trim().toLowerCase());
  const shown = $derived(
    inEnv.filter(({ name, host, detail, status }) =>
      [name, host, detail, status].some((text) => text?.toLowerCase().includes(wanted))
    )
  );
  const databases = $derived(inEnv.filter(({ kind }) => kind === 'database'));
  const templated = $derived(resources.filter(({ template }) => template));
  const secured = $derived(resources.filter(({ kind }) => kind === 'database'));
  const failing = $derived(
    resources.filter(({ status }) => resourceStatus(status).kind === 'error')
  );

  const ready = $derived(view === 'filled');
  const tabs = $derived([
    { id: 'overview', label: 'Overview', count: ready ? inEnv.length : undefined },
    { id: 'variables', label: 'Variables' },
    { id: 'compose', label: 'Compose', count: (ready && stacks.length) || undefined },
    ...(templated.length
      ? [{ id: 'templates', label: 'Templates', count: ready ? 1 : undefined }]
      : []),
    { id: 'members', label: 'Members', count: ready ? members.length : undefined },
    ...(secured.length ? [{ id: 'security', label: 'Security' }] : []),
    { id: 'settings', label: 'Settings' }
  ]);

  const health = $derived.by(() => {
    if (view === 'loading') return { tone: 'neutral' as const, status: 'Loading' };
    if (view === 'error') return { tone: 'neutral' as const, status: 'Status unavailable' };
    if (failing.length === 1)
      return {
        tone: 'error' as const,
        status: `${failing[0].name} is ${resourceStatus(failing[0].status).label.toLowerCase()}`
      };
    const busy = resources.filter(
      ({ status }) => resourceStatus(status).kind === 'progress'
    ).length;
    if (busy) return { tone: 'progress' as const, status: `${busy} restarting` };
    if (!resources.length) return { tone: 'neutral' as const, status: 'Nothing deployed yet' };
    return { tone: 'success' as const, status: 'All running' };
  });

  const envStatus = (id: string) => statusMeta(id === 'production' ? 'success' : 'neutral', '');

  function setStatus(id: string, status: string) {
    const resource = resources.find((entry) => entry.id === id);
    if (resource) resource.status = status;
  }

  function restart(resource: Resource) {
    setStatus(resource.id, 'restarting');
    done(`Restarting ${resource.name}`);
    later(() => setStatus(resource.id, 'running'));
  }

  async function copyUrl(host: string) {
    try {
      await navigator.clipboard.writeText(`https://${host}`);
      done('URL copied');
    } catch {
      toasts.add({ title: 'URL not copied', description: `https://${host}`, color: 'error' });
    }
  }

  let checkpointing = $state(false);

  function checkpoint() {
    checkpointing = true;
    timers.push(
      setTimeout(() => {
        checkpointing = false;
        done(
          databases.length === 1 ? '1 checkpoint taken' : `${databases.length} checkpoints taken`
        );
      }, 900)
    );
  }

  let managing = $state(false);
  let newEnv = $state('');
  let renaming = $state<string | null>(null);
  let newName = $state('');
  let envToDelete = $state<Environment | null>(null);
  let deletingEnv = $state(false);

  const slugOf = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const newEnvId = $derived(slugOf(newEnv));
  const envTaken = $derived(environments.some(({ id }) => id === newEnvId));

  function createEnv(event: SubmitEvent) {
    event.preventDefault();
    if (!newEnvId || envTaken) return;
    environments.push({
      id: newEnvId,
      name: newEnv.trim(),
      namespace: `ysws-terra-${newEnvId}`
    });
    newEnv = '';
    done('Environment created');
  }

  function rename(environment: Environment) {
    if (newName.trim() && newName.trim() !== environment.name) {
      environment.name = newName.trim();
      done('Environment renamed');
    }
    renaming = null;
  }

  function deleteEnv() {
    const gone = envToDelete;
    if (!gone) return;
    environments = environments.filter(({ id }) => id !== gone.id);
    resources = resources.filter((resource) => resource.env !== gone.id);
    if (env === gone.id) switchEnv(defaultEnv);
    done('Environment deleted');
  }

  const copyRows = (list: EnvVarEditorRow[] = []) => list.map((row) => ({ ...row }));

  let rows = $state(copyRows(saved.production));
  let raw = $state('');
  let mode = $state<'grid' | 'raw'>('grid');
  let started = $state(false);

  const stored = $derived(
    new Set((saved[env] ?? []).filter(({ secret }) => secret).map(({ key }) => key))
  );
  const named = $derived(
    (mode === 'raw'
      ? rawToEnvVars(raw).map((row) => ({ ...row, secret: stored.has(row.key) }))
      : rows
    ).filter(({ key }) => key.trim())
  );
  const print = (list: EnvVarEditorRow[]) =>
    JSON.stringify(list.map(({ key, value, secret }) => [key.trim(), value, !!secret]));
  const dirty = $derived(print(named) !== print(saved[env] ?? []));
  const issues = $derived.by(() => {
    const found: Record<string, EnvVarIssue[]> = {};
    const seen: string[] = [];
    for (const { key } of named) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))
        found[key] = [
          { tone: 'error', text: 'Use letters, digits and underscores. Start with a letter.' }
        ];
      else if (seen.includes(key))
        found[key] = [{ tone: 'error', text: 'This name is set more than once.' }];
      seen.push(key);
    }
    return new Map(Object.entries(found));
  });

  function loadVariables() {
    rows = copyRows(saved[env]);
    raw = envVarsToRaw(rows);
    started = false;
  }

  function switchEnv(id: string) {
    env = id;
    loadVariables();
  }

  function switchMode(next: string) {
    if (next === mode) return;
    if (next === 'raw') raw = envVarsToRaw(rows);
    else rows = copyRows(named);
    started = true;
    mode = next as typeof mode;
  }

  function saveVariables() {
    const before = saved[env];
    const target = env;
    saved[env] = named.map(({ key, value, secret }) => ({
      key: key.trim(),
      value: secret ? '' : value,
      secret
    }));
    loadVariables();
    done('Shared variables saved', () => {
      saved[target] = before ?? [];
      if (env === target) loadVariables();
    });
  }

  function redeploy(stack: Stack) {
    stack.status = 'building';
    stack.error = undefined;
    done(`Redeploying ${stack.name}`);
    later(() => {
      const current = stacks.find(({ id }) => id === stack.id);
      if (!current) return;
      current.status = 'running';
      current.services.forEach((service) => (service.status = 'running'));
    });
  }

  let inviting = $state(false);
  let step = $state<'people' | 'role'>('people');
  let picks = $state<Person[]>([]);
  let search = $state('');
  let role = $state('member');

  const known = $derived(
    [...members, ...invitations, ...picks].map(({ email }) => email.toLowerCase())
  );
  const candidates = $derived(colleagues.filter(({ email }) => !known.includes(email)));
  const typedEmail = $derived(search.trim().toLowerCase());
  const canInvite = $derived(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typedEmail) && !known.includes(typedEmail)
  );

  function openInvite() {
    picks = [];
    search = '';
    role = 'member';
    step = 'people';
    inviting = true;
  }

  function pick(email: string) {
    search = '';
    if (!email || known.includes(email)) return;
    picks.push(colleagues.find((person) => person.email === email) ?? { name: '', email });
  }

  function addPeople() {
    const added = picks.filter(({ name }) => name);
    const invited = picks.filter(({ name }) => !name);
    members.push(...added.map((person) => ({ ...person, role: role as Role })));
    invitations.push(...invited.map(({ email }) => ({ email, role: role as Role })));
    inviting = false;
    done(
      [added.length && `${added.length} added`, invited.length && `${invited.length} invited`]
        .filter(Boolean)
        .join(', ')
    );
  }

  function changeRole(member: Member, next: string) {
    const before = member.role;
    if (next === before) return;
    member.role = next as Role;
    done('Role updated', () => (member.role = before));
  }

  function removeMember(member: Member) {
    const before = [...members];
    members = members.filter(({ email }) => email !== member.email);
    done('Member removed', () => (members = before));
  }

  function revoke(invitation: Invitation) {
    const before = [...invitations];
    invitations = invitations.filter(({ email }) => email !== invitation.email);
    done('Invitation revoked', () => (invitations = before));
  }

  let addingCredential = $state(false);
  let registry = $state('ghcr.io');
  let host = $state('');
  let username = $state('');
  let token = $state('');

  const registryHost = $derived(registry === 'custom' ? host.trim() : registry);

  function editCredential(credential?: Credential) {
    const preset = registries.some(({ value }) => value === credential?.registry);
    registry = credential ? (preset ? credential.registry : 'custom') : 'ghcr.io';
    host = credential && !preset ? credential.registry : '';
    username = credential?.username ?? '';
    token = '';
    addingCredential = true;
  }

  function saveCredential(event: SubmitEvent) {
    event.preventDefault();
    if (!registryHost || !username.trim() || !token) return;
    credentials = [
      ...credentials.filter((credential) => credential.registry !== registryHost),
      { registry: registryHost, username: username.trim() }
    ];
    addingCredential = false;
    done('Registry credential saved');
  }

  function removeCredential(credential: Credential) {
    const before = [...credentials];
    credentials = credentials.filter((entry) => entry.registry !== credential.registry);
    done('Registry credential removed', () => (credentials = before));
  }

  let transferring = $state(false);
  let newOwner = $state('');
  let moving = $state(false);
  let organization = $state('');
  let deleting = $state(false);

  function requestTransfer() {
    transferTo = newOwner;
    transferring = false;
    newOwner = '';
    done('Transfer requested');
  }

  function cancelTransfer() {
    transferTo = null;
    done('Transfer canceled');
  }

  function move() {
    const before = project.owner;
    project.owner = organization;
    moving = false;
    organization = '';
    done('Project moved', () => (project.owner = before));
  }

  let customizing = $state(false);
  let draft = $state({
    name: '',
    description: '',
    image: null as string | null,
    background: null as string | null
  });

  function customize() {
    const { name, description, image, background } = project;
    draft = { name, description, image, background };
    customizing = true;
  }

  function saveProject(event: SubmitEvent) {
    event.preventDefault();
    project = { ...project, ...draft, name: draft.name.trim() || project.name };
    customizing = false;
    done('Project updated');
  }

  const upload = async (file: File) => URL.createObjectURL(file);
</script>

{#snippet backdrop()}
  {#if project.background && !deleted}
    <div
      class="absolute inset-0 [--backdrop-veil:linear-gradient(to_bottom,color-mix(in_oklab,var(--bg-app)_84%,transparent)_0%,color-mix(in_oklab,var(--bg-app)_90%,transparent)_22%,color-mix(in_oklab,var(--bg-app)_96%,transparent)_42%,var(--bg-app)_70%)]"
    >
      <ProjectBackdrop name={project.name} image={project.background} />
    </div>
  {/if}
{/snippet}

{#snippet mark(build: RecentBuild, size: 'sm' | 'md')}
  <AppIcon name={build.context ?? build.title} kind="project" {size} />
{/snippet}

{#snippet resourceList()}
  {#if shown.length}
    <List label="Resources">
      {#each shown as resource (resource.id)}
        {@const isApp = resource.kind === 'app'}
        {#snippet meta()}
          <span class="flex items-center gap-3">
            {#if cpu[resource.id]}
              <span class="hidden w-14 @xl:block">
                <Sparkline
                  values={cpu[resource.id]}
                  height={16}
                  tone="neutral"
                  label="CPU, last hour"
                />
              </span>
            {/if}
            <span class="min-w-18 text-right"><RelativeTime date={resource.at} /></span>
          </span>
        {/snippet}
        {#snippet menu()}
          {#if resource.host}
            {@const address = resource.host}
            <MenuItem icon={ExternalLink} href="https://{address}" target="_blank">Visit</MenuItem>
            <MenuItem onclick={() => copyUrl(address)}>Copy URL</MenuItem>
          {/if}
          <MenuItem icon={RotateCw} onclick={() => restart(resource)}>Restart</MenuItem>
          <MenuItem href="/screens/app">View deploys</MenuItem>
        {/snippet}
        <ItemRow
          name={resource.name}
          icon={isApp ? Box : Database}
          image={isApp ? undefined : '/screens/postgres.svg'}
          status={resourceStatus(resource.status)}
          address={resource.host}
          detail={resource.detail}
          tags={[
            ...(resource.stack
              ? [
                  {
                    label: resource.stack,
                    icon: Layers,
                    tooltip: `Part of the ${resource.stack} compose stack`
                  }
                ]
              : []),
            ...(resource.template
              ? [
                  {
                    label: resource.template,
                    icon: LayoutTemplate,
                    tooltip: `Made from the ${resource.template} template`
                  }
                ]
              : [])
          ]}
          href={isApp ? '/screens/app' : '/screens/database'}
          {meta}
          menu={isApp ? menu : undefined}
        />
      {/each}
    </List>
  {:else if wanted}
    <EmptyState
      kind="filtered"
      title="No apps match “{query.trim()}”"
      clearLabel="Clear search"
      onclear={() => {
        query = '';
        document.getElementById('project-search')?.focus();
      }}
    />
  {:else}
    <EmptyState
      title="Nothing in {envName} yet"
      description="Deploy a repo, an image or a database to get started."
    >
      {#snippet icon()}<Box />{/snippet}
      <Button variant="primary" icon={Plus} href="/screens/new-app">New app</Button>
    </EmptyState>
  {/if}
{/snippet}

{#snippet overview()}
  <div class="flex flex-col gap-(--gap-card)">
    {#if ready && failing.length}
      <Alert tone="error">
        {#if failing.length === 1}
          <span class="font-medium">{failing[0].name}</span> keeps crashing
        {:else}
          <span class="font-medium">{failing.length} apps are failing:</span>
          {failing.map(({ name }) => name).join(', ')}
        {/if}
        {#snippet actions()}
          <Button size="sm" variant="secondary" href="/screens/logs">Open logs</Button>
        {/snippet}
      </Alert>
    {/if}
    <Grid align="start">
      <GridCell span={view === 'empty' ? 12 : 8} sm={6}>
        <div class="flex min-w-0 flex-col gap-3">
          {@render filters()}
          {@render resourceList()}
        </div>
      </GridCell>
      {#if view !== 'empty'}
        <GridCell span={4} sm={6}><RecentBuilds {builds} meta="Today" {mark} /></GridCell>
      {/if}
    </Grid>
  </div>
{/snippet}

{#snippet variables()}
  <div class="flex flex-col gap-4">
    <SectionTitle size="md" title="Shared variables" count={named.length || undefined}>
      {#snippet actions()}
        {@render environment()}
        <SegmentedControl
          label="Editor mode"
          size="sm"
          options={[
            { value: 'grid', label: 'Editor' },
            { value: 'raw', label: 'Raw' }
          ]}
          bind:value={() => mode, switchMode}
        />
      {/snippet}
    </SectionTitle>
    {#if !saved[env]?.length && !started}
      <EmptyState
        title="No shared variables in {envName}"
        description="Every app in this environment can read them."
      >
        {#snippet icon()}<KeyRound />{/snippet}
        <Button
          variant="primary"
          icon={Plus}
          onclick={() => {
            rows = [{ key: '', value: '', secret: false }];
            started = true;
          }}>Add variable</Button
        >
      </EmptyState>
    {:else}
      <EnvVarEditor
        bind:rows
        bind:raw
        {mode}
        secrets
        {stored}
        {issues}
        reference={(key) => `\${{shared.${key}}}`}
        confirmSecret
      />
      {#if mode === 'raw' && issues.size}
        <Alert tone="error">
          {#each issues as [key, list] (key)}<p>{key}: {list[0].text}</p>{/each}
        </Alert>
      {/if}
      <FormActions>
        <Button variant="ghost" disabled={!dirty} onclick={loadVariables}>Discard</Button>
        <Button variant="primary" disabled={!dirty || issues.size > 0} onclick={saveVariables}>
          Save
        </Button>
      </FormActions>
    {/if}
  </div>
{/snippet}

{#snippet word(status: string)}
  {@const { kind, label } = resourceStatus(status)}
  {#if kind === 'error'}
    <span class="text-caption font-medium text-error">{label}</span>
  {:else if kind === 'progress'}
    <span class="text-caption font-medium text-warning">{label}</span>
  {/if}
{/snippet}

{#snippet services(list: { name: string; status: string }[])}
  <span class="min-w-0 shrink-0 max-w-full truncate @max-lg:shrink">
    {#each list as { name, status }, i (name)}
      {@const { kind, label } = resourceStatus(status)}
      {i ? ', ' : ''}{name}{#if kind === 'progress'}{' '}<span class="font-medium text-warning"
          >{label.toLowerCase()}</span
        >{/if}{/each}
  </span>
{/snippet}

{#snippet compose()}
  {#if stacks.length}
    <div class="flex flex-col gap-3">
      <SectionTitle size="md" title="Stacks" count={stacks.length}>
        {#snippet actions()}
          <Button size="sm" icon={Plus} href="/screens/new-app">New stack</Button>
        {/snippet}
      </SectionTitle>
      <List label="Compose stacks">
        {#each stacks as stack (stack.id)}
          <ListRow title={stack.name} href="/screens/app">
            {#snippet leading()}<ItemTile icon={Layers} />{/snippet}
            {#snippet titleSuffix()}{@render word(stack.status)}{/snippet}
            {#snippet subtitle()}
              {#if stack.error}
                <span class="truncate text-error" {@attach tip(() => stack.error)}
                  >{stack.error}</span
                >
              {:else}
                {@render services(stack.services)}
                <span aria-hidden="true">·</span>
                <span class="min-w-0 truncate text-faint" {@attach tip(() => stack.source)}
                  >{stack.source}</span
                >
              {/if}
            {/snippet}
            {#snippet trailing()}<RelativeTime date={stack.at} />{/snippet}
            {#snippet actions()}
              <Menu placement="bottom-end" label="Actions for {stack.name}">
                {#snippet trigger(props)}
                  <Button
                    {...props}
                    size="sm"
                    variant="ghost"
                    icon={Ellipsis}
                    label="Actions for {stack.name}"
                  />
                {/snippet}
                <MenuItem icon={RotateCw} onclick={() => redeploy(stack)}>Redeploy</MenuItem>
                <MenuItem icon={ExternalLink} href={stack.repo} target="_blank">
                  Open repository
                </MenuItem>
                <MenuSeparator />
                <MenuLabel>Services</MenuLabel>
                {#each stack.services as service (service.name)}
                  <MenuItem href="/screens/app" plain>
                    {#snippet leading()}
                      <StatusDot meta={resourceStatus(service.status)} />
                    {/snippet}
                    {service.name}
                  </MenuItem>
                {/each}
              </Menu>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </div>
  {:else}
    <EmptyState
      title="No compose stacks"
      description="Each service in the file becomes its own app."
    >
      {#snippet icon()}<Layers />{/snippet}
      <Button variant="primary" icon={Plus} href="/screens/new-app">Deploy compose file</Button>
    </EmptyState>
  {/if}
{/snippet}

{#snippet templates()}
  <div class="flex flex-col gap-3">
    <SectionTitle size="md" title="Deployed" count={1}>
      {#snippet actions()}
        <Button size="sm" icon={Plus} href="/screens/new-app">Deploy a template</Button>
      {/snippet}
    </SectionTitle>
    <List label="Templates">
      <ListRow title="terra-nephthys" href="/screens/app">
        {#snippet leading()}<ItemTile icon={LayoutTemplate} />{/snippet}
        {#snippet subtitle()}
          {@render services(templated)}
          <span aria-hidden="true">·</span>
          <span class="min-w-0 truncate text-faint">Nephthys</span>
        {/snippet}
        {#snippet trailing()}<RelativeTime date={ago(6 * DAY + 30)} />{/snippet}
        {#snippet actions()}
          <Menu placement="bottom-end" label="Actions for terra-nephthys">
            {#snippet trigger(props)}
              <Button
                {...props}
                size="sm"
                variant="ghost"
                icon={Ellipsis}
                label="Actions for terra-nephthys"
              />
            {/snippet}
            <MenuLabel>Resources</MenuLabel>
            {#each templated as resource (resource.id)}
              <MenuItem href={resource.kind === 'app' ? '/screens/app' : '/screens/database'} plain>
                {#snippet leading()}
                  <StatusDot meta={resourceStatus(resource.status)} />
                {/snippet}
                {resource.name}
              </MenuItem>
            {/each}
          </Menu>
        {/snippet}
      </ListRow>
    </List>
  </div>
{/snippet}

{#snippet people()}
  <div class="flex flex-col gap-6">
    {#if transferTo}
      <Alert tone="info" title="Ownership transfer pending">
        Nothing changes until {transferTo} accepts.
        {#snippet actions()}
          <Button size="sm" onclick={cancelTransfer}>Cancel request</Button>
        {/snippet}
      </Alert>
    {/if}
    <div class="flex flex-col gap-3">
      <SectionTitle size="md" title="Members" count={members.length}>
        {#snippet actions()}
          <Button size="sm" icon={UserPlus} onclick={openInvite}>Add people</Button>
        {/snippet}
      </SectionTitle>
      <List label="Members">
        {#each members as member (member.email)}
          <ListRow title={member.name} subtitle={member.email} pinned presence>
            {#snippet leading()}<Avatar user={member} seed={member.email} size={32} />{/snippet}
            {#snippet titleSuffix()}{#if member.owner}<Badge>Owner</Badge>{/if}{/snippet}
            {#snippet actions()}
              <span class="flex items-center gap-1">
                <span class="flex w-32 justify-end @lg:w-34 [&>:not([popover])]:w-full">
                  <Dropdown
                    bind:value={() => member.role, (next) => changeRole(member, next)}
                    options={roleOptions}
                    size="sm"
                    placement="bottom-end"
                    ariaLabel="Role for {member.name}"
                  />
                </span>
                <span class="flex w-8 justify-center">
                  {#if !member.owner}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      label="Remove {member.name}"
                      onclick={() => removeMember(member)}
                    />
                  {:else if !transferTo}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Crown}
                      label="Transfer ownership"
                      onclick={() => (transferring = true)}
                    />
                  {/if}
                </span>
              </span>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </div>
    {#if invitations.length}
      <div class="flex flex-col gap-3">
        <SectionTitle size="md" title="Invitations" count={invitations.length} />
        <List label="Invitations">
          {#each invitations as invitation (invitation.email)}
            <ListRow title={invitation.email} subtitle="Expires in 7 days" pinned presence>
              {#snippet leading()}
                <Avatar seed={invitation.email} mood="sleepy" size={32} />
              {/snippet}
              {#snippet actions()}
                <span class="flex items-center gap-3">
                  <span class="text-callout text-muted">
                    {roles.find(({ value }) => value === invitation.role)?.label}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={X}
                    label="Revoke the invitation for {invitation.email}"
                    onclick={() => revoke(invitation)}
                  />
                </span>
              {/snippet}
            </ListRow>
          {/each}
        </List>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet security()}
  <div class="flex flex-col gap-6">
    <Card title="Postgres updates">
      <ActionRow
        label="Automatic minor updates"
        hint="Off for this organization. Databases stay on their release until someone updates them here."
      >
        <Button size="sm" variant="ghost" href="/screens/org-settings">Organization settings</Button
        >
      </ActionRow>
    </Card>
    <section class="flex min-w-0 flex-col gap-3" aria-label="Databases">
      <SectionTitle size="md" title="Databases" count={secured.length}>
        {#snippet actions()}
          <span class="text-caption text-faint">
            From postgresql.org, checked <RelativeTime date={ago(125)} />
          </span>
        {/snippet}
      </SectionTitle>
      <Table
        label="Database security"
        columns={versionColumns}
        rows={secured}
        rowKey={({ id }) => id}
        rowLabel={({ name }) => name}
        rowHref={() => '/screens/database'}
      >
        {#snippet cell(row, column)}
          {#if column.id === 'name'}
            <span class="flex min-w-0 items-center gap-2 text-body font-medium text-fg">
              <StatusDot
                meta={resourceStatus(row.status)}
                label={resourceStatus(row.status).label}
              />
              <span class="truncate">{row.name}</span>
            </span>
          {:else if column.id === 'version'}
            <span class="flex flex-col">
              <span class="text-callout text-fg">Postgres 16.11</span>
              <span class="text-caption text-muted">Supported until Nov 2028</span>
            </span>
          {:else}
            <span class="text-caption text-muted">
              {column.id === 'action' ? 'Up to date' : 'None known'}
            </span>
          {/if}
        {/snippet}
      </Table>
    </section>
  </div>
{/snippet}

{#snippet settings()}
  <div class="flex flex-col gap-4">
    {#snippet addCredential()}
      <Button size="sm" icon={Plus} onclick={() => editCredential()}>Add</Button>
    {/snippet}
    {#snippet credentialList()}
      <List inset={false} label="Registry credentials">
        {#each credentials as credential (credential.registry)}
          <ListRow title={credential.registry} subtitle={credential.username} flush pinned presence>
            {#snippet leading()}<ToneTile size={32}><KeyRound size={16} /></ToneTile>{/snippet}
            {#snippet actions()}
              <span class="flex items-center gap-2">
                <Button size="sm" onclick={() => editCredential(credential)}>Replace</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  label="Remove {credential.registry} credential"
                  onclick={() => removeCredential(credential)}
                />
              </span>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {/snippet}
    <Card
      title="Registry credentials"
      actions={addCredential}
      children={credentials.length ? credentialList : undefined}
    />
    <Card title="Danger zone" tone="danger">
      <div class="flex flex-col gap-3">
        <ActionRow
          label="Transfer ownership"
          hint={transferTo ? `Waiting on ${transferTo} to accept.` : null}
        >
          {#if transferTo}
            <Button size="sm" onclick={cancelTransfer}>Cancel request</Button>
          {:else}
            <Button size="sm" variant="danger" icon={Crown} onclick={() => (transferring = true)}
              >Transfer</Button
            >
          {/if}
        </ActionRow>
        <ActionRow label="Move to another organization">
          <Button size="sm" variant="danger" icon={FolderInput} onclick={() => (moving = true)}>
            Move
          </Button>
        </ActionRow>
        <ActionRow label="Delete project">
          <Button size="sm" variant="danger" icon={Trash2} onclick={() => (deleting = true)}>
            Delete
          </Button>
        </ActionRow>
      </div>
    </Card>
  </div>
{/snippet}

{#snippet environment()}
  <Menu placement="bottom-end" size="lg" label="Environment">
    {#snippet trigger(props, open)}
      <SelectTrigger {...props} {open} value={envName}>
        {#snippet leading()}<StatusDot meta={envStatus(env)} size={8} />{/snippet}
      </SelectTrigger>
    {/snippet}
    {#each environments as environment (environment.id)}
      <MenuItem checked={environment.id === env} onclick={() => switchEnv(environment.id)}>
        {#snippet leading()}
          <StatusDot meta={envStatus(environment.id)} size={8} />
        {/snippet}
        <span class="flex min-w-0 items-center gap-2">
          <span class="truncate">{environment.name}</span>
          {#if environment.id === defaultEnv}<Badge>Default</Badge>{/if}
        </span>
      </MenuItem>
    {/each}
    <MenuSeparator />
    <MenuItem icon={Settings2} onclick={() => (managing = true)}>Manage environments</MenuItem>
  </Menu>
{/snippet}

{#snippet filters()}
  <div class="flex min-w-0 items-center gap-2">
    {#if tab === 'overview'}
      <div class="min-w-0 flex-1">
        <SearchField id="project-search" placeholder="Search" bind:value={query} />
      </div>
    {/if}
    <div class="ml-auto flex shrink-0 items-center gap-2">
      {@render environment()}
      {#if tab === 'overview' && databases.length}
        <Menu placement="bottom-end" label="More actions">
          {#snippet trigger(props)}
            <Button
              {...props}
              variant="ghost"
              icon={Ellipsis}
              label="More actions"
              loading={checkpointing}
            />
          {/snippet}
          <MenuItem
            icon={Flag}
            description="A restore point for {databases.length === 1
              ? 'the database'
              : `all ${databases.length} databases`} in {envName}"
            onclick={checkpoint}
          >
            Checkpoint all databases
          </MenuItem>
        </Menu>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet head()}
  <PageHeader
    title={project.name}
    description={[project.owner, project.description].filter(Boolean).join(' · ')}
    status={ready && failing.length ? undefined : statusMeta(health.tone, health.status)}
    collapseLabel="Project actions"
  >
    {#snippet icon()}
      <AppIcon name={project.name} kind="project" icon={project.image} size="md" />
    {/snippet}
    {#snippet actions()}
      <Button variant="ghost" icon={Palette} label="Customize" onclick={customize} />
      {#if resources.length}
        <Button icon={ExternalLink} href="https://terra.hackclub.com" target="_blank">Visit</Button>
      {/if}
      <Button variant="primary" icon={Plus} href="/screens/new-app">New app</Button>
    {/snippet}
  </PageHeader>
  <div class="flex min-w-0">
    <Tabs label="Project sections" {tabs} bind:value={tab} />
  </div>
{/snippet}

{#snippet section()}
  {#if tab === 'overview'}{@render overview()}
  {:else if tab === 'variables'}{@render variables()}
  {:else if tab === 'compose'}{@render compose()}
  {:else if tab === 'templates'}{@render templates()}
  {:else if tab === 'members'}{@render people()}
  {:else if tab === 'security'}{@render security()}
  {:else}{@render settings()}{/if}
{/snippet}

<Shell active="apps" {backdrop}>
  {#if deleted}
    <PageLayout>
      {#snippet header()}<PageHeader title={project.name} />{/snippet}
      <EmptyState title="This project was deleted">
        {#snippet icon()}<Trash2 />{/snippet}
        <Button variant="primary" href="/screens/your-apps">Go to your apps</Button>
      </EmptyState>
    </PageLayout>
  {:else}
    <PageLayout header={head}>
      {#if view === 'loading'}
        <div role="status" aria-label="Loading {project.name}">
          <Skeleton class="@container relative min-w-0">{@render section()}</Skeleton>
        </div>
      {:else if view === 'error'}
        <EmptyState
          kind="error"
          title="Couldn't load this project"
          description="Check your connection, then try again. Apps that are running are not affected."
          onretry={retry}
        />
      {:else}
        <div class="@container relative min-w-0">
          <Swap key={tab}>
            {@render section()}
          </Swap>
        </div>
      {/if}
    </PageLayout>
  {/if}
</Shell>

<Dialog bind:open={customizing} title="Customize project">
  <form id="{uid}-customize" class="flex flex-col gap-(--gap-field)" onsubmit={saveProject}>
    <Field label="Name">
      <Input size="lg" maxlength={255} placeholder={project.name} bind:value={draft.name} />
    </Field>
    <Field label="Description">
      <Textarea size="lg" rows={2} autoGrow bind:value={draft.description} />
    </Field>
    <Field label="Icon">
      <ImageField bind:value={draft.image} {upload}>
        {#snippet fallback()}
          <AppIcon name={draft.name || project.name} kind="project" size="lg" />
        {/snippet}
      </ImageField>
    </Field>
    <Field label="Background">
      <ImageField shape="wide" bind:value={draft.background} {upload} />
    </Field>
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (customizing = false)}>Cancel</Button>
    <Button type="submit" form="{uid}-customize" variant="primary">Save</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={managing} title="Environments">
  <List inset={false} label="Environments">
    {#each environments as environment (environment.id)}
      {#if renaming === environment.id}
        <form
          class="flex items-center gap-2 py-2"
          onsubmit={(event) => {
            event.preventDefault();
            rename(environment);
          }}
        >
          <div class="min-w-0 flex-1">
            <Input size="sm" label="Environment name" bind:value={newName} />
          </div>
          <Button type="submit" size="sm" variant="ghost" icon={Check} label="Save name" />
          <Button
            size="sm"
            variant="ghost"
            icon={X}
            label="Cancel rename"
            onclick={() => (renaming = null)}
          />
        </form>
      {:else}
        <ListRow title={environment.name} subtitle={environment.namespace} flush pinned>
          {#snippet leading()}<StatusDot meta={envStatus(environment.id)} size={8} />{/snippet}
          {#snippet titleSuffix()}
            {#if environment.id === defaultEnv}<Badge>Default</Badge>{/if}
          {/snippet}
          {#snippet actions()}
            <span class="flex items-center">
              <Button
                size="sm"
                variant="ghost"
                icon={Pencil}
                label="Rename {environment.name}"
                onclick={() => {
                  renaming = environment.id;
                  newName = environment.name;
                }}
              />
              {#if environment.id !== defaultEnv}
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Star}
                  label="Make {environment.name} the default"
                  onclick={() => {
                    defaultEnv = environment.id;
                    done('Default environment changed');
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  label="Delete {environment.name}"
                  onclick={() => {
                    envToDelete = environment;
                    deletingEnv = true;
                  }}
                />
              {/if}
            </span>
          {/snippet}
        </ListRow>
      {/if}
    {/each}
  </List>
  {#snippet footer()}
    <form class="flex w-full items-start gap-2" onsubmit={createEnv}>
      <div class="min-w-0 flex-1">
        <Input label="New environment name" placeholder="staging" bind:value={newEnv} />
        {#if envTaken}
          <p class="mt-1 text-caption text-error" role="alert">This name is already in use.</p>
        {/if}
      </div>
      <Button type="submit" variant="primary" icon={Plus} disabled={!newEnvId || envTaken}>
        Create environment
      </Button>
    </form>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={deletingEnv}
  title="Delete {envToDelete?.name}"
  description="Every app and database in it is deleted, with its data and backups."
  confirmText={envToDelete?.name}
  confirmLabel="Delete environment"
  onconfirm={deleteEnv}
/>

<Dialog bind:open={inviting} title={step === 'people' ? 'Add people' : 'Choose a role'}>
  <Swap key={step}>
    {#if step === 'people'}
      <div class="flex flex-col gap-4">
        <Combobox
          bind:value={() => '', pick}
          bind:query={search}
          options={candidates.map(({ name, email }) => ({
            value: email,
            label: name,
            description: email
          }))}
          size="lg"
          icon={UserPlus}
          placeholder="nora@example.test"
          label="Find people to add"
          creatable={canInvite}
          createLabel={() => `Invite ${typedEmail}`}
          oncreate={() => pick(typedEmail)}
          empty="Type a full email to invite a guest"
        >
          {#snippet leading(option)}<Avatar seed={option.value} size={20} />{/snippet}
        </Combobox>
        {#if picks.length}
          <List label="People to add">
            {#each picks as person (person.email)}
              <ListRow
                title={person.name || person.email}
                subtitle={person.name ? person.email : undefined}
                pinned
                presence
              >
                {#snippet leading()}<Avatar user={person} seed={person.email} size={28} />{/snippet}
                {#snippet titleSuffix()}{#if !person.name}<Badge>Guest</Badge>{/if}{/snippet}
                {#snippet actions()}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={X}
                    label="Remove {person.name || person.email}"
                    onclick={() => (picks = picks.filter(({ email }) => email !== person.email))}
                  />
                {/snippet}
              </ListRow>
            {/each}
          </List>
        {/if}
      </div>
    {:else}
      <Radio label="Role" variant="cards" columns={1} options={roles} bind:value={role} />
    {/if}
  </Swap>
  {#snippet footer()}
    {#if step === 'people'}
      <Button variant="ghost" onclick={() => (inviting = false)}>Cancel</Button>
      <Button variant="primary" disabled={!picks.length} onclick={() => (step = 'role')}>
        Next
      </Button>
    {:else}
      <Button variant="ghost" onclick={() => (step = 'people')}>Back</Button>
      <Button variant="primary" onclick={addPeople}>
        {picks.length === 1 ? 'Add 1 person' : `Add ${picks.length} people`}
      </Button>
    {/if}
  {/snippet}
</Dialog>

<Dialog bind:open={addingCredential} title="Registry credential">
  <form id="{uid}-registry" class="flex flex-col gap-(--gap-field)" onsubmit={saveCredential}>
    <Field label="Registry"><Dropdown size="lg" options={registries} bind:value={registry} /></Field
    >
    {#if registry === 'custom'}
      <Field label="Host">
        <Input size="lg" mono placeholder="registry.example.com" bind:value={host} />
      </Field>
    {/if}
    <FieldGrid>
      <Field label="Username"><Input size="lg" autocomplete="off" bind:value={username} /></Field>
      <Field label="Access token"><SecretInput size="lg" bind:value={token} /></Field>
    </FieldGrid>
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (addingCredential = false)}>Cancel</Button>
    <Button
      type="submit"
      form="{uid}-registry"
      variant="primary"
      disabled={!registryHost || !username.trim() || !token}>Save credential</Button
    >
  {/snippet}
</Dialog>

<Dialog bind:open={transferring} size="sm" title="Transfer ownership">
  <div class="flex flex-col gap-4">
    <Alert tone="warning">
      Everything in {project.name} counts against its owner's allowance. The new owner takes this on once
      they accept.
    </Alert>
    {#if members.length > 1}
      <Field label="New owner">
        <Dropdown
          size="lg"
          placeholder="Choose a member"
          options={members
            .filter(({ owner }) => !owner)
            .map(({ name, email }) => ({ value: name, label: name, description: email }))}
          bind:value={newOwner}
        />
      </Field>
    {:else}
      <p class="text-callout text-muted">Add the new owner to this project first.</p>
    {/if}
  </div>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (transferring = false)}>Cancel</Button>
    <Button variant="primary" icon={Crown} disabled={!newOwner} onclick={requestTransfer}>
      Send request
    </Button>
  {/snippet}
</Dialog>

<Dialog bind:open={moving} size="sm" title="Move {project.name}">
  <div class="flex flex-col gap-4">
    <Field label="Organization">
      <Dropdown
        size="lg"
        placeholder="Choose one"
        options={['YSWS', 'Hack Club HQ']
          .filter((name) => name !== project.owner)
          .map((name) => ({ value: name, label: name }))}
        bind:value={organization}
      />
    </Field>
    {#if organization}
      <Alert tone="info" title="Backups keep running">
        Databases start archiving to {organization}'s storage. Existing backups stay restorable.
      </Alert>
    {/if}
  </div>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (moving = false)}>Cancel</Button>
    <Button variant="primary" disabled={!organization} onclick={move}>Move project</Button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={deleting}
  title="Delete {project.name}"
  description="Every environment goes with it: apps, databases with their data and backups, domains, jobs and container images."
  confirmText={project.name}
  confirmLabel="Delete project"
  onconfirm={() => {
    deleted = true;
    done('Project deleted');
  }}
/>
