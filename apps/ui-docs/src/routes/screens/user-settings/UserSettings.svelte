<script lang="ts" module>
  let kept: { search: string; tab: string } | null = null;
</script>

<script lang="ts">
  import { onDestroy, onMount, tick, type ComponentProps } from 'svelte';
  import {
    Alert,
    Avatar,
    AvatarEdit,
    Badge,
    Breadcrumbs,
    Button,
    Card,
    CodeBlock,
    ColorField,
    CommandSnippet,
    ConfirmDialog,
    Dialog,
    DialogIntro,
    Disclosure,
    Dropdown,
    EmptyState,
    Field,
    FieldGrid,
    GitHostMark,
    IconButton,
    Input,
    Kbd,
    List,
    ListRow,
    Menu,
    MenuItem,
    MenuSeparator,
    RelativeTime,
    ResourceHeader,
    SegmentedControl,
    SettingRow,
    SettingsList,
    SettingsShell,
    Skeleton,
    Swap,
    SwatchPicker,
    Textarea,
    ThemePicker,
    ToggleRow,
    ToneTile,
    toasts,
    tip,
    FilePicker,
    lift
  } from '@orchardlabs/ui';
  import {
    Building2,
    Check,
    Download,
    Ellipsis,
    ExternalLink,
    Eye,
    EyeOff,
    Fingerprint,
    GitBranch,
    KeyRound,
    Link,
    LogOut,
    Monitor,
    Palette,
    Pencil,
    Pin,
    Plus,
    RotateCcw,
    Smartphone,
    Trash2,
    Unlink,
    Upload
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Form = Record<string, any>;
  type Extra = { hint?: string; placeholder?: string; type?: string; mono?: boolean };
  type Host = ComponentProps<typeof GitHostMark>['host'];
  type Spec = NonNullable<ComponentProps<typeof ThemePicker>['spec']>;
  type Mode = NonNullable<ComponentProps<typeof ThemePicker>['mode']>;
  type Named = { id: string; name: string };
  type Organization = Named & { email: string };
  type Account = { name: string; org: boolean; all: boolean };
  type Provider = Named & { mark: Host; host: string; signedIn: boolean };
  type Token = Named & { used: number | null; created: number; only?: string };
  type Passkey = Named & { used: number | null; added: number };
  type Device = Named & { where: string; phone: boolean; current: boolean; active: number };
  type Theme = Named & {
    mode: Mode;
    preset: string | null;
    classic: string | null;
    spec: Spec;
    pins: Record<string, string>;
  };

  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const now = Date.now();
  const factLink =
    'inline-block rounded-control underline decoration-edge underline-offset-2 hover:text-fg';
  const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
  const at = (tab: string) => `/screens/user-settings?tab=${tab}`;

  const groups = [
    {
      label: 'Connections',
      items: [
        { id: 'connections', label: 'Connections', href: at('connections') },
        { id: 'tokens', label: 'API tokens', href: at('tokens') },
        { id: 'mcp', label: 'MCP', href: at('mcp') }
      ]
    },
    {
      label: 'Security',
      items: [{ id: 'security', label: 'Passkeys and devices', href: at('security') }]
    },
    {
      label: 'Preferences',
      items: [
        { id: 'appearance', label: 'Appearance', href: at('appearance') },
        { id: 'accessibility', label: 'Accessibility', href: at('accessibility') },
        { id: 'logs', label: 'Logs', href: at('logs') },
        { id: 'early-access', label: 'Early access', href: at('early-access') }
      ]
    }
  ];
  const TABS: Record<string, { title: string; failed: string; path: string }> = {
    connections: {
      title: 'Work organizations',
      failed: 'Connections did not load',
      path: 'connections'
    },
    tokens: { title: 'API tokens', failed: 'API tokens did not load', path: 'tokens' },
    mcp: { title: 'MCP server', failed: 'MCP settings did not load', path: 'mcp' },
    security: {
      title: 'Passkeys',
      failed: 'Passkeys and devices did not load',
      path: 'passkeys'
    },
    appearance: { title: 'Theme', failed: 'Your theme did not load', path: 'theme' },
    accessibility: {
      title: 'Motion and sound',
      failed: 'Accessibility settings did not load',
      path: 'accessibility'
    },
    logs: { title: 'Timestamps', failed: 'Log settings did not load', path: 'log-display' },
    'early-access': {
      title: 'Early access',
      failed: 'Early access did not load',
      path: 'early-access'
    }
  };

  const PROVIDERS: {
    value: string;
    label: string;
    mark: Host;
    host: string;
    token: string;
    user?: { label: string; placeholder: string; hint?: string };
  }[] = [
    {
      value: 'gitlab',
      label: 'GitLab',
      mark: 'gitlab',
      host: 'https://gitlab.com',
      token: 'Personal or project access token with read_api and read_repository'
    },
    {
      value: 'gitea',
      label: 'Gitea, Forgejo or Codeberg',
      mark: 'gitea',
      host: 'https://codeberg.org',
      token: 'Access token with repository read'
    },
    {
      value: 'github',
      label: 'GitHub with a token',
      mark: 'github',
      host: 'https://github.com',
      token: 'Fine-grained token with contents read. Use the GitHub App instead when you can.'
    },
    {
      value: 'bitbucket',
      label: 'Bitbucket Cloud',
      mark: 'bitbucket',
      host: 'https://bitbucket.org',
      token: 'API token with read:repository:bitbucket',
      user: {
        label: 'Atlassian account email',
        placeholder: 'you@example.com',
        hint: 'Leave it empty for a workspace or repository access token'
      }
    },
    {
      value: 'generic',
      label: 'Any git host',
      mark: 'generic',
      host: '',
      token: 'Password or token used to clone over https',
      user: { label: 'Username', placeholder: 'username' }
    }
  ];
  const SCOPES = [
    {
      value: 'read',
      label: 'Read',
      hint: 'Can read everything your account can, but not change it'
    },
    { value: 'deploy', label: 'Deploy', hint: 'Can also create, update and delete' },
    { value: 'exec', label: 'Exec', hint: 'Can also open shells in your pods and databases' }
  ];
  const TOOLSETS = [
    ['deployments', 'Deployments', 'Create, build, scale, restart and roll back apps'],
    ['logs', 'Logs', 'Runtime and build logs, pods, errors, metrics and exec'],
    ['env', 'Variables', 'Environment variables and environments'],
    ['databases', 'Databases', 'Databases, credentials, backups and settings'],
    ['domains', 'Domains', 'Domains, ports, DNS checks and protection'],
    ['jobs', 'Jobs', 'Scheduled and on-demand jobs and their runs'],
    ['notifications', 'Notifications', 'Channels, rules and deliveries'],
    ['templates', 'Templates', 'Templates and what was deployed from them'],
    ['dangerous', 'Deletes', 'Every delete, plus restoring a database backup']
  ].map(([id, label, hint]) => ({ id, label, hint }));
  const ACCESS = [
    {
      value: 'exec',
      label: 'Everything',
      hint: 'Reads, changes and runs commands inside your apps.'
    },
    {
      value: 'deploy',
      label: 'No shell',
      hint: "Reads and changes things, but can't run commands inside your apps."
    },
    { value: 'read', label: 'Read only', hint: "Reads, but can't change anything." }
  ];
  const CLIENTS = [
    { value: 'claude', label: 'Claude' },
    { value: 'claude-code', label: 'Claude Code' },
    { value: 'amp', label: 'Amp' },
    { value: 'vscode', label: 'VS Code' },
    { value: 'cursor', label: 'Cursor' },
    { value: 'token', label: 'Token' }
  ];
  const PAIRS: Record<string, { with: string; role: 'background' | 'text' }> = {
    accent: { with: 'onAccent', role: 'text' },
    onAccent: { with: 'accent', role: 'background' },
    background: { with: 'text', role: 'text' },
    card: { with: 'text', role: 'text' },
    text: { with: 'background', role: 'background' },
    muted: { with: 'background', role: 'background' },
    sidebar: { with: 'sidebarText', role: 'text' },
    sidebarText: { with: 'sidebar', role: 'background' }
  };
  const COLORS = [
    {
      name: 'Brand',
      items: [
        ['accent', 'Accent', 'Buttons, links and highlights'],
        ['onAccent', 'Accent text', 'Text on accent fills']
      ]
    },
    {
      name: 'Base',
      items: [
        ['background', 'Background', 'Main content background'],
        ['card', 'Card', 'Cards and raised surfaces'],
        ['text', 'Text', 'Primary text'],
        ['muted', 'Muted text', 'Secondary text'],
        ['border', 'Border', 'Borders and dividers']
      ]
    },
    {
      name: 'Sidebar',
      items: [
        ['sidebar', 'Background', 'Sidebar background'],
        ['sidebarText', 'Text', 'Sidebar text']
      ]
    },
    {
      name: 'Status',
      items: [
        ['success', 'Success', 'Healthy and online'],
        ['warning', 'Warning', 'Degraded and pending'],
        ['error', 'Error', 'Failures and destructive actions']
      ]
    }
  ];
  const colors = (
    accent: number,
    background: number,
    text: number,
    muted: number,
    border: number,
    card: number
  ): Record<string, string> => ({
    accent: hex(accent),
    onAccent: hex(0xffffff),
    background: hex(background),
    card: hex(card),
    text: hex(text),
    muted: hex(muted),
    border: hex(border),
    sidebar: hex(background),
    sidebarText: hex(text)
  });
  const BASE: Record<string, string> = {
    ...colors(0xda2d42, 0xf8eeed, 0x241d1e, 0x6f5f60, 0xeadcdb, 0xfffbfa),
    success: hex(0x2e9b57),
    warning: hex(0xb7791f),
    error: hex(0xd02c3f)
  };
  const CLASSICS: { id: string; name: string; mode: Mode; colors: Record<string, string> }[] = [
    {
      id: 'light',
      name: 'Light',
      mode: 'light',
      colors: colors(0xd53044, 0xf6f5f6, 0x241d1e, 0x7a6f70, 0xe6e2e3, 0xffffff)
    },
    {
      id: 'cream',
      name: 'Cream',
      mode: 'light',
      colors: colors(0xd53044, 0xf8f3e9, 0x372e22, 0x8a7c68, 0xe9deca, 0xfffcf5)
    },
    {
      id: 'dark',
      name: 'Dark',
      mode: 'dark',
      colors: colors(0xe5455a, 0x0a0a0b, 0xededef, 0x8f8f96, 0x242427, 0x121214)
    },
    {
      id: 'midnight',
      name: 'Midnight',
      mode: 'dark',
      colors: colors(0x3d7bfd, 0x06070a, 0xe8eaf0, 0x8b90a0, 0x1c1f28, 0x0d0f14)
    },
    {
      id: 'electric',
      name: 'Electric',
      mode: 'dark',
      colors: colors(0x00d4c8, 0x0a0101, 0xe7f5f2, 0x8fa5a1, 0x22292b, 0x140d0e)
    }
  ];
  const FONTS = [
    { value: 'default', label: 'Allo', description: 'Orchard default' },
    { value: 'jakarta', label: 'Jakarta', description: 'Plus Jakarta Sans' },
    { value: 'system', label: 'System', description: 'Matches your OS' },
    { value: 'serif', label: 'Serif', description: 'Source Serif 4' },
    { value: 'mono', label: 'Mono', description: 'JetBrains Mono' },
    { value: 'hyperlegible', label: 'Hyperlegible', description: 'Built for low vision' },
    { value: 'dyslexic', label: 'Dyslexic', description: 'Weighted letterforms' }
  ];
  const ANIMATION = [
    { value: 'system', label: 'System', hint: 'Follows your system reduced motion setting' },
    { value: 'full', label: 'Full', hint: 'All animations and hover effects' },
    { value: 'reduced', label: 'Reduced', hint: 'Fades only. Nothing slides or scales.' },
    { value: 'off', label: 'Off', hint: 'Nothing animates, including background gradients' }
  ];
  const TEXT = [
    { value: 'sm', label: 'Small', hint: 'Smaller text and interface' },
    { value: 'md', label: 'Default', hint: 'Default size' },
    { value: 'lg', label: 'Large', hint: 'Larger text and interface' },
    { value: 'xl', label: 'Largest', hint: 'Largest text and interface' }
  ];
  const CLOCK = [
    { value: 'system', label: 'System', hint: 'Follows the clock format of your locale' },
    { value: '12', label: '12 hour', hint: 'Times read 08:16:07 PM' },
    { value: '24', label: '24 hour', hint: 'Times read 20:16:07' }
  ];
  const ZONE = [
    { value: 'local', label: 'Local', hint: 'Your own time zone' },
    { value: 'utc', label: 'UTC', hint: 'Matches the time zone in the server logs' }
  ];
  const DATES = [
    { value: 'auto', label: 'When it changes', hint: "On lines that aren't from today" },
    { value: 'always', label: 'Always', hint: 'Every line shows its date' },
    { value: 'never', label: 'Never', hint: 'Times only' }
  ];
  const LINES = [
    { at: now - 26 * HOUR, bad: false, text: '/api/health ready in 0.8ms' },
    { at: now, bad: false, text: '/api/deployments ready in 42.1ms' },
    { at: now, bad: true, text: '/api/activity/recent failed in 1229.6ms' }
  ];
  const plainLogs = { clock: 'system', zone: 'local', date: 'auto', milliseconds: true };
  const hintOf = (options: { value: string; hint: string }[], value: string) =>
    options.find((item) => item.value === value)?.hint;

  const plain = (options: { value: string; label: string }[]) =>
    options.map(({ value, label }) => ({ value, label }));

  const seeded = <T>(items: T[]): T[] => (view === 'empty' ? [] : items);

  let key = 0;
  let tab = $state('connections');
  let errors = $state<Record<string, string | null>>({});
  const timers = new Set<ReturnType<typeof setTimeout>>();

  let profile = $state({ first: 'Alfie', last: 'Doe', username: 'alfd' });
  let profileDraft = $state({ first: '', last: '', username: '' });
  let photo = $state<string | null>('/screens/alfd.webp');
  let editing = $state(false);
  let emailShown = $state(false);

  let organizations = $state<Organization[]>(
    seeded([{ id: 'acme', name: 'Acme Corp', email: 'ada@acme.example' }])
  );
  let addingOrg = $state(false);
  let linkingOrg = $state(false);
  let orgDraft = $state({ slug: '' });

  let github = $state(seeded([true]).length > 0);
  let connecting = $state(false);
  let accounts = $state<Account[]>([
    { name: 'hackclub', org: true, all: true },
    { name: 'orpheus-labs', org: true, all: false },
    { name: 'alfd', org: false, all: true }
  ]);
  const MORE: Account[] = [
    { name: 'zephyr-studio', org: true, all: true },
    { name: 'shipwrights', org: true, all: true }
  ];
  const addable = $derived(
    MORE.filter((item) => !accounts.some((account) => account.name === item.name))
  );

  let providers = $state<Provider[]>(
    seeded([
      { id: 'gitlab', name: 'GitLab', mark: 'gitlab', host: 'gitlab.com', signedIn: true },
      { id: 'codeberg', name: 'Codeberg', mark: 'codeberg', host: 'codeberg.org', signedIn: false }
    ])
  );
  let providerOpen = $state(false);
  let provider = $state({ kind: 'gitlab', name: '', host: '', username: '', token: '' });
  const kind = $derived(PROVIDERS.find((item) => item.value === provider.kind) ?? PROVIDERS[0]);

  let tokens = $state<Token[]>(
    seeded([
      { id: 'laptop', name: 'laptop cli', used: now - 1.5 * HOUR, created: now - 29.5 * DAY },
      {
        id: 'deploy',
        name: 'deploy bot',
        used: now - 19.5 * MINUTE,
        created: now - 2.5 * DAY,
        only: 'YSWS'
      }
    ])
  );
  let tokenOpen = $state(false);
  let token = $state({ name: '', scope: 'read', only: '' });
  let secret = $state<string | null>(null);
  let tokenGone = $state<Token | null>(null);
  let tokenConfirm = $state(false);
  let usage = $state('mcp');

  let toolMode = $state('all');
  let picked = $state(TOOLSETS.map((item) => item.id));
  let access = $state('exec');
  let client = $state('claude');

  let passkeys = $state<Passkey[]>(
    seeded([
      { id: 'macbook', name: 'MacBook', used: now - 3.5 * HOUR, added: now - 61.5 * DAY },
      { id: 'iphone', name: 'iPhone', used: null, added: now - 12.5 * DAY }
    ])
  );
  let passkeyOpen = $state(false);
  let passkeyBusy = $state(false);
  let passkey = $state({ name: '' });
  let passkeyGone = $state<Passkey | null>(null);
  let passkeyConfirm = $state(false);

  const thisDevice: Device = {
    id: 'here',
    name: 'Chrome on macOS',
    where: 'Localhost · 127.0.0.1',
    phone: false,
    current: true,
    active: now
  };
  let devices = $state<Device[]>([
    thisDevice,
    ...seeded([
      {
        id: 'phone',
        name: 'Safari on iPhone',
        where: 'Burlington, US · 198.51.100.24',
        phone: true,
        current: false,
        active: now - 5.5 * HOUR
      },
      {
        id: 'linux',
        name: 'Firefox on Linux',
        where: 'Berlin, DE · 203.0.113.87',
        phone: false,
        current: false,
        active: now - 9.5 * DAY
      }
    ])
  ]);
  let deviceGone = $state<Device | null>(null);
  let deviceConfirm = $state(false);
  let othersConfirm = $state(false);

  let renaming = $state(false);
  let rename = $state({ kind: 'token', id: '', name: '', title: '' });

  let mode = $state<Mode>('auto');
  let preset = $state<string | null>('orchard');
  let spec = $state<Spec>({ angle: 285, radius: 0.8116, count: 1, blend: 0.14, grain: 0 });
  let classic = $state<string | null>(null);
  let pins = $state<Record<string, string>>({});
  let advanced = $state(false);
  let themes = $state<Theme[]>([]);
  let themeOpen = $state(false);
  let themeDraft = $state({ name: '' });
  let importOpen = $state(false);
  let importDraft = $state({ json: '' });
  let picker = $state<HTMLInputElement>();
  let font = $state('default');
  let gradient = $state(true);

  let animation = $state('system');
  let sound = $state(false);
  let textSize = $state('md');
  let contrast = $state(false);
  let solid = $state(false);

  let logs = $state({ ...plainLogs });

  let features = $state(
    seeded([
      {
        name: 'Canary deployments',
        hint: 'Beta · Send a share of traffic to a new version before the rest',
        on: true
      },
      {
        name: 'Project log search',
        hint: 'Beta · Search every app in a project at once',
        on: false
      },
      {
        name: 'Shared build cache',
        hint: 'Alpha · Reuse layers between apps in the same project',
        on: false
      }
    ])
  );

  const ready = $derived(view === 'filled' || view === 'empty');
  const fullName = $derived(`${profile.first} ${profile.last}`.trim());
  const pinned = $derived(Object.keys(pins).length);
  const logsChanged = $derived(JSON.stringify(logs) !== JSON.stringify(plainLogs));
  const serverUrl = $derived.by(() => {
    const query = [];
    if (toolMode === 'pick' && picked.length < TOOLSETS.length) {
      const ids = TOOLSETS.filter((item) => picked.includes(item.id)).map((item) => item.id);
      query.push(`toolsets=${['core', ...ids].join(',')}`);
    }
    if (access !== 'exec') query.push(`scope=${access}`);
    return `https://mcp.orchard.my/${query.length ? `?${query.join('&')}` : ''}`;
  });
  const config = (root: string, server: Record<string, unknown>) =>
    JSON.stringify({ [root]: { orchard: server } }, null, 2);
  const usageConfig = config('mcpServers', {
    type: 'http',
    url: 'https://mcp.orchard.my/',
    headers: { Authorization: 'Bearer orch_...' }
  });

  onMount(() => {
    const asked = new URLSearchParams(location.search).get('tab') ?? 'connections';
    const next = kept?.search === location.search ? kept.tab : asked;
    if (next in TABS) tab = next;
  });
  onDestroy(() => timers.forEach(clearTimeout));

  function select(id: string) {
    if (!(id in TABS)) return false;
    tab = id;
    errors = {};
    kept = { search: location.search, tab: id };
  }

  const follow = (id: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    select(id);
  };

  function later(run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, 700);
    timers.add(timer);
  }

  function valid(found: Record<string, string | null | false>) {
    errors = Object.fromEntries(Object.entries(found).map(([id, text]) => [id, text || null]));
    const bad = Object.keys(errors).find((id) => errors[id]);
    if (bad) tick().then(() => document.getElementById(bad)?.focus());
    return !bad;
  }

  function done(title: string, undo?: () => void) {
    toasts.add({
      title,
      color: 'success',
      action: undo ? { label: 'Undo', onClick: undo } : undefined
    });
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      done(`${what} copied`);
    } catch {
      toasts.add({
        title: `${what} was not copied`,
        description: 'Select the text and copy it yourself.',
        color: 'error'
      });
    }
  }

  function drop<T extends { name: string }>(items: T[], item: T, title: string) {
    const index = items.findIndex((other) => other.name === item.name);
    if (index < 0) return;
    const [gone] = items.splice(index, 1);
    done(title, () => {
      if (!items.some((other) => other.name === gone.name)) items.splice(index, 0, gone);
    });
  }

  function editProfile() {
    profileDraft = { ...profile };
    errors = {};
    editing = true;
  }

  function saveProfile() {
    if (!editing) return;
    const username = profileDraft.username.trim();
    if (
      !valid({
        'first-name': !profileDraft.first.trim() && 'Enter your first name.',
        username: !username
          ? 'Enter a username.'
          : !/^[\w-]+$/.test(username) && 'Use letters, numbers, _ and - only.'
      })
    )
      return;
    profile = { first: profileDraft.first.trim(), last: profileDraft.last.trim(), username };
    editing = false;
    done('Profile updated');
  }

  function changePhoto(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      photo = reader.result as string;
      done('Photo updated');
    };
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    const before = photo;
    photo = null;
    done('Photo removed', () => (photo ??= before));
  }

  function linkOrganization() {
    if (linkingOrg) return;
    const slug = orgDraft.slug.trim().replace(/^\/+|\/+$/g, '');
    const taken = organizations.some((item) => item.id === slug.toLowerCase());
    if (
      !valid({
        'link-organization': !slug
          ? 'Enter the organization.'
          : taken && 'You already linked this organization.'
      })
    )
      return;
    linkingOrg = true;
    later(() => {
      linkingOrg = false;
      addingOrg = false;
      const name = slug.charAt(0).toUpperCase() + slug.slice(1);
      organizations.push({
        id: slug.toLowerCase(),
        name,
        email: `alfd@${slug.toLowerCase()}.example`
      });
      done(`Linked ${name}`);
    });
  }

  function connectGithub() {
    if (connecting) return;
    connecting = true;
    later(() => {
      connecting = false;
      github = true;
      done('GitHub connected');
    });
  }

  function disconnectGithub() {
    github = false;
    done('GitHub unlinked', () => (github = true));
  }

  function setRepositories(account: Account, all: boolean) {
    if (account.all === all) return;
    account.all = all;
    done(`${account.name} shares ${all ? 'all' : 'selected'} repositories`);
  }

  function signInWith(mark: 'gitlab' | 'bitbucket') {
    const name = mark === 'gitlab' ? 'GitLab' : 'Bitbucket';
    const host = mark === 'gitlab' ? 'gitlab.com' : 'bitbucket.org';
    if (providers.some((item) => item.signedIn && item.host === host)) {
      toasts.add({ title: `${name} is already connected`, color: 'info' });
      return;
    }
    providers.push({ id: `${mark}-${key++}`, name, mark, host, signedIn: true });
    done(`${name} connected`);
  }

  function openProvider() {
    provider = { kind: 'gitlab', name: '', host: PROVIDERS[0].host, username: '', token: '' };
    errors = {};
    providerOpen = true;
  }

  function saveProvider() {
    if (!providerOpen) return;
    const name = provider.name.trim();
    const host = provider.host.trim().replace(/\/+$/, '');
    if (
      !valid({
        'provider-name': !name
          ? 'Enter a name.'
          : providers.some((item) => item.name === name) && 'You already use this name.',
        'provider-host':
          !/^https?:\/\/[^\s/]+\.[^\s/]+/.test(host) &&
          'Enter an address like https://git.example.com.',
        'provider-token': !provider.token.trim() && 'Enter a token.'
      })
    )
      return;
    const domain = host.replace(/^https?:\/\//, '');
    providers.push({
      id: `provider-${key++}`,
      name,
      mark: domain === 'codeberg.org' ? 'codeberg' : kind.mark,
      host: domain,
      signedIn: false
    });
    providerOpen = false;
    done(`${name} connected`);
  }

  function openToken() {
    token = { name: '', scope: 'read', only: '' };
    secret = null;
    errors = {};
    tokenOpen = true;
  }

  function createToken() {
    if (!tokenOpen || secret) return;
    const name = token.name.trim();
    if (!valid({ 'token-name': !name && 'Enter a name.' })) return;
    tokens.unshift({
      id: `token-${key++}`,
      name,
      used: null,
      created: Date.now(),
      only: token.only || undefined
    });
    secret = `orch_${crypto.randomUUID().replaceAll('-', '')}`;
  }

  function revokeToken() {
    tokens = tokens.filter((item) => item.id !== tokenGone?.id);
    done('Token revoked');
  }

  function openRename(kind: 'token' | 'passkey', item: Named) {
    rename = { kind, id: item.id, name: item.name, title: `Rename ${kind}` };
    errors = {};
    renaming = true;
  }

  function saveRename() {
    if (!renaming) return;
    const name = rename.name.trim();
    if (!valid({ 'rename-name': !name && 'Enter a name.' })) return;
    const items: Named[] = rename.kind === 'token' ? tokens : passkeys;
    const item = items.find((other) => other.id === rename.id);
    if (item) item.name = name;
    renaming = false;
    done(rename.kind === 'token' ? 'Token renamed' : 'Passkey renamed');
  }

  function openPasskey() {
    passkey = { name: '' };
    passkeyOpen = true;
  }

  function addPasskey() {
    if (!passkeyOpen || passkeyBusy) return;
    passkeyBusy = true;
    later(() => {
      passkeyBusy = false;
      passkeyOpen = false;
      passkeys.push({
        id: `passkey-${key++}`,
        name: passkey.name.trim() || 'Passkey',
        used: null,
        added: Date.now()
      });
      done('Passkey added');
    });
  }

  function removePasskey() {
    passkeys = passkeys.filter((item) => item.id !== passkeyGone?.id);
    done('Passkey removed');
  }

  function signOutDevice() {
    devices = devices.filter((item) => item.id !== deviceGone?.id);
    done('Device signed out');
  }

  function signOutOthers() {
    devices = devices.filter((item) => item.current);
    tokens = [];
    done('Other devices signed out');
  }

  function pickClassic(id: string) {
    const theme = CLASSICS.find((item) => item.id === id);
    if (!theme) return;
    classic = id;
    preset = null;
    mode = theme.mode;
    pins = { ...theme.colors };
  }

  function clearClassic() {
    if (classic) pins = {};
    classic = null;
  }

  function pin(id: string, value: string | null) {
    classic = null;
    const { [id]: _, ...rest } = pins;
    pins = value ? { ...rest, [id]: value } : rest;
  }

  const current = () => ({
    mode,
    preset,
    classic,
    spec: $state.snapshot(spec),
    pins: $state.snapshot(pins)
  });
  const signature = (theme: Pick<Theme, 'spec' | 'pins'>) =>
    JSON.stringify([theme.spec, Object.entries(theme.pins).sort()]);

  function saveTheme() {
    if (!themeOpen) return;
    const name = themeDraft.name.trim();
    if (
      !valid({
        'theme-name': !name
          ? 'Enter a name.'
          : themes.some((item) => item.name === name) && 'You already use this name.'
      })
    )
      return;
    themes.push({ id: `theme-${key++}`, name, ...current() });
    themeOpen = false;
    done(`Saved ${name}`);
  }

  function applyTheme(theme: Theme) {
    ({ mode, preset, classic } = theme);
    spec = { ...theme.spec };
    pins = { ...theme.pins };
  }

  function exportTheme() {
    const theme = { name: 'Orchard theme', spec, colors: pins };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'orchard-theme.json';
    link.click();
    URL.revokeObjectURL(url);
    done('Theme exported');
  }

  function readTheme(text: string): Pick<Theme, 'name' | 'spec' | 'pins'> | null {
    try {
      const { name, spec: found, colors: extra = {} } = JSON.parse(text);
      const limits = { angle: 360, radius: 1, count: 3, blend: 1, grain: 1 };
      const good = Object.entries(limits).every(
        ([part, most]) => typeof found[part] === 'number' && found[part] >= 0 && found[part] <= most
      );
      if (!good || !Number.isInteger(found.count) || found.count < 1) return null;
      const { angle, radius, count, blend, grain } = found;
      const known = Object.entries(extra as Record<string, unknown>).filter(
        ([id, value]) => id in BASE && /^#[\da-f]{6}$/i.test(String(value))
      );
      return {
        name: typeof name === 'string' && name.trim() ? name.trim() : 'Imported theme',
        spec: { angle, radius, count, blend, grain },
        pins: Object.fromEntries(known) as Record<string, string>
      };
    } catch {
      return null;
    }
  }

  function importTheme() {
    if (!importOpen) return;
    const theme = readTheme(importDraft.json);
    if (!valid({ 'theme-json': !theme && "That isn't an Orchard theme file." }) || !theme) return;
    const taken = (name: string) => themes.some((item) => item.name === name);
    let name = theme.name;
    for (let count = 2; taken(name); count++) name = `${theme.name} ${count}`;
    themes.push({ ...theme, id: `theme-${key++}`, name, mode, preset: null, classic: null });
    importOpen = false;
    done(`Imported ${name}`);
  }

  async function chooseTheme(event: Event) {
    const field = event.currentTarget as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    importDraft.json = await file.text();
    field.value = '';
    importTheme();
  }

  function stamp(time: number) {
    const timeZone = logs.zone === 'utc' ? 'UTC' : undefined;
    const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeZone });
    const parts = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone,
      hour12: logs.clock === 'system' ? undefined : logs.clock === '12'
    }).formatToParts(time);
    const second = parts.findIndex((part) => part.type === 'second') + 1;
    const join = (some: typeof parts) => some.map((part) => part.value).join('');
    const dated =
      logs.date === 'always' || (logs.date === 'auto' && day.format(time) !== day.format(now));
    return {
      date: dated
        ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone })
            .format(time)
            .toUpperCase()
        : '',
      time: join(parts.slice(0, second)),
      fraction: logs.milliseconds ? `.${String(time % 1000).padStart(3, '0')}` : '',
      rest: join(parts.slice(second))
    };
  }

  const submit = (run: () => void) => (event: SubmitEvent) => {
    event.preventDefault();
    run();
  };
