<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import {
    Alert,
    AmountSlider,
    AppIcon,
    Avatar,
    Badge,
    Breadcrumbs,
    Button,
    Card,
    Dialog,
    Disclosure,
    Divider,
    Dropdown,
    EmptyState,
    EnvVarEditor,
    Field,
    FieldGrid,
    FormActions,
    FrameworkIcon,
    Grid,
    GridCell,
    Input,
    Menu,
    MenuItem,
    MenuLabel,
    MenuSeparator,
    PageHeader,
    PageLayout,
    SearchPicker,
    SegmentedControl,
    SelectTrigger,
    Skeleton,
    StatusDot,
    Stepper,
    Swap,
    Switch,
    ToggleRow,
    ToneTile,
    statusMeta,
    toasts,
    type DropdownOption,
    type EnvVarEditorRow,
    FilePicker
  } from '@orchardlabs/ui';
  import {
    BookMarked,
    Container,
    GitBranch,
    Github,
    Globe,
    HardDrive,
    ImagePlus,
    Lock,
    Network,
    Plus,
    Radio,
    Settings2,
    ShieldCheck,
    Trash2
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Repo = {
    path: string;
    framework?: string;
    port: number;
    private?: boolean;
    branches?: string[];
    dockerfiles?: string[];
    apps?: { dir: string; framework: string }[];
    env?: string[];
  };
  type Port = { id: number; port: string; protocol: string; reach: string };
  type Volume = { id: number; name: string; path: string; readOnly: boolean };

  const GITHUB: Repo[] = [
    {
      path: 'hackclub/site',
      framework: 'nextjs',
      port: 3000,
      branches: ['main', 'preview/arcade', 'fix/footer-links', 'renovate/next-15'],
      env: ['NEXT_TELEMETRY_DISABLED=1']
    },
    {
      path: 'hackclub/arcade-leaderboard',
      framework: 'python',
      port: 8000,
      branches: ['main', 'weekly-reset'],
      env: ['DATABASE_URL=']
    },
    {
      path: 'hackclub/slack-bots',
      port: 3000,
      private: true,
      dockerfiles: ['Dockerfile', 'bots/orpheus/Dockerfile'],
      env: ['SLACK_BOT_TOKEN=', 'SLACK_SIGNING_SECRET=']
    },
    {
      path: 'hackclub/mercury',
      framework: 'sveltekit',
      port: 3000,
      private: true,
      branches: ['main', 'staging'],
      apps: [
        { dir: 'apps/web', framework: 'sveltekit' },
        { dir: 'apps/api', framework: 'node' },
        { dir: 'apps/worker', framework: 'node' }
      ],
      env: ['RESEND_API_KEY=']
    },
    { path: 'hackclub/hackatime', framework: 'ruby', port: 3000 },
    { path: 'hackclub/sprig', framework: 'astro', port: 4321, private: true },
    { path: 'orpheus-labs/ysws-api', framework: 'node', port: 3001, private: true },
    { path: 'orpheus-labs/docs', framework: 'static', port: 80 },
    { path: 'alfd/portfolio', framework: 'astro', port: 80 },
    { path: 'alfd/link-shortener', framework: 'go', port: 8080 },
    { path: 'alfd/homelab-dashboard', port: 4000, private: true }
  ];
  const GIT: Record<string, { label: string; host: string; repos: Repo[] }> = {
    gitlab: {
      label: 'GitLab',
      host: 'gitlab.com',
      repos: [
        { path: 'alfd/thesis-site', framework: 'astro', port: 80 },
        { path: 'hackclub-eu/events-api', framework: 'node', port: 3001, private: true }
      ]
    },
    codeberg: {
      label: 'Codeberg',
      host: 'codeberg.org',
      repos: [{ path: 'alfd/tiny-paste', framework: 'go', port: 8080 }]
    }
  };
  const ACCOUNTS = [
    { login: 'hackclub', imageUrl: '/screens/hackclub.webp' },
    { login: 'orpheus-labs', imageUrl: null },
    { login: 'alfd', imageUrl: '/screens/alfd.webp' }
  ];
  const SOURCES = [
    { value: 'image', label: 'Image', icon: Container },
    { value: 'github', label: 'GitHub', icon: Github },
    { value: 'git', label: 'Git', icon: GitBranch }
  ];
  const DOCKERFILE = 'dockerfile';
  const FRAMEWORKS: DropdownOption[] = [
    { value: DOCKERFILE, label: 'Dockerfile' },
    { value: 'nextjs', label: 'Next.js' },
    { value: 'sveltekit', label: 'SvelteKit' },
    { value: 'nuxt', label: 'Nuxt' },
    { value: 'astro', label: 'Astro' },
    { value: 'remix', label: 'Remix' },
    { value: 'vite', label: 'Vite' },
    { value: 'node', label: 'Node.js' },
    { value: 'python', label: 'Python' },
    { value: 'ruby', label: 'Ruby' },
    { value: 'go', label: 'Go' },
    { value: 'rust', label: 'Rust' },
    { value: 'php', label: 'PHP' },
    { value: 'static', label: 'Static site' }
  ];
  const STAGES: DropdownOption[] = [
    { value: '', label: 'Last stage' },
    { value: 'deps', label: 'deps' },
    { value: 'build', label: 'build' },
    { value: 'runtime', label: 'runtime' }
  ];
  const REACHES = [
    {
      value: 'private',
      label: 'Private link',
      description: 'HTTPS, behind Orchard sign-in',
      icon: ShieldCheck
    },
    { value: 'public', label: 'Public link', description: 'HTTPS, open to anyone', icon: Globe },
    {
      value: 'port',
      label: 'Public port',
      description: 'TCP or UDP on a public port',
      icon: Radio
    },
    {
      value: 'internal',
      label: 'Internal',
      description: 'Only apps in this project',
      icon: Network
    }
  ];
  const ENV_MODES = [
    { value: 'grid', label: 'Editor' },
    { value: 'raw', label: 'Raw' }
  ];
  const PULL_POLICIES = [
    { value: 'auto', label: 'Automatic' },
    { value: 'cached', label: 'Use cached' },
    { value: 'always', label: 'Always re-pull' }
  ];
  const MEMORY_STOPS = [128, 256, 512, 1024, 2048, 4096, 8192, 16384];
  const CPU_STOPS = [100, 250, 500, 1000, 2000, 4000, 8000];

  const seed = () => ({ connected: view !== 'empty' });

  let connected = $state(seed().connected);
  let connecting = $state(false);
  let source = $state('github');
  let account = $state('hackclub');
  let provider = $state('gitlab');
  let repo = $state<Repo | null>(null);
  let query = $state('');
  let branch = $state('');
  let image = $state('');
  let imageStart = $state('');
  let pullPolicy = $state('auto');
  let name = $state('');
  let nameTouched = $state(false);
  let picture = $state<string | null>(null);
  let pictureInput = $state<HTMLInputElement>();
  let framework = $state(DOCKERFILE);
  let appDir = $state('');
  let dockerfile = $state('Dockerfile');
  let stage = $state('');
  let fromRoot = $state(false);
  let build = $state({ install: '', build: '', start: '', output: '' });
  let rows = $state<EnvVarEditorRow[]>([{ key: '', value: '' }]);
  let raw = $state('');
  let envMode = $state('grid');
  let envTouched = $state(false);
  let ports = $state<Port[]>([{ id: 1, port: '80', protocol: 'tcp', reach: 'private' }]);
  let portsTouched = $state(false);
  let volumes = $state<Volume[]>([]);
  let memory = $state<number | null>(null);
  let cpu = $state<number | null>(null);
  let replicas = $state(1);
  let nextId = 2;

  let projects = $state([
    { name: 'hackclub-site', environments: ['Production', 'Staging', 'Preview'] },
    { name: 'flavortown', environments: ['Production'] },
    { name: 'terra', environments: ['Production', 'Staging'] }
  ]);
  let projectName = $state('hackclub-site');
  let environment = $state('Production');
  let dialog = $state<'project' | 'environment' | null>(null);
  let newName = $state('');
  let newNameFault = $state<string | null>(null);

  let faults = $state<Record<string, string>>({});
  let submitting = $state(false);
  let form = $state<HTMLFormElement>();

  const project = $derived(projects.find((item) => item.name === projectName) ?? projects[0]);
  const fromRepo = $derived(source !== 'image');
  const listed = $derived(
    source === 'git'
      ? GIT[provider].repos
      : GITHUB.filter((item) => item.path.startsWith(`${account}/`))
  );
  const repoOptions = $derived(
    [...(repo && !listed.some((item) => item.path === repo?.path) ? [repo] : []), ...listed].map(
      (item) => ({
        value: item.path,
        label:
          source === 'github' && item.path.startsWith(`${account}/`)
            ? item.path.split('/')[1]
            : item.path
      })
    )
  );
  const branchOptions = $derived(
    [...new Set([...(repo?.branches ?? ['main']), ...(branch ? [branch] : [])])].map((value) => ({
      value,
      label: value,
      mono: true
    }))
  );
  const pasted = $derived(repoPath(query));
  const usesDockerfile = $derived(framework === DOCKERFILE);
  const customBuild = $derived(Object.values(build).some((value) => value.trim()));
  const buildNote = $derived(
    usesDockerfile ? dockerfile || 'Dockerfile' : customBuild ? 'Custom commands' : 'Detected'
  );
  const movingTag = $derived.by(() => {
    if (!image.trim() || image.includes('@sha256:')) return false;
    const tag = image.split('/').pop()?.split(':')[1];
    return !tag || !/\d+\.\d+/.test(tag);
  });
  const pullHint = $derived(
    pullPolicy === 'always'
      ? 'Every start fetches the image again.'
      : pullPolicy === 'cached'
        ? 'Starts reuse the copy already on the node.'
        : movingTag
          ? 'This tag can move, so every start re-pulls it.'
          : 'Pinned tags reuse the copy already on the node.'
  );
  const resourcesNote = $derived(
    memory === null && cpu === null
      ? 'Organization default · 512 MB, 0.5 CPU'
      : `${formatMemory(memory ?? 512)} · ${formatCpu(cpu ?? 500)}`
  );
  const createdNote = $derived(
    fromRepo ? (FRAMEWORKS.find((item) => item.value === framework)?.label ?? 'App') : 'Image'
  );

  const timers = new Set<ReturnType<typeof setTimeout>>();
  onDestroy(() => {
    timers.forEach(clearTimeout);
    if (picture) URL.revokeObjectURL(picture);
  });

  function after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }

  function repoPath(text: string) {
    const match = text
      .trim()
      .replace(/^https?:\/\/[^/]+\//, '')
      .replace(/\.git$/, '')
      .match(/^([\w.-]+\/[\w.-]+)$/);
    return match?.[1] ?? null;
  }

  function trim(value: number) {
    return String(+value.toFixed(2));
  }

  function formatMemory(mb: number) {
    return mb >= 1024 ? `${trim(mb / 1024)} GB` : `${mb} MB`;
  }

  function parseMemory(text: string) {
    const match = text
      .toLowerCase()
      .replace(/\s+/g, '')
      .match(/^(\d*\.?\d+)(g|gb|m|mb)?$/);
    if (!match) return null;
    const amount = parseFloat(match[1]);
    const giga = match[2]?.startsWith('g') || (!match[2] && amount < 64);
    return Math.round(giga ? amount * 1024 : amount);
  }

  function formatCpu(milli: number) {
    return `${trim(milli / 1000)} CPU`;
  }

  function parseCpu(text: string) {
    const match = text
      .toLowerCase()
      .replace(/\s+/g, '')
      .match(/^(\d*\.?\d+)(m|cpus?)?$/);
    if (!match) return null;
    return Math.round(match[2] === 'm' ? parseFloat(match[1]) : parseFloat(match[1]) * 1000);
  }

  function clear(field: string) {
    delete faults[field];
  }

  function connect() {
    connecting = true;
    after(900, () => {
      connecting = false;
      connected = true;
      toasts.add({ title: 'GitHub connected', color: 'success' });
    });
  }

  function clearRepo() {
    repo = null;
    branch = '';
    framework = DOCKERFILE;
    if (!nameTouched) name = '';
  }

  function pickRepo(value: string) {
    const path = repoPath(value) ?? value;
    const next = [...listed, ...GITHUB].find((item) => item.path === path) ?? { path, port: 80 };
    repo = next;
    query = '';
    clear('repo');
    clear('branch');
    branch = next.branches?.[0] ?? 'main';
    appDir = next.apps?.[0].dir ?? '';
    framework = next.framework ?? DOCKERFILE;
    dockerfile = next.dockerfiles?.[0] ?? 'Dockerfile';
    stage = '';
    if (!nameTouched) {
      name = path.split('/')[1] ?? '';
      clear('name');
    }
    if (!portsTouched) ports[0].port = String(next.port);
    if (!envTouched) {
      raw = (next.env ?? []).join('\n');
      rows = next.env?.length
        ? next.env.map((line) => {
            const [key, value] = line.split('=');
            return { key, value };
          })
        : [{ key: '', value: '' }];
    }
  }

  function switchSource(value: string) {
    if (value === source) return;
    source = value;
    faults = {};
    clearRepo();
  }

  function pickPicture(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toasts.add({ title: 'Use an image under 2 MB', color: 'error' });
      return;
    }
    if (picture) URL.revokeObjectURL(picture);
    picture = URL.createObjectURL(file);
  }

  function setProtocol(port: Port, protocol: string) {
    port.protocol = protocol;
    if (protocol === 'udp' && ['private', 'public'].includes(port.reach)) port.reach = 'port';
  }

  function addPort() {
    portsTouched = true;
    ports.push({ id: nextId++, port: '', protocol: 'tcp', reach: 'internal' });
  }

  function removePort(index: number) {
    const [gone] = ports.splice(index, 1);
    portsTouched = true;
    toasts.add({
      title: gone.port ? `Port ${gone.port} removed` : 'Port removed',
      action: { label: 'Undo', onClick: () => ports.splice(index, 0, gone) }
    });
  }

  function removeVolume(index: number) {
    const [gone] = volumes.splice(index, 1);
    toasts.add({
      title: `${gone.name || 'Volume'} removed`,
      action: { label: 'Undo', onClick: () => volumes.splice(index, 0, gone) }
    });
  }

  function openDialog(kind: 'project' | 'environment') {
    newName = '';
    newNameFault = null;
    dialog = kind;
  }

  function createNamed() {
    const value = newName.trim();
    const taken =
      dialog === 'project'
        ? projects.some((item) => item.name === value)
        : project.environments.some((item) => item.toLowerCase() === value.toLowerCase());
    if (!value || taken) {
      newNameFault = value ? `${value} already exists` : 'Enter a name';
      return;
    }
    if (dialog === 'project') {
      projects.push({ name: value, environments: ['Production'] });
      projectName = value;
      environment = 'Production';
      toasts.add({ title: 'Project created', color: 'success' });
    } else {
      project.environments.push(value);
      environment = value;
      toasts.add({ title: 'Environment created', color: 'success' });
    }
    dialog = null;
  }

  async function submit() {
    if (submitting) return;
    const next: Record<string, string> = {};
    if (source === 'image' && !image.trim()) next.image = 'Enter a Docker image';
    if (fromRepo && !repo) next.repo = 'Choose a repository';
    if (fromRepo && repo && !branch) next.branch = 'Choose a branch';
    if (!name.trim()) next.name = 'Enter an app name';
    else if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name.trim()))
      next.name = 'Use lowercase letters, numbers and hyphens';
    if (fromRepo && usesDockerfile && !dockerfile.trim()) next.dockerfile = 'Enter the path';
    if (ports.some((item) => !(Number(item.port) >= 1 && Number(item.port) <= 65535)))
      next.ports = 'Enter a port from 1 to 65535';
    faults = next;
    if (Object.keys(next).length) {
      await tick();
      const fault = [...(form?.querySelectorAll('[data-fault="true"]') ?? [])].find(
        (field) => !field.closest('[inert]')
      );
      fault?.scrollIntoView({ block: 'center' });
      (
        fault?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        fault?.querySelector<HTMLElement>('input, button')
      )?.focus({ preventScroll: true });
      return;
    }
    submitting = true;
    after(900, () => {
      toasts.add({
        title: 'App created',
        description: fromRepo ? 'Building from the repository' : 'Provisioning started',
        color: 'success'
      });
      after(700, () => location.assign('/screens/app'));
    });
  }
