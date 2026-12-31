<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    ActivityGroup,
    ActivityRow,
    AppIcon,
    Avatar,
    Badge,
    Breadcrumbs,
    Button,
    Card,
    CodeBlock,
    ConfirmDialog,
    Console,
    Dialog,
    Disclosure,
    Divider,
    DnsRecord,
    Dropdown,
    EmptyState,
    EnvVarEditor,
    Field,
    FormActions,
    FrameworkIcon,
    Grid,
    GridCell,
    IconButton,
    Input,
    IslandSheet,
    List,
    ListRow,
    LogViewer,
    Menu,
    MenuItem,
    MenuSeparator,
    Metric,
    MetricPanel,
    PageHeader,
    PageLayout,
    Popover,
    Progress,
    Radio,
    RelativeTime,
    Ring,
    SearchField,
    SectionTitle,
    SegmentedControl,
    SelectTrigger,
    SettingRow,
    SettingsList,
    SettingsRail,
    SeverityMeter,
    StatGroup,
    Skeleton,
    Sparkline,
    StatusBadge,
    StatusDot,
    Stepper,
    Switch,
    Table,
    Tabs,
    TimeChart,
    ToneTile,
    Widget,
    resourceStatus,
    severityRank,
    statusMeta,
    toasts,
    type ChartEvent,
    type ChartPoint,
    type EnvVarIssue,
    type IconComponent,
    type LogAction,
    type LogLine,
    type Severity,
    type TableColumn,
    tip,
    FilePicker,
    lift
  } from '@orchardlabs/ui';
  import {
    ArrowRight,
    ArrowUp,
    Bell,
    Box,
    Boxes,
    Braces,
    CalendarRange,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Cloud,
    Copy,
    Database,
    Ellipsis,
    ExternalLink,
    Eye,
    EyeOff,
    File,
    FileText,
    Fingerprint,
    Folder,
    FolderInput,
    FolderOpen,
    FolderPlus,
    FolderSymlink,
    GitBranch,
    GitCommitHorizontal,
    Github,
    Globe,
    HardDrive,
    HeartPulse,
    History,
    ImagePlus,
    Link,
    Minimize2,
    Pause,
    Pencil,
    Play,
    Plus,
    RefreshCw,
    RotateCcw,
    RotateCw,
    ScanLine,
    ScrollText,
    ServerCog,
    Settings2,
    Shield,
    SlidersHorizontal,
    Square,
    SquareTerminal,
    Timer,
    Trash2,
    Triangle,
    TriangleAlert,
    Upload,
    Wrench,
    X,
    ZoomOut
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Pod = {
    id: string;
    state: string;
    start: number;
    restarts: number;
    cpu: number;
    memory: number;
  };
  type Deploy = { title: string; sha: string; by: string; at: number; took: string };
  type Kind = 'deploys' | 'changes' | 'pods' | 'errors';
  type Entry = { id: string; kind: Kind; title: string; meta: string; at: number; by?: string };
  type Domain = { host: string; proxy: string; status: string; protection: string | null };
  type Rule = { id: number; match: string; action: 'allow' | 'block' };
  type Node = {
    name: string;
    dir?: boolean;
    link?: string;
    tag?: string;
    size?: string;
    age: string;
    mode: string;
    owner: string;
  };
  type Issue = {
    id: string;
    title: string;
    type: string;
    count: number;
    state: 'open' | 'resolved' | 'ignored';
    trace: string;
  };
  type Hit = {
    id: number;
    at: number;
    method: string;
    path: string;
    status: number;
    ms: number;
    client: string;
  };
  type Vulnerability = {
    id: string;
    severity: Severity;
    package: string;
    version: string;
    fix: string | null;
  };

  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const now = Date.now();
  const filled = () => view === 'filled' || view === 'loading';

  const sections = [
    { id: 'overview', label: 'Overview', icon: ServerCog },
    { id: 'variables', label: 'Variables', icon: Braces },
    { id: 'activity', label: 'Activity', icon: History },
    { id: 'observe', label: 'Observe', icon: Eye },
    { id: 'files', label: 'Files', icon: FolderOpen },
    { id: 'network', label: 'Network', icon: Globe },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
  ];
  const views = [
    { id: 'metrics', label: 'Metrics' },
    { id: 'logs', label: 'Logs', href: '/screens/logs' },
    { id: 'requests', label: 'Requests' },
    { id: 'errors', label: 'Errors' },
    { id: 'events', label: 'Events' }
  ];

  let tab = $state('overview');
  let observe = $state('metrics');
  let width = $state(0);
  const narrow = $derived(width > 0 && width < 640);
  const roomy = $derived(width >= 880);

  let name = $state('web');
  let project = $state('hackclub-site');
  let picture = $state<string | null>(null);
  let pictureField = $state<HTMLInputElement>();
  let status = $state(filled() ? 'running' : 'stopped');
  let busy = $state<'restart' | 'redeploy' | 'start' | null>(null);
  let live = $state(filled());
  let deployedAt = $state(now - 37 * MINUTE);
  let dialog = $state<
    | 'rename'
    | 'move'
    | 'delete'
    | 'range'
    | 'domain'
    | 'rule'
    | 'folder'
    | 'file'
    | 'build'
    | 'rollback'
    | 'source'
    | null
  >(null);
  let draft = $state('');
  let problem = $state<string | null>(null);

  const timers = new Set<ReturnType<typeof setTimeout>>();
  const waiting = new Set<string>();

  function after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }

  function working(title: string) {
    const id = toasts.add({ title, color: 'loading' });
    waiting.add(id);
    return id;
  }

  function finished(id: string, title: string) {
    waiting.delete(id);
    toasts.update(id, { title, color: 'success' });
  }

  function done(title: string, undo?: () => void) {
    toasts.add({
      title,
      color: 'success',
      action: undo && { label: 'Undo', onClick: undo }
    });
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      done(`${what} copied`);
    } catch {
      toasts.add({ title: `${what} not copied`, description: text, color: 'error' });
    }
  }

  onMount(() => {
    const wanted = new URLSearchParams(location.search);
    const section = wanted.get('tab');
    const inner = wanted.get('view');
    if (sections.some(({ id }) => id === section)) tab = section ?? tab;
    const page = wanted.get('page');
    if (rail.some(({ items }) => items.some(({ id }) => id === page))) {
      settingsPage = page ?? settingsPage;
    }
    if (inner !== 'logs' && views.some(({ id }) => id === inner)) observe = inner ?? observe;
    const tail = setInterval(() => {
      if (paused || !pods.length) return;
      sequence += 1;
      const line = lineAt(sequence, Date.now());
      logs = Object.fromEntries(
        pods.map(({ id }) => [id, [...(logs[id] ?? []).slice(-400), line]])
      );
    }, 2600);
    const beat = setInterval(() => {
      if (following && end === null) clock = Date.now();
    }, 15_000);
    return () => {
      clearInterval(tail);
      clearInterval(beat);
      for (const timer of timers) clearTimeout(timer);
      for (const id of waiting) toasts.remove(id);
      if (picture) URL.revokeObjectURL(picture);
    };
  });

  let sequence = 100;
  const calls = [
    ['GET', '/healthz', 29],
    ['GET', '/api/projects/42', 19],
    ['GET', '/', 7],
    ['POST', '/api/auth/session', 48],
    ['GET', '/api/leaderboard?limit=50', 42],
    ['GET', '/api/projects', 14],
    ['GET', '/favicon.ico', 52],
    ['POST', '/api/votes', 25],
    ['GET', '/assets/index-4f2a9c1.js', 36],
    ['PATCH', '/api/me', 1215]
  ] as const;

  function mixed(seed: number) {
    const value = Math.sin(seed * 12.9898) * 43758.5453;
    return value - Math.floor(value);
  }

  function callAt(index: number) {
    const [method, path, ms] = calls[Math.floor(mixed(index) * calls.length)];
    const failed = method === 'PATCH' && mixed(index + 0.3) < 0.55;
    return {
      method,
      path,
      ms: ms + Math.floor(mixed(index + 0.7) * 9),
      status: failed ? 500 : 200
    };
  }

  function lineAt(index: number, time: number): LogLine {
    const call = callAt(index);
    const text = `${call.method} ${call.path} ${call.status} ${call.ms}ms`;
    if (call.status === 500) {
      return {
        id: index,
        time,
        level: 'error',
        text: `${text} - PrismaClientKnownRequestError: Unique constraint failed on the fields: (\`slug\`)`
      };
    }
    return { id: index, time, level: call.ms > 1000 ? 'warn' : 'info', text };
  }

  const history = (offset: number) =>
    Array.from({ length: 100 }, (_, i) => ({
      ...lineAt(i + offset, now - (100 - i) * 2600 + Math.floor(mixed(i + offset) * 900)),
      id: i - 100
    }));

  let pods = $state<Pod[]>(
    filled()
      ? [
          {
            id: '36e8d',
            state: 'Running',
            start: now - 37 * MINUTE,
            restarts: 0,
            cpu: 64,
            memory: 1
          },
          {
            id: '47084',
            state: 'Running',
            start: now - 36 * MINUTE,
            restarts: 0,
            cpu: 65,
            memory: 1.1
          }
        ]
      : []
  );
  let logs = $state.raw<Record<string, LogLine[]>>(
    filled() ? { '36e8d': history(0), '47084': history(500) } : {}
  );
  let replicas = $state(2);
  let selected = $state('36e8d');
  let openPod = $state<string | null>(null);
  let pills = $state<Record<string, HTMLButtonElement>>({});
  let sheet = $state<{ close: () => void }>();
  let podCount = 0;

  const opened = $derived(pods.find(({ id }) => id === openPod));
  const lost = $derived(!pods.some(({ id }) => id === selected));
  let acting = $state(false);

  const metaOf = (pod: Pod) =>
    pod.state === 'Running'
      ? statusMeta('success', 'Running')
      : statusMeta('progress', pod.state, true);

  function addPod() {
    podCount += 1;
    const id = Math.floor(mixed(podCount + (now % 1000)) * 0xfffff)
      .toString(16)
      .padStart(5, '0');
    pods = [...pods, { id, state: 'Starting', start: Date.now(), restarts: 0, cpu: 0, memory: 0 }];
    logs = {
      ...logs,
      [id]: [{ id: 'boot', time: Date.now(), level: 'info', text: 'Listening on port 3000' }]
    };
    after(1800, () => {
      const pod = pods.find((entry) => entry.id === id);
      if (!pod) return;
      Object.assign(pod, { state: 'Running', cpu: 58, memory: 0.9 });
    });
    return id;
  }

  function fill() {
    while (pods.length < replicas) addPod();
    if (pods.length > replicas) pods = pods.slice(0, replicas);
  }

  let scaleTimer: ReturnType<typeof setTimeout> | undefined;
  let scaledFrom = 2;
  function scale() {
    fill();
    clearTimeout(scaleTimer);
    if (scaleTimer) timers.delete(scaleTimer);
    scaleTimer = setTimeout(() => {
      const before = scaledFrom;
      if (before === replicas) return;
      scaledFrom = replicas;
      done(`Scaled to ${replicas} ${replicas === 1 ? 'replica' : 'replicas'}`, () => {
        replicas = scaledFrom = before;
        fill();
      });
    }, 700);
    timers.add(scaleTimer);
  }

  function deletePod(id: string) {
    openPod = null;
    pods = pods.filter((pod) => pod.id !== id);
    fill();
    done(`Deleted ${id}, a new pod is starting`);
  }

  function rollPods() {
    pods = [];
    fill();
    selected = pods[0]?.id ?? selected;
  }

  function restart() {
    if (busy) return;
    busy = 'restart';
    status = 'restarting';
    const id = working(`Restarting ${name}`);
    after(700, rollPods);
    after(2600, () => {
      busy = null;
      status = 'running';
      finished(id, `${name} restarted`);
    });
  }

  function redeploy(change: Partial<Deploy> = {}, verb = 'Building') {
    if (busy) return;
    busy = 'redeploy';
    status = 'building';
    const id = working(`${verb} ${name}`);
    const next = { ...current, ...change };
    after(1800, () => {
      status = 'deploying';
      toasts.update(id, { title: `Rolling out ${name}`, color: 'loading' });
      rollPods();
    });
    after(4000, () => {
      busy = null;
      status = 'running';
      live = true;
      deployedAt = Date.now();
      deploys = [{ ...next, by: 'alfd', at: deployedAt }, ...deploys];
      finished(id, `${name} is live`);
    });
  }

  function stop() {
    status = 'stopped';
    pods = [];
    openPod = null;
    done(`${name} stopped`, start);
  }

  function start() {
    if (busy) return;
    busy = 'start';
    status = 'starting';
    rollPods();
    const id = working(`Starting ${name}`);
    after(2000, () => {
      busy = null;
      status = 'running';
      finished(id, `${name} is running`);
    });
  }

  function show(which: NonNullable<typeof dialog>, value = '') {
    draft = value;
    problem = null;
    dialog = which;
  }

  function rename() {
    const next = draft.trim();
    if (!/^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/.test(next)) {
      problem = 'Use lowercase letters, numbers and dashes, up to 40.';
      return;
    }
    const before = name;
    name = next;
    dialog = null;
    if (next !== before) done(`Renamed to ${next}`, () => (name = before));
  }

  function move() {
    const before = project;
    project = draft;
    dialog = null;
    if (project !== before) done(`Moved to ${project}`, () => (project = before));
  }

  function choosePicture(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toasts.add({ title: 'Choose an image file', color: 'error' });
      return;
    }
    if (picture) URL.revokeObjectURL(picture);
    picture = URL.createObjectURL(file);
    done('App picture changed');
  }

  const steps = [
    {
      id: 'alerts',
      title: 'Get alerted',
      hint: 'Slack, Discord, webhook, email',
      icon: Bell,
      href: '/screens/org-settings'
    },
    {
      id: 'health',
      title: 'Add a health check',
      hint: 'So a bad deploy never rolls out',
      icon: HeartPulse
    }
  ];
  let left = $state(['alerts', 'health']);
  const setup = $derived(steps.filter(({ id }) => left.includes(id)));

  function dismiss(ids: string[]) {
    const before = left;
    left = left.filter((id) => !ids.includes(id));
    done(ids.length === 1 ? 'Step dismissed' : 'Setup steps dismissed', () => (left = before));
  }

  let paused = $state(false);
  let consoleTab = $state('logs');
  let shells = $state<
    { id: string; pod: string; title: string; lines: string[]; command: string }[]
  >([]);
  let shellCount = 0;
  let textSize = $state('text-caption');
  const textSizes = [
    { value: 'text-micro', label: 'Small' },
    { value: 'text-caption', label: 'Medium' },
    { value: 'text-body', label: 'Large' }
  ];
  const shell = $derived(shells.find(({ id }) => id === consoleTab));

  const consoleActions = $derived<LogAction[]>([
    ...(consoleTab === 'logs'
      ? [
          {
            id: 'pod',
            label: 'Pod',
            value: `${selected} / web`,
            items: pods.length
              ? pods.map(({ id }) => ({
                  label: `${id} / web`,
                  icon: Boxes,
                  checked: id === selected,
                  onclick: () => (selected = id)
                }))
              : [{ label: 'No pods are running', disabled: true, onclick: () => {} }]
          },
          {
            id: 'pause',
            label: paused ? 'Resume logs' : 'Pause logs',
            icon: paused ? Play : Pause,
            onclick: () => (paused = !paused)
          }
        ]
      : []),
    {
      id: 'shell',
      label: 'Shell',
      icon: SquareTerminal,
      named: true,
      disabled: !pods.length,
      items: pods.map((pod) => ({
        label: `${pod.id} / web`,
        icon: SquareTerminal,
        disabled: pod.state !== 'Running',
        onclick: () => openShell(pod.id)
      }))
    },
    {
      id: 'text',
      label: 'Shell text size',
      icon: Settings2,
      items: textSizes.map(({ value, label }) => ({
        label,
        checked: value === textSize,
        onclick: () => (textSize = value)
      }))
    }
  ]);

  function openShell(pod: string) {
    openPod = null;
    shellCount += 1;
    const id = `shell-${shellCount}`;
    shells = [...shells, { id, pod, title: `${pod} / web`, lines: [], command: '' }];
    consoleTab = id;
  }

  function closeShell(id: string) {
    shells = shells.filter((entry) => entry.id !== id);
    if (consoleTab === id) consoleTab = shells.at(-1)?.id ?? 'logs';
  }

  const replies: Record<string, string> = {
    ls: 'node_modules  package.json  public  server.js',
    pwd: '/app',
    whoami: 'node',
    'node -v': 'v22.12.0',
    env: 'NODE_ENV=production\nPORT=3000\nDATABASE_URL=[hidden]',
    'cat package.json':
      '{\n  "name": "hackclub-site",\n  "scripts": { "start": "node server.js" }\n}',
    help: 'ls  pwd  whoami  env  node -v  cat package.json  clear  exit'
  };

  function runCommand(event: SubmitEvent) {
    event.preventDefault();
    if (!shell) return;
    const command = shell.command.trim();
    shell.command = '';
    if (command === 'exit') return closeShell(shell.id);
    if (command === 'clear') {
      shell.lines = [];
      return;
    }
    shell.lines.push(`node@${shell.pod}:/app$ ${command}`);
    if (command) shell.lines.push(replies[command] ?? `sh: ${command.split(' ')[0]}: not found`);
  }

  function showLogs(pod: string) {
    openPod = null;
    selected = pod;
    consoleTab = 'logs';
    paused = false;
  }

  const wave = (length: number, seed: number, low: number, high: number) =>
    Array.from({ length }, (_, i) => {
      const curve = Math.sin(i / 5 + seed) * 0.6 + Math.sin(i / 2.3 + seed * 2) * 0.25;
      return low + (high - low) * (0.5 + curve / 1.7);
    });
  const cpuTrend = wave(30, 1.2, 96, 188);
  const memoryTrend = wave(30, 2.1, 1.8, 2.3);
  const errorTrend = wave(30, 3.6, 0.12, 0.82).map((value, i, all) =>
    i === all.length - 1 ? 0.7 : value
  );

  const usage = $derived.by(() => {
    const cpu = pods.reduce((sum, pod) => sum + pod.cpu, 0);
    const memory = pods.reduce((sum, pod) => sum + pod.memory, 0);
    const size = Math.max(1, replicas);
    return [
      {
        label: 'CPU',
        value: `${cpu}m`,
        share: cpu / (size * 1000),
        limit: `${size.toFixed(1)} cores`,
        trend: [...cpuTrend, cpu]
      },
      {
        label: 'Memory',
        value: `${memory.toFixed(1)} GB`,
        share: memory / (size * 2),
        limit: `${(size * 2).toFixed(1)} GB`,
        trend: [...memoryTrend, memory]
      }
    ];
  });

  type Row = { key: string; value: string; secret?: boolean };
  let variables = $state<Row[]>([
    { key: 'PORT', value: '3000' },
    { key: 'DATABASE_URL', value: '', secret: true }
  ]);
  let savedVariables = $state.raw<Row[]>([
    { key: 'PORT', value: '3000' },
    { key: 'DATABASE_URL', value: '', secret: true }
  ]);
  let stored = $state.raw(new Set(['DATABASE_URL']));
  let mode = $state<'grid' | 'raw'>('grid');
  let raw = $state('');
  let edited = $state(false);
  let issues = $state.raw(new Map<string, EnvVarIssue[]>());
  const clean = (rows: Row[]) =>
    rows.filter((row) => row.key.trim()).map((row) => ({ ...row, key: row.key.trim() }));

  async function saveVariables() {
    mode = 'grid';
    await tick();
    const rows = clean($state.snapshot(variables));
    const found = new Map<string, EnvVarIssue[]>();
    for (const { key } of rows) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        found.set(key, [{ tone: 'error', text: 'Use letters, numbers and underscores.' }]);
      } else if (rows.filter((row) => row.key === key).length > 1) {
        found.set(key, [{ tone: 'error', text: 'This name is used twice.' }]);
      }
    }
    issues = found;
    if (found.size) return;
    stored = new Set(rows.filter((row) => row.secret).map((row) => row.key));
    savedVariables = rows.map((row) => (row.secret ? { ...row, value: '' } : row));
    variables = savedVariables.map((row) => ({ ...row }));
    edited = false;
    record('changes', 'Variables changed', `${rows.length} variables`);
    restart();
  }

  async function discardVariables() {
    mode = 'grid';
    await tick();
    variables = savedVariables.map((row) => ({ ...row }));
    issues = new Map();
    edited = false;
  }

  function useResource(key: string, value: string) {
    variables = [
      ...variables.filter((row) => row.key.trim() && row.key !== key),
      { key, value, secret: false }
    ];
    edited = true;
  }

  let deploys = $state<Deploy[]>(
    filled()
      ? [
          {
            title: 'Stream results instead of buffering',
            sha: '65d1b34',
            by: 'kai',
            at: now - 37 * MINUTE,
            took: '1m 12s'
          },
          {
            title: 'Cache leaderboard for 30s',
            sha: '4fecba6',
            by: 'olive',
            at: now - 3 * HOUR,
            took: '1m 8s'
          },
          {
            title: 'Drop the legacy webhook handler',
            sha: 'b72ec8c',
            by: 'maxw',
            at: now - 5 * HOUR,
            took: '58s'
          },
          {
            title: 'Retry Slack posts on 429',
            sha: '265b251',
            by: 'dld',
            at: now - 7 * HOUR,
            took: '1m 21s'
          },
          {
            title: 'Tighten CSP for the embed',
            sha: 'c891b13',
            by: 'alfd',
            at: now - 26 * HOUR,
            took: '1m 4s'
          },
          {
            title: 'Upgrade to Node 22',
            sha: '4786679',
            by: 'kai',
            at: now - 29 * HOUR,
            took: '2m 37s'
          }
        ]
      : []
  );
  const current = $derived<Deploy>(
    deploys[0] ?? { title: 'First deploy', sha: '65d1b34', by: 'alfd', at: now, took: '1m 12s' }
  );
  let other = $state<Entry[]>([
    {
      id: 'c1',
      kind: 'changes',
      title: 'Scaled from 1 to 2 replicas',
      meta: '@alfd',
      at: now - 4 * HOUR,
      by: 'alfd'
    },
    {
      id: 'c2',
      kind: 'changes',
      title: 'DATABASE_URL added',
      meta: '@olive',
      at: now - 28 * HOUR,
      by: 'olive'
    },
    { id: 'p1', kind: 'pods', title: '47084 started', meta: 'Ready in 4s', at: now - 36 * MINUTE },
    { id: 'p2', kind: 'pods', title: '36e8d started', meta: 'Ready in 5s', at: now - 37 * MINUTE },
    {
      id: 'e1',
      kind: 'errors',
      title: 'Unique constraint failed on the fields: (`slug`)',
      meta: '37 times in the last hour',
      at: now - MINUTE
    }
  ]);
  let filter = $state('deploys');
  let target = $state.raw<Deploy | null>(null);
  let buildLines = $state.raw<LogLine[]>([]);

  function record(kind: Kind, title: string, meta: string) {
    other = [
      { id: `n${Date.now()}`, kind, title, meta: `${meta} · @alfd`, at: Date.now(), by: 'alfd' },
      ...other
    ];
  }

  const isToday = (at: number) =>
    new Date(at).toDateString() === new Date(Date.now()).toDateString();
  const isYesterday = (at: number) =>
    new Date(at).toDateString() === new Date(Date.now() - DAY).toDateString();
  const entries = $derived.by(() => {
    const builds = deploys.map((deploy) => ({
      id: `d${deploy.at}`,
      kind: 'deploys' as Kind,
      title: deploy.title,
      meta: `main · ${deploy.sha} · @${deploy.by}`,
      at: deploy.at,
      by: deploy.by,
      deploy
    }));
    const all: (Entry & { deploy?: Deploy })[] = [...builds, ...other]
      .filter((entry) => filter === 'everything' || entry.kind === filter)
      .toSorted((a, b) => b.at - a.at);
    return [
      { label: 'Today', items: all.filter(({ at }) => isToday(at)) },
      { label: 'Yesterday', items: all.filter(({ at }) => isYesterday(at)) },
      { label: 'Earlier', items: all.filter(({ at }) => !isToday(at) && !isYesterday(at)) }
    ].filter(({ items }) => items.length);
  });
  const entryIcon: Record<Kind, IconComponent> = {
    deploys: GitCommitHorizontal,
    changes: SlidersHorizontal,
    pods: Boxes,
    errors: TriangleAlert
  };

  function showBuild(deploy: Deploy) {
    target = deploy;
    buildLines = [
      `Cloning hackclub/hackclub-site at ${deploy.sha}`,
      'Detected Next.js with pnpm',
      'Lockfile is up to date, resolution step is skipped',
      'Packages: +412',
      'Creating an optimized production build',
      'Compiled successfully in 31.4s',
      'Generating static pages (18/18)',
      'Pushing image, 214 MB',
      `Finished in ${deploy.took}`
    ].map((text, i) => ({ id: i, text, time: deploy.at - (9 - i) * 8000, level: 'info' }));
    show('build');
  }

  const presets = [
    { minutes: 15, label: 'Last 15m' },
    { minutes: 60, label: 'Last 1h' },
    { minutes: 360, label: 'Last 6h' },
    { minutes: 1440, label: 'Last 24h' },
    { minutes: 10_080, label: 'Last 7d' }
  ];
  let span = $state(60);
  let end = $state<number | null>(null);
  let clock = $state(now);
  let following = $state(true);
  let split = $state('total');
  let hover = $state<number | null>(null);
  let rangeFrom = $state('');
  let rangeTo = $state('');
  const to = $derived(end ?? clock);
  const from = $derived(to - span * MINUTE);
  const moment = (at: number) =>
    new Intl.DateTimeFormat('en-GB', {
      ...(span > 1440 ? { day: 'numeric', month: 'short' } : {}),
      hour: '2-digit',
      minute: '2-digit'
    }).format(at);
  const rangeLabel = $derived(
    end === null
      ? (presets.find(({ minutes }) => minutes === span)?.label ??
          (span < 60 ? `Last ${Math.round(span)}m` : `Last ${Math.round(span / 60)}h`))
      : `${moment(from)} to ${moment(to)}`
  );

  function pickRange(minutes: number) {
    span = minutes;
    end = null;
    clock = Date.now();
    following = true;
  }
  function shift(by: 1 | -1) {
    const next = to + by * span * MINUTE;
    end = next >= Date.now() - MINUTE ? null : next;
    if (end === null) clock = Date.now();
  }
  function zoom(start: number, stop: number) {
    span = Math.max(1, (stop - start) / MINUTE);
    end = stop;
  }
  const localInput = (at: number) =>
    new Date(at - new Date(at).getTimezoneOffset() * MINUTE).toISOString().slice(0, 16);
  function customRange() {
    rangeFrom = localInput(from);
    rangeTo = localInput(to);
    show('range');
  }
  function applyRange() {
    const start = new Date(rangeFrom).getTime();
    const stop = new Date(rangeTo).getTime();
    if (!(stop > start)) {
      problem = 'Pick an end that is after the start.';
      return;
    }
    if (stop > Date.now() + MINUTE) {
      problem = 'The range cannot end in the future.';
      return;
    }
    zoom(start, stop);
    dialog = null;
  }

  function points(base: number, swing: number, seed = 0): ChartPoint[] {
    return Array.from({ length: 61 }, (_, i) => {
      const x = from + ((to - from) * i) / 60;
      return {
        x,
        y: Math.max(
          0,
          base + swing * Math.sin(x / (6 * MINUTE) + 1 + seed) + swing * 0.04 * mixed(i + seed)
        )
      };
    });
  }
  const perSecond = (value: number) => `${value < 10 ? value.toFixed(1) : Math.round(value)}/s`;
  const percent = (value: number) => `${value.toFixed(2)}%`;
  const milliseconds = (value: number) => `${Math.round(value)} ms`;
  const cores = (value: number) => `${Math.round(value)}m`;
  const gigabytes = (value: number) => `${value.toFixed(1)} GB`;
  const requestSeries = $derived([
    { id: '2xx', label: '2xx OK', points: points(12, 5), color: 'var(--text-muted)' },
    {
      id: '3xx',
      label: '3xx Redirect',
      points: points(1.8, 0.8),
      color: 'var(--status-info-solid)'
    },
    {
      id: '4xx',
      label: '4xx Client error',
      points: points(0.6, 0.4),
      color: 'var(--status-warning-solid)'
    },
    {
      id: '5xx',
      label: '5xx Server error',
      points: points(0.08, 0.05),
      color: 'var(--status-error-solid)'
    }
  ]);
  const requestTotal = $derived([
    {
      id: 'requests',
      label: 'Requests',
      tone: 'neutral' as const,
      points: requestSeries[0].points.map(({ x }, i) => ({
        x,
        y: requestSeries.reduce((sum, part) => sum + (part.points[i].y ?? 0), 0)
      }))
    }
  ]);
  const requestsNow = $derived(requestTotal[0].points.at(-1)?.y ?? 0);
  const failing = $derived(status === 'failed' || status === 'crashed');
  const errorSeries = $derived([
    { id: 'share', label: '5xx share', points: points(0.4, 0.3), tone: 'error' as const }
  ]);
  const latencySeries = $derived([
    { id: 'typical', label: 'Typical', points: points(26, 6), color: 'var(--text-default)' },
    { id: 'slow', label: 'Slow', points: points(140, 40), color: 'var(--status-info-solid)' },
    { id: 'worst', label: 'Worst', points: points(320, 110), tone: 'faint' as const, dashed: true }
  ]);
  const byPod = $derived((base: number, swing: number) =>
    split === 'pod'
      ? pods.map((pod, i) => ({
          id: pod.id,
          label: pod.id,
          points: points(base / Math.max(1, pods.length), swing / 2, i),
          color: [
            'var(--status-info-solid)',
            'var(--status-warning-solid)',
            'var(--status-success-solid)',
            'var(--status-error-solid)'
          ][i % 4]
        }))
      : [
          {
            id: 'total',
            label: 'Total',
            points: points(base, swing),
            color: 'var(--status-info-solid)'
          }
        ]
  );
  const releases = $derived<ChartEvent[]>(
    deploys
      .filter(({ at }) => at > from && at < to)
      .map((deploy) => ({
        t: deploy.at,
        label: deploy.title,
        detail: deploy.sha,
        actor: deploy.by,
        tone: 'deploy'
      }))
  );

  let pathQuery = $state('');
  let statusClass = $state('all');
  let method = $state('any');
  let duration = $state('any');
  const hits = $derived<Hit[]>(
    Array.from({ length: 80 }, (_, i) => ({
      id: i,
      at: to - i * Math.max(2600, (span * MINUTE) / 1400),
      ...callAt(700 - i),
      client: `203.0.113.${Math.floor(mixed(i + 40) * 180) + 5}`
    }))
  );
  const shownHits = $derived(
    hits.filter(
      (hit) =>
        hit.path.toLowerCase().includes(pathQuery.trim().toLowerCase()) &&
        (statusClass === 'all' || String(hit.status)[0] === statusClass) &&
        (method === 'any' || hit.method === method) &&
        (duration === 'any' || hit.ms >= Number(duration))
    )
  );
  const hitColumns = $derived<TableColumn<Hit>[]>([
    { id: 'time', label: 'Time', width: '5.5rem' },
    ...(narrow ? [] : [{ id: 'method', label: 'Method', width: '5rem' }]),
    { id: 'path', label: 'Path' },
    { id: 'status', label: 'Status', width: '5.5rem' },
    ...(narrow
      ? []
      : [
          { id: 'ms', label: 'Duration', width: '6rem', align: 'end' as const },
          { id: 'client', label: 'Client', width: '8rem' }
        ])
  ]);
  const time = (at: number) =>
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(at);

  let errorState = $state('open');
  let errorWindow = $state('60');
  let openIssue = $state<string | null>(null);
  let failures = $state<Issue[]>([
    {
      id: 'slug',
      title: 'Unique constraint failed on the fields: (`slug`)',
      type: 'PrismaClientKnownRequestError',
      count: 37,
      state: 'open',
      trace: `PrismaClientKnownRequestError: Unique constraint failed on the fields: (\`slug\`)
    at updateProfile (/app/src/routes/api/me.ts:48:19)
    at handle (/app/src/server/router.ts:112:7)
    at async Server.<anonymous> (/app/server.js:31:5)`
    },
    {
      id: 'slack',
      title: 'Slack answered 429 Too Many Requests',
      type: 'SlackError',
      count: 12,
      state: 'resolved',
      trace: `SlackError: Slack answered 429 Too Many Requests
    at post (/app/src/lib/slack.ts:22:11)
    at async announce (/app/src/jobs/announce.ts:15:3)`
    }
  ]);
  const shownFailures = $derived(
    failures.filter((issue) => errorState === 'all' || issue.state === errorState)
  );
  const windowNames: Record<string, string> = { '60': 'hour', '1440': 'day', '10080': 'week' };
  const failureCount = $derived((issue: Issue) =>
    Math.round(issue.count * ({ '60': 1, '1440': 14, '10080': 61 }[errorWindow] ?? 1))
  );
  const failureTotal = $derived(shownFailures.reduce((sum, issue) => sum + failureCount(issue), 0));

  function settle(issue: Issue, state: Issue['state']) {
    const before = issue.state;
    issue.state = state;
    openIssue = null;
    const word = { open: 'reopened', resolved: 'resolved', ignored: 'ignored' }[state];
    done(`Error ${word}`, () => (issue.state = before));
  }

  let refreshing = $state(false);
  function refreshEvents() {
    refreshing = true;
    after(900, () => {
      refreshing = false;
      done('Events are up to date');
    });
  }

  const system = { age: '29d ago', mode: 'drwxr-xr-x', owner: 'root', dir: true };
  const file = { age: '2h ago', mode: '-rw-r--r--', owner: 'node' };
  let tree = $state<Record<string, Node[]>>({
    '/': [
      ...['usr', 'etc', 'run', 'var', 'home'].map((entry) => ({ ...system, name: entry })),
      { ...system, name: 'bin', link: 'usr/bin', mode: 'lrwxrwxrwx' },
      { ...system, name: 'lib', link: 'usr/lib', mode: 'lrwxrwxrwx' },
      { ...system, name: 'app', age: '2h ago', owner: 'node' },
      { ...system, name: 'data', tag: 'Persistent volume', age: '11m ago', owner: 'node' },
      { ...system, name: 'tmp', tag: 'Temporary', age: '4m ago', mode: 'drwxrwxrwt' },
      { ...file, name: '.dockerenv', size: '0 B', owner: 'root' }
    ],
    '/app': [
      { ...system, name: 'node_modules', age: '2h ago', owner: 'node' },
      { ...system, name: 'public', age: '2h ago', owner: 'node' },
      { ...file, name: '.env.example', size: '84 B' },
      { ...file, name: 'package.json', size: '1.2 KB' },
      { ...file, name: 'server.js', size: '3.4 KB' }
    ],
    '/data': [
      { ...system, name: 'uploads', age: '11m ago', owner: 'node' },
      { ...file, name: 'votes.json', size: '48 KB', age: '11m ago' }
    ]
  });
  const contents: Record<string, string> = {
    'package.json':
      '{\n  "name": "hackclub-site",\n  "private": true,\n  "scripts": {\n    "build": "next build",\n    "start": "node server.js"\n  }\n}',
    'server.js':
      "import { createServer } from 'node:http';\nimport { handler } from './build/handler.js';\n\ncreateServer(handler).listen(process.env.PORT ?? 3000);",
    '.env.example': 'PORT=3000\nDATABASE_URL=postgres://user:password@host:5432/app',
    'votes.json': '[\n  { "project": 42, "votes": 118 },\n  { "project": 57, "votes": 96 }\n]'
  };
  let folder = $state('/');
  let folderDraft = $state('/');
  let fileQuery = $state('');
  let hidden = $state(false);
  let filePod = $state('36e8d');
  let openFile = $state('');
  let uploadField = $state<HTMLInputElement>();
  const writable = $derived(folder.startsWith('/data') || folder.startsWith('/tmp'));
  const nodes = $derived(
    (tree[folder] ?? []).filter(
      (node) =>
        (hidden || !node.name.startsWith('.')) &&
        node.name.toLowerCase().includes(fileQuery.trim().toLowerCase())
    )
  );
  const fileColumns = $derived<TableColumn<Node>[]>([
    { id: 'name', label: 'Name' },
    ...(narrow ? [] : [{ id: 'size', label: 'Size', width: '5rem', align: 'end' as const }]),
    { id: 'modified', label: 'Modified', width: narrow ? '6rem' : '6.5rem' },
    ...(narrow
      ? []
      : [
          { id: 'mode', label: 'Permissions', width: '7.5rem' },
          { id: 'owner', label: 'Owner', width: '5.5rem' }
        ])
  ]);

  function goTo(path: string) {
    const next = `/${path.split('/').filter(Boolean).join('/')}`;
    const parent = next.slice(0, next.lastIndexOf('/')) || '/';
    const leaf = next.slice(next.lastIndexOf('/') + 1);
    if (
      next !== '/' &&
      !tree[next] &&
      !tree[parent]?.some((node) => node.dir && node.name === leaf)
    ) {
      toasts.add({ title: `No folder at ${next}`, color: 'error' });
      folderDraft = folder;
      return;
    }
    folder = folderDraft = next;
    fileQuery = '';
  }
  function openNode(node: Node) {
    if (node.dir) return goTo(node.link ? `/${node.link}` : `${folder}/${node.name}`);
    openFile = node.name;
    show('file');
  }
  function addNode(node: Node) {
    tree[folder] = [...(tree[folder] ?? []).filter(({ name: taken }) => taken !== node.name), node];
  }
  function newFolder() {
    const next = draft.trim();
    if (!next || next.includes('/')) {
      problem = 'Enter a name without a slash.';
      return;
    }
    if (tree[folder]?.some((node) => node.name === next)) {
      problem = 'Something here already has that name.';
      return;
    }
    addNode({ ...system, name: next, age: 'Just now', owner: 'node' });
    dialog = null;
    done(`Created ${next}`);
  }
  function upload(event: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(event.currentTarget.files ?? [])];
    event.currentTarget.value = '';
    for (const entry of files) {
      addNode({
        ...file,
        name: entry.name,
        size: `${Math.max(1, Math.round(entry.size / 1024))} KB`,
        age: 'Just now'
      });
    }
    if (files.length)
      done(files.length === 1 ? `Uploaded ${files[0].name}` : `Uploaded ${files.length} files`);
  }

  const proxies = [
    { value: 'direct', label: 'Direct', icon: ArrowRight },
    { value: 'cloudflare', label: 'Cloudflare', icon: Cloud },
    { value: 'vercel', label: 'Vercel', icon: Triangle }
  ];
  const domain = (host: string, proxy: string): Domain => ({
    host,
    proxy,
    status: 'Live',
    protection: null
  });
  let domains = $state([
    domain('something.hackclub.com', 'cloudflare'),
    domain('events.hackclub.com', 'direct'),
    domain('myapp.example.com', 'direct'),
    domain('shop.example.com', 'vercel'),
    domain('a1b2c3d4.k.hackclub.dev', 'direct')
  ]);
  let protection = $state('standard');
  let rules = $state<Rule[]>([
    { id: 1, match: '203.0.113.7', action: 'allow' },
    { id: 2, match: 'Russia', action: 'block' }
  ]);
  let ruleAction = $state<Rule['action']>('block');
  const validHost = (host: string) => /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host);

  function addDomain() {
    const host = draft.trim().toLowerCase();
    if (!validHost(host)) {
      problem = 'Enter a domain like votes.hackclub.com.';
      return;
    }
    if (domains.some((entry) => entry.host === host)) {
      problem = 'This app already has that domain.';
      return;
    }
    domains = [...domains, { ...domain(host, 'direct'), status: 'Checking DNS' }];
    dialog = null;
    const id = working(`Adding ${host}`);
    after(2400, () => {
      const entry = domains.find((item) => item.host === host);
      if (entry) entry.status = 'Live';
      finished(id, `${host} is live`);
    });
  }
  function removeDomain(entry: Domain) {
    const before = domains;
    domains = domains.filter(({ host }) => host !== entry.host);
    done(`Removed ${entry.host}`, () => (domains = before));
  }
  function protect(entry: Domain, kind: string | null) {
    const before = entry.protection;
    entry.protection = kind;
    done(
      kind ? `${entry.host} asks for ${kind.toLowerCase()}` : `${entry.host} is open to everyone`,
      () => {
        entry.protection = before;
      }
    );
  }
  function changeProtection(value: string) {
    const before = protection;
    protection = value;
    done('Protection changed', () => (protection = before));
  }
  function addRule() {
    const match = draft.trim();
    if (!match) {
      problem = 'Enter an address, a range or a country.';
      return;
    }
    if (rules.some((rule) => rule.match.toLowerCase() === match.toLowerCase())) {
      problem = 'There is already a rule for this.';
      return;
    }
    rules = [...rules, { id: Date.now(), match, action: ruleAction }];
    dialog = null;
    done(`${ruleAction === 'allow' ? 'Allowed' : 'Blocked'} ${match}`);
  }
  function removeRule(rule: Rule) {
    const before = rules;
    rules = rules.filter(({ id }) => id !== rule.id);
    done(`Removed the rule for ${rule.match}`, () => (rules = before));
  }

  const cve = (
    id: string,
    severity: Severity,
    pack: string,
    version: string,
    fix: string | null
  ): Vulnerability => ({
    id,
    severity,
    package: pack,
    version,
    fix
  });
  const vulnerabilities = [
    cve('CVE-2025-29927', 'critical', 'next', '15.1.0', '15.2.3'),
    cve('CVE-2024-37371', 'critical', 'libkrb5-3', '1.20.1-2', '1.20.1-2+deb12u2'),
    cve('CVE-2023-45853', 'critical', 'zlib1g', '1:1.2.13', null),
    cve('CVE-2024-21538', 'high', 'cross-spawn', '7.0.3', '7.0.5'),
    cve('CVE-2025-27152', 'high', 'axios', '1.7.4', '1.8.2'),
    cve('CVE-2024-45296', 'high', 'path-to-regexp', '6.2.1', '6.3.0'),
    cve('CVE-2025-24855', 'high', 'libxslt1.1', '1.1.35', '1.1.35-1+deb12u1'),
    cve('CVE-2023-31484', 'high', 'perl-base', '5.36.0', null),
    cve('CVE-2024-26462', 'high', 'libkrb5support0', '1.20.1-2', null),
    cve('CVE-2025-57822', 'medium', 'next', '15.1.0', '15.4.7'),
    cve('CVE-2024-55565', 'medium', 'nanoid', '3.3.7', '3.3.8'),
    cve('CVE-2025-27789', 'medium', '@babel/runtime', '7.25.0', '7.26.10'),
    cve('CVE-2023-4641', 'medium', 'login', '1:4.13', null),
    cve('CVE-2025-48068', 'low', 'next', '15.1.0', '15.2.2'),
    cve('CVE-2011-3374', 'low', 'apt', '2.6.1', null),
    cve('CVE-2022-0563', 'low', 'util-linux', '2.38.1', null)
  ];
  const severities = [
    { id: 'critical', bar: 'bg-(--status-error-solid)' },
    { id: 'high', bar: 'bg-(--status-error-solid) opacity-75' },
    { id: 'medium', bar: 'bg-(--status-warning-solid)' },
    { id: 'low', bar: 'bg-(--neutral-9)' }
  ].map((entry) => ({
    ...entry,
    count: vulnerabilities.filter(({ severity }) => severity === entry.id).length
  }));
  let severity = $state('all');
  let fixable = $state(false);
  let packageQuery = $state('');
  let scanning = $state(false);
  let scannedAt = $state(now - HOUR);
  const shownVulnerabilities = $derived(
    vulnerabilities.filter(
      (item) =>
        (severity === 'all' || item.severity === severity) &&
        (!fixable || !!item.fix) &&
        `${item.id} ${item.package}`.toLowerCase().includes(packageQuery.trim().toLowerCase())
    )
  );
  const vulnerabilityColumns = $derived<TableColumn<Vulnerability>[]>([
    {
      id: 'severity',
      label: 'Severity',
      width: narrow ? '6.5rem' : '8rem',
      sortable: true,
      sortValue: (item) => severityRank(item.severity)
    },
    { id: 'id', label: 'Vulnerability', sortable: true, sortValue: (item) => item.id },
    ...(narrow
      ? []
      : [
          {
            id: 'package',
            label: 'Package',
            width: '14rem',
            sortable: true,
            sortValue: (item: Vulnerability) => item.package
          },
          {
            id: 'fix',
            label: 'Fix',
            width: '11rem',
            sortable: true,
            sortValue: (item: Vulnerability) => item.fix ?? ''
          }
        ])
  ]);
  function scan() {
    scanning = true;
    after(1800, () => {
      scanning = false;
      scannedAt = Date.now();
      done('Scan finished, nothing new');
    });
  }
  const attack = (id: string, label: string, color: string, peaks: Record<number, number>) => ({
    id,
    label,
    color,
    points: Array.from({ length: 48 }, (_, i) => ({
      x: now - DAY + i * 30 * MINUTE,
      y: peaks[i] ?? 0
    }))
  });
  const attacks = [
    attack('scanners', 'Scanners', 'var(--status-warning-solid)', {
      5: 52,
      11: 48,
      17: 40,
      23: 50,
      29: 44,
      33: 52,
      39: 46,
      44: 90
    }),
    attack('injection', 'Injection', 'var(--status-error-solid)', {
      8: 12,
      18: 10,
      27: 12,
      35: 14,
      42: 12
    }),
    attack('guessing', 'Password guessing', 'var(--status-deploy-solid)', {
      16: 64,
      31: 64,
      45: 64,
      46: 64
    }),
    attack('floods', 'Floods', 'var(--status-info-solid)', { 7: 900, 30: 900 })
  ];
  const sources = [
    { address: '45.148.10.0/24', kinds: 'Floods', count: 1800 },
    { address: '185.220.101.0/24', kinds: 'Scanners, injection', count: 394 },
    { address: '193.32.162.0/24', kinds: 'Password guessing', count: 192 },
    { address: '94.102.61.0/24', kinds: 'Scanners', count: 88 }
  ];

  const rail = [
    {
      label: 'App',
      items: [
        { id: 'source', label: 'Source & build' },
        { id: 'resources', label: 'Resources' },
        { id: 'storage', label: 'Storage' }
      ]
    },
    {
      label: 'Reliability',
      items: [
        { id: 'health', label: 'Health checks' },
        { id: 'behavior', label: 'Deploy behavior' }
      ]
    },
    { label: 'Admin', items: [{ id: 'danger', label: 'Danger zone' }] }
  ].map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      ...item,
      href: `/screens/app?tab=settings&page=${item.id}`
    }))
  }));
  const defaults = {
    method: 'auto',
    dockerfile: 'Dockerfile',
    root: '',
    install: '',
    build: '',
    output: '',
    start: '',
    fromRoot: false,
    cpu: '1000',
    memory: '2',
    autoscale: false,
    health: false,
    healthPath: '/healthz',
    healthEvery: 10,
    push: true,
    rollBack: true,
    strategy: 'rolling'
  };
  let settingsPage = $state('source');
  let settings = $state({ ...defaults });
  let savedSettings = $state.raw({ ...defaults });
  let branch = $state('main');
  const changed = $derived(JSON.stringify(settings) !== JSON.stringify(savedSettings));

  function saveSettings() {
    if (settings.health && !settings.healthPath.startsWith('/')) {
      problem = 'Start the path with a slash.';
      return;
    }
    problem = null;
    const before = savedSettings;
    savedSettings = $state.snapshot(settings);
    if (savedSettings.health && !before.health) left = left.filter((id) => id !== 'health');
    record(
      'changes',
      'Settings changed',
      rail.flatMap(({ items }) => items).find(({ id }) => id === settingsPage)?.label ?? 'App'
    );
    done('Settings saved', () => {
      savedSettings = before;
      settings = { ...before };
    });
  }
  function discardSettings() {
    settings = { ...savedSettings };
    problem = null;
  }
  const faces: Record<string, string> = {
    alfd: '/screens/alfd.webp',
    kai: '/screens/kai.svg',
    olive: '/screens/olive.svg',
    maxw: '/screens/max.svg',
    dld: '/screens/dana.svg'
  };
  const activityFilters = [
    { value: 'deploys', label: 'Deploys' },
    { value: 'everything', label: 'Everything' },
    { value: 'changes', label: 'Changes' },
    { value: 'pods', label: 'Pods' },
    { value: 'errors', label: 'Errors' }
  ];
  const severityFilters = [
    { value: 'all', label: 'All' },
    { value: 'critical', label: 'Critical' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' }
  ];
  function takeStep(id: string, close: () => void) {
    close();
    if (id === 'alerts') return location.assign('/screens/org-settings');
    tab = 'settings';
    settingsPage = 'health';
  }
  function visit(section: string, inner?: string) {
    tab = section;
    if (inner) observe = inner;
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && openPod) sheet?.close();
  }}
