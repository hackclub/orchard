<script lang="ts" module>
  let kept: { search: string; tab: string } | null = null;
</script>

<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import {
    Alert,
    Avatar,
    AvatarEdit,
    Badge,
    Breadcrumbs,
    Button,
    Card,
    ColorField,
    CommandSnippet,
    ConfirmDialog,
    Dialog,
    DialogIntro,
    DnsRecord,
    Dropdown,
    EmptyState,
    Field,
    FieldGrid,
    FormActions,
    GitHostMark,
    Grid,
    GridCell,
    IconButton,
    Input,
    List,
    ListRow,
    Menu,
    MenuItem,
    RelativeTime,
    PageHeader,
    PageLayout,
    SearchField,
    Section,
    SectionTitle,
    SettingRow,
    SettingsList,
    SettingsRail,
    Skeleton,
    StatusBadge,
    Textarea,
    ToggleRow,
    ToneTile,
    statusMeta,
    toasts,
    lift
  } from '@orchardlabs/ui';
  import {
    Activity,
    Archive,
    ArrowDown,
    ArrowUp,
    Check,
    Copy,
    Ellipsis,
    Globe,
    History,
    KeyRound,
    Pencil,
    Plug,
    Plus,
    RefreshCw,
    ShieldCheck,
    Trash2
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Form = Record<string, any>;
  type Extra = {
    hint?: string;
    placeholder?: string;
    type?: string;
    mono?: boolean;
    size?: 'lg';
  };
  type Credential = { host: string; name: string; username: string };
  type Storage = { endpoint: string; bucket: string; region: string; keyId: string };
  type Part = { key: number; name: string; kind: 'app' | 'database' };
  type StatusPage = {
    id: string;
    title: string;
    slug: string;
    description: string;
    isPublic: boolean;
    parts: Part[];
  };
  type Connection = {
    id: string;
    preset: string;
    name: string;
    domains: string;
    used: string;
    shown: boolean;
    clientId: string;
    address: string;
    signUp: boolean;
    verified: boolean;
    role: string;
  };
  type RuleKind = 'groups' | 'projects' | 'managers';
  type Rule = { key: number; group: string; role: string; project: string };
  type Domain = { name: string; verified: boolean };
  type Token = { id: string; name: string; used: number | null; created: number };
  type Entry = { action: string; target: string; commit?: string; at: number };

  const MINUTE = 60_000;
  const DAY = 86_400_000;
  const now = Date.now();
  const factLink =
    'inline-block rounded-control underline decoration-edge underline-offset-2 hover:text-fg';
  const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
  const today = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(now);

  const at = (tab: string) => `/screens/org-settings?tab=${tab}`;
  const groups = [
    {
      label: 'Organization',
      items: [{ id: 'members', label: 'Members', href: '/screens/members' }]
    },
    {
      label: 'Platform',
      items: [
        { id: 'database', label: 'Database defaults', href: at('database') },
        { id: 'registry', label: 'Registry credentials', href: at('registry') },
        { id: 'backups', label: 'Backups', href: at('backups') },
        { id: 'status', label: 'Status page', href: at('status') }
      ]
    },
    {
      label: 'Access',
      items: [
        { id: 'sso', label: 'SSO', href: at('sso') },
        { id: 'scim', label: 'SCIM', href: at('scim') }
      ]
    },
    {
      label: 'Activity',
      items: [
        { id: 'usage', label: 'Usage', href: '/screens/usage' },
        { id: 'audit', label: 'Audit log', href: at('audit') }
      ]
    }
  ];
  const TABS: Record<string, { title: string; failed: string }> = {
    database: {
      title: 'Postgres updates',
      failed: "Couldn't load database defaults"
    },
    registry: {
      title: 'Registry credentials',
      failed: "Couldn't load registry credentials"
    },
    backups: {
      title: 'Database backups',
      failed: "Couldn't load backup settings"
    },
    status: { title: 'Status pages', failed: "Couldn't load status pages" },
    sso: { title: 'Single sign-on', failed: "Couldn't load single sign-on" },
    scim: { title: 'SCIM provisioning', failed: "Couldn't load SCIM settings" },
    audit: { title: 'Audit log', failed: "Couldn't load the audit log" }
  };

  const REGISTRIES = [
    {
      value: 'dhi.io',
      label: 'Docker Hardened Images',
      hint: 'Sign in with your Docker Hub username and an access token.'
    },
    {
      value: 'ghcr.io',
      label: 'GitHub Packages',
      hint: 'Use a personal access token that can read packages.'
    },
    {
      value: 'docker.io',
      label: 'Docker Hub',
      hint: 'Use an access token from your Docker account settings.'
    },
    {
      value: 'registry.gitlab.com',
      label: 'GitLab',
      hint: 'Use a deploy token with read_registry.'
    },
    { value: 'quay.io', label: 'Quay', hint: 'Use a robot account and its token.' },
    { value: 'custom', label: 'Another registry', hint: '' }
  ];
  const ROLES = [
    { value: 'member', label: 'Member' },
    { value: 'admin', label: 'Admin' }
  ];
  const PROJECT_ROLES = [
    { value: 'viewer', label: 'Viewer' },
    { value: 'member', label: 'Member' },
    { value: 'admin', label: 'Admin' }
  ];
  const PROJECTS = ['terra', 'orpheus-bot', 'shipwright'].map((name) => ({
    value: name,
    label: name
  }));
  const RESOURCES = [
    { value: 'web', label: 'web', description: 'App' },
    { value: 'api', label: 'api', description: 'App' },
    { value: 'worker', label: 'worker', description: 'App' },
    { value: 'postgres', label: 'postgres', description: 'Database' }
  ];
  const PRESETS = [
    { group: 'Social', id: 'google', name: 'Google', saml: false },
    { group: 'Social', id: 'github', name: 'GitHub', saml: false },
    { group: 'Social', id: 'hackclub', name: 'Hack Club', saml: false },
    { group: 'Enterprise', id: 'microsoft', name: 'Microsoft Entra ID', saml: false },
    { group: 'Enterprise', id: 'okta', name: 'Okta', saml: false },
    { group: 'Enterprise', id: 'keycloak', name: 'Keycloak', saml: false },
    { group: 'Custom', id: 'oidc', name: 'OpenID Connect', saml: false },
    { group: 'Custom', id: 'saml', name: 'SAML', saml: true }
  ];
  const RULES: Record<
    RuleKind,
    { title: string; add: string; save: string; description: string; none: string }
  > = {
    groups: {
      title: 'Group rules',
      add: 'Add rule',
      save: 'Save rules',
      description:
        'Map groups from Hack Club to a role. Matching is exact and case sensitive, and the highest role wins.',
      none: "No rules. Everyone who signs in gets the connection's default role. Once there is one rule, people who match none are refused with"
    },
    projects: {
      title: 'Project access',
      add: 'Add project rule',
      save: 'Save project rules',
      description:
        "Give people in a Hack Club group a role on a project. It only applies to people who are already in the project's organization, and never changes access someone was given by hand.",
      none: 'No project rules. Project access stays whatever admins set by hand.'
    },
    managers: {
      title: 'Security managers',
      add: 'Add group',
      save: 'Save groups',
      description:
        'Members in these Hack Club groups become security managers when they sign in. Removing a group takes the role away and signs those people out.',
      none: 'No groups. Owners pick security managers on the Members tab.'
    }
  };

  const seeded = <T>(items: T[]): T[] => (view === 'empty' ? [] : items);
  const seedStorage = (): Storage | null =>
    view === 'empty'
      ? null
      : {
          endpoint: 'https://r2.orchard.my',
          bucket: 'orchard-backups',
          region: 'auto',
          keyId: 'f00d'
        };
  const seedEntries = (): Entry[] =>
    seeded(
      (
        [
          [7, 'api', '6c29231'],
          [9, 'shipwright', '01b68fc'],
          [20, 'orpheus-bot', '4c1e00e'],
          [20, 'worker', 'cc04fb4'],
          [20, 'game-server'],
          [20, 'mailer', 'c2c2589'],
          [31, 'terra-client', 'a9c32d1'],
          [42, 'web', '65d1b34'],
          [42, 'api', '65a447c'],
          [42, 'web', '0c673b4'],
          [42, 'api', '7e5ff45'],
          [53, 'terra-nephthys'],
          [53, 'site', '90e3113'],
          [64, 'shipwright', 'b41c9e2'],
          [75, 'worker', '2f80d17'],
          [86, 'mailer'],
          [97, 'web', 'd7710aa'],
          [118, 'api', '3b92cf0'],
          [131, 'orpheus-bot', '8ae6614'],
          [164, 'terra-client', 'f05bd23'],
          [197, 'site', '1c47e98'],
          [230, 'game-server', '96aa0b5'],
          [288, 'web', 'e3d25f7'],
          [346, 'api', '50c8b1d']
        ] as [number, string, string?][]
      ).map(([minutes, target, commit]) => ({
        action: commit ? 'deployment › build' : 'deployment › redeploy',
        target,
        commit,
        at: now - (minutes + 0.5) * MINUTE
      }))
    );

  let key = 0;
  const part = (name: string, kind: Part['kind']): Part => ({ key: key++, name, kind });
  const noRules = () => ({
    claim: 'groups',
    groups: [] as Rule[],
    projects: [] as Rule[],
    managers: [] as Rule[]
  });
  const noBrand = {
    logo: '',
    heading: '',
    subheading: '',
    accent: hex(0xec3750),
    background: hex(0xf9f6f5)
  };

  let tab = $state('database');
  let errors = $state<Record<string, string | null>>({});
  let clock = $state(now);
  const timers = new Set<ReturnType<typeof setTimeout>>();

  let org = $state({ name: 'YSWS', description: 'You Ship, We Ship programs' });
  let logo = $state<string | null>('/screens/org.webp');
  let editing = $state(false);
  let orgDraft = $state({ name: '', description: '' });

  let minorUpdates = $state(false);
  let ip = $state({ address: seedStorage() ? '203.0.113.10' : '' });
  let ipOpen = $state(!!seedStorage());

  let credentials = $state<Credential[]>(
    seeded([
      { host: 'ghcr.io', name: 'GitHub Packages', username: 'ysws-bot' },
      { host: 'docker.io', name: 'Docker Hub', username: 'hackclub' }
    ])
  );
  let credentialOpen = $state(false);
  let replacing = $state<string | null>(null);
  let credential = $state({ registry: 'dhi.io', host: '', username: '', password: '' });

  let storage = $state(seedStorage());
  let storageOpen = $state(false);
  let clearing = $state(false);
  let storageDraft = $state({ endpoint: '', bucket: '', region: '', keyId: '', secret: '' });

  let pages = $state<StatusPage[]>(
    seeded([
      {
        id: 'ysws',
        title: 'YSWS status',
        slug: 'ysws',
        description: 'Is the thing you are shipping to up right now.',
        isPublic: true,
        parts: [part('web', 'app'), part('api', 'app'), part('postgres', 'database')]
      },
      {
        id: 'staging',
        title: 'Staging',
        slug: 'ysws-staging',
        description: '',
        isPublic: false,
        parts: [part('worker', 'app')]
      }
    ])
  );
  let pageOpen = $state(false);
  let pageId = $state<string | null>(null);
  let page = $state<StatusPage>({
    id: '',
    title: '',
    slug: '',
    description: '',
    isPublic: true,
    parts: []
  });
  let pageGone = $state<StatusPage | null>(null);
  let pageConfirm = $state(false);

  let sso = $state({ enabled: false, enforced: false });
  let connections = $state<Connection[]>(
    seeded([
      {
        id: 'hackclub',
        preset: 'hackclub',
        name: 'Hack Club',
        domains: 'hackclub.com',
        used: `last used ${today}`,
        shown: true,
        clientId: 'orchard-ysws',
        address: 'https://auth.hackclub.com',
        signUp: true,
        verified: true,
        role: 'member'
      }
    ])
  );
  let connectionOpen = $state(false);
  let connectionId = $state<string | null>(null);
  let connection = $state<(Connection & { secret: string }) | null>(null);
  let connectionGone = $state<Connection | null>(null);
  let connectionConfirm = $state(false);
  let tested = $state<Record<string, 'busy' | 'ok'>>({});

  let rules = $state(noRules());
  let rulesSaved = $state(noRules());
  let ruleProblem = $state<Partial<Record<RuleKind, string | null>>>({});
  let sample = $state('');
  let preview = $state<{ tone: 'success' | 'error' | 'info'; title: string; text: string } | null>(
    null
  );

  let domains = $state<Domain[]>(
    seeded([
      { name: 'hackclub.com', verified: true },
      { name: 'ysws.example', verified: false }
    ])
  );
  let domain = $state({ name: '' });
  let checking = $state<string | null>(null);
  let brand = $state({ ...noBrand });
  let brandSaved = $state({ ...noBrand });

  let tokens = $state<Token[]>(
    seeded([
      { id: 'okta', name: 'Okta production', used: now - 41.5 * MINUTE, created: now - 34 * DAY }
    ])
  );
  let tokenOpen = $state(false);
  let token = $state({ name: '' });
  let secret = $state<string | null>(null);
  let tokenGone = $state<Token | null>(null);
  let tokenConfirm = $state(false);

  let entries = $state(seedEntries());
  let query = $state('');
  let shown = $state(14);
  let refreshing = $state(false);

  const ready = $derived(view === 'filled' || view === 'empty');
  const registry = $derived(REGISTRIES.find((item) => item.value === credential.registry));
  const preset = $derived(PRESETS.find((item) => item.id === connection?.preset));
  const canEnable = $derived(connections.some((item) => item.shown));
  const matching = $derived(
    entries.filter((entry) =>
      `${entry.action} ${entry.target}`.toLowerCase().includes(query.trim().toLowerCase())
    )
  );
  const brandChanged = $derived(JSON.stringify(brand) !== JSON.stringify(brandSaved));
  const ruleChanged = (kind: RuleKind) =>
    JSON.stringify(rules[kind]) !== JSON.stringify(rulesSaved[kind]) ||
    (kind === 'groups' && rules.claim !== rulesSaved.claim);

  onMount(() => {
    const asked = new URLSearchParams(location.search).get('tab') ?? 'database';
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

  function editOrg() {
    orgDraft = { ...org };
    errors = {};
    editing = true;
  }

  function saveOrg() {
    if (!editing) return;
    if (!valid({ 'organization-name': !orgDraft.name.trim() && 'Enter a name.' })) return;
    org = { name: orgDraft.name.trim(), description: orgDraft.description.trim() };
    editing = false;
    done('Organization updated');
  }

  function changeLogo(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      logo = reader.result as string;
      done('Logo updated');
    };
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    const before = logo;
    logo = null;
    done('Logo removed', () => (logo ??= before));
  }

  function saveIp() {
    const address = ip.address.trim();
    const parts = address.split('.');
    const good =
      !address ||
      (parts.length === 4 && parts.every((item) => /^\d{1,3}$/.test(item) && Number(item) < 256));
    if (!valid({ 'public-ip': !good && 'Enter an IPv4 address like 203.0.113.10.' })) return;
    ip.address = address;
    done(address ? 'Public IP saved' : 'Public IP cleared');
  }

  function openIp() {
    ipOpen = true;
    tick().then(() => document.getElementById('public-ip')?.focus());
  }

  function openCredential(current?: Credential) {
    const known = REGISTRIES.some((item) => item.value === current?.host);
    credential = {
      registry: current ? (known ? current.host : 'custom') : 'dhi.io',
      host: current && !known ? current.host : '',
      username: current?.username ?? '',
      password: ''
    };
    replacing = current?.host ?? null;
    errors = {};
    credentialOpen = true;
  }

  function saveCredential() {
    if (!credentialOpen) return;
    const custom = credential.registry === 'custom';
    const host = (custom ? credential.host : credential.registry).trim().toLowerCase();
    const taken = host !== replacing && credentials.some((item) => item.host === host);
    if (
      !valid({
        'registry-host':
          custom &&
          (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/.test(host)
            ? 'Enter a host like registry.example.com.'
            : taken && 'This registry already has a credential. Replace that one.'),
        'registry-choice':
          !custom && taken && 'This registry already has a credential. Replace that one.',
        'registry-username': !credential.username.trim() && 'Enter a username.',
        'registry-password': !credential.password && 'Enter a token or password.'
      })
    )
      return;
    const next = {
      host,
      name: custom ? host : (registry?.label ?? host),
      username: credential.username.trim()
    };
    const index = credentials.findIndex((item) => item.host === replacing);
    if (index < 0) credentials.push(next);
    else credentials[index] = next;
    credentialOpen = false;
    done(index < 0 ? 'Credential added' : 'Credential replaced');
  }

  function removeCredential(host: string) {
    const index = credentials.findIndex((item) => item.host === host);
    if (index < 0) return;
    const [gone] = credentials.splice(index, 1);
    done('Credential removed', () => {
      if (!credentials.some((item) => item.host === host)) credentials.splice(index, 0, gone);
    });
  }

  function editStorage() {
    storageDraft = {
      endpoint: storage?.endpoint ?? '',
      bucket: storage?.bucket ?? '',
      region: storage?.region ?? 'auto',
      keyId: '',
      secret: ''
    };
    errors = {};
    storageOpen = true;
    if (!storage) tick().then(() => document.getElementById('backup-endpoint')?.focus());
  }

  function saveStorage() {
    if (!storageOpen) return;
    if (
      !valid({
        'backup-endpoint':
          !URL.canParse(storageDraft.endpoint.trim()) &&
          'Enter an address like https://account.r2.cloudflarestorage.com.',
        'backup-bucket': !storageDraft.bucket.trim() && 'Enter a bucket name.',
        'backup-key': !storage && !storageDraft.keyId.trim() && 'Enter an access key ID.',
        'backup-secret': !storage && !storageDraft.secret && 'Enter a secret access key.'
      })
    )
      return;
    storage = {
      endpoint: storageDraft.endpoint.trim(),
      bucket: storageDraft.bucket.trim(),
      region: storageDraft.region.trim() || 'auto',
      keyId: storageDraft.keyId.trim().slice(-4) || (storage?.keyId ?? '')
    };
    storageOpen = false;
    done('Backup settings saved');
  }

  function clearStorage() {
    storage = null;
    storageOpen = false;
    done('Backup settings cleared');
  }

  function openPage(current?: StatusPage) {
    page = current
      ? $state.snapshot(current)
      : { id: '', title: '', slug: '', description: '', isPublic: true, parts: [] };
    pageId = current?.id ?? null;
    errors = {};
    pageOpen = true;
  }

  function movePart(index: number, by: number) {
    const [moved] = page.parts.splice(index, 1);
    page.parts.splice(index + by, 0, moved);
  }

  function addPart(name: string) {
    const resource = RESOURCES.find((item) => item.value === name);
    if (resource) page.parts.push(part(name, resource.description === 'App' ? 'app' : 'database'));
  }

  function savePage() {
    if (!pageOpen) return;
    const slug = page.slug.trim();
    const blank = page.parts.find((item) => !item.name.trim());
    if (
      !valid({
        'status-title': !page.title.trim() && 'Enter a title.',
        'status-slug': !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
          ? 'Use lowercase letters, numbers and hyphens.'
          : pages.some((item) => item.slug === slug && item.id !== pageId) &&
            'Another page uses this slug.',
        ...(blank ? { [`status-part-${blank.key}`]: 'Enter a name for every component.' } : {})
      })
    )
      return;
    const next = { ...$state.snapshot(page), title: page.title.trim(), slug, id: pageId ?? slug };
    const index = pages.findIndex((item) => item.id === pageId);
    if (index < 0) pages.push(next);
    else pages[index] = next;
    pageOpen = false;
    done(index < 0 ? 'Status page created' : 'Status page saved');
  }

  function deletePage() {
    pages = pages.filter((item) => item.id !== pageGone?.id);
    done('Status page deleted');
  }

  function openConnection(current?: Connection) {
    connection = current ? { ...$state.snapshot(current), secret: '' } : null;
    connectionId = current?.id ?? null;
    errors = {};
    connectionOpen = true;
  }

  function choosePreset(id: string, name: string) {
    connection = {
      id: '',
      preset: id,
      name: ['oidc', 'saml'].includes(id) ? '' : name,
      domains: '',
      used: 'never used',
      shown: true,
      clientId: '',
      address: '',
      signUp: true,
      verified: true,
      role: 'member',
      secret: ''
    };
    tick().then(() => document.getElementById('connection-name')?.focus());
  }

  function saveConnection() {
    if (!connectionOpen || !connection || !preset) return;
    if (
      !valid({
        'connection-name': !connection.name.trim() && 'Enter a name.',
        'connection-address':
          !URL.canParse(connection.address.trim()) && 'Enter an address that starts with https://.',
        'connection-client': !preset.saml && !connection.clientId.trim() && 'Enter a client ID.',
        'connection-secret':
          !preset.saml && !connectionId && !connection.secret && 'Enter a client secret.'
      })
    )
      return;
    const { secret: _, ...rest } = $state.snapshot(connection);
    const next = { ...rest, name: rest.name.trim(), id: connectionId ?? `connection-${key++}` };
    const index = connections.findIndex((item) => item.id === connectionId);
    if (index < 0) connections.push(next);
    else connections[index] = next;
    if (!canEnable) sso = { enabled: false, enforced: false };
    connectionOpen = false;
    done(index < 0 ? 'Connection added' : 'Connection saved');
  }

  function testConnection(id: string) {
    tested[id] = 'busy';
    later(() => (tested[id] = 'ok'));
  }

  function removeConnection() {
    connections = connections.filter((item) => item.id !== connectionGone?.id);
    if (!canEnable) sso = { enabled: false, enforced: false };
    done('Connection removed');
  }

  function addRule(kind: RuleKind) {
    const rule = {
      key: key++,
      group: '',
      role: 'member',
      project: 'terra'
    };
    rules[kind].push(rule);
    ruleProblem[kind] = null;
    tick().then(() => document.getElementById(`rule-${rule.key}`)?.focus());
  }

  function saveRules(kind: RuleKind) {
    const seen = new Set<string>();
    const bad = rules[kind].find((rule) => {
      const id = `${rule.group.trim()}/${kind === 'projects' ? rule.project : ''}`;
      if (!rule.group.trim() || seen.has(id)) return true;
      seen.add(id);
      return false;
    });
    if (bad) {
      ruleProblem[kind] = bad.group.trim()
        ? `“${bad.group.trim()}” appears twice.`
        : 'Enter a group name.';
      document.getElementById(`rule-${bad.key}`)?.focus();
      return;
    }
    ruleProblem[kind] = null;
    if (kind === 'groups') rulesSaved.claim = rules.claim = rules.claim.trim() || 'groups';
    rulesSaved[kind] = $state.snapshot(rules[kind]);
    done(kind === 'managers' ? 'Groups saved' : 'Rules saved');
  }

  function discardRules(kind: RuleKind) {
    rules[kind] = $state.snapshot(rulesSaved[kind]);
    if (kind === 'groups') rules.claim = rulesSaved.claim;
    ruleProblem[kind] = null;
  }

  function runPreview() {
    const names = sample.split('\n').map((line) => line.trim());
    const hits = rulesSaved.groups.filter((rule) => names.includes(rule.group.trim()));
    if (!rulesSaved.groups.length)
      preview = {
        tone: 'info',
        title: 'Signs in as a member',
        text: "There are no rules, so the connection's default role applies."
      };
    else if (!hits.length)
      preview = {
        tone: 'error',
        title: 'Sign-in refused',
        text: 'None of these groups match a rule. They would see sso_not_mapped.'
      };
    else
      preview = {
        tone: 'success',
        title: hits.some((rule) => rule.role === 'admin')
          ? 'Signs in as an admin'
          : 'Signs in as a member',
        text: `Matched ${hits.map((rule) => rule.group).join(', ')}.`
      };
  }

  function addDomain() {
    const name = domain.name.trim().toLowerCase();
    if (
      !valid({
        'sso-domain': !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name)
          ? 'Enter a domain like acme.com.'
          : domains.some((item) => item.name === name) && 'This domain is already listed.'
      })
    )
      return;
    domains.push({ name, verified: false });
    domain.name = '';
    done('Domain added');
  }

  function checkDomain(name: string) {
    checking = name;
    later(() => {
      checking = null;
      const found = domains.find((item) => item.name === name);
      if (!found) return;
      found.verified = true;
      done(`${name} is verified`);
    });
  }

  function removeDomain(name: string) {
    const index = domains.findIndex((item) => item.name === name);
    if (index < 0) return;
    const [gone] = domains.splice(index, 1);
    done('Domain removed', () => {
      if (!domains.some((item) => item.name === name)) domains.splice(index, 0, gone);
    });
  }

  function saveBrand() {
    const address = brand.logo.trim();
    if (
      !valid({
        'brand-logo':
          !!address && !URL.canParse(address) && 'Enter an address that starts with https://.'
      })
    )
      return;
    brandSaved = { ...brand };
    done('Sign-in page saved');
  }

  function openToken() {
    token = { name: '' };
    secret = null;
    errors = {};
    tokenOpen = true;
  }

  function createToken() {
    if (!tokenOpen || secret) return;
    const name = token.name.trim();
    if (!valid({ 'scim-name': !name && 'Enter a name.' })) return;
    tokens.unshift({ id: `token-${key++}`, name, used: null, created: Date.now() });
    secret = `orch_scim_${crypto.randomUUID().replaceAll('-', '')}`;
  }

  function revokeToken() {
    tokens = tokens.filter((item) => item.id !== tokenGone?.id);
    done('Token revoked');
  }

  function refresh() {
    refreshing = true;
    later(() => {
      refreshing = false;
      clock = Date.now();
      done('The audit log is up to date');
    });
  }

  const submit = (run: () => void) => (event: SubmitEvent) => {
    event.preventDefault();
    run();
  };
</script>

{#snippet input(form: Form, name: string, id: string, extra: Extra = {})}
  <Input
    {id}
    type={extra.type ?? 'text'}
    placeholder={extra.placeholder}
    mono={extra.mono}
    size={extra.size}
    autocomplete="off"
    spellcheck={false}
    error={!!errors[id]}
    bind:value={form[name]}
    oninput={() => (errors[id] = null)}
  />
{/snippet}

{#snippet field(form: Form, name: string, id: string, label: string, extra: Extra = {})}
  <Field {label} for={id} hint={extra.hint} error={errors[id]}>
    {@render input(form, name, id, extra)}
  </Field>
{/snippet}

{#snippet wide(form: Form, name: string, id: string, extra: Extra = {})}
  <div class="flex w-full min-w-0 flex-col gap-1.5">
    {@render input(form, name, id, extra)}
    {#if errors[id]}<p class="text-callout text-error" role="alert">{errors[id]}</p>{/if}
  </div>
{/snippet}

{#snippet tile(Icon: typeof KeyRound)}
  <ToneTile size={32}><Icon size={16} /></ToneTile>
{/snippet}

{#snippet database()}
  <Card title="Postgres updates">
    <ToggleRow
      label="Apply minor updates automatically"
      hint={minorUpdates
        ? 'Orchard moves databases to the newest minor release a few at a time each morning (UTC), restarting instances one at a time.'
        : 'Databases stay on their current release until someone updates them from the Security tab.'}
      bind:checked={minorUpdates}
      onchange={() =>
        done(minorUpdates ? 'Automatic Postgres updates on' : 'Automatic Postgres updates off')}
    />
  </Card>
  <Card title="Public database IP">
    {#if ipOpen}
      <form class="flex flex-col gap-4" novalidate onsubmit={submit(saveIp)}>
        <SettingsList label="Public database IP">
          <SettingRow
            label="Address"
            for="public-ip"
            hint="Public databases share it, each on its own port"
            wide
          >
            {@render wide(ip, 'address', 'public-ip', { mono: true, placeholder: '203.0.113.10' })}
          </SettingRow>
        </SettingsList>
        <FormActions hint="Leave it blank to use this instance's default, 203.0.113.10">
          <Button type="submit" variant="primary">Save</Button>
        </FormActions>
      </form>
    {:else}
      <EmptyState
        size="sm"
        title="No public address yet"
        description="Databases stay private until you give them an address people can reach."
      >
        {#snippet icon()}<Globe />{/snippet}
        <Button variant="primary" onclick={openIp}>Set an address</Button>
      </EmptyState>
    {/if}
  </Card>
{/snippet}

{#snippet registries()}
  <Card title="Registry credentials" description="Every project uses these unless it sets its own.">
    {#snippet actions()}
      {#if credentials.length}
        <Button size="sm" icon={Plus} onclick={() => openCredential()}>Add</Button>
      {/if}
    {/snippet}
    {#if credentials.length}
      <List inset={false} label="Registry credentials">
        {#each credentials as item (item.host)}
          <ListRow flush pinned title={item.name} subtitle="{item.host} · {item.username}">
            {#snippet leading()}{@render tile(KeyRound)}{/snippet}
            {#snippet actions()}
              <Button
                size="sm"
                aria-label="Replace the {item.name} credential"
                onclick={() => openCredential(item)}>Replace</Button
              >
              <IconButton
                size="sm"
                icon={Trash2}
                label="Remove the {item.name} credential"
                onclick={() => removeCredential(item.host)}
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="No registry credentials"
        description="Add one to pull private images in every project."
      >
        {#snippet icon()}<KeyRound />{/snippet}
        <Button variant="primary" icon={Plus} onclick={() => openCredential()}
          >Add credential</Button
        >
      </EmptyState>
    {/if}
  </Card>
{/snippet}

{#snippet backups()}
  <Card title="Database backups">
    {#snippet actions()}
      {#if storage && !storageOpen}
        <Button size="sm" icon={Pencil} aria-label="Edit backup storage" onclick={editStorage}
          >Edit</Button
        >
      {/if}
    {/snippet}
    {#if storageOpen}
      <form class="flex flex-col gap-4" novalidate onsubmit={submit(saveStorage)}>
        {@render field(storageDraft, 'endpoint', 'backup-endpoint', 'R2 endpoint', {
          type: 'url',
          placeholder: 'https://account.r2.cloudflarestorage.com'
        })}
        <FieldGrid>
          {@render field(storageDraft, 'bucket', 'backup-bucket', 'Bucket', {
            placeholder: 'orchard-backups'
          })}
          {@render field(storageDraft, 'region', 'backup-region', 'Region', {
            placeholder: 'auto'
          })}
        </FieldGrid>
        <FieldGrid>
          {@render field(storageDraft, 'keyId', 'backup-key', 'Access key ID', {
            mono: true,
            hint: storage ? `Ends in ${storage.keyId}. Leave it empty to keep it.` : undefined
          })}
          {@render field(storageDraft, 'secret', 'backup-secret', 'Secret access key', {
            type: 'password',
            hint: storage ? 'Leave it empty to keep it.' : undefined
          })}
        </FieldGrid>
        <FormActions>
          {#if storage}
            <Button variant="ghost" onclick={() => (clearing = true)}>Clear</Button>
          {/if}
          <Button variant="ghost" onclick={() => (storageOpen = false)}>Cancel</Button>
          <Button type="submit" variant="primary">Save</Button>
        </FormActions>
      </form>
    {:else if storage}
      <List inset={false} label="Backup storage">
        <ListRow
          flush
          title={storage.bucket}
          subtitle="{new URL(storage.endpoint).host} · region {storage.region}"
        >
          {#snippet leading()}{@render tile(Archive)}{/snippet}
        </ListRow>
        <ListRow flush title="Access key ••••{storage.keyId}" subtitle="Secret access key set">
          {#snippet leading()}{@render tile(KeyRound)}{/snippet}
        </ListRow>
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="Backups are off"
        description="Orchard needs a bucket before it can back up your databases."
      >
        {#snippet icon()}<Archive />{/snippet}
        <Button variant="primary" onclick={editStorage}>Set up storage</Button>
      </EmptyState>
    {/if}
  </Card>
{/snippet}

{#snippet status()}
  <Card title="Status pages">
    {#snippet actions()}
      {#if pages.length}
        <Button size="sm" icon={Plus} onclick={() => openPage()}>New page</Button>
      {/if}
    {/snippet}
    {#if pages.length}
      <List inset={false} label="Status pages">
        {#each pages as item (item.id)}
          <ListRow
            flush
            pinned
            title={item.title}
            subtitle="/status/{item.slug} · {item.parts.length} {item.parts.length === 1
              ? 'component'
              : 'components'}"
          >
            {#snippet leading()}{@render tile(Activity)}{/snippet}
            {#snippet titleSuffix()}{#if !item.isPublic}<Badge>Private</Badge>{/if}{/snippet}
            {#snippet actions()}
              <Button size="sm" aria-label="Edit {item.title}" onclick={() => openPage(item)}
                >Edit</Button
              >
              <IconButton
                size="sm"
                icon={Trash2}
                label="Delete {item.title}"
                onclick={() => {
                  pageGone = item;
                  pageConfirm = true;
                }}
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="No status pages yet"
        description="A status page shows anyone whether your apps are up."
      >
        {#snippet icon()}<Activity />{/snippet}
        <Button variant="primary" icon={Plus} onclick={() => openPage()}>Create status page</Button>
      </EmptyState>
    {/if}
  </Card>
{/snippet}

{#snippet ruleCard(kind: RuleKind)}
  {@const text = RULES[kind]}
  <Card title={text.title} description={text.description}>
    {#snippet actions()}
      <Button size="sm" shape="capsule" icon={Plus} onclick={() => addRule(kind)}>{text.add}</Button
      >
    {/snippet}
    <form
      class="@container flex flex-col gap-4"
      novalidate
      onsubmit={submit(() => saveRules(kind))}
    >
      {#if kind === 'groups'}
        <SettingsList label="Group claim">
          <SettingRow
            label="Group claim"
            for="group-claim"
            hint="Attribute or ID token claim that carries the groups. A dotted path reaches nested claims."
            wide
          >
            {@render input(rules, 'claim', 'group-claim', { mono: true, placeholder: 'groups' })}
          </SettingRow>
        </SettingsList>
      {/if}
      {#if rules[kind].length}
        <ul class="flex flex-col gap-3 @lg:gap-2" aria-label={text.title}>
          {#each rules[kind] as rule (rule.key)}
            <li class="flex flex-wrap items-center gap-2 @lg:flex-nowrap">
              <div class="min-w-0 basis-full @lg:flex-1">
                <Input
                  id="rule-{rule.key}"
                  aria-label="Group name"
                  placeholder="Group name"
                  autocomplete="off"
                  spellcheck={false}
                  error={!!ruleProblem[kind] && !rule.group.trim()}
                  bind:value={rule.group}
                  oninput={() => (ruleProblem[kind] = null)}
                />
              </div>
              {#if kind === 'projects'}
                <div class="min-w-0 flex-1 @lg:w-36 @lg:flex-none">
                  <Dropdown
                    options={PROJECTS}
                    ariaLabel="Project"
                    bind:value={rule.project}
                    onchange={() => (ruleProblem[kind] = null)}
                  />
                </div>
              {/if}
              {#if kind !== 'managers'}
                <div class="min-w-0 flex-1 @lg:w-32 @lg:flex-none">
                  <Dropdown
                    options={kind === 'groups' ? ROLES : PROJECT_ROLES}
                    ariaLabel="Role"
                    bind:value={rule.role}
                  />
                </div>
              {/if}
              <IconButton
                icon={Trash2}
                label="Remove the rule for {rule.group || 'this group'}"
                onclick={() => {
                  rules[kind] = rules[kind].filter((other) => other.key !== rule.key);
                  ruleProblem[kind] = null;
                }}
              />
            </li>
          {/each}
        </ul>
      {:else}
        <p class="text-callout text-muted">
          {text.none}{#if kind === 'groups'}{' '}<code class="code-chip">sso_not_mapped</code>.{/if}
        </p>
      {/if}
      {#if ruleProblem[kind]}<Alert tone="error">{ruleProblem[kind]}</Alert>{/if}
      <FormActions>
        <Button variant="ghost" disabled={!ruleChanged(kind)} onclick={() => discardRules(kind)}
          >Discard</Button
        >
        <Button type="submit" variant="primary" disabled={!ruleChanged(kind)}>{text.save}</Button>
      </FormActions>
    </form>
  </Card>
{/snippet}

{#snippet provider(id: string, size: number)}
  {#if id === 'github'}<GitHostMark host="github" {size} />
  {:else if id === 'oidc' || id === 'saml'}<Plug {size} />
  {:else}<ShieldCheck {size} />{/if}
{/snippet}

{#snippet singleSignOn()}
  <Card title="Single sign-on">
    <SettingsList label="Single sign-on">
      <ToggleRow
        label="Use single sign-on"
        hint={canEnable
          ? 'Members can sign in through the connections below'
          : 'Add and turn on a working connection first'}
        disabled={!canEnable}
        bind:checked={sso.enabled}
        onchange={() => {
          if (!sso.enabled) sso.enforced = false;
          done(sso.enabled ? 'Single sign-on on' : 'Single sign-on off');
        }}
      />
      <ToggleRow
        label="Require single sign-on"
        hint="Blocks email codes, passkeys and instance providers, and signs out members who signed in another way. API tokens and MCP connections made without it stop working in this organization."
        disabled={!sso.enabled}
        bind:checked={sso.enforced}
        onchange={() =>
          done(sso.enforced ? 'Single sign-on is required' : 'Single sign-on is optional')}
      />
    </SettingsList>
  </Card>

  <Card title="Connections">
    {#snippet actions()}
      {#if connections.length}
        <Button size="sm" shape="capsule" icon={Plus} onclick={() => openConnection()}
          >Add connection</Button
        >
      {/if}
    {/snippet}
    {#if connections.length}
      <List inset={false} label="Connections">
        {#each connections as item (item.id)}
          {@const protocol = item.preset === 'saml' ? 'SAML' : 'OIDC'}
          <ListRow
            flush
            pinned
            title={item.name}
            subtitle={tested[item.id] === 'busy'
              ? 'Testing the connection'
              : tested[item.id] === 'ok'
                ? 'Reached the provider'
                : [protocol, item.used, item.domains].filter(Boolean).join(' · ')}
          >
            {#snippet leading()}
              <ToneTile size={32}>{@render provider(item.preset, 16)}</ToneTile>
            {/snippet}
            {#snippet titleSuffix()}
              <StatusBadge
                meta={item.shown ? statusMeta('success', 'Live') : statusMeta('neutral', 'Hidden')}
                variant="plain"
              />
            {/snippet}
            {#snippet actions()}
              <IconButton
                size="sm"
                icon={Pencil}
                label="Edit {item.name}"
                onclick={() => openConnection(item)}
              />
              <Menu label="More for {item.name}" placement="bottom-end">
                {#snippet trigger(attrs)}
                  <IconButton {...attrs} size="sm" icon={Ellipsis} label="More for {item.name}" />
                {/snippet}
                <MenuItem
                  icon={Activity}
                  disabled={tested[item.id] === 'busy'}
                  onclick={() => testConnection(item.id)}>Test connection</MenuItem
                >
                <MenuItem
                  danger
                  icon={Trash2}
                  onclick={() => {
                    connectionGone = item;
                    connectionConfirm = true;
                  }}>Remove</MenuItem
                >
              </Menu>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="No connections yet"
        description="Connect Google, Microsoft, Okta, GitHub, or any OpenID Connect or SAML provider."
      >
        {#snippet icon()}<Plug />{/snippet}
        <Button variant="primary" icon={Plus} onclick={() => openConnection()}
          >Add connection</Button
        >
      </EmptyState>
    {/if}
  </Card>

  {#if connections.length}
    {@render ruleCard('groups')}

    <Card
      title="Try a sign-in"
      description="Paste the groups a person has, one per line, and see what the saved rules do."
    >
      <form class="flex flex-col gap-4" onsubmit={submit(runPreview)}>
        <SettingsList label="Try a sign-in">
          <SettingRow label="Groups" for="sample-groups" wide>
            <Textarea
              id="sample-groups"
              rows={3}
              mono
              spellcheck={false}
              placeholder={'platform-admins\neng'}
              bind:value={sample}
              oninput={() => (preview = null)}
            />
          </SettingRow>
        </SettingsList>
        {#if preview}
          <div role="status">
            <Alert tone={preview.tone} title={preview.title}>{preview.text}</Alert>
          </div>
        {/if}
        <FormActions
          hint={ruleChanged('groups')
            ? 'Save your changes first. The preview uses the saved rules.'
            : undefined}
        >
          <Button type="submit" disabled={ruleChanged('groups')}>Run preview</Button>
        </FormActions>
      </form>
    </Card>

    {@render ruleCard('projects')}
    {@render ruleCard('managers')}
  {/if}

  <Card
    title="Email domains"
    description="Verified domains route work addresses here and let your providers create accounts for new people. Until then, people join by invitation."
  >
    <SettingsList label="Email domains">
      <form novalidate onsubmit={submit(addDomain)}>
        <SettingRow label="Add a domain" for="sso-domain" wide>
          <div class="flex w-full items-start gap-2">
            {@render wide(domain, 'name', 'sso-domain', { placeholder: 'acme.com' })}
            <Button type="submit" aria-label="Add domain">Add</Button>
          </div>
        </SettingRow>
      </form>
      {#each domains as item (item.name)}
        <div class="flex flex-col gap-3 pb-3 last:pb-0">
          <SettingRow
            label={item.name}
            hint={item.verified
              ? undefined
              : 'Add this TXT record at your DNS provider, then check again'}
          >
            <span class="flex items-center gap-2">
              <StatusBadge
                meta={item.verified
                  ? statusMeta('success', 'Verified')
                  : statusMeta('warning', 'Pending')}
                variant="plain"
              />
              {#if !item.verified}
                <Button
                  size="sm"
                  loading={checking === item.name}
                  onclick={() => checkDomain(item.name)}>Check DNS</Button
                >
              {/if}
              <IconButton
                size="sm"
                icon={Trash2}
                label="Remove {item.name}"
                onclick={() => removeDomain(item.name)}
              />
            </span>
          </SettingRow>
          {#if !item.verified}
            <DnsRecord
              label="DNS record for {item.name}"
              records={[
                {
                  type: 'TXT',
                  name: `_orchard.${item.name}`,
                  value: 'orchard-verify=7c1f93ab20de4b58'
                }
              ]}
            />
          {/if}
        </div>
      {/each}
    </SettingsList>
  </Card>

  <Card title="Sign-in page">
    {#snippet actions()}
      <Button variant="ghost" size="sm" shape="capsule" href="/screens/sign-in">Preview</Button>
    {/snippet}
    <form class="flex flex-col gap-4" novalidate onsubmit={submit(saveBrand)}>
      <SettingsList label="Sign-in page">
        <SettingRow label="Logo" for="brand-logo" wide>
          {@render wide(brand, 'logo', 'brand-logo', {
            type: 'url',
            placeholder: 'https://acme.com/logo'
          })}
        </SettingRow>
        <SettingRow label="Heading" for="brand-heading" wide>
          {@render input(brand, 'heading', 'brand-heading', { placeholder: 'Sign in to YSWS' })}
        </SettingRow>
        <SettingRow label="Subheading" for="brand-subheading" wide>
          {@render input(brand, 'subheading', 'brand-subheading', {
            placeholder: 'Use your work account'
          })}
        </SettingRow>
        <div class="py-2">
          <ColorField label="Accent" bind:value={brand.accent} against={brand.background} />
        </div>
        <div class="py-2">
          <ColorField
            label="Background"
            bind:value={brand.background}
            against={brand.accent}
            againstRole="text"
          />
        </div>
      </SettingsList>
      <FormActions>
        <Button
          variant="ghost"
          disabled={!brandChanged}
          onclick={() => {
            brand = { ...brandSaved };
            errors = {};
          }}>Discard</Button
        >
        <Button type="submit" variant="primary" disabled={!brandChanged}>Save</Button>
      </FormActions>
    </form>
  </Card>
{/snippet}

{#snippet scim()}
  <Card title="SCIM provisioning" description="Sync members from your identity provider">
    <SettingsList label="SCIM provisioning">
      <SettingRow
        label="Endpoint"
        hint="Paste it with a token below into your identity provider's SCIM 2.0 connector"
      >
        <span class="flex min-w-0 items-center gap-1">
          <span class="min-w-0 text-callout break-all text-fg"
            >https://orchard.my/apiv1/scim/v2</span
          >
          <IconButton
            size="sm"
            icon={Copy}
            label="Copy the endpoint"
            onclick={() => copy('https://orchard.my/apiv1/scim/v2', 'Endpoint')}
          />
        </span>
      </SettingRow>
    </SettingsList>
  </Card>
  <Card title="Tokens">
    {#snippet actions()}
      {#if tokens.length}
        <Button size="sm" icon={Plus} onclick={openToken}>New token</Button>
      {/if}
    {/snippet}
    {#if tokens.length}
      <List inset={false} label="SCIM tokens">
        {#each tokens as item (item.id)}
          <ListRow flush pinned title={item.name}>
            {#snippet leading()}{@render tile(KeyRound)}{/snippet}
            {#snippet subtitle()}
              <span class="truncate"
                >{#if item.used}Used <RelativeTime date={item.used} />{:else}Never used{/if} · Created
                <RelativeTime date={item.created} /></span
              >
            {/snippet}
            {#snippet actions()}
              <Button
                variant="ghost"
                size="sm"
                aria-label="Revoke {item.name}"
                onclick={() => {
                  tokenGone = item;
                  tokenConfirm = true;
                }}>Revoke</Button
              >
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="No tokens yet"
        description="Generate a token to connect your identity provider."
      >
        {#snippet icon()}<KeyRound />{/snippet}
        <Button variant="primary" icon={Plus} onclick={openToken}>Create token</Button>
      </EmptyState>
    {/if}
  </Card>
{/snippet}

{#snippet audit()}
  <Section title="Audit log" detail="Last 180 days">
    {#snippet actions()}
      {#if entries.length}
        <div class="w-32 sm:w-64">
          <SearchField
            size="sm"
            id="audit-search"
            placeholder="Filter by action"
            bind:value={query}
          />
        </div>
      {/if}
      <IconButton
        size="sm"
        icon={RefreshCw}
        label="Refresh audit log"
        loading={refreshing}
        onclick={refresh}
      />
    {/snippet}
    {#if matching.length}
      <List label="Audit log">
        {#each matching.slice(0, shown) as entry (entry)}
          <ListRow
            title="{entry.action} · {entry.target}"
            subtitle={entry.commit
              ? `Kai Nakamura · commitSha: ${entry.commit} · branch: main`
              : 'Kai Nakamura'}
          >
            {#snippet leading()}
              <Avatar user={{ name: 'Kai Nakamura', imageUrl: '/screens/kai.svg' }} size={28} />
            {/snippet}
            {#snippet trailing()}
              <span class="text-callout whitespace-nowrap text-muted"
                >{#key clock}<RelativeTime date={entry.at} />{/key}</span
              >
            {/snippet}
          </ListRow>
        {/each}
      </List>
      {#if matching.length > shown}
        <div class="flex justify-center pt-4">
          <Button onclick={() => (shown += 14)}>Load more</Button>
        </div>
      {/if}
    {:else if entries.length}
      <EmptyState
        size="sm"
        kind="filtered"
        title="No entries match “{query.trim()}”"
        clearLabel="Clear search"
        onclear={() => {
          query = '';
          document.getElementById('audit-search')?.focus();
        }}
      />
    {:else}
      <EmptyState
        size="sm"
        title="Nothing recorded yet"
        description="Deploys, settings changes and sign-ins show up here."
      >
        {#snippet icon()}<History />{/snippet}
        <Button variant="primary" href="/screens/new-app">Deploy an app</Button>
      </EmptyState>
    {/if}
  </Section>
{/snippet}

{#snippet section()}
  {#if tab === 'database'}
    {@render database()}
  {:else if tab === 'registry'}
    {@render registries()}
  {:else if tab === 'backups'}
    {@render backups()}
  {:else if tab === 'status'}
    {@render status()}
  {:else if tab === 'sso'}
    {@render singleSignOn()}
  {:else if tab === 'scim'}
    {@render scim()}
  {:else}
    {@render audit()}
  {/if}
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
          <Button icon={Pencil} aria-label="Edit organization" onclick={editOrg}>Edit</Button>
        {/snippet}
        {#snippet meta()}
          <div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <span>ysws</span>
            {#if org.description}<span class="min-w-0 truncate">{org.description}</span>{/if}
            <span>Owner</span>
            {#if ready}
              <a {@attach lift('text')} class={factLink} href="/screens/members"
                >{view === 'empty' ? '1 member' : '5 members'}</a
              >
              {#if view === 'filled'}
                <a {@attach lift('text')} class={factLink} href="/screens/members"
                  >1 pending invite</a
                >
              {/if}
            {:else if view === 'loading'}
              <Skeleton><span class={factLink}>5 members</span></Skeleton>
              <Skeleton><span class={factLink}>1 pending invite</span></Skeleton>
            {/if}
          </div>
        {/snippet}
      </PageHeader>
    {/snippet}

    <Grid align="start">
      <GridCell span={3} sm={6}>
        <SettingsRail {groups} activeId={tab} label="Organization settings" onselect={select} />
      </GridCell>
      <GridCell span={7} md={9} sm={6}>
        {#if view === 'error'}
          <EmptyState
            kind="error"
            title={TABS[tab].failed}
            description="Try again. If it keeps failing, tell whoever runs your Orchard."
            onretry={retry}
          />
        {:else if view === 'loading'}
          <div role="status" aria-label="Loading {TABS[tab].title}">
            <Skeleton class="flex flex-col gap-4">{@render section()}</Skeleton>
          </div>
        {:else}
          {@render section()}
        {/if}
      </GridCell>
    </Grid>
  </PageLayout>
</Shell>

<Dialog bind:open={editing} size="sm" title="Edit organization">
  <form id="edit-organization" class="flex flex-col gap-4" novalidate onsubmit={submit(saveOrg)}>
    {@render field(orgDraft, 'name', 'organization-name', 'Name')}
    <Field label="Description" for="organization-description">
      <Textarea id="organization-description" rows={2} bind:value={orgDraft.description} />
    </Field>
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="edit-organization">Save</Button>
  {/snippet}
</Dialog>

<Dialog
  bind:open={credentialOpen}
  title={replacing ? 'Replace registry credential' : 'Add registry credential'}
>
  <form
    id="registry-credential"
    class="flex flex-col gap-4"
    novalidate
    onsubmit={submit(saveCredential)}
  >
    <Field
      label="Registry"
      for="registry-choice"
      hint={registry?.hint || undefined}
      error={errors['registry-choice']}
    >
      <Dropdown
        id="registry-choice"
        options={REGISTRIES.map(({ value, label }) => ({ value, label }))}
        disabled={!!replacing}
        bind:value={credential.registry}
        onchange={() => (errors = {})}
      />
    </Field>
    {#if credential.registry === 'custom'}
      {@render field(credential, 'host', 'registry-host', 'Host', {
        placeholder: 'registry.example.com'
      })}
    {/if}
    {@render field(credential, 'username', 'registry-username', 'Username')}
    {@render field(
      credential,
      'password',
      'registry-password',
      credential.registry === 'docker.io' ? 'Access token' : 'Token or password',
      { type: 'password' }
    )}
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (credentialOpen = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="registry-credential"
      >{replacing ? 'Replace credential' : 'Add credential'}</Button
    >
  {/snippet}
</Dialog>

<Dialog bind:open={pageOpen} size="lg" title={pageId ? 'Edit status page' : 'New status page'}>
  <form
    id="status-page"
    class="flex flex-col gap-(--gap-field)"
    novalidate
    onsubmit={submit(savePage)}
  >
    <FieldGrid>
      {@render field(page, 'title', 'status-title', 'Title', { placeholder: 'Acme status' })}
      {@render field(page, 'slug', 'status-slug', 'Slug', {
        placeholder: 'acme',
        hint: `/status/${page.slug || 'acme'}`
      })}
    </FieldGrid>
    <Field label="Description" for="status-description">
      <Textarea id="status-description" rows={2} bind:value={page.description} />
    </Field>
    <div class="flex flex-col gap-3">
      <SectionTitle title="Components" />
      {#if page.parts.length}
        <ul class="flex flex-col gap-2" aria-label="Components">
          {#each page.parts as item, index (item.key)}
            <li class="flex items-center gap-1">
              <div class="min-w-0 flex-1">
                <Input
                  id="status-part-{item.key}"
                  aria-label="Component name"
                  error={!!errors[`status-part-${item.key}`]}
                  suffix={item.kind === 'app' ? 'App' : 'Database'}
                  bind:value={item.name}
                  oninput={() => (errors[`status-part-${item.key}`] = null)}
                />
              </div>
              <IconButton
                size="sm"
                icon={ArrowUp}
                label="Move {item.name} up"
                disabled={index === 0}
                onclick={() => movePart(index, -1)}
              />
              <IconButton
                size="sm"
                icon={ArrowDown}
                label="Move {item.name} down"
                disabled={index === page.parts.length - 1}
                onclick={() => movePart(index, 1)}
              />
              <IconButton
                size="sm"
                icon={Trash2}
                label="Remove {item.name}"
                onclick={() => page.parts.splice(index, 1)}
              />
            </li>
          {/each}
        </ul>
        {#each page.parts.filter((item) => errors[`status-part-${item.key}`]) as item (item.key)}
          <p class="text-callout text-error" role="alert">{errors[`status-part-${item.key}`]}</p>
        {/each}
      {/if}
      <Dropdown
        options={RESOURCES.filter((item) => !page.parts.some((used) => used.name === item.value))}
        value=""
        placeholder="Add an app or database"
        ariaLabel="New component"
        onchange={addPart}
      />
    </div>
    <ToggleRow
      label="Public"
      hint="Anyone with the link can open it"
      bind:checked={page.isPublic}
    />
  </form>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (pageOpen = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="status-page"
      >{pageId ? 'Save changes' : 'Create status page'}</Button
    >
  {/snippet}
</Dialog>

<Dialog
  bind:open={connectionOpen}
  size="lg"
  title={connectionId ? `Edit ${connection?.name || 'connection'}` : 'Add an identity provider'}
>
  {#if !connection}
    <div class="@container flex flex-col gap-(--gap-group)">
      <p class="text-body text-muted">Pick what your members already sign in with.</p>
      {#each ['Social', 'Enterprise', 'Custom'] as group (group)}
        <div class="flex flex-col gap-2">
          <SectionTitle title={group} />
          <div class="grid gap-2 @md:grid-cols-2 @xl:grid-cols-3">
            {#each PRESETS.filter((item) => item.group === group) as item (item.id)}
              <Card padding="sm" onclick={() => choosePreset(item.id, item.name)}>
                <span class="flex items-center gap-2 text-body font-medium text-fg">
                  {@render provider(item.id, 18)}
                  <span class="min-w-0 truncate">{item.name}</span>
                </span>
              </Card>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <form
      id="connection"
      class="flex flex-col gap-(--gap-field)"
      novalidate
      onsubmit={submit(saveConnection)}
    >
      <div class="flex items-center gap-3">
        <ToneTile size={36}>{@render provider(connection.preset, 18)}</ToneTile>
        <span class="text-body font-medium text-fg">{preset?.name}</span>
      </div>
      <div class="flex flex-col gap-4">
        {@render field(connection, 'name', 'connection-name', 'Display name', {
          placeholder: 'Acme Okta'
        })}
        {#if preset?.saml}
          {@render field(connection, 'address', 'connection-address', 'IdP metadata URL', {
            type: 'url',
            placeholder: 'https://idp.example.com/metadata'
          })}
        {:else}
          {@render field(connection, 'address', 'connection-address', 'Issuer URL', {
            type: 'url',
            placeholder: 'https://idp.example.com'
          })}
          {@render field(connection, 'clientId', 'connection-client', 'Client ID', { mono: true })}
          {@render field(connection, 'secret', 'connection-secret', 'Client secret', {
            type: 'password',
            placeholder: connectionId ? 'Stored. Leave blank to keep it.' : ''
          })}
        {/if}
      </div>
      {#if connectionId}
        <div class="flex flex-col gap-2">
          <SectionTitle title="Give this to your identity provider" />
          <CommandSnippet
            prompt=""
            label="Copy the redirect URL"
            command="https://orchard.my/auth/sso/ysws/{connectionId}/callback"
          />
        </div>
      {:else}
        <Alert tone="info">
          Save the connection first, then copy the redirect URL it generates into your identity
          provider.
        </Alert>
      {/if}
      <div class="flex flex-col gap-2">
        <SectionTitle title="Who this lets in" />
        <SettingsList label="Who this lets in">
          <ToggleRow
            label="Create accounts on first sign-in"
            hint="Off means only people with an account or a pending invite can use it"
            bind:checked={connection.signUp}
          />
          <ToggleRow
            label="Require a verified email"
            hint="Rejects sign-ins when the provider hasn't verified the address"
            bind:checked={connection.verified}
          />
          <SettingRow label="Role for new members" for="connection-role">
            <div class="w-32">
              <Dropdown
                id="connection-role"
                options={ROLES}
                placement="bottom-end"
                bind:value={connection.role}
              />
            </div>
          </SettingRow>
          <SettingRow
            label="Email domains"
            for="connection-domains"
            hint="Blank accepts any address"
            wide
          >
            {@render input(connection, 'domains', 'connection-domains', {
              placeholder: 'acme.com, acme.io'
            })}
          </SettingRow>
          <ToggleRow
            label="Show on the sign-in page"
            hint="Off keeps the setup but hides it from members"
            bind:checked={connection.shown}
          />
        </SettingsList>
      </div>
    </form>
  {/if}
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (connectionOpen = false)}>Cancel</Button>
    {#if connection}
      <Button variant="primary" type="submit" form="connection"
        >{connectionId ? 'Save changes' : 'Add connection'}</Button
      >
    {/if}
  {/snippet}
</Dialog>

<Dialog bind:open={tokenOpen} size="sm" closable={false} labelledby="scim-title">
  <div class="flex flex-col gap-(--gap-field)">
    <DialogIntro
      id="scim-title"
      title={secret ? `${token.name.trim()} is ready` : 'New SCIM token'}
      description={secret ? "Copy the token now. It isn't shown again." : undefined}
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
      <form id="scim-token" novalidate onsubmit={submit(createToken)}>
        {@render field(token, 'name', 'scim-name', 'Name', { placeholder: 'Okta production' })}
      </form>
    {/if}
  </div>
  {#snippet footer()}
    {#if secret}
      <Button variant="primary" onclick={() => (tokenOpen = false)}>Done</Button>
    {:else}
      <Button variant="ghost" onclick={() => (tokenOpen = false)}>Cancel</Button>
      <Button variant="primary" type="submit" form="scim-token">Generate token</Button>
    {/if}
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={clearing}
  title="Clear backup storage"
  description="Existing backups stay in the bucket, but Orchard takes no new ones until you set up storage again."
  confirmLabel="Clear storage"
  onconfirm={clearStorage}
/>
<ConfirmDialog
  bind:open={pageConfirm}
  title="Delete {pageGone?.title}"
  description="The page stops loading for everyone with the link. Its components and history are deleted."
  confirmLabel="Delete page"
  onconfirm={deletePage}
/>
<ConfirmDialog
  bind:open={connectionConfirm}
  title="Remove {connectionGone?.name}"
  description="Members who sign in through it lose this option immediately. Their accounts and memberships don't change."
  confirmLabel="Remove connection"
  onconfirm={removeConnection}
/>
<ConfirmDialog
  bind:open={tokenConfirm}
  title="Revoke {tokenGone?.name}"
  description="Provisioning from your identity provider stops working right away."
  confirmLabel="Revoke token"
  onconfirm={revokeToken}
/>