</script>

{#snippet lock(option: DropdownOption)}
  {#if listed.find((item) => item.path === option.value)?.private}
    <Lock size={13} class="text-faint" aria-label="Private" />
  {/if}
{/snippet}

{#snippet repoGlyph()}<BookMarked size={15} class="text-muted" />{/snippet}

{#snippet defaultTag(option: DropdownOption)}
  {#if option.value === (repo?.branches?.[0] ?? 'main')}<Badge>Default</Badge>{/if}
{/snippet}

{#snippet repoPicker()}
  <SearchPicker
    block
    size="lg"
    label="Repository"
    value={repo?.path ?? ''}
    bind:query
    options={repoOptions}
    placeholder="Choose a repository"
    searchPlaceholder="Search, or paste owner/repo"
    creatable={!!pasted && !repoOptions.some((item) => item.value === pasted)}
    createLabel={() => `Use ${pasted}`}
    onchange={pickRepo}
    onclear={clearRepo}
    trailing={lock}
    optionLeading={repoGlyph}
    empty="No repositories match"
  />
{/snippet}

{#snippet repoFields()}
  <div data-fault={!!faults.repo}>
    <Field label="Repository" error={faults.repo}>
      <div class="@container">
        <div class="flex flex-col items-start gap-2 @lg:flex-row @lg:items-center">
          <Menu placement="bottom-start" size="lg">
            {#snippet trigger(props, open)}
              {#if source === 'github'}
                <SelectTrigger
                  {...props}
                  {open}
                  size="lg"
                  value={account}
                  aria-label="GitHub account"
                >
                  {#snippet leading()}
                    <Avatar
                      size={20}
                      user={{
                        username: account,
                        imageUrl: ACCOUNTS.find((item) => item.login === account)?.imageUrl
                      }}
                    />
                  {/snippet}
                </SelectTrigger>
              {:else}
                <SelectTrigger
                  {...props}
                  {open}
                  size="lg"
                  value={GIT[provider].label}
                  aria-label="Git provider"
                />
              {/if}
            {/snippet}
            {#if source === 'github'}
              {#each ACCOUNTS as item (item.login)}
                <MenuItem
                  checked={item.login === account}
                  onclick={() => {
                    if (item.login === account) return;
                    account = item.login;
                    clearRepo();
                  }}
                >
                  {#snippet leading()}
                    <Avatar user={{ username: item.login, imageUrl: item.imageUrl }} />
                  {/snippet}
                  {item.login}
                </MenuItem>
              {/each}
              <MenuSeparator />
              <MenuItem icon={Plus} href="/screens/user-settings">Add GitHub account</MenuItem>
            {:else}
              {#each Object.entries(GIT) as [id, item] (id)}
                <MenuItem
                  checked={id === provider}
                  description={item.host}
                  onclick={() => {
                    if (id === provider) return;
                    provider = id;
                    clearRepo();
                  }}>{item.label}</MenuItem
                >
              {/each}
              <MenuSeparator />
              <MenuItem icon={Plus} href="/screens/user-settings">Link a provider</MenuItem>
            {/if}
          </Menu>
          <span class="hidden text-body text-muted @lg:block" aria-hidden="true">/</span>
          <div class="w-full min-w-0 @lg:flex-1">{@render repoPicker()}</div>
        </div>
      </div>
    </Field>
  </div>
  <div data-fault={!!faults.branch}>
    <Field label="Branch" error={faults.branch}>
      <SearchPicker
        block
        size="lg"
        mono
        label="Branch"
        value={branch}
        options={branchOptions}
        disabled={!repo}
        placeholder="main"
        searchPlaceholder="Search or type a branch"
        creatable
        createLabel={(typed) => `Use ${typed}`}
        onchange={(value) => {
          branch = value;
          clear('branch');
        }}
        onclear={() => (branch = '')}
        trailing={defaultTag}
      >
        {#snippet leading()}<GitBranch size={15} class="text-muted" />{/snippet}
      </SearchPicker>
    </Field>
  </div>
{/snippet}

<Shell active="apps">
  <PageLayout>
    {#snippet header()}
      <Breadcrumbs
        crumbs={[
          { label: 'Home', href: '/screens/your-apps' },
          { label: 'New', href: '/screens/project' },
          { label: 'App' }
        ]}
      />
      <PageHeader title="New app" />
    {/snippet}

    <Grid>
      <GridCell span={8} sm={6}>
        <form
          class="grid grid-cols-[minmax(0,1fr)] gap-4"
          novalidate
          bind:this={form}
          onsubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Card title="Source">
            {#snippet actions()}
              <SegmentedControl
                label="Source"
                size="sm"
                options={SOURCES}
                value={source}
                onchange={switchSource}
              />
            {/snippet}
            <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
              <Swap key={`${source}${connected}`}>
                <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
                  {#if source === 'image'}
                    <div data-fault={!!faults.image}>
                      <Field label="Image" error={faults.image}>
                        <Input
                          size="lg"
                          mono
                          icon={Container}
                          placeholder="ghcr.io/org/app:latest"
                          autocomplete="off"
                          spellcheck="false"
                          bind:value={image}
                          oninput={() => {
                            clear('image');
                            if (!nameTouched)
                              name = image.split('/').pop()?.split(/[:@]/)[0].toLowerCase() ?? '';
                          }}
                        />
                      </Field>
                    </div>
                  {:else if view === 'loading'}
                    <div role="status" aria-label="Loading repositories">
                      <Skeleton class="grid grid-cols-[minmax(0,1fr)] gap-4">
                        {@render repoFields()}
                      </Skeleton>
                    </div>
                  {:else if view === 'error'}
                    <EmptyState
                      kind="error"
                      title="Couldn't load repositories"
                      description="Check your connection, then try again. You can still deploy an image."
                      onretry={retry}
                    />
                  {:else if source === 'github' && !connected}
                    <EmptyState
                      title="Connect GitHub to deploy"
                      description="Orchard lists your repositories and rebuilds the app on every push."
                    >
                      {#snippet icon()}<Github />{/snippet}
                      <Button variant="primary" loading={connecting} onclick={connect}
                        >Connect GitHub</Button
                      >
                    </EmptyState>
                  {:else}
                    {@render repoFields()}
                  {/if}
                </div>
              </Swap>

              <div
                class="grid grid-cols-[minmax(0,1fr)_max-content] items-start gap-3"
                data-fault={!!faults.name}
              >
                <Field label="Name" error={faults.name}>
                  <Input
                    size="lg"
                    mono
                    placeholder="app-name"
                    autocomplete="off"
                    spellcheck="false"
                    bind:value={name}
                    oninput={() => {
                      nameTouched = name !== '';
                      clear('name');
                    }}
                  />
                </Field>
                <FilePicker
                  aria-label="App picture file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  bind:element={pictureInput}
                  onchange={pickPicture}
                />
                <div class="pt-6">
                  <Button size="lg" onclick={() => pictureInput?.click()}>
                    {#snippet leading()}
                      {#if picture}
                        <img src={picture} alt="" class="size-6 rounded-control-sm object-cover" />
                      {:else}<ImagePlus size={18} />{/if}
                    {/snippet}
                    {picture ? 'Change app picture' : 'Add app picture'}
                  </Button>
                </div>
              </div>

              {#if fromRepo}
                <Field label="Build with">
                  <Dropdown
                    size="lg"
                    ariaLabel="Build with"
                    options={FRAMEWORKS}
                    bind:value={framework}
                  >
                    {#snippet icon(value)}<FrameworkIcon framework={value} />{/snippet}
                  </Dropdown>
                </Field>
                {#if repo?.apps && !usesDockerfile}
                  <Field label="App in this repository">
                    <Dropdown
                      size="lg"
                      mono
                      ariaLabel="App in this repository"
                      options={repo.apps.map((item) => ({ value: item.dir, label: item.dir }))}
                      value={appDir}
                      onchange={(value) => {
                        appDir = value;
                        framework =
                          repo?.apps?.find((item) => item.dir === value)?.framework ?? framework;
                        if (!nameTouched) name = value.split('/').pop() ?? name;
                      }}
                    >
                      {#snippet icon(value)}
                        <FrameworkIcon
                          framework={repo?.apps?.find((item) => item.dir === value)?.framework}
                        />
                      {/snippet}
                    </Dropdown>
                  </Field>
                {/if}
              {/if}

              <Divider />

              {#if fromRepo}
                <Disclosure title="Build and output settings" note={buildNote}>
                  {#if usesDockerfile}
                    <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
                      <FieldGrid ratio="golden">
                        <Field label="Dockerfile" error={faults.dockerfile}>
                          {#if repo?.dockerfiles}
                            <SearchPicker
                              block
                              size="lg"
                              mono
                              label="Dockerfile"
                              value={dockerfile}
                              options={[...new Set([...repo.dockerfiles, dockerfile])].map(
                                (value) => ({
                                  value,
                                  label: value
                                })
                              )}
                              searchPlaceholder="Search or type a path"
                              creatable
                              createLabel={(typed) => `Use ${typed}`}
                              onchange={(value) => (dockerfile = value)}
                            />
                          {:else}
                            <Input
                              size="lg"
                              mono
                              placeholder="Dockerfile"
                              bind:value={dockerfile}
                              oninput={() => clear('dockerfile')}
                            />
                          {/if}
                        </Field>
                        <Field label="Stage">
                          <Dropdown
                            size="lg"
                            ariaLabel="Stage"
                            options={STAGES}
                            bind:value={stage}
                          />
                        </Field>
                      </FieldGrid>
                      <ToggleRow
                        label="Build from the repository root"
                        hint="For a Dockerfile that copies files from outside its own folder."
                        bind:checked={fromRoot}
                      />
                    </div>
                  {:else}
                    <FieldGrid ratio="golden">
                      <Field label="Install command">
                        <Input size="lg" mono placeholder="Detected" bind:value={build.install} />
                      </Field>
                      <Field label="Build command">
                        <Input size="lg" mono placeholder="Detected" bind:value={build.build} />
                      </Field>
                      <Field label="Start command">
                        <Input
                          size="lg"
                          mono
                          placeholder={build.output ? 'Not used for a static site' : 'Detected'}
                          disabled={!!build.output}
                          bind:value={build.start}
                        />
                      </Field>
                      <Field label="Output directory" hint="Serves the files as a static site.">
                        <Input size="lg" mono placeholder="Detected" bind:value={build.output} />
                      </Field>
                    </FieldGrid>
                  {/if}
                </Disclosure>
              {:else}
                <Disclosure
                  title="Run settings"
                  note={imageStart.trim() ? 'Custom command' : 'Image defaults'}
                >
                  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
                    <Field label="Start command">
                      <Input size="lg" mono placeholder="Image default" bind:value={imageStart} />
                    </Field>
                    <Field label="Pull policy" hint={pullHint}>
                      <SegmentedControl
                        label="Image pull policy"
                        options={PULL_POLICIES}
                        value={pullPolicy}
                        onchange={(value) => (pullPolicy = value)}
                      />
                    </Field>
                    {#if pullPolicy === 'cached' && movingTag}
                      <Alert tone="warning" title="This tag can move">
                        A new push to this tag doesn't appear on restart. Automatic handles this.
                      </Alert>
                    {/if}
                  </div>
                </Disclosure>
              {/if}
            </div>
          </Card>

          <Card title="Environment variables">
            {#snippet actions()}
              <SegmentedControl
                label="Editor mode"
                size="sm"
                options={ENV_MODES}
                value={envMode}
                onchange={(value) => (envMode = value)}
              />
            {/snippet}
            <EnvVarEditor
              stack={false}
              bind:rows
              bind:raw
              bind:mode={() => envMode as 'grid' | 'raw', (value) => (envMode = value ?? 'grid')}
              secrets
              minRows={1}
              onedit={() => (envTouched = true)}
            />
          </Card>

          <Card title="Networking">
            <div class="@container" data-fault={!!faults.ports}>
              <div class="grid gap-4 @md:gap-2" role="group" aria-label="Ports">
                <div
                  class="hidden grid-cols-[8rem_6rem_minmax(0,1fr)_2rem] gap-3 text-caption font-medium text-muted @md:grid"
                  aria-hidden="true"
                >
                  <span>Port</span><span>Protocol</span><span>Reach</span>
                </div>
                {#each ports as port, index (port.id)}
                  <div
                    class="grid grid-cols-[minmax(0,1fr)_6rem_2rem] items-center gap-3 @md:grid-cols-[8rem_6rem_minmax(0,1fr)_2rem]"
                  >
                    <Input
                      type="number"
                      min="1"
                      max="65535"
                      mono
                      placeholder="80"
                      aria-label="Port"
                      error={!!faults.ports &&
                        !(Number(port.port) >= 1 && Number(port.port) <= 65535)}
                      bind:value={() => port.port, (value) => (port.port = String(value ?? ''))}
                      oninput={() => {
                        portsTouched = true;
                        clear('ports');
                      }}
                    />
                    <SegmentedControl
                      label="Protocol"
                      options={[
                        { value: 'tcp', label: 'TCP' },
                        { value: 'udp', label: 'UDP' }
                      ]}
                      value={port.protocol}
                      onchange={(value) => setProtocol(port, value)}
                    />
                    <div class="order-last col-span-full min-w-0 @md:order-none @md:col-span-1">
                      <Dropdown
                        ariaLabel={`Reach for port ${port.port}`}
                        options={REACHES.map((item) => ({
                          ...item,
                          disabled:
                            port.protocol === 'udp' && ['private', 'public'].includes(item.value)
                        }))}
                        bind:value={port.reach}
                      />
                    </div>
                    {#if ports.length > 1}
                      <Button
                        variant="ghost"
                        icon={Trash2}
                        label={`Remove port ${port.port}`}
                        onclick={() => removePort(index)}
                      />
                    {/if}
                  </div>
                {/each}
              </div>
              {#if faults.ports}
                <p class="mt-2 text-callout text-error" role="alert">{faults.ports}</p>
              {/if}
              <div class="mt-2 -ml-2">
                <Button variant="ghost" size="sm" icon={Plus} onclick={addPort}>Add port</Button>
              </div>
            </div>
          </Card>

          <Card title="Advanced">
            <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
              <div class="border-t border-edge pt-2">
                <Disclosure
                  title="Storage"
                  note={volumes.length
                    ? `${volumes.length} ${volumes.length === 1 ? 'volume' : 'volumes'}`
                    : 'None'}
                >
                  <div class="grid gap-3" role="group" aria-label="Volumes">
                    {#each volumes as volume, index (volume.id)}
                      <div
                        class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.75rem] items-end gap-3"
                      >
                        <Field label="Name">
                          <Input placeholder="data" bind:value={volume.name} />
                        </Field>
                        <Field label="Mount path">
                          <Input mono placeholder="/data" bind:value={volume.path} />
                        </Field>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          label={`Remove ${volume.name || 'volume'}`}
                          onclick={() => removeVolume(index)}
                        />
                        <div class="col-span-full flex items-center gap-2">
                          <Switch label="Read-only" bind:checked={volume.readOnly} />
                          <span class="text-callout text-muted" aria-hidden="true">Read-only</span>
                        </div>
                      </div>
                    {/each}
                  </div>
                  <div class="mt-2 -ml-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Plus}
                      onclick={() =>
                        volumes.push({ id: nextId++, name: '', path: '', readOnly: false })}
                      >Add volume</Button
                    >
                  </div>
                </Disclosure>
              </div>
              <div class="border-t border-edge pt-2">
                <Disclosure title="Resources" note={resourcesNote}>
                  <div class="grid gap-6">
                    <AmountSlider
                      label="Memory"
                      stops={MEMORY_STOPS}
                      fitMarks
                      format={formatMemory}
                      parse={parseMemory}
                      fallback={512}
                      fallbackLabel="Organization default"
                      value={memory}
                      onchange={(value) => (memory = value)}
                    />
                    <AmountSlider
                      label="CPU"
                      stops={CPU_STOPS}
                      fitMarks
                      format={formatCpu}
                      parse={parseCpu}
                      fallback={500}
                      fallbackLabel="Organization default"
                      value={cpu}
                      onchange={(value) => (cpu = value)}
                    />
                  </div>
                </Disclosure>
              </div>
              <div class="border-t border-edge pt-2">
                <Disclosure
                  title="Scaling"
                  note={`${replicas} ${replicas === 1 ? 'replica' : 'replicas'}`}
                >
                  <Field label="Replicas" layout="row">
                    <Stepper label="Replicas" min={1} max={20} bind:value={replicas} />
                  </Field>
                </Disclosure>
              </div>
            </div>
          </Card>

          <FormActions>
            <Button variant="ghost" href="/screens/project">Cancel</Button>
            <Button variant="primary" type="submit" loading={submitting}>Deploy</Button>
          </FormActions>
        </form>
      </GridCell>
      <GridCell span={4} sm={6}>
        <aside class="sticky top-4 flex flex-col gap-4">
          <Card title="Deploy into">
            <div class="grid gap-3">
              <Menu size="lg" sameWidth>
                {#snippet trigger(props, open)}
                  <SelectTrigger
                    {...props}
                    {open}
                    block
                    value={project.name}
                    aria-label={`Project, ${project.name}`}
                  >
                    {#snippet leading()}
                      <AppIcon name={project.name} kind="project" size="xs" />
                    {/snippet}
                  </SelectTrigger>
                {/snippet}
                <MenuLabel>Switch project</MenuLabel>
                {#each projects as item (item.name)}
                  <MenuItem
                    checked={item.name === project.name}
                    onclick={() => {
                      projectName = item.name;
                      environment = 'Production';
                    }}
                  >
                    {#snippet leading()}
                      <AppIcon name={item.name} kind="project" size="xs" />
                    {/snippet}
                    {item.name}
                  </MenuItem>
                {/each}
                <MenuSeparator />
                <MenuItem icon={Plus} onclick={() => openDialog('project')}>New project</MenuItem>
              </Menu>
              <Menu size="lg" sameWidth>
                {#snippet trigger(props, open)}
                  <SelectTrigger
                    {...props}
                    {open}
                    block
                    value={environment}
                    aria-label={`Environment, ${environment}`}
                  >
                    {#snippet leading()}
                      {@render dot(environment)}
                    {/snippet}
                  </SelectTrigger>
                {/snippet}
                {#each project.environments as item, index (item)}
                  <MenuItem checked={item === environment} onclick={() => (environment = item)}>
                    {#snippet leading()}{@render dot(item)}{/snippet}
                    <span class="flex min-w-0 items-center gap-2">
                      <span class="truncate">{item}</span>
                      {#if index === 0}<Badge>Default</Badge>{/if}
                    </span>
                  </MenuItem>
                {/each}
                <MenuSeparator />
                <MenuItem icon={Plus} onclick={() => openDialog('environment')}
                  >New environment</MenuItem
                >
                <MenuItem icon={Settings2} href="/screens/project">Manage environments</MenuItem>
              </Menu>
            </div>
          </Card>
          <Card title="What gets created">
            <ul class="grid gap-3" aria-label="What gets created">
              <li class="flex min-w-0 items-center gap-3">
                <AppIcon name={name.trim() || 'app'} icon={picture} size="sm" />
                {@render made(name.trim() || 'app', createdNote)}
              </li>
              {#each ports.filter((item) => item.port && item.reach !== 'internal') as item (item.id)}
                <li class="flex min-w-0 items-center gap-3">
                  <ToneTile tone="info" size={24}><Globe size={13} /></ToneTile>
                  {@render made(
                    `Port ${item.port}`,
                    REACHES.find((reach) => reach.value === item.reach)?.label ?? ''
                  )}
                </li>
              {/each}
              {#each volumes as item (item.id)}
                <li class="flex min-w-0 items-center gap-3">
                  <ToneTile tone="neutral" size={24}><HardDrive size={13} /></ToneTile>
                  {@render made(item.name.trim() || 'volume', 'Storage')}
                </li>
              {/each}
            </ul>
          </Card>
        </aside>
      </GridCell>
    </Grid>
  </PageLayout>
</Shell>

{#snippet dot(item: string)}
  <span class="grid size-4 place-items-center"
    ><StatusDot
      size={8}
      meta={statusMeta(
        item === 'Production' ? 'success' : item === 'Staging' ? 'warning' : 'info',
        item
      )}
    /></span
  >
{/snippet}

{#snippet made(title: string, note: string)}
  <span class="min-w-0 flex-1 truncate text-body font-medium">{title}</span>
  <span class="shrink-0 text-caption text-muted">{note}</span>
{/snippet}

<Dialog
  open={dialog !== null}
  size="sm"
  title={dialog === 'project' ? 'New project' : 'New environment'}
  onclose={() => (dialog = null)}
>
  <form
    id="new-app-named"
    novalidate
    onsubmit={(event) => {
      event.preventDefault();
      createNamed();
    }}
  >
    <Field label="Name" error={newNameFault}>
      <Input
        size="lg"
        placeholder={dialog === 'project' ? 'my-project' : 'Staging'}
        autocomplete="off"
        bind:value={newName}
        oninput={() => (newNameFault = null)}
      />
    </Field>
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (dialog = null)}>Cancel</Button>
    <Button variant="primary" type="submit" form="new-app-named">Create</Button>
  {/snippet}
</Dialog>