</script>

{#snippet field(form: Form, name: string, id: string, label: string, extra: Extra = {})}
  <Field {label} for={id} hint={extra.hint} error={errors[id]}>
    <Input
      {id}
      type={extra.type ?? 'text'}
      placeholder={extra.placeholder}
      mono={extra.mono}
      autocomplete="off"
      spellcheck={false}
      error={!!errors[id]}
      bind:value={form[name]}
      oninput={() => (errors[id] = null)}
    />
  </Field>
{/snippet}

{#snippet tile(Icon: typeof KeyRound)}
  <ToneTile size={32}><Icon size={16} /></ToneTile>
{/snippet}

{#snippet host(mark: Host)}
  <ToneTile size={32}><GitHostMark host={mark} /></ToneTile>
{/snippet}

{#snippet connectionsTab()}
  {#if organizations.length || addingOrg}
    <Card
      title="Work organizations"
      description="Organizations you open with their single sign-on. They never see or control this account."
    >
      {#snippet actions()}
        {#if !addingOrg}
          <Button
            size="sm"
            onclick={() => {
              orgDraft = { slug: '' };
              errors = {};
              addingOrg = true;
            }}>Add work organization</Button
          >
        {/if}
      {/snippet}
      <div class="flex flex-col gap-4">
        {#if addingOrg}
          <form class="flex flex-col gap-3" novalidate onsubmit={submit(linkOrganization)}>
            {@render field(orgDraft, 'slug', 'link-organization', 'Organization', {
              placeholder: 'acme',
              hint: "The name in its sign-in link, like acme in orchard.example/acme/login. You'll sign in with its single sign-on."
            })}
            <div class="flex justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={linkingOrg}
                onclick={() => (addingOrg = false)}>Cancel</Button
              >
              <Button size="sm" variant="primary" type="submit" loading={linkingOrg}
                >Continue</Button
              >
            </div>
          </form>
        {/if}
        {#if organizations.length}
          <List inset={false} label="Linked organizations">
            {#each organizations as item (item.id)}
              <ListRow flush pinned title={item.name} subtitle={item.email}>
                {#snippet leading()}{@render tile(Building2)}{/snippet}
                {#snippet titleSuffix()}<Badge>SSO</Badge>{/snippet}
                {#snippet actions()}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={ExternalLink}
                    href="/screens/sign-in"
                    aria-label="Open {item.name}">Open</Button
                  >
                  <IconButton
                    size="sm"
                    icon={Unlink}
                    label="Unlink {item.name}"
                    onclick={() => drop(organizations, item, `Unlinked ${item.name}`)}
                  />
                {/snippet}
              </ListRow>
            {/each}
          </List>
        {/if}
      </div>
    </Card>
  {/if}

  <Card title="GitHub" description={github ? 'Deploy from your repositories' : undefined}>
    {#if github}
      <List inset={false} label="GitHub account">
        <ListRow flush pinned title="@alfd">
          {#snippet leading()}{@render host('github')}{/snippet}
          {#snippet actions()}
            <Button
              size="sm"
              variant="ghost"
              aria-label="Disconnect GitHub"
              onclick={disconnectGithub}>Disconnect</Button
            >
          {/snippet}
        </ListRow>
      </List>
    {:else}
      <EmptyState
        title="GitHub is not connected"
        description="Connect it to deploy your repositories."
      >
        <Button variant="primary" loading={connecting} onclick={connectGithub}
          >Connect GitHub</Button
        >
      </EmptyState>
    {/if}
  </Card>

  {#if github}
    <Card
      title="Repository access"
      description={accounts.length
        ? undefined
        : 'Pick the accounts and organizations Orchard can deploy from'}
    >
      {#snippet actions()}
        <Menu placement="bottom-end">
          {#snippet trigger(props)}
            <Button {...props} size="sm" icon={Plus} disabled={!addable.length}>Add account</Button>
          {/snippet}
          {#each addable as item (item.name)}
            <MenuItem
              icon={Building2}
              onclick={() => {
                accounts.push({ ...item });
                done(`${item.name} added`);
              }}>{item.name}</MenuItem
            >
          {/each}
        </Menu>
      {/snippet}
      {#if accounts.length}
        <List inset={false} label="GitHub accounts">
          {#each accounts as item (item.name)}
            <ListRow
              flush
              pinned
              title={item.name}
              subtitle="{item.org ? 'Organization' : 'Personal account'} · {item.all
                ? 'all repositories'
                : 'selected repositories'}"
            >
              {#snippet leading()}
                {#if item.org}{@render tile(Building2)}{:else}{@render host('github')}{/if}
              {/snippet}
              {#snippet actions()}
                <Menu placement="bottom-end">
                  {#snippet trigger(props)}
                    <Button {...props} size="sm" variant="ghost" aria-label="Manage {item.name}"
                      >Manage</Button
                    >
                  {/snippet}
                  <MenuItem checked={item.all} onclick={() => setRepositories(item, true)}
                    >All repositories</MenuItem
                  >
                  <MenuItem checked={!item.all} onclick={() => setRepositories(item, false)}
                    >Selected repositories</MenuItem
                  >
                  <MenuSeparator />
                  <MenuItem
                    icon={Trash2}
                    danger
                    onclick={() => drop(accounts, item, `${item.name} removed`)}
                    >Remove access</MenuItem
                  >
                </Menu>
              {/snippet}
            </ListRow>
          {/each}
        </List>
      {/if}
    </Card>
  {/if}

  <Card
    title="Git providers"
    description="Deploy from GitLab, Gitea, Codeberg, Bitbucket or any git host"
  >
    {#snippet actions()}
      <Menu placement="bottom-end">
        {#snippet trigger(props)}
          <Button {...props} size="sm" icon={Plus}>Add provider</Button>
        {/snippet}
        <MenuItem onclick={() => signInWith('gitlab')}>
          {#snippet leading()}<GitHostMark host="gitlab" />{/snippet}
          Sign in with GitLab
        </MenuItem>
        <MenuItem onclick={() => signInWith('bitbucket')}>
          {#snippet leading()}<GitHostMark host="bitbucket" />{/snippet}
          Sign in with Bitbucket
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={KeyRound} onclick={openProvider}>Add with a token</MenuItem>
      </Menu>
    {/snippet}
    {#if providers.length}
      <List inset={false} label="Git providers">
        {#each providers as item (item.id)}
          <ListRow
            flush
            pinned
            title={item.name}
            subtitle={item.signedIn ? `${item.host} · signed in` : item.host}
          >
            {#snippet leading()}{@render host(item.mark)}{/snippet}
            {#snippet actions()}
              <Menu placement="bottom-end">
                {#snippet trigger(props)}
                  <Button
                    {...props}
                    size="sm"
                    variant="ghost"
                    icon={Ellipsis}
                    label="{item.name} actions"
                  />
                {/snippet}
                <MenuItem
                  icon={Link}
                  onclick={() =>
                    copy(`https://orchard.my/apiv1/webhooks/git/${item.id}`, 'Webhook URL')}
                  >Copy webhook URL</MenuItem
                >
                <MenuItem
                  icon={KeyRound}
                  onclick={() => copy(`whsec_${item.id}_8f21c0d4`, 'Webhook secret')}
                  >Copy webhook secret</MenuItem
                >
                <MenuSeparator />
                <MenuItem
                  icon={Trash2}
                  danger
                  onclick={() => drop(providers, item, `${item.name} removed`)}>Remove</MenuItem
                >
              </Menu>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {/if}
  </Card>
{/snippet}

{#snippet tokensTab()}
  <Card title="API tokens">
    {#snippet actions()}
      {#if tokens.length}
        <Button size="sm" icon={Plus} onclick={openToken}>New token</Button>
      {/if}
    {/snippet}
    {#if tokens.length}
      <List inset={false} label="API tokens">
        {#each tokens as item (item.id)}
          <ListRow flush pinned title={item.name}>
            {#snippet leading()}{@render tile(KeyRound)}{/snippet}
            {#snippet subtitle()}
              <span class="truncate"
                >{#if item.used}Used <RelativeTime date={item.used} />{:else}Never used{/if} · Created
                <RelativeTime date={item.created} />{item.only
                  ? ` · Only works in ${item.only}`
                  : ''}</span
              >
            {/snippet}
            {#snippet actions()}
              <IconButton
                size="sm"
                icon={Pencil}
                label="Rename {item.name}"
                onclick={() => openRename('token', item)}
              />
              <IconButton
                size="sm"
                icon={Trash2}
                label="Revoke {item.name}"
                onclick={() => {
                  tokenGone = item;
                  tokenConfirm = true;
                }}
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        title="No tokens yet"
        description="Create one for the CLI, an MCP client or the API."
      >
        <Button variant="primary" icon={Plus} onclick={openToken}>New token</Button>
      </EmptyState>
    {/if}
  </Card>
  <Card title="Usage">
    {#snippet actions()}
      <SegmentedControl
        label="Usage example"
        options={[
          { value: 'mcp', label: 'MCP client' },
          { value: 'curl', label: 'API' }
        ]}
        bind:value={usage}
        size="sm"
        shape="capsule"
      />
    {/snippet}
    <Swap key={usage}>
      {#if usage === 'mcp'}
        <CodeBlock title=".mcp.json" code={usageConfig} />
      {:else}
        <CodeBlock
          title="curl"
          code={'curl -H "Authorization: Bearer orch_..." \\\n  https://orchard.my/apiv1/auth/me'}
        />
      {/if}
    </Swap>
  </Card>
{/snippet}

{#snippet mcpTab()}
  <Card
    title="MCP server"
    description="Lets Claude and other AI tools manage your apps, databases, variables and networking."
  >
    {#if view === 'empty'}
      <div class="flex flex-col gap-3">
        <p class="text-callout text-muted">
          This instance has no MCP endpoint yet. An instance admin turns it on with
          <code class="code-chip">mcp.ingress.host</code> in the chart values, or on the server:
        </p>
        <CommandSnippet command="sudo orchardctl mcp enable" label="Copy the command" wrap />
      </div>
    {:else}
      <div class="flex flex-col gap-3">
        <SettingsList>
          <SettingRow
            label="Tools"
            hint={toolMode === 'all'
              ? 'Every toolset, including graft tools'
              : `${picked.length} of ${TOOLSETS.length} toolsets, plus the basics`}
          >
            <SegmentedControl
              label="Tools"
              size="sm"
              shape="capsule"
              options={[
                { value: 'all', label: 'Everything' },
                { value: 'pick', label: 'Choose' }
              ]}
              bind:value={toolMode}
            />
          </SettingRow>
          {#if toolMode === 'pick'}
            {#each TOOLSETS as item (item.id)}
              <ToggleRow
                label={item.label}
                hint={item.hint}
                checked={picked.includes(item.id)}
                onchange={() =>
                  (picked = picked.includes(item.id)
                    ? picked.filter((id) => id !== item.id)
                    : [...picked, item.id])}
              />
            {/each}
          {/if}
          <SettingRow label="Access" hint={hintOf(ACCESS, access)} wide>
            <div class="flex sm:justify-end">
              <SegmentedControl
                label="Access"
                size="sm"
                shape="capsule"
                options={plain(ACCESS)}
                bind:value={access}
              />
            </div>
          </SettingRow>
        </SettingsList>
        <CommandSnippet command={serverUrl} prompt="" label="Copy server URL" />
      </div>
    {/if}
  </Card>
  {#if view !== 'empty'}
    <Card title="Connect a client">
      <div class="flex flex-col gap-4">
        <div class="max-w-full overflow-x-auto">
          <div class="w-max">
            <SegmentedControl
              label="MCP client"
              options={CLIENTS}
              bind:value={client}
              size="sm"
              shape="capsule"
            />
          </div>
        </div>
        <Swap key={client}>
          <div class="flex flex-col gap-3">
            {#if client === 'claude'}
              <p class="text-callout text-muted">
                In Claude, open Customize, Connectors, then choose Add and Add custom connector.
                Paste the server URL, then sign in with your Orchard account.
              </p>
            {:else if client === 'claude-code'}
              <p class="text-callout text-muted">
                Run this, then <code class="code-chip">/mcp</code> inside Claude Code to sign in. Or
                add <code class="code-chip">.mcp.json</code> to your project.
              </p>
              <CommandSnippet
                command="claude mcp add --transport http orchard '{serverUrl}'"
                label="Copy the command"
                wrap
              />
              <CodeBlock
                title=".mcp.json"
                code={config('mcpServers', { type: 'http', url: serverUrl })}
              />
            {:else if client === 'amp'}
              <p class="text-callout text-muted">Run this, then sign in when Amp asks.</p>
              <CommandSnippet
                command="amp mcp add orchard '{serverUrl}'"
                label="Copy the command"
                wrap
              />
            {:else if client === 'vscode'}
              <p class="text-callout text-muted">
                Run MCP: Add Server from the Command Palette <Kbd keys={['⇧', '⌘', 'P']} />, or add
                <code class="code-chip">.vscode/mcp.json</code> to your project. VS Code signs you in.
              </p>
              <CodeBlock
                title=".vscode/mcp.json"
                code={config('servers', { type: 'http', url: serverUrl })}
              />
            {:else if client === 'cursor'}
              <p class="text-callout text-muted">
                Add <code class="code-chip">.cursor/mcp.json</code> to a project, or
                <code class="code-chip">~/.cursor/mcp.json</code> for every project. Cursor signs you
                in on first use.
              </p>
              <CodeBlock title=".cursor/mcp.json" code={config('mcpServers', { url: serverUrl })} />
            {:else}
              <p class="text-callout text-muted">
                For clients without OAuth. Create a token in
                <a
                  class="inline-block rounded-control text-link underline"
                  href={at('tokens')}
                  onclick={follow('tokens')}
                  {@attach lift('text')}>API tokens</a
                > and send it as a Bearer token. An agent that changes things needs a Deploy or Exec token.
              </p>
              <CodeBlock
                title="mcp.json"
                code={config('mcpServers', {
                  type: 'http',
                  url: serverUrl,
                  headers: { Authorization: 'Bearer orch_your_token_here' }
                })}
              />
            {/if}
          </div>
        </Swap>
      </div>
    </Card>
  {/if}
{/snippet}

{#snippet securityTab()}
  <Card title="Passkeys" description="Sign in with Touch ID, Face ID or Windows Hello.">
    {#snippet actions()}
      {#if passkeys.length}
        <Button size="sm" icon={Plus} onclick={openPasskey}>Add passkey</Button>
      {/if}
    {/snippet}
    {#if passkeys.length}
      <List inset={false} label="Passkeys">
        {#each passkeys as item (item.id)}
          <ListRow flush pinned title={item.name}>
            {#snippet leading()}{@render tile(Fingerprint)}{/snippet}
            {#snippet subtitle()}
              <span class="truncate"
                >{#if item.used}Used <RelativeTime date={item.used} />{:else}Never used{/if} · Added
                <RelativeTime date={item.added} /></span
              >
            {/snippet}
            {#snippet actions()}
              <IconButton
                size="sm"
                icon={Pencil}
                label="Rename {item.name}"
                onclick={() => openRename('passkey', item)}
              />
              <IconButton
                size="sm"
                icon={Trash2}
                label="Remove {item.name}"
                onclick={() => {
                  passkeyGone = item;
                  passkeyConfirm = true;
                }}
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        title="No passkeys yet"
        description="Add one to skip email codes when you sign in."
      >
        <Button variant="primary" icon={Plus} onclick={openPasskey}>Add passkey</Button>
      </EmptyState>
    {/if}
  </Card>
  <Card title="Devices">
    {#snippet actions()}
      {#if devices.length > 1}
        <Button size="sm" icon={LogOut} onclick={() => (othersConfirm = true)}
          >Sign out others</Button
        >
      {/if}
    {/snippet}
    <List inset={false} label="Signed-in devices">
      {#each devices as item (item.id)}
        <ListRow flush pinned title={item.name}>
          {#snippet leading()}{@render tile(item.phone ? Smartphone : Monitor)}{/snippet}
          {#snippet titleSuffix()}
            {#if item.current}<Badge>This device</Badge>{/if}
          {/snippet}
          {#snippet subtitle()}
            <span class="truncate"
              >{item.where} · {#if item.current}Active now{:else}Active <RelativeTime
                  date={item.active}
                />{/if}</span
            >
          {/snippet}
          {#snippet actions()}
            {#if !item.current}
              <IconButton
                size="sm"
                icon={LogOut}
                label="Sign out {item.name}"
                onclick={() => {
                  deviceGone = item;
                  deviceConfirm = true;
                }}
              />
            {/if}
          {/snippet}
        </ListRow>
      {/each}
    </List>
  </Card>
{/snippet}

{#snippet appearanceTab()}
  <Card title="Theme" description="Drag the wheel to move every color at once.">
    {#snippet actions()}
      <Button
        size="sm"
        onclick={() => {
          themeDraft = { name: '' };
          errors = {};
          themeOpen = true;
        }}>Save theme</Button
      >
      <Menu placement="bottom-end">
        {#snippet trigger(props)}
          <Button {...props} size="sm" variant="ghost" icon={Ellipsis} label="More theme actions" />
        {/snippet}
        <MenuItem icon={Download} onclick={exportTheme}>Export</MenuItem>
        <MenuItem
          icon={Upload}
          onclick={() => {
            importDraft = { json: '' };
            errors = {};
            importOpen = true;
          }}>Import</MenuItem
        >
      </Menu>
    {/snippet}
    <ThemePicker
      bind:mode
      bind:presetId={preset}
      bind:spec
      onpreset={clearClassic}
      onspec={clearClassic}
    >
      <SettingRow
        label="Classic"
        hint={CLASSICS.find((item) => item.id === classic)?.name ??
          'Fixed colors from earlier versions of Orchard'}
      >
        <SwatchPicker
          label="Classic themes"
          options={CLASSICS.map((item) => ({
            value: item.id,
            label: item.name,
            fill: item.colors.background,
            dot: item.colors.accent
          }))}
          value={classic}
          onchange={pickClassic}
        />
      </SettingRow>
    </ThemePicker>
    <div class="mt-3 border-t border-edge pt-3">
      <Disclosure
        title="Advanced colors"
        note={pinned ? `${pinned} pinned` : undefined}
        bind:open={advanced}
      >
        <div class="@container flex flex-col gap-6">
          <div class="flex items-center justify-between gap-3">
            <p class="text-callout text-muted">
              Colors you set here are pinned and stop following the wheel.
            </p>
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              disabled={!pinned}
              onclick={() => {
                const before = pins;
                const was = classic;
                pins = {};
                classic = null;
                done('Pinned colors reset', () => {
                  pins = before;
                  classic = was;
                });
              }}>Reset all</Button
            >
          </div>
          {#each COLORS as group (group.name)}
            <section class="flex flex-col gap-3" aria-label="{group.name} colors">
              <h3 class="text-callout font-medium text-muted">{group.name}</h3>
              <div class="grid gap-x-6 gap-y-4 @2xl:grid-cols-2">
                {#each group.items as [id, label, description] (id)}
                  <div class="flex min-w-0 items-center gap-2">
                    <div class="min-w-0 flex-1">
                      <ColorField
                        {label}
                        {description}
                        value={pins[id] ?? BASE[id]}
                        against={PAIRS[id] && (pins[PAIRS[id].with] ?? BASE[PAIRS[id].with])}
                        againstRole={PAIRS[id]?.role}
                        onchange={(value) => pin(id, value)}
                      />
                    </div>
                    {#if id in pins}
                      <IconButton
                        size="sm"
                        icon={Pin}
                        label="Unpin {group.name} {label}"
                        onclick={() => pin(id, null)}
                      />
                    {/if}
                  </div>
                {/each}
              </div>
            </section>
          {/each}
        </div>
      </Disclosure>
    </div>
  </Card>
  {#if themes.length}
    <Card title="Saved themes">
      <List inset={false} label="Saved themes">
        {#each themes as item (item.id)}
          {@const applied = signature(item) === signature({ spec, pins })}
          <ListRow
            flush
            pinned
            title={item.name}
            subtitle={applied ? 'In use' : undefined}
            onclick={() => applyTheme(item)}
          >
            {#snippet leading()}{@render tile(applied ? Check : Palette)}{/snippet}
            {#snippet actions()}
              <IconButton
                size="sm"
                icon={Trash2}
                label="Delete {item.name}"
                onclick={() => drop(themes, item, `${item.name} deleted`)}
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </Card>
  {/if}
  <Card title="Interface">
    <SettingsList>
      <SettingRow
        label="Typeface"
        for="typeface"
        hint="Hyperlegible and Dyslexic are designed for readability"
      >
        <div class="w-60 max-w-full">
          <Dropdown id="typeface" options={FONTS} placement="bottom-end" bind:value={font} />
        </div>
      </SettingRow>
      <ToggleRow
        label="Project background gradient"
        hint="Animated behind project pages. Turning it off saves GPU."
        bind:checked={gradient}
      />
    </SettingsList>
  </Card>
{/snippet}

{#snippet accessibilityTab()}
  <Card title="Motion and sound">
    <SettingsList>
      <SettingRow label="Animation" hint={hintOf(ANIMATION, animation)} wide>
        <div class="flex sm:justify-end">
          <SegmentedControl label="Animation" options={plain(ANIMATION)} bind:value={animation} />
        </div>
      </SettingRow>
      <ToggleRow
        label="Sound"
        hint="A cue when a build you are waiting on finishes"
        bind:checked={sound}
      />
    </SettingsList>
  </Card>
  <Card title="Display">
    <SettingsList>
      <SettingRow label="Text size" hint={hintOf(TEXT, textSize)} wide>
        <div class="flex sm:justify-end">
          <SegmentedControl label="Text size" options={plain(TEXT)} bind:value={textSize} />
        </div>
      </SettingRow>
      <ToggleRow
        label="Increase contrast"
        hint="Darker text and visible borders"
        bind:checked={contrast}
      />
      <ToggleRow
        label="Reduce transparency"
        hint="Solid panels instead of glass and blur"
        bind:checked={solid}
      />
    </SettingsList>
  </Card>
{/snippet}

{#snippet logsTab()}
  <Card title="Timestamps" description="Hover a timestamp in any log for the full detail.">
    {#snippet actions()}
      <Button
        variant="ghost"
        size="sm"
        disabled={!logsChanged}
        onclick={() => (logs = { ...plainLogs })}>Reset</Button
      >
    {/snippet}
    <SettingsList>
      <div
        class="flex flex-col gap-0.5 font-mono text-caption break-words"
        role="group"
        aria-label="Preview"
      >
        {#each LINES as line (line.text)}
          {@const shown = stamp(line.at)}
          <p>
            <time
              class="mr-1 inline-block rounded-sm bg-hover px-2 text-micro font-semibold text-muted"
              datetime={new Date(line.at).toISOString()}
              {@attach tip(() => new Date(line.at).toISOString())}
              >{#if shown.date}<span class="mr-1.5">{shown.date}</span
                >{/if}{shown.time}{shown.fraction}{shown.rest}{#if logs.zone === 'utc'}<span
                  class="ml-1.5">UTC</span
                >{/if}</time
            >
            <span class={line.bad ? 'text-error' : 'text-success'}>GET</span>
            {line.text}
          </p>
        {/each}
      </div>
      <SettingRow label="Clock" hint={hintOf(CLOCK, logs.clock)} wide>
        <div class="flex sm:justify-end">
          <SegmentedControl label="Clock" options={plain(CLOCK)} bind:value={logs.clock} />
        </div>
      </SettingRow>
      <SettingRow label="Time zone" hint={hintOf(ZONE, logs.zone)} wide>
        <div class="flex sm:justify-end">
          <SegmentedControl label="Time zone" options={plain(ZONE)} bind:value={logs.zone} />
        </div>
      </SettingRow>
      <SettingRow label="Date" hint={hintOf(DATES, logs.date)} wide>
        <div class="flex sm:justify-end">
          <SegmentedControl label="Date" options={plain(DATES)} bind:value={logs.date} />
        </div>
      </SettingRow>
      <ToggleRow
        label="Milliseconds"
        hint="Useful for reading latency"
        bind:checked={logs.milliseconds}
      />
    </SettingsList>
  </Card>
{/snippet}

{#snippet earlyAccessTab()}
  <Card title="Early access" description="Features still in development. Expect rough edges.">
    {#if features.length}
      <SettingsList label="Early access features">
        {#each features as item (item.name)}
          <ToggleRow
            label={item.name}
            hint={item.hint}
            bind:checked={item.on}
            onchange={() => done(`${item.name} ${item.on ? 'on' : 'off'}`)}
          />
        {/each}
      </SettingsList>
    {:else}
      <p class="text-callout text-muted">Nothing to try right now.</p>
    {/if}
  </Card>
{/snippet}

<Shell>
  <SettingsShell {groups} activeId={tab} label="Account settings sections" onselect={select}>
    {#snippet trail()}
      <Breadcrumbs crumbs={[{ label: 'Home', href: '/screens/your-apps' }, { label: 'Account' }]} />
    {/snippet}

    {#snippet header()}
      <ResourceHeader title={fullName}>
        {#snippet leading()}
          <AvatarEdit
            label="Change profile photo"
            removable={!!photo}
            onchange={changePhoto}
            onremove={removePhoto}
          >
            <Avatar user={{ name: fullName, imageUrl: photo }} alt={fullName} size={64} />
          </AvatarEdit>
        {/snippet}
        {#snippet actions()}
          <Button icon={Pencil} aria-label="Edit profile" onclick={editProfile}>Edit</Button>
        {/snippet}
        {#snippet facts()}
          <span>{profile.username}</span>
          <span class="inline-flex max-w-full min-w-0 items-center gap-1">
            <span class="truncate">{emailShown ? 'alfie@example.test' : 'al•••@example.test'}</span>
            <Button
              variant="ghost"
              size="sm"
              shape="capsule"
              icon={emailShown ? EyeOff : Eye}
              label={emailShown ? 'Hide email' : 'Show email'}
              onclick={() => (emailShown = !emailShown)}
            />
          </span>
          {#if ready}
            <a
              {@attach lift('text')}
              class={factLink}
              href={at('security')}
              onclick={follow('security')}
              >{passkeys.length} {passkeys.length === 1 ? 'passkey' : 'passkeys'}</a
            >
            <a
              {@attach lift('text')}
              class={factLink}
              href={at('security')}
              onclick={follow('security')}
              >{devices.length} {devices.length === 1 ? 'device' : 'devices'}</a
            >
            <a
              {@attach lift('text')}
              class={factLink}
              href={at('connections')}
              onclick={follow('connections')}>GitHub {github ? 'connected' : 'not connected'}</a
            >
          {/if}
        {/snippet}
      </ResourceHeader>
    {/snippet}

    {#snippet footer()}1.97.0{/snippet}

    {#if view === 'error'}
      <Alert tone="error" title={TABS[tab].failed}>
        <div class="flex flex-col gap-3">
          <p>Try again. If it keeps failing, send this line to whoever runs your Orchard.</p>
          <CommandSnippet
            prompt=""
            label="Copy the request"
            command="GET /apiv1/users/me/{TABS[tab].path} 504 req_9b20d6f1"
          />
        </div>
        {#snippet actions()}<Button size="sm" onclick={retry}>Try again</Button>{/snippet}
      </Alert>
    {:else if view === 'loading'}
      <Card title={TABS[tab].title}>
        <div class="flex flex-col divide-y divide-edge" aria-busy="true">
          {#each { length: tab === 'appearance' || tab === 'logs' ? 5 : 3 }, row (row)}
            <div class="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
              {#if tab === 'connections' || tab === 'tokens' || tab === 'security'}
                <Skeleton width="2rem" height="2rem" rounded="var(--radius-control)" />
              {/if}
              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton width={row % 2 ? '38%' : '30%'} height="0.875rem" />
                <Skeleton width={row % 2 ? '52%' : '62%'} height="0.75rem" />
              </div>
              <Skeleton width="4rem" height="1.5rem" rounded="999px" />
            </div>
          {/each}
        </div>
      </Card>
    {:else if tab === 'connections'}
      {@render connectionsTab()}
    {:else if tab === 'tokens'}
      {@render tokensTab()}
    {:else if tab === 'mcp'}
      {@render mcpTab()}
    {:else if tab === 'security'}
      {@render securityTab()}
    {:else if tab === 'appearance'}
      {@render appearanceTab()}
    {:else if tab === 'accessibility'}
      {@render accessibilityTab()}
    {:else if tab === 'logs'}
      {@render logsTab()}
    {:else}
      {@render earlyAccessTab()}
    {/if}
  </SettingsShell>
</Shell>

<Dialog bind:open={editing} size="sm" title="Edit profile">
  <form id="edit-profile" class="flex flex-col gap-4" novalidate onsubmit={submit(saveProfile)}>
    <FieldGrid>
      {@render field(profileDraft, 'first', 'first-name', 'First name')}
      {@render field(profileDraft, 'last', 'last-name', 'Last name')}
    </FieldGrid>
    {@render field(profileDraft, 'username', 'username', 'Username', {
      hint: 'Used in URLs and mentions'
    })}
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="edit-profile">Save</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={providerOpen} closable={false} labelledby="provider-title">
  <form id="git-provider" class="flex flex-col gap-4" novalidate onsubmit={submit(saveProvider)}>
    <DialogIntro id="provider-title" icon={GitBranch} tone="accent" title="Add a git provider" />
    <FieldGrid>
      <Field label="Provider" for="provider-kind">
        <Dropdown
          id="provider-kind"
          options={PROVIDERS.map(({ value, label }) => ({ value, label }))}
          bind:value={provider.kind}
          onchange={() => {
            provider.host = kind.host;
            errors = {};
          }}
        />
      </Field>
      {@render field(provider, 'name', 'provider-name', 'Name', {
        placeholder: 'work gitlab',
        hint: 'Shown when you pick a source'
      })}
    </FieldGrid>
    {@render field(provider, 'host', 'provider-host', 'Host', {
      mono: true,
      placeholder: 'https://git.example.com',
      hint:
        provider.kind === 'generic'
          ? 'Where the repositories live'
          : 'Change it for a self-hosted instance'
    })}
    {#if kind.user}
      {@render field(provider, 'username', 'provider-username', kind.user.label, kind.user)}
    {/if}
    {@render field(provider, 'token', 'provider-token', 'Token', {
      type: 'password',
      placeholder: 'token',
      hint: kind.token
    })}
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (providerOpen = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="git-provider">Connect</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={tokenOpen} size="sm" closable={false} labelledby="token-title">
  <div class="flex flex-col gap-(--gap-field)">
    <DialogIntro
      id="token-title"
      title={secret ? `${token.name.trim()} is ready` : 'New token'}
      description={secret ? "Copy it now. It isn't shown again." : undefined}
    >
      {#snippet media()}
        <ToneTile tone={secret ? 'success' : 'accent'} size={44} solid>
          {#if secret}<Check size={20} />{:else}<KeyRound size={20} />{/if}
        </ToneTile>
      {/snippet}
    </DialogIntro>
    {#if secret}
      <CommandSnippet prompt="" label="Copy the token" command={secret} wrap />
    {:else}
      <form id="new-token" class="flex flex-col gap-4" novalidate onsubmit={submit(createToken)}>
        {@render field(token, 'name', 'token-name', 'Name', { placeholder: 'Claude Code, CI' })}
        <Field label="Access" hint={hintOf(SCOPES, token.scope)}>
          <SegmentedControl
            label="Token access"
            options={plain(SCOPES)}
            bind:value={token.scope}
            grow
          />
        </Field>
        <Field
          label="Reaches"
          for="token-only"
          hint="An organization that requires single sign-on only accepts a token limited to it."
        >
          <Dropdown
            id="token-only"
            options={[
              { value: '', label: 'All my organizations' },
              { value: 'YSWS', label: 'Only YSWS' }
            ]}
            bind:value={token.only}
          />
        </Field>
      </form>
    {/if}
  </div>
  {#snippet footer()}
    {#if secret}
      <Button variant="primary" onclick={() => (tokenOpen = false)}>Done</Button>
    {:else}
      <Button variant="ghost" onclick={() => (tokenOpen = false)}>Cancel</Button>
      <Button variant="primary" type="submit" form="new-token">Create token</Button>
    {/if}
  {/snippet}
</Dialog>

<Dialog bind:open={renaming} size="sm" title={rename.title}>
  <form id="rename" novalidate onsubmit={submit(saveRename)}>
    {@render field(rename, 'name', 'rename-name', 'Name')}
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (renaming = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="rename">Save</Button>
  {/snippet}
</Dialog>

<Dialog
  bind:open={passkeyOpen}
  size="sm"
  closable={false}
  dismissable={!passkeyBusy}
  labelledby="passkey-title"
>
  <form id="add-passkey" class="flex flex-col gap-4" novalidate onsubmit={submit(addPasskey)}>
    <DialogIntro
      id="passkey-title"
      icon={Fingerprint}
      tone="accent"
      title="Add a passkey"
      description="Your browser asks for Touch ID, Face ID or a security key."
    />
    {@render field(passkey, 'name', 'passkey-name', 'Name', {
      placeholder: 'MacBook',
      hint: 'Optional'
    })}
  </form>
  {#snippet footer()}
    <Button variant="ghost" disabled={passkeyBusy} onclick={() => (passkeyOpen = false)}
      >Cancel</Button
    >
    <Button variant="primary" type="submit" form="add-passkey" loading={passkeyBusy}
      >Continue</Button
    >
  {/snippet}
</Dialog>

<Dialog bind:open={themeOpen} size="sm" closable={false} labelledby="theme-title">
  <form id="save-theme" class="flex flex-col gap-4" novalidate onsubmit={submit(saveTheme)}>
    <DialogIntro id="theme-title" icon={Palette} title="Save theme" />
    {@render field(themeDraft, 'name', 'theme-name', 'Name', { placeholder: 'Name this theme' })}
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (themeOpen = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="save-theme">Save theme</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={importOpen} closable={false} labelledby="import-title">
  <form id="import-theme" class="flex flex-col gap-4" novalidate onsubmit={submit(importTheme)}>
    <DialogIntro
      id="import-title"
      icon={Upload}
      title="Import theme"
      description="Paste an exported theme or choose its file."
    />
    <Field label="Theme JSON" for="theme-json" error={errors['theme-json']}>
      <Textarea
        id="theme-json"
        mono
        rows={8}
        placeholder="Paste an exported theme here"
        error={!!errors['theme-json']}
        bind:value={importDraft.json}
        oninput={() => (errors['theme-json'] = null)}
      />
    </Field>
    <FilePicker
      bind:element={picker}
      accept=".json,application/json"
      aria-label="Theme file"
      onchange={chooseTheme}
    />
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => picker?.click()}>Choose file</Button>
    <Button variant="ghost" onclick={() => (importOpen = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="import-theme">Import</Button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={tokenConfirm}
  title="Revoke {tokenGone?.name}"
  description="Anything using this token stops working immediately."
  confirmLabel="Revoke token"
  onconfirm={revokeToken}
/>
<ConfirmDialog
  bind:open={passkeyConfirm}
  title="Remove {passkeyGone?.name}"
  description="This permanently removes the passkey. You can't use it to sign in again."
  confirmLabel="Remove passkey"
  onconfirm={removePasskey}
/>
<ConfirmDialog
  bind:open={deviceConfirm}
  title="Sign out {deviceGone?.name}"
  description="This immediately ends the session on {deviceGone?.name}. That device must sign in again."
  confirmLabel="Sign out"
  onconfirm={signOutDevice}
/>
<ConfirmDialog
  bind:open={othersConfirm}
  title="Sign out all other devices"
  description="This ends every session except this one and deletes all your API tokens. Other devices must sign in again, and anything using a token stops working until you create a new one."
  confirmLabel="Sign out all"
  onconfirm={signOutOthers}
/>