/>

{#snippet leading()}
  {#if picture}<AppIcon {name} icon={picture} size="lg" />{/if}
{/snippet}

{#snippet badges()}
  {#if view === 'loading'}
    <Skeleton><StatusBadge meta={resourceStatus(status)} /></Skeleton>
    <Skeleton><Badge>Production</Badge></Skeleton>
  {:else if view !== 'error'}
    <StatusBadge
      meta={live || busy ? resourceStatus(status) : statusMeta('neutral', 'Not deployed')}
    />
    <Badge>Production</Badge>
  {/if}
{/snippet}

{#snippet actions()}
  {#if setup.length && live}
    <div class="@max-[40rem]:order-1 @max-[40rem]:-ml-2 @max-[40rem]:basis-full">
      <Popover placement="bottom-end" label="Finish setting up" class="w-88">
        {#snippet trigger(attrs)}
          <Button
            {...attrs}
            variant="ghost"
            disabled={view === 'loading'}
            aria-label="Set up, {setup.length} left"
          >
            {#snippet leading()}
              <Ring
                value={6 - setup.length}
                max={6}
                size={16}
                thickness={2.5}
                tone="success"
                showValue={false}
                label="Setup progress"
                labelHidden
              />
            {/snippet}
            Set up <span class="text-muted">{setup.length}</span>
          </Button>
        {/snippet}
        {#snippet children({ close })}
          <div class="flex items-center justify-between gap-2 pt-1 pr-1 pb-2 pl-3">
            <span class="text-headline">Finish setting up</span>
            <Button
              variant="ghost"
              size="sm"
              onclick={() => {
                close();
                dismiss(left);
              }}>Dismiss all</Button
            >
          </div>
          <List inset={false} label="Setup steps">
            {#each setup as step (step.id)}
              <ListRow
                title={step.title}
                subtitle={step.hint}
                presence
                onclick={() => takeStep(step.id, close)}
              >
                {#snippet leading()}
                  <ToneTile size={32}><step.icon size={16} /></ToneTile>
                {/snippet}
                {#snippet actions()}
                  <IconButton
                    size="sm"
                    icon={X}
                    label="Dismiss {step.title}"
                    onclick={() => dismiss([step.id])}
                  />
                {/snippet}
              </ListRow>
            {/each}
          </List>
        {/snippet}
      </Popover>
    </div>
  {/if}
  {#if status === 'stopped' && live}
    <Button variant="primary" icon={Play} onclick={start}>Start</Button>
  {:else if live}
    <Button
      icon={Play}
      loading={busy === 'restart' || busy === 'start'}
      disabled={!!busy || view === 'loading'}
      onclick={restart}>Restart</Button
    >
    <Button
      variant="primary"
      icon={RefreshCw}
      loading={busy === 'redeploy'}
      disabled={!!busy || view === 'loading'}
      onclick={() => redeploy()}>Redeploy</Button
    >
  {/if}
  <Menu placement="bottom-end" label="More actions">
    {#snippet trigger(attrs)}
      <IconButton
        {...attrs}
        icon={Ellipsis}
        label="More actions"
        disabled={view === 'loading' || view === 'error'}
      />
    {/snippet}
    {#if live && status !== 'stopped'}
      <MenuItem icon={Square} disabled={!!busy} onclick={stop}>Stop</MenuItem>
    {/if}
    <MenuItem icon={Pencil} onclick={() => show('rename', name)}>Rename</MenuItem>
    <MenuItem icon={FolderInput} onclick={() => show('move', project)}>Move to project</MenuItem>
    <MenuItem icon={ImagePlus} onclick={() => pictureField?.click()}>
      {picture ? 'Change app picture' : 'Add app picture'}
    </MenuItem>
    {#if picture}
      <MenuItem
        icon={X}
        onclick={() => {
          const before = picture;
          picture = null;
          done('App picture removed', () => (picture = before));
        }}>Remove app picture</MenuItem
      >
    {/if}
    <MenuSeparator />
    <MenuItem icon={Trash2} danger onclick={() => show('delete')}>Delete app</MenuItem>
  </Menu>
{/snippet}

{#snippet address()}
  <span class="flex min-w-40 shrink-[100] items-center gap-1">
    <a
      {@attach lift('text')}
      class="flex min-h-6 min-w-0 items-center gap-1.5 rounded-control text-callout font-medium text-fg hover:underline"
      href="https://something.hackclub.com"
    >
      <Globe size={14} class="shrink-0 text-faint" aria-hidden="true" />
      <span class="truncate">{domains[0]?.host ?? 'No domain'}</span>
    </a>
    {#if domains.length > 1}
      <Menu placement="bottom-start" label="More domains">
        {#snippet trigger(attrs)}
          <Button
            {...attrs}
            size="sm"
            variant="ghost"
            class="-my-1.5"
            aria-label="{domains.length - 1} more domains">+{domains.length - 1}</Button
          >
        {/snippet}
        {#each domains.slice(1) as entry (entry.host)}
          <MenuItem icon={Globe} href="https://{entry.host}">{entry.host}</MenuItem>
        {/each}
      </Menu>
    {/if}
  </span>
{/snippet}

{#snippet facts()}
  <span class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-callout text-muted">
    {#if !roomy}{@render address()}{/if}
    <a
      {@attach lift('text')}
      class="flex min-h-6 items-center gap-1.5 rounded-control hover:text-fg"
      href="https://github.com/hackclub/hackclub-site/commit/{current.sha}"
      aria-label="{current.sha} on {branch}, on GitHub"
    >
      <Github size={14} class="text-faint" aria-hidden="true" />{branch}
      <GitCommitHorizontal size={14} class="ml-1.5 text-faint" aria-hidden="true" />{current.sha}
    </a>
    <span>Deployed <RelativeTime date={deployedAt} /></span>
  </span>
{/snippet}

{#snippet waitingFacts()}
  <Skeleton class="min-w-0">{@render facts()}</Skeleton>
{/snippet}

{#snippet identity()}
  {@render badges()}
  {#if roomy && tab === 'overview' && live}
    {#if view === 'loading'}
      <Skeleton class="min-w-0">{@render address()}</Skeleton>
    {:else}
      {@render address()}
    {/if}
  {/if}
{/snippet}

{#snippet pausedNotice()}
  {#if lost}
    <StatusDot meta={statusMeta('neutral', 'Gone')} size={8} />
    <span>{selected} is gone</span>
    {#if pods[0]}
      <Button size="sm" onclick={() => (selected = pods[0].id)}>Show {pods[0].id}</Button>
    {/if}
  {:else}
    <StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
    <span>Paused</span>
    <Button size="sm" onclick={() => (paused = false)}>Resume</Button>
  {/if}
{/snippet}

{#snippet podFace(pod: Pod)}
  <span class="shrink-0 text-callout font-medium">{pod.id}</span>
  <StatusBadge meta={metaOf(pod)} />
  {#if pod.id === selected}<Badge size="sm">Logs</Badge>{/if}
{/snippet}

{#snippet podControls()}
  <Stepper
    bind:value={replicas}
    min={0}
    max={20}
    size="sm"
    label="Replicas"
    suffix={replicas === 1 ? 'replica' : 'replicas'}
    disabled={!!busy || status === 'stopped'}
    onchange={scale}
  />
{/snippet}

{#snippet podsCard()}
  <Widget title="Pods" meta={podControls} fill class="min-h-42!">
    {#if pods.length}
      <ul class="flex flex-col" aria-label="Pods">
        {#each pods as pod (pod.id)}
          <li class="-mx-(--widget-pad) border-edge px-(--widget-pad) not-first:border-t">
            <button
              bind:this={pills[pod.id]}
              {@attach lift('row')}
              type="button"
              class="flex min-h-14 w-full flex-col justify-center gap-1 rounded-control text-left"
              aria-label="{pod.id}, {pod.state}"
              aria-expanded={openPod === pod.id}
              onclick={() => (openPod = pod.id)}
            >
              <span class="flex min-w-0 items-center gap-2">
                <span class="shrink-0 text-callout font-medium">{pod.id}</span>
                <StatusBadge variant="plain" meta={metaOf(pod)} />
                {#if pod.id === selected}<Badge size="sm">Logs</Badge>{/if}
              </span>
              {#if pod.state === 'Running'}
                <span class="flex min-w-0 items-center gap-3 text-caption text-muted tabular-nums">
                  {#each [{ label: 'CPU', share: pod.cpu / 1000, text: `${pod.cpu}m` }, { label: 'Memory', share: pod.memory / 2, text: `${pod.memory.toFixed(1)} GB` }] as part (part.label)}
                    <span class="flex min-w-0 flex-1 items-center gap-2">
                      <span class="min-w-8 flex-1">
                        <Progress
                          value={part.share * 100}
                          tone={part.share > 0.9
                            ? 'error'
                            : part.share > 0.8
                              ? 'warning'
                              : 'neutral'}
                          label="{part.label} used by {pod.id}"
                          labelHidden
                        />
                      </span>
                      <span class="shrink-0 whitespace-nowrap">{part.text}</span>
                    </span>
                  {/each}
                </span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <EmptyState
        size="sm"
        title="No pods running"
        description={status === 'stopped'
          ? 'Start the app to run them.'
          : 'Add a replica to run one.'}
      >
        {#snippet icon()}<Boxes />{/snippet}
      </EmptyState>
    {/if}
    {#if opened}
      {@const pod = opened}
      {#key pod.id}
        <IslandSheet
          bind:this={sheet}
          origin={pills[pod.id] ?? null}
          label={pod.id}
          tone={pod.state === 'Running' ? 'ok' : 'warn'}
          onclose={() => (openPod = null)}
        >
          <div class="flex shrink-0 grow flex-col justify-between gap-3" data-resource-card>
            <div class="flex items-center gap-2">
              {@render podFace(pod)}
              <span
                class="ml-auto flex shrink-0 gap-1"
                role="presentation"
                onkeydown={(e) => {
                  if (!acting || e.key !== 'Escape') return;
                  e.stopPropagation();
                  acting = false;
                }}
              >
                <Menu bind:open={acting} label="Actions for {pod.id}">
                  {#snippet trigger(props)}
                    <IconButton {...props} size="sm" icon={Ellipsis} label="Actions for {pod.id}" />
                  {/snippet}
                  <MenuItem icon={Copy} onclick={() => copy(`web-7c9f8d6b5-${pod.id}`, 'Pod name')}
                    >Copy pod name</MenuItem
                  >
                  <MenuSeparator />
                  <MenuItem icon={Trash2} danger onclick={() => deletePod(pod.id)}
                    >Delete pod</MenuItem
                  >
                </Menu>
                <IconButton
                  size="sm"
                  icon={Minimize2}
                  label="Close {pod.id}"
                  onclick={() => sheet?.close()}
                />
              </span>
            </div>
            <div class="grid grid-cols-[repeat(auto-fill,3.75rem)] gap-x-2 gap-y-3" data-metrics>
              <Metric
                size="sm"
                label="Uptime"
                value={Math.max(1, Math.round((Date.now() - pod.start) / MINUTE))}
                unit="m"
              />
              <Metric size="sm" label="CPU" value={pod.cpu} unit="m" />
              <Metric size="sm" label="Memory" value={pod.memory.toFixed(1)} unit="GB" />
              <Metric size="sm" label="Restarts" value={pod.restarts} />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <Button size="sm" icon={FileText} onclick={() => showLogs(pod.id)}>Logs</Button>
              <Button
                size="sm"
                icon={SquareTerminal}
                disabled={pod.state !== 'Running'}
                onclick={() => openShell(pod.id)}>Shell</Button
              >
            </div>
          </div>
        </IslandSheet>
      {/key}
    {/if}
  </Widget>
{/snippet}

{#snippet trafficCells()}
  <GridCell span={8} md={7} sm={6} fill>
    <Card>
      <StatGroup
        label="Requests"
        value={requestsNow < 10 ? requestsNow.toFixed(1) : Math.round(requestsNow)}
        unit="per second"
        detail={rangeLabel}
        size="hero"
        chartHeight={160}
        status={view === 'loading' ? 'loading' : 'ready'}
      >
        {#snippet chart()}
          <TimeChart
            label="Requests per second"
            series={requestTotal}
            {from}
            {to}
            format={perSecond}
            height={160}
            legend={false}
          />
        {/snippet}
      </StatGroup>
    </Card>
  </GridCell>
  <GridCell span={4} md={5} sm={6} fill>
    <Widget title="Usage">
      {#snippet meta()}
        <Button size="sm" variant="ghost" onclick={() => visit('observe', 'errors')}
          >All errors</Button
        >
        <Button size="sm" variant="ghost" onclick={() => visit('observe', 'metrics')}
          >Details</Button
        >
      {/snippet}
      <StatGroup
        label="Error rate"
        value="0.70%"
        unit="of requests failed"
        detail="Last 30 minutes"
        chartHeight={32}
        status={view === 'loading' ? 'loading' : 'ready'}
        items={usage.map((row) => ({
          label: row.label,
          value: `${Math.round(row.share * 100)}%`,
          unit: `of ${row.limit}`,
          meter: row.share
        }))}
      >
        {#snippet chart()}
          <Sparkline
            values={errorTrend}
            height={32}
            tone="neutral"
            interactive
            format={percent}
            label="Error rate over the last 30 minutes"
          />
        {/snippet}
      </StatGroup>
    </Widget>
  </GridCell>
{/snippet}

{#snippet logCells()}
  <GridCell span={8} md={7} sm={6}>
    <div class="h-104 min-w-0">
      {#if view === 'loading'}
        <LogViewer lines={[]} label="{name} logs" toolbar={false} height="100%" loading />
      {:else}
        <Console
          label="App console"
          tabs={[
            { id: 'logs', label: 'Logs' },
            ...shells.map(({ id, title }) => ({
              id,
              label: title,
              icon: SquareTerminal,
              closable: true
            }))
          ]}
          bind:value={consoleTab}
          onclose={closeShell}
          actions={consoleActions}
          notice={consoleTab === 'logs' && (paused || lost) ? pausedNotice : undefined}
        >
          {#if shell}
            <div class={['-m-1 min-h-0 flex-1 overflow-y-auto p-1 font-mono', textSize]}>
              <div role="log" aria-label="Shell on {shell.pod}">
                {#each shell.lines as line, i (i)}
                  <div class="wrap-anywhere whitespace-pre-wrap">{line}</div>
                {/each}
              </div>
              <form class="flex items-center gap-[1ch]" onsubmit={runCommand}>
                <label class="shrink-0 text-muted" for="shell-command">node@{shell.pod}:/app$</label
                >
                <input
                  id="shell-command"
                  class="min-h-6 min-w-0 flex-1 bg-transparent"
                  {@attach (field) => after(80, () => field.focus())}
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  bind:value={shell.command}
                />
              </form>
            </div>
          {:else}
            <LogViewer
              lines={logs[selected] ?? []}
              framed={false}
              precise
              height="100%"
              filename="web-{selected}"
            />
          {/if}
        </Console>
      {/if}
    </div>
  </GridCell>
  <GridCell span={4} md={5} sm={6} fill>
    {#if view === 'loading'}
      <Skeleton class="flex min-h-0 flex-col">{@render podsCard()}</Skeleton>
    {:else}
      {@render podsCard()}
    {/if}
  </GridCell>
{/snippet}

{#snippet overview()}
  <div
    role={view === 'loading' ? 'status' : undefined}
    aria-label={view === 'loading' ? `Loading ${name}` : undefined}
  >
    <Grid>
      {#if failing}
        {@render logCells()}
        {@render trafficCells()}
      {:else}
        {@render trafficCells()}
        {@render logCells()}
      {/if}
    </Grid>
  </div>
{/snippet}

{#snippet variablesTab()}
  <Card title="Environment variables">
    {#snippet actions()}
      <SegmentedControl
        label="Edit variables as"
        size="sm"
        bind:value={() => mode, (next) => (mode = next === 'raw' ? 'raw' : 'grid')}
        options={[
          { value: 'grid', label: 'Editor' },
          { value: 'raw', label: 'Raw' }
        ]}
      />
    {/snippet}
    <EnvVarEditor
      bind:rows={variables}
      bind:mode
      bind:raw
      secrets
      {stored}
      {issues}
      stack={narrow}
      onedit={() => {
        edited = true;
        if (issues.size) issues = new Map();
      }}
    >
      {#snippet addon()}
        <Menu placement="bottom-start" label="Use a resource">
          {#snippet trigger(attrs)}
            <Button {...attrs} size="sm" variant="ghost" icon={Link}>Use a resource</Button>
          {/snippet}
          <MenuItem
            icon={Database}
            description="POSTGRES_URL"
            onclick={() => useResource('POSTGRES_URL', '${{postgres.url}}')}>postgres</MenuItem
          >
          <MenuItem
            icon={Timer}
            description="DIGEST_URL"
            onclick={() => useResource('DIGEST_URL', '${{weekly-digest.url}}')}
            >weekly-digest</MenuItem
          >
        </Menu>
      {/snippet}
    </EnvVarEditor>
    <div class="mt-4">
      <FormActions
        hint={issues.size ? 'Fix the marked names to save.' : 'Saving restarts your app.'}
      >
        <Button variant="ghost" disabled={!edited} onclick={discardVariables}>Discard</Button>
        <Button variant="primary" disabled={!edited || !!busy} onclick={saveVariables}>Save</Button>
      </FormActions>
    </div>
  </Card>
{/snippet}

{#snippet face(by: string | undefined, kind: Kind)}
  {#if by}
    <Avatar seed={by} user={{ username: by, imageUrl: faces[by] }} size={28} />
  {:else}
    {@const Icon = entryIcon[kind]}
    <ToneTile size={28} tone={kind === 'errors' ? 'error' : 'neutral'}><Icon size={14} /></ToneTile>
  {/if}
{/snippet}

{#snippet activityTab()}
  <Card padding="md">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-3">
        {@render face(current.by, 'deploys')}
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-body font-medium">{current.title}</span>
            <StatusBadge meta={statusMeta('success', 'Live')} />
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-callout text-muted">
            <span class="flex items-center gap-1.5"><GitBranch size={14} />{branch}</span>
            <span class="flex items-center gap-1.5"
              ><GitCommitHorizontal size={14} />{current.sha}</span
            >
            <span class="flex items-center gap-1.5"><Timer size={14} />{current.took}</span>
            <span>push by @{current.by} · <RelativeTime date={current.at} /></span>
          </div>
        </div>
      </div>
      <div class="flex gap-1">
        <Button
          size="sm"
          icon={RotateCcw}
          disabled={!!busy || deploys.length < 2}
          onclick={() => {
            target = deploys[1];
            show('rollback');
          }}>Roll back</Button
        >
        <Button size="sm" icon={ScrollText} onclick={() => showBuild(current)}>Build logs</Button>
      </div>
    </div>
  </Card>
  <Card title="History">
    {#snippet actions()}
      {#if narrow}
        <Dropdown
          size="sm"
          ariaLabel="Show"
          placement="bottom-end"
          bind:value={filter}
          options={activityFilters}
        />
      {:else}
        <SegmentedControl label="Show" size="sm" bind:value={filter} options={activityFilters} />
      {/if}
    {/snippet}
    <div class="flex flex-col gap-3">
      {#each entries as group (group.label)}
        <ActivityGroup label={group.label}>
          {#each group.items as entry (entry.id)}
            <ActivityRow
              title={entry.deploy ? deployTitle : entry.title}
              meta={entry.meta}
              tone={entry.kind === 'errors' ? 'error' : 'neutral'}
              pinned={!entry.deploy}
            >
              {#snippet tile()}{@render face(entry.by, entry.kind)}{/snippet}
              {#snippet time()}<RelativeTime date={entry.at} />{/snippet}
              {#snippet actions()}
                {#if entry.deploy}
                  {@const deploy = entry.deploy}
                  <IconButton
                    size="sm"
                    icon={ScrollText}
                    label="Build logs for {deploy.sha}"
                    onclick={() => showBuild(deploy)}
                  />
                  {#if deploy !== current}
                    <IconButton
                      size="sm"
                      icon={RotateCcw}
                      label="Roll back to {deploy.sha}"
                      disabled={!!busy}
                      onclick={() => {
                        target = deploy;
                        show('rollback');
                      }}
                    />
                  {/if}
                {/if}
              {/snippet}
            </ActivityRow>
            {#snippet deployTitle()}
              <span class="truncate">{entry.title}</span>
              {#if entry.deploy === current}
                <StatusBadge meta={statusMeta('success', 'Live')} />
              {/if}
            {/snippet}
          {/each}
        </ActivityGroup>
      {:else}
        <EmptyState
          size="sm"
          kind="filtered"
          title="No matching activity"
          clearLabel="Clear filter"
          onclear={() => (filter = 'everything')}
        />
      {/each}
    </div>
  </Card>
{/snippet}

{#snippet divide()}<span class="mx-1 h-4 w-px shrink-0 bg-edge-strong"></span>{/snippet}

{#snippet rangeControls(canFollow: boolean)}
  <div
    class="inline-flex h-8 items-center gap-0.5 rounded-control bg-active p-0.5"
    role="group"
    aria-label="Time range"
  >
    <IconButton size="sm" icon={ChevronLeft} label="Earlier" onclick={() => shift(-1)} />
    <div class="w-34">
      <Menu placement="bottom-end" label="Time range">
        {#snippet trigger(attrs, open)}
          <SelectTrigger
            {...attrs}
            {open}
            size="sm"
            block
            value={rangeLabel}
            aria-label="Time range: {rangeLabel}"
          />
        {/snippet}
        {#each presets as preset (preset.minutes)}
          <MenuItem
            checked={end === null && span === preset.minutes}
            onclick={() => pickRange(preset.minutes)}>{preset.label}</MenuItem
          >
        {/each}
        <MenuSeparator />
        <MenuItem icon={CalendarRange} onclick={customRange}>Custom range…</MenuItem>
      </Menu>
    </div>
    <IconButton
      size="sm"
      icon={ChevronRight}
      label="Later"
      disabled={end === null}
      onclick={() => shift(1)}
    />
    {@render divide()}
    <IconButton
      size="sm"
      icon={ZoomOut}
      label="Zoom out"
      disabled={span >= 10_080}
      onclick={() => (span = Math.min(10_080, span * 2))}
    />
    {#if canFollow}
      {@render divide()}
      <IconButton
        size="sm"
        icon={following ? Pause : Play}
        label={following ? 'Pause' : 'Follow live'}
        onclick={() => {
          following = !following;
          if (following) {
            end = null;
            clock = Date.now();
          }
        }}
      />
    {/if}
  </div>
  <IconButton
    icon={Copy}
    label="Copy a link to this view"
    onclick={() =>
      copy(`${location.origin}/screens/app?tab=observe&view=${observe}`, 'Link to this view')}
  />
{/snippet}

{#snippet hitCell(hit: Hit, column: { id: string })}
  {#if column.id === 'time'}<span class="text-callout text-muted tabular-nums">{time(hit.at)}</span>
  {:else if column.id === 'method'}<span class="text-callout">{hit.method}</span>
  {:else if column.id === 'path'}<span
      class="block truncate text-callout"
      {@attach tip(() => hit.path)}>{hit.path}</span
    >
  {:else if column.id === 'status'}<StatusBadge
      meta={statusMeta(hit.status >= 500 ? 'error' : 'success', String(hit.status))}
    />
  {:else if column.id === 'ms'}<span class="text-callout tabular-nums">{hit.ms} ms</span>
  {:else}<span class="text-callout text-muted tabular-nums">{hit.client}</span>{/if}
{/snippet}

{#snippet observeTab()}
  <div
    class="flex flex-col gap-3 @5xl:flex-row @5xl:items-end @5xl:justify-between @5xl:gap-4 @5xl:border-b @5xl:border-edge"
  >
    <div class="min-w-0 border-b border-edge @5xl:border-b-0">
      <div class="-mb-px">
        <Tabs variant="accent" label="Observe" tabs={views} bind:value={observe} />
      </div>
    </div>
    <div class="flex min-w-0 flex-wrap items-center gap-2 @5xl:pb-2">
      {#if observe === 'metrics'}
        <SegmentedControl
          label="Split"
          bind:value={split}
          options={[
            { value: 'total', label: 'Total' },
            { value: 'pod', label: 'By pod' }
          ]}
        />
      {/if}
      {#if observe === 'metrics' || observe === 'requests'}
        {@render rangeControls(observe === 'metrics')}
      {:else if observe === 'errors'}
        <SegmentedControl
          label="Status"
          bind:value={errorState}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'ignored', label: 'Ignored' },
            { value: 'all', label: 'All' }
          ]}
        />
        <div class="w-32">
          <Dropdown
            bind:value={errorWindow}
            placement="bottom-end"
            ariaLabel="Window"
            options={[
              { value: '60', label: 'Last 1h' },
              { value: '1440', label: 'Last 24h' },
              { value: '10080', label: 'Last 7d' }
            ]}
          />
        </div>
      {:else}
        <IconButton icon={RotateCw} label="Refresh" loading={refreshing} onclick={refreshEvents} />
      {/if}
    </div>
  </div>

  {#if observe === 'metrics'}
    <Disclosure title="Traffic and errors" size="lg" note="Measured at Traefik" open>
      <Grid>
        <GridCell span={6} md={12} fill>
          <MetricPanel
            title="Requests"
            description="Requests per second reaching this app, by status class."
            series={requestSeries}
            {from}
            {to}
            format={perSecond}
            mode="stackedAreas"
            modes={['lines', 'stackedAreas', 'bars']}
            headline={{ value: '16/s' }}
            events={releases}
            bind:hover
            onzoom={zoom}
          />
        </GridCell>
        <GridCell span={6} md={12} fill>
          <MetricPanel
            title="Error rate"
            description="Share of requests that returned a 5xx. Amber from 1%, red from 5%."
            series={errorSeries}
            {from}
            {to}
            format={percent}
            modes={['lines', 'areas', 'bars']}
            headline={{ value: '0.48%' }}
            thresholds={[{ value: 1, tone: 'warning', label: '1%' }]}
            events={releases}
            zeroIsData
            bind:hover
            onzoom={zoom}
          />
        </GridCell>
        <GridCell span={12}>
          <MetricPanel
            title="Response time"
            description="Half of requests are faster than typical. 1 in 20 is slower than slow, 1 in 100 slower than worst."
            series={latencySeries}
            {from}
            {to}
            format={milliseconds}
            modes={['lines', 'areas']}
            headline={{ value: '26 ms typical' }}
            events={releases}
            bind:hover
            onzoom={zoom}
          />
        </GridCell>
      </Grid>
    </Disclosure>
    <Disclosure title="Resources" size="lg" note="{pods.length} running" open>
      <Grid>
        <GridCell span={6} md={12} fill>
          <MetricPanel
            title="CPU"
            description="CPU used against the limit of 2.0 cores."
            series={byPod(129, 40)}
            {from}
            {to}
            format={cores}
            modes={['lines', 'areas', 'bars']}
            headline={{ value: usage[0].value }}
            events={releases}
            bind:hover
            onzoom={zoom}
          />
        </GridCell>
        <GridCell span={6} md={12} fill>
          <MetricPanel
            title="Memory"
            description="Memory used against the limit of 4.0 GB."
            series={byPod(2.1, 0.2)}
            {from}
            {to}
            format={gigabytes}
            modes={['lines', 'areas', 'bars']}
            headline={{ value: usage[1].value }}
            events={releases}
            bind:hover
            onzoom={zoom}
          />
        </GridCell>
      </Grid>
    </Disclosure>
  {:else if observe === 'requests'}
    <div class="flex flex-wrap items-center gap-2">
      <div class="w-full @xl:w-80">
        <SearchField
          id="path-search"
          placeholder="Filter by path"
          label="Filter by path"
          bind:value={pathQuery}
        />
      </div>
      <SegmentedControl
        label="Status"
        bind:value={statusClass}
        options={[
          { value: 'all', label: 'All' },
          ...['2', '3', '4', '5'].map((value) => ({ value, label: `${value}xx` }))
        ]}
      />
      <div class="w-36">
        <Dropdown
          bind:value={method}
          ariaLabel="Method"
          options={[
            { value: 'any', label: 'Any method' },
            ...['GET', 'POST', 'PATCH'].map((value) => ({ value, label: value }))
          ]}
        />
      </div>
      <div class="w-36">
        <Dropdown
          bind:value={duration}
          ariaLabel="Duration"
          options={[
            { value: 'any', label: 'Any duration' },
            { value: '50', label: 'Over 50 ms' },
            { value: '1000', label: 'Over 1 s' }
          ]}
        />
      </div>
    </div>
    <Table
      label="Requests"
      inset
      dense
      columns={hitColumns}
      rows={shownHits}
      rowKey={(hit) => hit.id}
      cell={hitCell}
    >
      {#snippet empty()}
        <EmptyState
          size="sm"
          kind="filtered"
          title="No requests match"
          onclear={() => {
            pathQuery = '';
            statusClass = 'all';
            method = duration = 'any';
            document.getElementById('path-search')?.focus();
          }}
        />
      {/snippet}
    </Table>
  {:else if observe === 'errors'}
    {#if shownFailures.length}
      <p class="px-1 text-callout text-muted">
        {failureTotal} events across {shownFailures.length}
        {shownFailures.length === 1 ? 'error' : 'errors'} in the last {windowNames[errorWindow]}
      </p>
      <div class="flex flex-col gap-2">
        {#each shownFailures as issue (issue.id)}
          {@const open = openIssue === issue.id}
          <Card padding="none">
            <button
              type="button"
              class="flex w-full items-center gap-3 px-(--card-pad) py-3 text-left"
              aria-expanded={open}
              onclick={() => (openIssue = open ? null : issue.id)}
            >
              {#if open}<ChevronDown size={14} class="shrink-0" />{:else}<ChevronRight
                  size={14}
                  class="shrink-0"
                />{/if}
              <span class="min-w-0 flex-1">
                <span class="block text-body font-medium wrap-anywhere">{issue.title}</span>
                <span class="block text-callout text-muted">{issue.type} · last seen 1m ago</span>
              </span>
              <span class="shrink-0 text-callout text-muted"
                ><span class="font-medium text-fg tabular-nums">{failureCount(issue)}</span> events</span
              >
            </button>
            {#if open}
              <div class="flex flex-col gap-3 px-(--card-pad) pb-(--card-pad)">
                <CodeBlock code={issue.trace} title="Stack trace" wrap />
                <div class="flex gap-2">
                  {#if issue.state === 'open'}
                    <Button size="sm" onclick={() => settle(issue, 'resolved')}>Resolve</Button>
                    <Button size="sm" variant="ghost" onclick={() => settle(issue, 'ignored')}
                      >Ignore</Button
                    >
                  {:else}
                    <Button size="sm" onclick={() => settle(issue, 'open')}>Reopen</Button>
                  {/if}
                </div>
              </div>
            {/if}
          </Card>
        {/each}
      </div>
    {:else}
      <EmptyState
        kind="filtered"
        title={errorState === 'all' ? 'No errors in this window' : `No ${errorState} errors`}
        onclear={() => {
          errorState = 'all';
          errorWindow = '10080';
        }}
      />
    {/if}
  {:else}
    <Card padding="none">
      <List inset={false} label="Events">
        {#each pods as pod (pod.id)}
          <ListRow title="Container starting" subtitle="Started · {pod.id}">
            {#snippet leading()}<ToneTile size={32}><Boxes size={14} /></ToneTile>{/snippet}
            {#snippet trailing()}<RelativeTime date={pod.start} />{/snippet}
          </ListRow>
        {/each}
      </List>
      {#if !pods.length}<EmptyState size="sm" title="No events yet">
          {#snippet icon()}<Boxes />{/snippet}
        </EmptyState>{/if}
    </Card>
  {/if}
{/snippet}

{#snippet nodeCell(node: Node, column: { id: string })}
  {#if column.id === 'name'}
    <span class="flex min-w-0 items-center gap-2">
      {#if node.link}<FolderSymlink size={16} class="shrink-0" />
      {:else if node.dir}<Folder size={16} class="shrink-0" />
      {:else}<File size={16} class="shrink-0 text-muted" />{/if}
      <span class="truncate text-callout font-medium">{node.name}</span>
      {#if node.link}
        <span class="flex shrink-0 items-center gap-1 text-callout text-muted"
          ><ArrowRight size={12} />{node.link}</span
        >
      {/if}
      {#if node.tag && !narrow}<Badge size="sm">{node.tag}</Badge>{/if}
    </span>
  {:else}
    <span
      class={[
        'text-callout whitespace-nowrap',
        column.id === 'mode' && 'font-mono text-muted',
        column.id !== 'owner' && 'text-muted'
      ]}
      >{column.id === 'modified'
        ? node.age
        : column.id === 'mode'
          ? node.mode
          : column.id === 'owner'
            ? node.owner
            : (node.size ?? '')}</span
    >
  {/if}
{/snippet}

{#snippet filesTab()}
  <div class="flex flex-wrap items-center gap-2">
    <IconButton
      icon={ArrowUp}
      label="Up one folder"
      disabled={folder === '/'}
      onclick={() => goTo(folder.slice(0, folder.lastIndexOf('/')))}
    />
    <form
      class="min-w-40 flex-2"
      onsubmit={(event) => {
        event.preventDefault();
        goTo(folderDraft);
      }}
    >
      <Input
        icon={HardDrive}
        aria-label="Folder path"
        bind:value={folderDraft}
        suffix={writable ? undefined : 'Read-only'}
        spellcheck={false}
        autocomplete="off"
      />
    </form>
    <div class="min-w-40 flex-1">
      <SearchField
        id="file-search"
        placeholder="Filter this folder"
        label="Filter this folder"
        bind:value={fileQuery}
      />
    </div>
    <Button
      icon={hidden ? Eye : EyeOff}
      variant={hidden ? 'tinted' : 'secondary'}
      aria-pressed={hidden}
      aria-label="Show hidden files"
      onclick={() => (hidden = !hidden)}>Hidden</Button
    >
    <div class="w-24">
      <Dropdown
        ariaLabel="Pod"
        bind:value={filePod}
        options={pods.map(({ id }) => ({ value: id, label: id }))}
      />
    </div>
    <Button
      variant="ghost"
      icon={FolderPlus}
      disabled={!writable}
      tooltip={writable ? undefined : 'Open /data or /tmp to add files'}
      onclick={() => show('folder')}>New folder</Button
    >
    <Button
      icon={Upload}
      disabled={!writable}
      tooltip={writable ? undefined : 'Open /data or /tmp to add files'}
      onclick={() => uploadField?.click()}>Upload</Button
    >
    <FilePicker
      bind:element={uploadField}
      multiple
      aria-label="Files to upload"
      onchange={upload}
    />
  </div>
  <Table
    label="Files in {folder}"
    inset
    columns={fileColumns}
    rows={nodes}
    rowKey={(node) => node.name}
    rowLabel={(node) => `Open ${node.name}`}
    onRowClick={openNode}
    cell={nodeCell}
  >
    {#snippet empty()}
      {#if fileQuery}
        <EmptyState
          size="sm"
          kind="filtered"
          title="No files match “{fileQuery.trim()}”"
          clearLabel="Clear search"
          onclear={() => {
            fileQuery = '';
            document.getElementById('file-search')?.focus();
          }}
        />
      {:else}
        <EmptyState size="sm" title="This folder is empty">
          {#snippet icon()}<FolderOpen />{/snippet}
          <Button onclick={() => goTo('/')}>Back to /</Button>
        </EmptyState>
      {/if}
    {/snippet}
  </Table>
{/snippet}

{#snippet networkTab()}
  <Card title="Domains">
    {#snippet actions()}
      <Button size="sm" variant="ghost" icon={Plus} onclick={() => show('domain')}
        >Add domain</Button
      >
    {/snippet}
    {#if domains.length}
      <List inset={false} label="Domains">
        {#each domains as entry (entry.host)}
          <div
            class="flex flex-wrap items-center gap-x-3 gap-y-2 border-edge py-2 not-first:border-t"
            role="listitem"
          >
            <ToneTile tone="info" solid size={32}><Globe size={16} /></ToneTile>
            <div class="min-w-0 flex-1 basis-40">
              <div class="truncate text-body font-medium" {@attach tip(() => entry.host)}>
                {entry.host}
              </div>
              <StatusBadge
                variant="plain"
                meta={entry.status === 'Live'
                  ? statusMeta('success', 'Live')
                  : statusMeta('progress', entry.status, true)}
              />
            </div>
            <div class="flex items-center gap-1">
              <div class="w-32">
                <Dropdown
                  size="sm"
                  ariaLabel="Proxy for {entry.host}"
                  options={proxies}
                  value={entry.proxy}
                  onchange={(proxy) => {
                    const before = entry.proxy;
                    entry.proxy = proxy;
                    done('Proxy changed', () => (entry.proxy = before));
                  }}
                />
              </div>
              <Menu placement="bottom-end" label="Protection">
                {#snippet trigger(attrs)}
                  <Button
                    {...attrs}
                    size="sm"
                    icon={Shield}
                    aria-label="{entry.protection ?? 'Add protection'} for {entry.host}"
                    >{entry.protection ?? (narrow ? 'Protect' : 'Add protection')}</Button
                  >
                {/snippet}
                <MenuItem
                  checked={entry.protection === 'Sign-in'}
                  onclick={() => protect(entry, 'Sign-in')}>Orchard sign-in</MenuItem
                >
                <MenuItem
                  checked={entry.protection === 'Password'}
                  onclick={() => protect(entry, 'Password')}>Password</MenuItem
                >
                {#if entry.protection}
                  <MenuSeparator />
                  <MenuItem onclick={() => protect(entry, null)}>Remove protection</MenuItem>
                {/if}
              </Menu>
              {#if !narrow}
                <IconButton
                  size="sm"
                  icon={ExternalLink}
                  label="Open {entry.host}"
                  href="https://{entry.host}"
                />
              {/if}
              <Menu placement="bottom-end" label="Actions for {entry.host}">
                {#snippet trigger(attrs)}
                  <IconButton
                    {...attrs}
                    size="sm"
                    icon={Ellipsis}
                    label="Actions for {entry.host}"
                  />
                {/snippet}
                <MenuItem icon={Copy} onclick={() => copy(`https://${entry.host}`, 'URL')}
                  >Copy URL</MenuItem
                >
                {#if entry !== domains[0]}
                  <MenuItem
                    icon={ArrowUp}
                    onclick={() => {
                      const before = domains;
                      domains = [entry, ...domains.filter(({ host }) => host !== entry.host)];
                      done(`${entry.host} is the main domain`, () => (domains = before));
                    }}>Make main domain</MenuItem
                  >
                {/if}
                <MenuSeparator />
                <MenuItem icon={Trash2} danger onclick={() => removeDomain(entry)}
                  >Remove domain</MenuItem
                >
              </Menu>
            </div>
          </div>
        {/each}
      </List>
    {:else}
      <EmptyState
        size="sm"
        title="No domains"
        description="Add one to reach this app from the internet."
      >
        {#snippet icon()}<Globe />{/snippet}
        <Button variant="primary" onclick={() => show('domain')}>Add domain</Button>
      </EmptyState>
    {/if}
  </Card>
  <Card title="Firewall">
    <div class="flex flex-col gap-3">
      <h3 class="text-callout font-medium text-muted">Protection</h3>
      <Radio
        label="Protection"
        variant="cards"
        columns={narrow ? 1 : width < 860 ? 2 : 4}
        value={protection}
        onchange={changeProtection}
        options={[
          { value: 'off', label: 'Off', description: 'Nothing extra' },
          {
            value: 'standard',
            label: 'Standard',
            description: 'Bots challenged, 600 req/min per IP'
          },
          {
            value: 'strict',
            label: 'Strict',
            description: 'Bots challenged, 120 req/min, OWASP'
          },
          { value: 'attack', label: 'Under attack', description: 'Every visitor challenged' }
        ]}
      />
      <Divider />
      <div class="flex items-center justify-between gap-3">
        <h3 class="text-callout font-medium text-muted">Access</h3>
        <Button size="sm" variant="ghost" icon={Plus} onclick={() => show('rule')}>Add rule</Button>
      </div>
      {#each rules as rule (rule.id)}
        <div class="flex items-center gap-3 border-edge pb-3 not-last:border-b">
          <span class="min-w-0 flex-1 truncate text-callout font-medium">{rule.match}</span>
          <Badge tone={rule.action === 'allow' ? 'success' : 'error'}
            >{rule.action === 'allow' ? 'Allow' : 'Block'}</Badge
          >
          <IconButton
            size="sm"
            icon={X}
            label="Remove the rule for {rule.match}"
            onclick={() => removeRule(rule)}
          />
        </div>
      {:else}
        <p class="text-callout text-muted">Everyone can reach this app.</p>
      {/each}
    </div>
  </Card>
{/snippet}

{#snippet vulnerabilityCell(item: Vulnerability, column: { id: string })}
  {#if column.id === 'severity'}<SeverityMeter severity={item.severity} />
  {:else if column.id === 'id'}
    <span class="flex min-w-0 flex-col">
      <a
        class="truncate text-callout font-medium hover:underline"
        href="https://nvd.nist.gov/vuln/detail/{item.id}">{item.id}</a
      >
      {#if narrow}
        <span class="truncate text-caption text-muted">{item.package}</span>
      {/if}
    </span>
  {:else if column.id === 'package'}
    <span class="truncate text-callout"
      >{item.package} <span class="text-muted">{item.version}</span></span
    >
  {:else}<span class="truncate text-callout text-muted">{item.fix ?? 'No fix yet'}</span>{/if}
{/snippet}

{#snippet securityTab()}
  <div class="grid gap-4 @4xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
    <Card title="Image scan">
      {#snippet actions()}
        <span class="text-caption text-muted"><RelativeTime date={scannedAt} /></span>
        <Button size="sm" variant="ghost" loading={scanning} onclick={scan}>Scan again</Button>
      {/snippet}
      <div class="flex items-center gap-2">
        <StatusDot meta={statusMeta('error', 'Needs fixing')} size={8} />
        <span class="text-title-3 tabular-nums">{vulnerabilities.length}</span>
        <span class="text-callout text-muted"
          >vulnerabilities · {vulnerabilities.filter(({ fix }) => fix).length} fixable</span
        >
      </div>
      <div class="mt-3 grid grid-cols-16 gap-0.5" aria-hidden="true">
        {#each severities as entry (entry.id)}
          {#each { length: entry.count } as _, i (i)}
            <span class={['h-1 rounded-full', entry.bar]}></span>
          {/each}
        {/each}
      </div>
      <dl class="mt-2 grid grid-cols-4 gap-2">
        {#each severities as entry (entry.id)}
          <div class="flex flex-col-reverse items-start">
            <dt class="text-callout"><SeverityMeter severity={entry.id} /></dt>
            <dd class="text-headline tabular-nums">{entry.count}</dd>
          </div>
        {/each}
      </dl>
      <div
        class="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-edge pt-3 text-callout text-muted"
      >
        <span class="flex items-center gap-1.5"><GitCommitHorizontal size={14} />{current.sha}</span
        >
        <span class="flex items-center gap-1.5"><Fingerprint size={14} />cb7c6931bb5a</span>
        <span class="flex items-center gap-1.5"
          ><ScanLine size={14} />Orchard scanner · Trivy 0.76.1</span
        >
      </div>
    </Card>
    <Card title="Configuration">
      <StatusBadge variant="plain" meta={statusMeta('success', 'Nothing to flag')} />
    </Card>
    <MetricPanel
      title="Attack attempts"
      description="Requests the firewall challenged or blocked, by kind."
      series={attacks}
      from={now - DAY}
      to={now}
      format={(value) => Math.round(value).toLocaleString('en-US')}
      mode="bars"
      modes={['bars']}
      headline={{ value: '2,538 in 24h', tone: 'warning' }}
      sum
      zeroIsData
    />
    <Card title="Top sources">
      <ul>
        {#each sources as source (source.address)}
          <li class="flex items-center gap-3 border-edge py-2 not-first:border-t first:pt-0">
            <span class="min-w-0 flex-1">
              <span class="block truncate text-callout font-medium">{source.address}</span>
              <span class="block text-caption text-muted">{source.kinds}</span>
            </span>
            <span class="text-callout font-medium tabular-nums"
              >{source.count.toLocaleString('en-US')}</span
            >
            <Button
              size="sm"
              variant="ghost"
              disabled={rules.some((rule) => rule.match === source.address)}
              aria-label="Block {source.address}"
              onclick={() => {
                rules = [...rules, { id: Date.now(), match: source.address, action: 'block' }];
                done(`Blocked ${source.address}`, () => {
                  rules = rules.filter((rule) => rule.match !== source.address);
                });
              }}>{rules.some((rule) => rule.match === source.address) ? 'Blocked' : 'Block'}</Button
            >
          </li>
        {/each}
      </ul>
    </Card>
  </div>
  <SectionTitle title="Vulnerabilities" count={shownVulnerabilities.length}>
    {#snippet actions()}
      {#if narrow}
        <Dropdown
          size="sm"
          ariaLabel="Severity"
          placement="bottom-end"
          bind:value={severity}
          options={severityFilters}
        />
      {:else}
        <SegmentedControl
          label="Severity"
          size="sm"
          bind:value={severity}
          options={severityFilters}
        />
      {/if}
      <Button
        size="sm"
        icon={Wrench}
        variant={fixable ? 'tinted' : 'secondary'}
        aria-pressed={fixable}
        onclick={() => (fixable = !fixable)}>Fixable</Button
      >
      {#if !narrow}
        <SearchField
          id="vulnerability-search"
          size="sm"
          placeholder="Search"
          label="Search vulnerabilities"
          bind:value={packageQuery}
        />
      {/if}
    {/snippet}
  </SectionTitle>
  <Table
    label="Vulnerabilities"
    inset
    columns={vulnerabilityColumns}
    rows={shownVulnerabilities}
    rowKey={(item) => item.id}
    cell={vulnerabilityCell}
  >
    {#snippet empty()}
      <EmptyState
        size="sm"
        kind="filtered"
        title="No vulnerabilities match"
        onclear={() => {
          severity = 'all';
          fixable = false;
          packageQuery = '';
          document.getElementById('vulnerability-search')?.focus();
        }}
      />
    {/snippet}
  </Table>
{/snippet}

{#snippet saveBar(hint: string)}
  <div class="mt-4">
    <FormActions {hint}>
      <Button variant="ghost" disabled={!changed} onclick={discardSettings}>Discard</Button>
      <Button variant="primary" disabled={!changed} onclick={saveSettings}>Save</Button>
    </FormActions>
  </div>
{/snippet}

{#snippet detected(
  key: 'root' | 'install' | 'build' | 'output' | 'start',
  label: string,
  placeholder = 'Detected automatically',
  hint?: string
)}
  <SettingRow {label} {hint} for="app-{key}" wide>
    <Input
      id="app-{key}"
      mono
      {placeholder}
      bind:value={settings[key]}
      spellcheck={false}
      autocomplete="off"
    />
  </SettingRow>
{/snippet}

{#snippet settingsTab()}
  <div class="grid items-start gap-4 @4xl:grid-cols-[12rem_minmax(0,1fr)] @4xl:gap-6">
    <SettingsRail
      groups={rail}
      activeId={settingsPage}
      onselect={(id) => {
        settingsPage = id;
      }}
    />
    <div class="flex min-w-0 flex-col gap-4">
      {#if settingsPage === 'source'}
        <Card title="Source">
          <div class="flex items-center gap-2">
            <Github size={16} class="shrink-0" aria-hidden="true" />
            <span class="truncate text-body font-medium">hackclub/hackclub-site</span>
            <Badge size="sm">{branch}</Badge>
            <Button size="sm" class="ml-auto" onclick={() => show('source', branch)}>Change</Button>
          </div>
        </Card>
        <Card title="Build">
          <SettingsList label="Build">
            <SettingRow label="Method">
              <SegmentedControl
                label="Build method"
                bind:value={settings.method}
                options={[
                  { value: 'auto', label: 'Automatic' },
                  { value: 'docker', label: 'Dockerfile' }
                ]}
              />
            </SettingRow>
            {#if settings.method === 'docker'}
              <SettingRow label="Dockerfile" for="app-dockerfile" wide>
                <Input id="app-dockerfile" mono bind:value={settings.dockerfile} />
              </SettingRow>
              {@render detected('root', 'Root directory', 'Repository root')}
            {:else}
              <SettingRow label="Detected">
                <span class="flex flex-wrap items-center justify-end gap-2">
                  <Badge tone="info"
                    ><span class="flex items-center gap-1"
                      ><FrameworkIcon framework="nextjs" size={12} />Next.js</span
                    ></Badge
                  >
                  <Badge>pnpm</Badge>
                  <span class="text-callout text-muted">Railpack 0.9.1</span>
                </span>
              </SettingRow>
              {@render detected('root', 'Root directory', 'Repository root')}
              {@render detected('install', 'Install command')}
              {@render detected('build', 'Build command')}
              {@render detected(
                'output',
                'Output directory',
                undefined,
                'Serves these files as a static site'
              )}
              {@render detected('start', 'Start command')}
            {/if}
          </SettingsList>
          {@render saveBar(
            settings.method === 'docker'
              ? 'Applies on the next build.'
              : 'Applies on the next build, over any railpack.json.'
          )}
        </Card>
        <Card title="Builder">
          <SettingRow label="Build from repository root">
            <Switch
              aria-label="Build from repository root"
              checked={settings.fromRoot}
              onchange={(on) => {
                settings.fromRoot = on;
              }}
            />
          </SettingRow>
          {@render saveBar('Turn this on when the app needs files outside its folder.')}
        </Card>
      {:else if settingsPage === 'resources'}
        <Card title="Resources">
          <SettingsList label="Resources">
            <SettingRow label="CPU limit" hint="Per pod">
              <Dropdown
                ariaLabel="CPU limit"
                placement="bottom-end"
                bind:value={settings.cpu}
                options={[
                  { value: '500', label: '0.5 cores' },
                  { value: '1000', label: '1.0 cores' },
                  { value: '2000', label: '2.0 cores' },
                  { value: '4000', label: '4.0 cores' }
                ]}
              />
            </SettingRow>
            <SettingRow label="Memory limit" hint="Per pod">
              <Dropdown
                ariaLabel="Memory limit"
                placement="bottom-end"
                bind:value={settings.memory}
                options={['1', '2', '4', '8'].map((value) => ({
                  value,
                  label: `${value}.0 GB`
                }))}
              />
            </SettingRow>
            <SettingRow label="Scale with load" hint="Between 2 and 6 replicas">
              <Switch
                aria-label="Scale with load"
                checked={settings.autoscale}
                onchange={(on) => {
                  settings.autoscale = on;
                }}
              />
            </SettingRow>
          </SettingsList>
          {@render saveBar('Applies on the next restart.')}
        </Card>
      {:else if settingsPage === 'storage'}
        <Card title="Storage">
          <List inset={false} label="Volumes">
            <ListRow
              title="/data"
              subtitle="Persistent volume · kept between deploys"
              trailing="2.4 of 10 GB"
            >
              {#snippet leading()}<ToneTile size={32}><HardDrive size={16} /></ToneTile>{/snippet}
            </ListRow>
          </List>
          <div class="mt-3 flex items-center gap-3">
            <div class="flex-1">
              <Progress value={24} tone="neutral" label="/data used" labelHidden />
            </div>
            <Button
              size="sm"
              onclick={() => {
                tab = 'files';
                goTo('/data');
              }}>Open files</Button
            >
          </div>
        </Card>
      {:else if settingsPage === 'health'}
        <Card title="Health checks">
          <SettingsList label="Health checks">
            <SettingRow label="Check before sending traffic">
              <Switch
                aria-label="Check before sending traffic"
                checked={settings.health}
                onchange={(on) => {
                  settings.health = on;
                }}
              />
            </SettingRow>
            {#if settings.health}
              <SettingRow label="Path" for="app-health" wide>
                <Field error={problem}>
                  <Input id="app-health" mono bind:value={settings.healthPath} />
                </Field>
              </SettingRow>
              <SettingRow label="Check every">
                <Stepper
                  label="Seconds between checks"
                  suffix="seconds"
                  min={5}
                  max={60}
                  step={5}
                  bind:value={settings.healthEvery}
                />
              </SettingRow>
            {/if}
          </SettingsList>
          {@render saveBar('A deploy that fails its check never goes live.')}
        </Card>
      {:else if settingsPage === 'behavior'}
        <Card title="Deploy behavior">
          <SettingsList label="Deploy behavior">
            <SettingRow label="Deploy on push" hint="Pushes to {branch}">
              <Switch
                aria-label="Deploy on push"
                checked={settings.push}
                onchange={(on) => {
                  settings.push = on;
                }}
              />
            </SettingRow>
            <SettingRow label="Roll back when a deploy fails">
              <Switch
                aria-label="Roll back when a deploy fails"
                checked={settings.rollBack}
                onchange={(on) => {
                  settings.rollBack = on;
                }}
              />
            </SettingRow>
            <SettingRow label="Rollout">
              <SegmentedControl
                label="Rollout"
                bind:value={settings.strategy}
                options={[
                  { value: 'rolling', label: 'Rolling' },
                  { value: 'replace', label: 'Replace' }
                ]}
              />
            </SettingRow>
          </SettingsList>
          {@render saveBar(
            settings.strategy === 'rolling'
              ? 'New pods start before old ones stop.'
              : 'Old pods stop first, so the app is down for a moment.'
          )}
        </Card>
      {:else}
        <Card title="Danger zone" tone="danger">
          <SettingsList label="Danger zone">
            <SettingRow label="Stop this app" hint="Domains answer with an error until it starts">
              {#if status === 'stopped'}
                <Button icon={Play} onclick={start}>Start app</Button>
              {:else}
                <Button icon={Square} disabled={!!busy} onclick={stop}>Stop app</Button>
              {/if}
            </SettingRow>
            <SettingRow label="Delete this app" hint="Removes its domains, variables and volume">
              <Button variant="danger" onclick={() => show('delete')}>Delete app</Button>
            </SettingRow>
          </SettingsList>
        </Card>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet section()}
  {#if tab === 'overview'}{@render overview()}
  {:else if tab === 'variables'}{@render variablesTab()}
  {:else if tab === 'activity'}{@render activityTab()}
  {:else if tab === 'observe'}{@render observeTab()}
  {:else if tab === 'files'}{@render filesTab()}
  {:else if tab === 'network'}{@render networkTab()}
  {:else if tab === 'security'}{@render securityTab()}
  {:else}{@render settingsTab()}{/if}
{/snippet}

{#snippet dialogFooter(label: string, danger = false)}
  <Button variant="ghost" onclick={() => (dialog = null)}>Cancel</Button>
  <Button variant={danger ? 'danger' : 'primary'} type="submit" form="app-form">{label}</Button>
{/snippet}

<Shell>
  <div class="@container h-full" bind:clientWidth={width}>
    <PageLayout>
      {#snippet header()}
        <div
          class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 @max-[40rem]:grid-cols-1"
        >
          <Breadcrumbs
            crumbs={[
              { label: 'Home', href: '/screens/your-apps' },
              { label: project, href: '/screens/project' },
              { label: name }
            ]}
          />
          <div
            class={[
              'min-w-0 justify-self-end @max-[40rem]:order-1 @max-[40rem]:justify-self-start',
              !(tab === 'overview' && live) && '@max-[40rem]:hidden'
            ]}
          >
            {#if tab === 'overview' && live}
              {#if view === 'loading'}{@render waitingFacts()}{:else}{@render facts()}{/if}
            {/if}
          </div>
          <PageHeader title={name} icon={picture ? leading : undefined} badge={identity} />
          <div class="flex min-w-0 flex-wrap items-center gap-2 @max-[40rem]:order-2">
            {@render actions()}
          </div>
        </div>
        {#if live}
          <Tabs
            class="max-w-full self-start"
            label="App sections"
            tabs={sections}
            value={tab}
            onchange={(next) => (tab = next)}
          />
        {/if}
      {/snippet}
      {#if view === 'loading'}
        {#if tab === 'overview'}
          {@render overview()}
        {:else}
          <div role="status" aria-label="Loading {name}">
            <Skeleton class="flex flex-col gap-(--gap-group)">{@render section()}</Skeleton>
          </div>
        {/if}
      {:else if view === 'error'}
        <EmptyState
          kind="error"
          title="Couldn't load this app"
          description="Check your connection, then try again. The app keeps running."
          onretry={retry}
        />
      {:else if !live}
        <EmptyState
          title="Nothing deployed yet"
          description="Deploy the main branch of hackclub/hackclub-site to see its pods and logs here."
        >
          {#snippet icon()}<Box />{/snippet}
          <Button
            variant="primary"
            icon={RefreshCw}
            loading={!!busy}
            onclick={() => redeploy({ title: 'First deploy' })}>Deploy now</Button
          >
        </EmptyState>
      {:else}{@render section()}{/if}
    </PageLayout>
  </div>
</Shell>

<FilePicker
  bind:element={pictureField}
  accept="image/*"
  aria-label="App picture"
  onchange={choosePicture}
/>

<Dialog
  bind:open={() => dialog === 'rename', (open) => (dialog = open ? 'rename' : null)}
  title="Rename app"
  size="sm"
>
  <form
    id="app-form"
    onsubmit={(event) => {
      event.preventDefault();
      rename();
    }}
  >
    <Field label="Name" error={problem} for="app-name">
      <Input
        id="app-name"
        bind:value={draft}
        oninput={() => (problem = null)}
        autocomplete="off"
        spellcheck={false}
      />
    </Field>
  </form>
  {#snippet footer()}{@render dialogFooter('Rename')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'move', (open) => (dialog = open ? 'move' : null)}
  title="Move to project"
  size="sm"
>
  <form
    id="app-form"
    onsubmit={(event) => {
      event.preventDefault();
      move();
    }}
  >
    <Radio
      label="Project"
      bind:value={draft}
      options={['hackclub-site', 'terra', 'flavortown'].map((value) => ({ value, label: value }))}
    />
  </form>
  {#snippet footer()}{@render dialogFooter('Move')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'source', (open) => (dialog = open ? 'source' : null)}
  title="Change branch"
  size="sm"
>
  <form
    id="app-form"
    onsubmit={(event) => {
      event.preventDefault();
      const before = branch;
      branch = draft;
      dialog = null;
      if (branch !== before) done(`Deploying from ${branch}`, () => (branch = before));
    }}
  >
    <Radio
      label="Branch"
      bind:value={draft}
      options={['main', 'staging', 'next-15'].map((value) => ({ value, label: value }))}
    />
  </form>
  {#snippet footer()}{@render dialogFooter('Change')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'range', (open) => (dialog = open ? 'range' : null)}
  title="Custom range"
  size="sm"
>
  <form
    id="app-form"
    class="flex flex-col gap-4"
    onsubmit={(event) => {
      event.preventDefault();
      applyRange();
    }}
  >
    <Field label="From" for="app-from">
      <Input id="app-from" type="datetime-local" bind:value={rangeFrom} />
    </Field>
    <Field label="To" for="app-to" error={problem}>
      <Input id="app-to" type="datetime-local" bind:value={rangeTo} />
    </Field>
  </form>
  {#snippet footer()}{@render dialogFooter('Show range')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'domain', (open) => (dialog = open ? 'domain' : null)}
  title="Add domain"
>
  <form
    id="app-form"
    class="flex flex-col gap-4"
    onsubmit={(event) => {
      event.preventDefault();
      addDomain();
    }}
  >
    <Field label="Domain" error={problem} for="app-domain">
      <Input
        id="app-domain"
        icon={Globe}
        placeholder="votes.hackclub.com"
        bind:value={draft}
        oninput={() => (problem = null)}
        autocomplete="off"
        spellcheck={false}
      />
    </Field>
    {#if validHost(draft.trim().toLowerCase())}
      <DnsRecord
        label="Add this record at your DNS provider"
        records={[
          { type: 'CNAME', name: draft.trim().toLowerCase(), value: 'ingress.k.hackclub.dev' }
        ]}
      />
    {/if}
  </form>
  {#snippet footer()}{@render dialogFooter('Add domain')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'rule', (open) => (dialog = open ? 'rule' : null)}
  title="Add access rule"
  size="sm"
>
  <form
    id="app-form"
    class="flex flex-col gap-4"
    onsubmit={(event) => {
      event.preventDefault();
      addRule();
    }}
  >
    <Field label="Address or country" error={problem} for="app-rule">
      <Input
        id="app-rule"
        placeholder="203.0.113.0/24"
        bind:value={draft}
        oninput={() => (problem = null)}
        autocomplete="off"
      />
    </Field>
    <SegmentedControl
      label="Action"
      grow
      bind:value={() => ruleAction, (next) => (ruleAction = next === 'allow' ? 'allow' : 'block')}
      options={[
        { value: 'block', label: 'Block' },
        { value: 'allow', label: 'Allow' }
      ]}
    />
  </form>
  {#snippet footer()}{@render dialogFooter('Add rule')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'folder', (open) => (dialog = open ? 'folder' : null)}
  title="New folder"
  size="sm"
>
  <form
    id="app-form"
    onsubmit={(event) => {
      event.preventDefault();
      newFolder();
    }}
  >
    <Field label="Name" error={problem} for="app-folder">
      <Input
        id="app-folder"
        bind:value={draft}
        oninput={() => (problem = null)}
        autocomplete="off"
      />
    </Field>
  </form>
  {#snippet footer()}{@render dialogFooter('Create')}{/snippet}
</Dialog>

<Dialog
  bind:open={() => dialog === 'file', (open) => (dialog = open ? 'file' : null)}
  title={openFile}
  size="lg"
>
  {#if contents[openFile]}
    <CodeBlock
      code={contents[openFile]}
      title="{folder === '/' ? '' : folder}/{openFile}"
      language={openFile.split('.').at(-1)}
      maxHeight="24rem"
    />
  {:else}
    <EmptyState size="sm" title="No preview for this file">
      {#snippet icon()}<File />{/snippet}
    </EmptyState>
  {/if}
</Dialog>

<Dialog
  bind:open={() => dialog === 'build', (open) => (dialog = open ? 'build' : null)}
  title="Build logs"
  description={target ? `${target.title} · ${target.sha}` : undefined}
  size="lg"
>
  <LogViewer
    lines={buildLines}
    label="Build logs"
    height="22rem"
    following={false}
    filename="build-{target?.sha}"
  />
</Dialog>

<ConfirmDialog
  bind:open={() => dialog === 'rollback', (open) => (dialog = open ? 'rollback' : null)}
  title="Roll back to {target?.sha}"
  description="{target?.title} goes live again. Variables stay as they are."
  confirmLabel="Roll back"
  danger={false}
  icon={RotateCcw}
  onconfirm={() => target && redeploy(target, 'Rolling back')}
/>

<ConfirmDialog
  bind:open={() => dialog === 'delete', (open) => (dialog = open ? 'delete' : null)}
  title="Delete {name}"
  description="This removes its domains, variables and volume. You cannot undo it."
  confirmLabel="Delete app"
  confirmText={name}
  onconfirm={() => location.assign('/screens/project')}
/>
