<script lang="ts">
  import {
    ActionRow,
    AmountSlider,
    Breadcrumbs,
    Button,
    CapacityList,
    Card,
    CheckList,
    CodeBlock,
    ConfirmDialog,
    Console,
    Dialog,
    DialogIntro,
    Disclosure,
    Dropdown,
    EmptyState,
    Field,
    FormActions,
    Grid,
    GridCell,
    IconButton,
    Input,
    List,
    ListRow,
    LogViewer,
    Menu,
    MenuItem,
    MenuSeparator,
    MetricPanel,
    PageHeader,
    PageLayout,
    Progress,
    Radio,
    RelativeTime,
    SearchField,
    SecretString,
    Section,
    SectionTitle,
    SegmentedControl,
    SelectTrigger,
    SettingRow,
    SettingsList,
    SettingsRail,
    Skeleton,
    StatGroup,
    StatusBadge,
    StatusDot,
    Stepper,
    Swap,
    Switch,
    Table,
    Tabs,
    TimeChart,
    ToneTile,
    Widget,
    statusMeta,
    toasts,
    type CheckItem,
    type DotStep,
    type LogAction,
    type LogLine,
    type MetricPanelMode,
    type TableColumn,
    type TableSort
  } from '@orchardlabs/ui';
  import {
    Activity,
    Archive,
    ChevronLeft,
    ChevronRight,
    CircleArrowUp,
    CircleCheck,
    Copy,
    Database,
    Ellipsis,
    EyeOff,
    Flag,
    FlaskConical,
    FolderInput,
    LayoutGrid,
    Pause,
    Pencil,
    Play,
    Plug,
    Plus,
    RefreshCw,
    Rocket,
    RotateCcw,
    Settings,
    ShieldCheck,
    Square,
    SquareTerminal,
    Trash2,
    Undo2,
    UserPlus,
    UserRound,
    X,
    ZoomOut
  } from 'lucide-svelte';
  import { onDestroy, onMount } from 'svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Tab = 'overview' | 'backups' | 'observe' | 'security' | 'settings';
  type Point = {
    id: string;
    kind: 'backup' | 'manual' | 'deploy';
    title: string;
    at: number;
    size?: string;
    running?: boolean;
  };
  type Operation = {
    id: string;
    title: string;
    step: number;
    at: number;
    status: 'running' | 'done' | 'canceled' | 'undone';
    copy: boolean;
    upgrade?: boolean;
  };
  type Test = { id: string; at: number; running?: boolean };
  type User = { name: string; access: string };
  type Shelled = { id: string; label: string; lines: string[] };
  type Metric =
    | 'connections'
    | 'tps'
    | 'cacheHit'
    | 'lag'
    | 'size'
    | 'disk'
    | 'cpu'
    | 'memory'
    | 'rx'
    | 'tx';
  type Panel = {
    id: Metric;
    title: string;
    series: string;
    format: (value: number) => string;
    limit?: number;
    modes?: MetricPanelMode[];
  };
  type Query = {
    id: string;
    query: string;
    calls: number;
    total: number;
    mean: number;
    max: number;
    rows: number;
    hit: number;
  };

  const seed = () => view === 'empty';
  const fresh = seed();
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const start = Date.now();
  const password = 'example-password-9f2c';

  let tab = $state<Tab>('overview');
  let name = $state(fresh ? 'postgres-staging' : 'postgres');
  let project = $state('flavortown');
  let status = $state<'ready' | 'restarting' | 'stopped' | 'deleted'>('ready');
  let major = $state(16);
  let instances = $state(fresh ? 1 : 2);
  let storage = $state(fresh ? 10 : 20);

  const usedGi = fresh ? 0.1 : 4.8;
  const running = $derived(status === 'ready');
  const badge = $derived(
    {
      ready: statusMeta('success', 'Ready'),
      restarting: statusMeta('progress', 'Restarting', true),
      stopped: statusMeta('neutral', 'Stopped'),
      deleted: statusMeta('neutral', 'Deleted')
    }[status]
  );
  const pods = $derived(
    Array.from({ length: instances }, (_, i) => ({
      name: `${name}-cluster-${i + 1}`,
      short: `cluster-${i + 1}`,
      role: i ? 'Standby' : 'Primary'
    }))
  );
  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: LayoutGrid },
    { id: 'backups' as const, label: 'Backups', icon: Archive },
    { id: 'observe' as const, label: 'Observe', icon: Activity },
    { id: 'security' as const, label: 'Security', icon: ShieldCheck },
    { id: 'settings' as const, label: 'Settings', icon: Settings }
  ];

  const timers = new Set<ReturnType<typeof setTimeout>>();
  function later(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }
  onDestroy(() => timers.forEach(clearTimeout));

  const done = (title: string, undo?: () => void, description?: string) =>
    toasts.add({
      title,
      description,
      color: 'success',
      action: undo ? { label: 'Undo', onClick: undo } : undefined
    });

  const two = (n: number) => String(n).padStart(2, '0');
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  function when(at: number) {
    const d = new Date(at);
    return `${months[d.getMonth()]} ${d.getDate()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
  function local(at: number) {
    const d = new Date(at);
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
  }

  function restart(title = `${name} restarted`) {
    status = 'restarting';
    later(3000, () => {
      status = 'ready';
      done(title);
    });
  }
  function setRunning(on: boolean) {
    status = on ? 'ready' : 'stopped';
    done(on ? `${name} started` : `${name} stopped`, () => (status = on ? 'stopped' : 'ready'));
  }

  const statements = {
    Primary: [
      'LOG:  checkpoint starting: time',
      'LOG:  duration: 112.402 ms  statement: SELECT "public"."User".* FROM "public"."User" WHERE "id" = $1',
      'LOG:  connection authorized: user=app database=app application_name=prisma',
      'LOG:  connection received: host=10.42.3.18 port=51244',
      'LOG:  archive command succeeded for 0000000100000004000000A7',
      'LOG:  checkpoint complete: wrote 312 buffers (1.9%); 0 WAL file(s) added, 0 removed, 1 recycled'
    ],
    Standby: [
      'LOG:  restartpoint starting: time',
      'LOG:  recovery restart point at 4/A7000098',
      'LOG:  connection received: host=10.42.1.7 port=40212',
      'LOG:  restartpoint complete: wrote 298 buffers (1.8%); 0 WAL file(s) added, 0 removed, 1 recycled'
    ],
    Fresh: [
      'LOG:  starting PostgreSQL 16.11 on x86_64-pc-linux-gnu, compiled by gcc, 64-bit',
      'LOG:  listening on IPv4 address "0.0.0.0", port 5432',
      'LOG:  listening on Unix socket "/controller/run/.s.PGSQL.5432"',
      'LOG:  database system was shut down',
      'LOG:  database system is ready to accept connections'
    ]
  };

  let pane = $state('logs');
  let expanded = $state(false);
  let pod = $state('cluster-1');
  let paused = $state(false);
  let ticks = $state(0);
  let shells = $state<Shelled[]>([]);
  let command = $state('');
  let opened = 0;

  const chosen = $derived(pods.find((p) => p.short === pod) ?? pods[0]);
  const lines = $derived.by((): LogLine[] => {
    if (fresh)
      return statements.Fresh.map((text, i) => ({
        id: i,
        text: `[${26 + i}] ${text}`,
        time: start - 90_000 + i * 40
      }));
    const source = statements[chosen.role as 'Primary' | 'Standby'];
    const count = 200;
    return Array.from({ length: count }, (_, i) => {
      const at = ticks + i;
      return {
        id: `${chosen.short}-${at}`,
        text: `[${101 + (at % 6)}] ${source[at % source.length]}`,
        time: start + (at - count) * 4000
      };
    });
  });

  const consoleActions = $derived<LogAction[]>([
    ...(pane === 'logs'
      ? [
          {
            id: 'instance',
            label: 'Instance',
            value: chosen.short,
            items: pods.map((p) => ({
              label: `${p.short} · ${p.role}`,
              icon: Database,
              checked: p.short === chosen.short,
              onclick: () => (pod = p.short)
            }))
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
      label: 'SQL shell',
      icon: SquareTerminal,
      named: true,
      disabled: !running,
      onclick: openShell
    }
  ]);

  function openShell() {
    opened += 1;
    const id = `sql-${opened}`;
    shells = [
      ...shells,
      {
        id,
        label: opened === 1 ? 'SQL' : `SQL ${opened}`,
        lines: [`psql (${major}.11)`, 'You are connected to database "app" as user "app".']
      }
    ];
    pane = id;
  }
  function closeShell(id: string) {
    shells = shells.filter((s) => s.id !== id);
    if (pane === id) pane = 'logs';
  }
  function answer(text: string) {
    const clean = text.replace(/;$/, '').trim().toLowerCase();
    if (clean === '\\dt')
      return fresh
        ? 'Did not find any relations.'
        : ' Schema |  Name   | Type  | Owner\n--------+---------+-------+-------\n public | Order   | table | app\n public | Project | table | app\n public | User    | table | app\n(3 rows)';
    if (clean === 'select version()')
      return ` PostgreSQL ${major}.11 on x86_64-pc-linux-gnu\n(1 row)`;
    if (clean === 'select 1') return ' ?column?\n----------\n        1\n(1 row)';
    if (clean === '\\conninfo')
      return `You are connected to database "app" as user "app" on host "${chosen.name}" at port "5432".`;
    return 'ERROR:  this example only answers \\dt, \\conninfo, select 1 and select version()';
  }
  function runSql(event: SubmitEvent, shell: Shelled) {
    event.preventDefault();
    const text = command.trim();
    if (!text) return;
    command = '';
    if (text === '\\q') return closeShell(shell.id);
    shell.lines = [...shell.lines, `app=# ${text}`, answer(text)];
  }

  const cycles: Record<Metric, (wave: number) => number> = {
    connections: (w) => Math.round(4 + w * 11),
    tps: (w) => 30 + w * 215,
    cacheHit: (w) => 97.2 + w * 2.6,
    lag: (w) => Math.round(w * 8) / 100,
    size: (w) => 4720 + w * 210,
    disk: (w) => 5320 + w * 260,
    cpu: (w) => 40 + w * 160,
    memory: (w) => 430 + w * 260,
    rx: (w) => 18 + w * 240,
    tx: (w) => 40 + w * 610
  };
  function wave(at: number) {
    const m = at / MINUTE;
    return 0.5 + 0.28 * Math.sin(m / 9) + 0.16 * Math.sin(m / 23 + 1) + 0.06 * Math.sin(m / 3.7);
  }
  const sample = (id: Metric, from: number, to: number, count: number) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const x = from + ((to - from) * i) / count;
      return { x, y: cycles[id](wave(x)) };
    });

  const gb = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${Math.round(mb)} MB`);
  const rate = (kb: number) =>
    kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB/s` : `${Math.round(kb)} KB/s`;
  const whole = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  const pulse = [
    { id: 'tps', label: 'Transactions', unit: '/s', format: (v: number) => v.toFixed(0) },
    { id: 'cacheHit', label: 'Cache hit', unit: '%', format: (v: number) => v.toFixed(1) },
    { id: 'connections', label: 'Connections', unit: '', format: (v: number) => v.toFixed(0) },
    { id: 'cpu', label: 'CPU', unit: 'm', format: (v: number) => v.toFixed(0) },
    { id: 'memory', label: 'Memory', unit: ' MB', format: (v: number) => v.toFixed(0) }
  ].map((row) => {
    const values = sample(row.id as Metric, start - HOUR, start, 60).map((p) => p.y);
    return { ...row, values, value: row.format(values[values.length - 1]) };
  });
  const connections = fresh ? 0 : cycles.connections(wave(start));
  const figure = (id: Metric) => pulse.find((row) => row.id === id)!;
  const hourly = sample('tps', start - HOUR, start, 60);

  let points = $state<Point[]>(
    fresh
      ? []
      : [
          {
            id: 'b1',
            kind: 'backup',
            title: 'Scheduled backup',
            at: start - 3 * HOUR,
            size: '1.5 GB'
          },
          { id: 'c1', kind: 'deploy', title: 'Before deploy of web', at: start - 26 * HOUR },
          {
            id: 'b2',
            kind: 'backup',
            title: 'Manual backup',
            at: start - 30 * HOUR,
            size: '1.4 GB'
          },
          {
            id: 'b3',
            kind: 'backup',
            title: 'Scheduled backup',
            at: start - 51 * HOUR,
            size: '1.4 GB'
          },
          {
            id: 'b4',
            kind: 'backup',
            title: 'Scheduled backup',
            at: start - 75 * HOUR,
            size: '1.3 GB'
          },
          { id: 'c2', kind: 'manual', title: 'Before the schema cleanup', at: start - 4 * DAY }
        ]
  );
  let tests = $state<Test[]>(fresh ? [] : [{ id: 't1', at: start - 2 * DAY }]);
  let operations = $state<Operation[]>([]);
  let cron = $state(fresh ? '' : '0 3 * * *');
  let preset = $state(fresh ? 'none' : 'custom');
  let cronDraft = $state('0 3 * * *');

  const kinds = {
    backup: { label: 'Backup', icon: Archive },
    manual: { label: 'Manual', icon: Flag },
    deploy: { label: 'Before a deploy', icon: Rocket }
  };
  const phases = ['creating the copy', 'recovering data', 'switching over'];
  const upgradePhases = ['rehearsing the upgrade', 'upgrading', 'taking a fresh backup'];
  const schedules = [
    { value: 'none', label: 'Off', cron: '', hint: 'Off, back up by hand' },
    { value: 'hourly', label: 'Every hour', cron: '0 * * * *', hint: 'Every hour' },
    { value: 'every6h', label: 'Every 6 hours', cron: '0 */6 * * *', hint: 'Every 6 hours' },
    {
      value: 'daily',
      label: 'Daily at 2am UTC',
      cron: '0 2 * * *',
      hint: 'Every day at 02:00 UTC'
    },
    {
      value: 'weekly',
      label: 'Weekly (Sun 2am UTC)',
      cron: '0 2 * * 0',
      hint: 'Every Sunday at 02:00 UTC'
    },
    { value: 'custom', label: 'Custom schedule', cron: '', hint: '' }
  ];
  const backups = $derived(points.filter((p) => p.kind === 'backup' && !p.running));
  const checkpoints = $derived(points.filter((p) => p.kind !== 'backup'));
  const backingUp = $derived(points.some((p) => p.running));
  const lastBackup = $derived(backups.length ? Math.max(...backups.map((b) => b.at)) : null);
  const earliest = $derived(backups.length ? Math.min(...backups.map((b) => b.at)) : null);
  const lastTest = $derived(tests.find((t) => !t.running));
  const protection = $derived(
    !backups.length
      ? backingUp
        ? statusMeta('progress', 'First backup running', true)
        : statusMeta('warning', 'Not protected')
      : cron
        ? statusMeta('success', 'Protected')
        : statusMeta('warning', 'No schedule')
  );

  function meaning(text: string) {
    const match = /^(\d{1,2}) (\d{1,2}) \* \* \*$/.exec(text.trim());
    if (match && Number(match[1]) < 60 && Number(match[2]) < 24)
      return `Every day at ${two(Number(match[2]))}:${two(Number(match[1]))} UTC`;
    return schedules.find((s) => s.cron && s.cron === text.trim())?.hint;
  }
  const cronOk = $derived(/^([\d*,/-]+\s+){4}[\d*,/-]+$/.test(cronDraft.trim()));
  const scheduleHint = $derived(
    preset === 'custom'
      ? cronOk
        ? (meaning(cronDraft) ?? 'Custom schedule, in UTC')
        : 'Use five fields: minute, hour, day, month, weekday'
      : schedules.find((s) => s.value === preset)?.hint
  );

  let confirmOff = $state(false);
  function pickSchedule(value: string) {
    if (value === 'custom') cronDraft = cron || '0 3 * * *';
    else if (value === 'none') confirmOff = true;
    else saveSchedule(schedules.find((s) => s.value === value)!.cron);
  }
  function saveSchedule(next: string) {
    const before = { cron, preset: schedules.find((s) => s.cron === cron)?.value ?? 'custom' };
    cron = next;
    done(next ? 'Backup schedule saved' : 'Scheduled backups are off', () => {
      cron = before.cron;
      cronDraft = before.cron || cronDraft;
      preset = before.preset;
    });
  }
  function resetSchedule() {
    preset = schedules.find((s) => s.cron === cron)?.value ?? 'custom';
  }

  function backUp() {
    const id = `b${Date.now()}`;
    points = [
      { id, kind: 'backup', title: 'Manual backup', at: Date.now(), running: true },
      ...points
    ];
    later(4000, () => {
      points = points.map((p) =>
        p.id === id ? { ...p, running: false, size: fresh ? '32 MB' : '1.5 GB' } : p
      );
      done('Backup finished');
    });
  }
  function hide(point: Point) {
    const before = points;
    points = points.filter((p) => p.id !== point.id);
    done('Checkpoint hidden', () => (points = before));
  }
  function test() {
    const id = `t${Date.now()}`;
    tests = [{ id, at: Date.now(), running: true }, ...tests];
    later(4000, () => {
      tests = tests.map((t) => (t.id === id ? { ...t, running: false } : t));
      done('Restore test passed', undefined, 'Recovered in 47s');
    });
  }

  let checkpointOpen = $state(false);
  let checkpointLabel = $state('');
  function checkpoint() {
    points = [
      {
        id: `c${Date.now()}`,
        kind: 'manual',
        title: checkpointLabel.trim() || 'Checkpoint',
        at: Date.now()
      },
      ...points
    ];
    checkpointOpen = false;
    done('Checkpoint taken');
  }

  let restoreOpen = $state(false);
  let restoreMode = $state('replace');
  let restoreKind = $state('latest');
  let restoreBackup = $state('');
  let restoreCheckpoint = $state('');
  let restoreTime = $state('');
  let copyName = $state('');

  function openRestore(mode: 'replace' | 'copy', point?: Point) {
    restoreMode = mode;
    restoreKind = !point ? 'latest' : point.kind === 'backup' ? 'backup' : 'checkpoint';
    restoreBackup = point?.kind === 'backup' ? point.id : (backups[0]?.id ?? '');
    restoreCheckpoint = point && point.kind !== 'backup' ? point.id : (checkpoints[0]?.id ?? '');
    restoreTime = local(Date.now());
    copyName = `${name}-copy`;
    restoreOpen = true;
  }
  const restoreAt = $derived(Date.parse(restoreTime));
  const timeOk = $derived(
    !!earliest && restoreAt >= earliest - MINUTE && restoreAt <= Date.now() + MINUTE
  );
  const copyTaken = $derived(copyName.trim() === name);
  const restorePoint = $derived.by(() => {
    if (restoreKind === 'latest') return restoreMode === 'copy' ? 'right now' : 'its latest point';
    if (restoreKind === 'time') return timeOk ? when(restoreAt) : 'that time';
    const id = restoreKind === 'backup' ? restoreBackup : restoreCheckpoint;
    const point = points.find((p) => p.id === id);
    if (!point) return 'that point';
    return restoreKind === 'backup' ? `the ${when(point.at)} backup` : when(point.at);
  });
  const restoreReady = $derived(
    (restoreKind !== 'time' || timeOk) &&
      (restoreMode !== 'copy' || (!!copyName.trim() && !copyTaken))
  );

  const phasesOf = (op: Operation) => (op.upgrade ? upgradePhases : phases);
  const stepsOf = (op: Operation): DotStep[] =>
    phasesOf(op).map((_, i) => (i < op.step ? 'done' : i === op.step ? 'active' : 'pending'));
  function advance(id: string, finished: () => void) {
    later(1800, () => {
      const op = operations.find((o) => o.id === id);
      if (op?.status !== 'running') return;
      if (op.step < phasesOf(op).length - 1) {
        op.step += 1;
        advance(id, finished);
      } else {
        op.status = 'done';
        op.at = Date.now();
        finished();
      }
    });
  }
  function begin(title: string, copy: boolean, finished: () => void, upgrade = false) {
    const id = `o${Date.now()}`;
    operations = [
      { id, title, step: 0, at: Date.now(), status: 'running', copy, upgrade },
      ...operations
    ];
    advance(id, finished);
    tab = 'backups';
  }
  function restore() {
    if (!restoreReady) return;
    const copy = restoreMode === 'copy';
    const target = copyName.trim();
    restoreOpen = false;
    if (!copy) {
      points = [
        { id: `c${Date.now()}`, kind: 'manual', title: 'Before a restore', at: Date.now() },
        ...points
      ];
    }
    begin(copy ? `Copy to ${target}` : `Restore to ${restorePoint}`, copy, () =>
      done(copy ? `${target} is ready` : 'Restore finished')
    );
    done(
      copy ? 'Copy started' : 'Restore started',
      undefined,
      copy ? undefined : `A checkpoint of ${name} was taken first.`
    );
  }
  function cancel(op: Operation) {
    op.status = 'canceled';
    op.at = Date.now();
    done(op.upgrade ? 'Upgrade canceled' : 'Restore canceled');
  }

  let undoing = $state<Operation | null>(null);
  let confirmUndo = $state(false);
  let upgradeOpen = $state(false);

  const spans = [
    { ms: 15 * MINUTE, label: 'Last 15 minutes', short: 'Last 15m' },
    { ms: HOUR, label: 'Last hour', short: 'Last 1h' },
    { ms: 6 * HOUR, label: 'Last 6 hours', short: 'Last 6h' },
    { ms: DAY, label: 'Last 24 hours', short: 'Last 24h' },
    { ms: 7 * DAY, label: 'Last 7 days', short: 'Last 7d' }
  ];
  let observing = $state<'metrics' | 'queries'>('metrics');
  let now = $state(start);
  let span = $state(HOUR);
  let end = $state<number | null>(null);
  let hover = $state<number | null>(null);
  let modes = $state<Partial<Record<Metric, MetricPanelMode>>>({});
  let groupsOpen = $state([true, true, true]);

  const to = $derived(end ?? now);
  const from = $derived(to - span);
  const rangeLabel = $derived.by(() => {
    if (end === null) {
      const found = spans.find((s) => s.ms === span)?.short;
      if (found) return found;
    }
    const a = new Date(from);
    const b = new Date(to);
    const time = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
    const day = (d: Date) => `${months[d.getMonth()]} ${d.getDate()}`;
    return a.toDateString() === b.toDateString()
      ? `${time(a)} to ${time(b)}`
      : `${day(a)} to ${day(b)}`;
  });
  function shift(direction: 1 | -1) {
    const next = to + direction * span;
    end = next >= now ? null : next;
  }
  function zoom(a: number, b: number) {
    span = Math.max(5 * MINUTE, b - a);
    end = Math.min(now, a + span);
  }
  function zoomOut() {
    span = Math.min(7 * DAY, span * 2);
  }

  onMount(() => {
    const logs = setInterval(() => {
      if (!paused && !fresh && running && tab === 'overview') ticks += 1;
    }, 4000);
    const clock = setInterval(() => {
      if (end === null && hover === null && tab === 'observe') now = Date.now();
    }, 15_000);
    return () => {
      clearInterval(logs);
      clearInterval(clock);
    };
  });

  const boards = $derived<{ title: string; panels: Panel[] }[]>([
    {
      title: 'Activity',
      panels: [
        {
          id: 'connections',
          title: 'Connections',
          series: 'Open',
          format: whole,
          limit: Number(params.max_connections) || 100
        },
        {
          id: 'tps',
          title: 'Transactions',
          series: 'Per second',
          format: (v) => `${Math.round(v)}/s`,
          modes: ['areas', 'lines']
        },
        {
          id: 'cacheHit',
          title: 'Cache hit',
          series: 'Hit ratio',
          format: (v) => `${whole(v)}%`
        }
      ]
    },
    {
      title: 'Replication & storage',
      panels: [
        ...(instances > 1
          ? [
              {
                id: 'lag' as const,
                title: 'Replication lag',
                series: 'Lag',
                format: (v: number) => `${Math.round(v * 1000)} ms`
              }
            ]
          : []),
        {
          id: 'size',
          title: 'Database size',
          series: 'Size',
          format: gb
        },
        {
          id: 'disk',
          title: 'Disk used',
          series: 'Used',
          format: gb,
          limit: storage * 1024
        }
      ]
    },
    {
      title: 'Resources',
      panels: [
        {
          id: 'cpu',
          title: 'CPU',
          series: 'Used',
          format: cores,
          limit: cpu * instances
        },
        {
          id: 'memory',
          title: 'Memory',
          series: 'Used',
          format: gb,
          limit: memory * instances
        },
        {
          id: 'rx',
          title: 'Network in',
          series: 'Received',
          format: rate,
          modes: ['areas', 'lines']
        },
        {
          id: 'tx',
          title: 'Network out',
          series: 'Sent',
          format: rate,
          modes: ['areas', 'lines']
        }
      ]
    }
  ]);
  function headline(panel: Panel, value: number) {
    const text = panel.format(value);
    if (!panel.limit) return { value: text };
    const ratio = value / panel.limit;
    return {
      value:
        panel.id === 'connections'
          ? `${text} of ${panel.limit}`
          : `${Math.round(ratio * 100)}% of ${panel.format(panel.limit).replace(/\.0+(?= |$)/, '')}`,
      tone:
        ratio >= 1 ? ('error' as const) : ratio >= 0.8 ? ('warning' as const) : ('neutral' as const)
    };
  }

  const queryRows: Query[] = [
    [
      'SELECT "public"."User".* FROM "public"."User" WHERE "id" = $1',
      1_840_000,
      4_232_000,
      2.3,
      112,
      1_840_000,
      99.8
    ],
    [
      'SELECT "id", "title", "status" FROM "public"."Project" WHERE "ownerId" = $1 ORDER BY "updatedAt" DESC LIMIT $2',
      412_000,
      3_501_000,
      8.5,
      640,
      8_240_000,
      98.9
    ],
    [
      'INSERT INTO "public"."Order" ("id", "userId", "itemId", "createdAt") VALUES ($1, $2, $3, $4)',
      96_400,
      1_156_000,
      12,
      890,
      96_400,
      99.1
    ],
    [
      'SELECT count(*) FROM "public"."Order" WHERE "createdAt" > $1 GROUP BY "itemId"',
      2_160,
      907_000,
      420,
      3_120,
      118_800,
      82.4
    ],
    [
      'UPDATE "public"."Project" SET "status" = $1, "updatedAt" = $2 WHERE "id" = $3',
      58_300,
      361_000,
      6.2,
      214,
      58_300,
      99.6
    ],
    ['DELETE FROM "public"."Session" WHERE "expiresAt" < $1', 1_440, 74_900, 52, 301, 22_100, 94.7]
  ].map(([query, calls, total, mean, max, rows, hit], i) => ({
    id: String(i),
    query: String(query),
    calls: Number(calls),
    total: Number(total),
    mean: Number(mean),
    max: Number(max),
    rows: Number(rows),
    hit: Number(hit)
  }));
  let queries = $state(fresh ? [] : queryRows);
  let querySearch = $state('');
  let querySort = $state<TableSort | null>({ id: 'total', dir: 'desc' });
  let reading = $state(false);
  let picked = $state<Query | null>(null);
  let confirmReset = $state(false);
  let width = $state(1000);
  const narrow = $derived(width < 700);
  const lenses = [
    { value: 'total', label: 'Most time' },
    { value: 'calls', label: 'Most frequent' },
    { value: 'mean', label: 'Slowest' }
  ];
  const shownQueries = $derived(
    queries.filter((q) => q.query.toLowerCase().includes(querySearch.trim().toLowerCase()))
  );
  const spent = $derived(queries.reduce((sum, q) => sum + q.total, 0));
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const ms = (n: number) =>
    n >= MINUTE
      ? `${(n / MINUTE).toFixed(1)} min`
      : n >= 1000
        ? `${(n / 1000).toFixed(2)} s`
        : `${n >= 10 ? Math.round(n) : n.toFixed(1)} ms`;
  const queryColumns = $derived<TableColumn<Query>[]>([
    { id: 'query', label: 'Query', width: 'minmax(8rem, 1fr)' },
    ...(narrow ? [] : [{ id: 'calls', label: 'Calls', numeric: true, sortable: true }]),
    { id: 'total', label: 'Total', numeric: true, sortable: true },
    { id: 'mean', label: 'Mean', numeric: true, sortable: true },
    ...(narrow
      ? []
      : [
          { id: 'max', label: 'Max', numeric: true, sortable: true },
          { id: 'rows', label: 'Rows', numeric: true, sortable: true },
          { id: 'hit', label: 'Cache hit', numeric: true, sortable: true }
        ])
  ]);

  let section = $state('general');
  const rail = [
    {
      label: 'Database',
      items: [
        ['general', 'General'],
        ['resources', 'Resources'],
        ['protection', 'Protection'],
        ['network', 'Public access']
      ]
    },
    {
      label: 'Postgres',
      items: [
        ['availability', 'High availability'],
        ['pooler', 'Connection pooler'],
        ['users', 'Users'],
        ['parameters', 'Parameters'],
        ['extensions', 'Extensions']
      ]
    },
    { label: 'Admin', items: [['danger', 'Danger zone']] }
  ].map((group) => ({
    label: group.label,
    items: group.items.map(([id, label]) => ({ id, label, href: `#${id}` }))
  }));
  function go(to: string) {
    section = to;
    tab = 'settings';
  }

  let cpu = $state(250);
  let memory = $state(512);
  let cpuDraft = $state<number | null>(250);
  let memoryDraft = $state<number | null>(512);
  const cores = (milli: number) =>
    milli >= 1000 ? `${Number((milli / 1000).toFixed(2))} cores` : `${Math.round(milli)}m`;
  const mb = (n: number) => (n >= 1024 ? `${Number((n / 1024).toFixed(2))} GB` : `${n} MB`);
  const vcpu = (milli: number) => `${Number((milli / 1000).toFixed(2))} CPU`;
  function readMemory(text: string) {
    const match = /^([\d.]+)\s*(g|m)?/i.exec(text.trim());
    if (!match) return null;
    return Math.round(Number(match[1]) * (match[2]?.toLowerCase() === 'g' ? 1024 : 1));
  }
  function readCpu(text: string) {
    const match = /^([\d.]+)\s*(m)?/i.exec(text.trim());
    if (!match) return null;
    return Math.round(Number(match[1]) * (match[2] ? 1 : 1000));
  }
  const resized = $derived((cpuDraft ?? 250) !== cpu || (memoryDraft ?? 512) !== memory);
  function saveResources() {
    cpu = cpuDraft ?? 250;
    memory = memoryDraft ?? 512;
    restart('Resources saved');
  }

  let storageDraft = $state(fresh ? 10 : 20);
  let confirmGrow = $state(false);
  let instancesDraft = $state(fresh ? 1 : 2);
  let confirmScale = $state(false);
  const standbys = (n: number) => `${n} ${n === 1 ? 'standby' : 'standbys'}`;
  function scale() {
    const before = instances;
    instances = instancesDraft;
    if (!pods.some((p) => p.short === pod)) pod = 'cluster-1';
    done(`Scaled to ${instances}`, () => {
      instances = before;
      instancesDraft = before;
    });
  }

  let protections = $state({ deletion: false, drops: true, tests: false });
  const guards = [
    {
      key: 'deletion' as const,
      label: 'Deletion protection',
      on: 'Delete is refused until you turn this off.',
      off: 'Anyone who can manage this database can delete it.'
    },
    {
      key: 'drops' as const,
      label: 'Checkpoint before drops',
      on: 'A restore point is taken before any DROP TABLE, DROP SCHEMA or DROP COLUMN runs.',
      off: 'Drops run without a restore point right before them.'
    },
    {
      key: 'tests' as const,
      label: 'Weekly restore tests',
      on: 'Every week the latest backup is restored into a throwaway copy and checked.',
      off: 'Backups are only checked when you run a test.'
    }
  ];

  let isPublic = $state(false);
  let confirmPrivate = $state(false);
  let replication = $state('async');
  const replicationOptions = $derived([
    {
      value: 'async',
      label: 'Async',
      description: 'A failover can lose the last moments of writes.'
    },
    {
      value: 'preferred',
      label: 'Preferred',
      description:
        instances > 1
          ? 'Each commit waits for a standby while one is healthy.'
          : 'Needs a second instance.',
      disabled: instances < 2
    },
    {
      value: 'required',
      label: 'Required',
      description:
        instances > 1
          ? 'No acknowledged write is ever lost, but writes stop if no standby is reachable.'
          : 'Needs a second instance.',
      disabled: instances < 2
    }
  ]);

  let pooling = $state(false);
  let pooler = $state({ mode: 'transaction', size: 20, clients: 200 });
  let poolerDraft = $state({ mode: 'transaction', size: 20, clients: 200 });
  const poolerChanged = $derived(JSON.stringify(pooler) !== JSON.stringify(poolerDraft));

  let users = $state<User[]>(fresh ? [] : [{ name: 'metabase', access: 'read' }]);
  let userOpen = $state(false);
  let userName = $state('');
  let userAccess = $state('read');
  let created = $state<{ name: string; password: string } | null>(null);
  let removing = $state<User | null>(null);
  let confirmRemove = $state(false);
  const userProblem = $derived(
    !userName
      ? null
      : !/^[a-z][a-z0-9_]{1,40}$/.test(userName)
        ? 'Lowercase letters, digits and underscores, starting with a letter'
        : userName === 'app' || users.some((u) => u.name === userName)
          ? 'A user with this name already exists'
          : null
  );
  function addUser() {
    if (!userName || userProblem) return;
    users = [...users, { name: userName, access: userAccess }];
    created = { name: userName, password: crypto.randomUUID().replaceAll('-', '').slice(0, 24) };
  }
  function openUser() {
    userName = '';
    userAccess = 'read';
    created = null;
    userOpen = true;
  }

  const paramGroups = [
    {
      title: 'Connections & memory',
      rows: [
        {
          key: 'max_connections',
          label: 'Max connections',
          kind: 'int',
          fallback: '100',
          restart: true
        },
        {
          key: 'shared_buffers',
          label: 'Shared buffers',
          kind: 'memory',
          fallback: '',
          restart: true
        },
        { key: 'work_mem', label: 'Work memory', kind: 'memory', fallback: '4MB' },
        {
          key: 'maintenance_work_mem',
          label: 'Maintenance work memory',
          kind: 'memory',
          fallback: '64MB'
        },
        {
          key: 'effective_cache_size',
          label: 'Effective cache size',
          kind: 'memory',
          fallback: '4GB'
        }
      ]
    },
    {
      title: 'Timeouts & logging',
      rows: [
        { key: 'statement_timeout', label: 'Statement timeout', kind: 'ms', fallback: '0' },
        {
          key: 'idle_in_transaction_session_timeout',
          label: 'Idle-in-transaction timeout',
          kind: 'ms',
          fallback: '0'
        },
        { key: 'log_min_duration_statement', label: 'Slow query log', kind: 'ms', fallback: '-1' }
      ]
    },
    {
      title: 'Durability',
      rows: [
        { key: 'synchronous_commit', label: 'Synchronous commit', kind: 'choice', fallback: 'on' }
      ]
    }
  ];
  const paramRows = paramGroups.flatMap((g) => g.rows);
  const initial: Record<string, string> = {
    max_connections: '100',
    shared_buffers: '128MB',
    work_mem: '4MB',
    maintenance_work_mem: '64MB',
    effective_cache_size: '4GB',
    statement_timeout: '0',
    idle_in_transaction_session_timeout: '0',
    log_min_duration_statement: '250',
    synchronous_commit: 'on'
  };
  let params = $state({ ...initial });
  let paramDraft = $state({ ...initial });
  const changed = $derived(paramRows.filter((p) => params[p.key] !== paramDraft[p.key]));
  function badParam(row: { key: string; kind: string }) {
    const value = String(paramDraft[row.key] ?? '').trim();
    if (!value) return false;
    if (row.key === 'max_connections') return !/^\d+$/.test(value) || +value < 10 || +value > 500;
    if (row.kind === 'ms') return !/^(-1|\d+)$/.test(value);
    if (row.kind === 'memory') return !/^\d+(kB|MB|GB)$/.test(value);
    return false;
  }
  function saveParams() {
    const needsRestart = changed.some((p) => p.restart);
    params = Object.fromEntries(
      paramRows.map((p) => [p.key, paramDraft[p.key].trim() || p.fallback])
    );
    paramDraft = { ...params };
    if (needsRestart) restart('Parameters saved');
    else done('Parameters saved');
  }

  let extensions = $state(
    [
      ['pg_stat_statements', 'Track execution statistics for SQL statements', true],
      ['pgcrypto', 'Cryptographic functions', !fresh],
      ['uuid-ossp', 'Generate UUIDs', false],
      ['hstore', 'Key/value pair storage', false],
      ['pg_trgm', 'Trigram matching / fuzzy search', false],
      ['vector', 'Vector data type and ivfflat and hnsw access methods', false],
      ['postgis', 'PostGIS geometry and geography spatial types and functions', false]
    ].map(([id, about, on]) => ({ name: String(id), about: String(about), on: !!on }))
  );
  let extensionSearch = $state('');
  let extensionPick = $state<string | null>(null);
  let confirmExtension = $state(false);
  const shownExtensions = $derived(
    extensions.filter((e) =>
      `${e.name} ${e.about}`.toLowerCase().includes(extensionSearch.trim().toLowerCase())
    )
  );
  const pickedExtension = $derived(extensions.find((e) => e.name === extensionPick));
  function toggleExtension(id: string) {
    const extension = extensions.find((e) => e.name === id)!;
    extension.on = !extension.on;
    const title = `${id} ${extension.on ? 'installed' : 'removed'}`;
    if (id === 'pg_stat_statements') restart(title);
    else done(title, () => (extension.on = !extension.on));
  }

  let renameOpen = $state(false);
  let nameDraft = $state('');
  const nameProblem = $derived(
    /^[a-z][a-z0-9-]{0,39}$/.test(nameDraft)
      ? null
      : 'Lowercase letters, digits and dashes, starting with a letter'
  );
  function openRename() {
    nameDraft = name;
    renameOpen = true;
  }
  function rename() {
    if (nameProblem) return;
    const before = name;
    name = nameDraft;
    renameOpen = false;
    if (before !== name) done(`Renamed to ${name}`, () => (name = before));
  }

  let moveOpen = $state(false);
  let moveTo = $state('');
  const projects = ['flavortown', 'terra', 'hackclub-site', 'mercury'];
  function openMove() {
    moveTo = projects.find((p) => p !== project)!;
    moveOpen = true;
  }
  function move() {
    const before = project;
    project = moveTo;
    moveOpen = false;
    done(`Moved ${name} to ${project}`, () => (project = before));
  }

  let confirmRestart = $state(false);
  let confirmStop = $state(false);
  let confirmDelete = $state(false);

  let connectOpen = $state(false);
  let network = $state('private');
  let format = $state('uri');
  let endpoint = $state('rw');
  function openConnect() {
    network = isPublic ? 'public' : 'private';
    connectOpen = true;
  }
  const host = $derived(
    network === 'public'
      ? `${name}.db.orchard.example:31432`
      : `${name}-cluster-${endpoint}.ysws-${project}.svc.cluster.local:5432`
  );
  function connection(secret: string) {
    if (format === 'jdbc') return `jdbc:postgresql://${host}/app?user=app&password=${secret}`;
    const uri = `postgresql://app:${secret}@${host}/app`;
    if (format === 'psql') return `psql "${uri}"`;
    if (format === 'env') return `DATABASE_URL="${uri}"`;
    return uri;
  }
  function makePublic() {
    isPublic = true;
    done('Public access is on', () => (isPublic = false));
  }

  const health = $derived<CheckItem[]>([
    ...pods.map((p) => ({
      id: p.name,
      label: p.role,
      detail: p.name,
      value: badge.label,
      meta: badge
    })),
    {
      id: 'disk',
      label: 'Disk',
      value: `${usedGi} of ${storage}.0 GB`,
      ratio: usedGi / storage,
      meta: statusMeta('success', 'Disk has room')
    },
    {
      id: 'connections',
      label: 'Connections',
      value: `${running ? connections : 0} of ${params.max_connections}`,
      ratio: running ? connections / Number(params.max_connections) : 0,
      meta: statusMeta('success', 'Connections have room')
    },
    lastBackup
      ? {
          id: 'backups',
          label: 'Backups',
          detail: `since ${when(earliest!).split(',')[0]}`,
          value: ago(lastBackup),
          meta: statusMeta('success', 'Backed up')
        }
      : {
          id: 'backups',
          label: 'Backups',
          value: 'None yet',
          meta: statusMeta('warning', 'No backups')
        }
  ]);
  const verdict = $derived(
    status !== 'ready'
      ? badge
      : lastBackup
        ? statusMeta('success', 'Healthy')
        : statusMeta('warning', 'Unprotected')
  );
  function ago(at: number) {
    const minutes = Math.round((Date.now() - at) / MINUTE);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    return minutes < 1440
      ? `${Math.round(minutes / 60)}h ago`
      : `${Math.round(minutes / 1440)}d ago`;
  }
</script>

{#snippet dotted(parts: (string | undefined | null | false)[])}
  {#each parts.filter(Boolean) as part, i (i)}
    {#if i}<span class="text-faint" aria-hidden="true">·</span>{/if}
    <span>{part}</span>
  {/each}
{/snippet}

{#snippet more(point: Point)}
  <Menu placement="bottom-end">
    {#snippet trigger(props)}
      <Button {...props} size="sm" variant="ghost" icon={Ellipsis} label="More for {point.title}" />
    {/snippet}
    <MenuItem icon={Copy} onclick={() => openRestore('copy', point)}
      >Copy to a new database</MenuItem
    >
    {#if point.kind !== 'backup'}
      <MenuItem icon={EyeOff} onclick={() => hide(point)}>Hide</MenuItem>
    {/if}
  </Menu>
{/snippet}

{#snippet pausedNotice()}
  <StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
  <span>Paused</span>
  <Button size="sm" onclick={() => (paused = false)}>Resume</Button>
{/snippet}

{#snippet figures(state: 'ready' | 'loading')}
  <Grid>
    <GridCell span={8} sm={6} fill>
      <Widget title="Activity">
        {#snippet meta()}
          {#if !fresh}
            <Button size="sm" variant="ghost" onclick={() => (tab = 'observe')}>Observe</Button>
          {/if}
        {/snippet}
        {#if fresh}
          <EmptyState
            size="sm"
            title="Nothing has connected yet"
            description="Use the connection string in an app, and its queries show up here."
          >
            {#snippet icon()}<Plug />{/snippet}
            <Button variant="primary" onclick={openConnect}>Get connection string</Button>
          </EmptyState>
        {:else}
          <StatGroup
            label="Transactions"
            value={running ? figure('tps').value : 0}
            unit="/s"
            size="hero"
            layout="columns"
            status={state}
            chartHeight={236}
            items={[figure('cpu'), figure('memory')].map((row) => ({
              label: row.label,
              value: running ? row.value : 0,
              unit: row.unit.trim(),
              trend: row.values
            }))}
          >
            {#snippet chart()}
              <TimeChart
                label="Transactions over the last hour"
                series={[{ id: 'tps', label: 'Per second', tone: 'neutral', points: hourly }]}
                from={start - HOUR}
                to={start}
                height={236}
                format={(value) => `${Math.round(value)}/s`}
              />
            {/snippet}
          </StatGroup>
        {/if}
      </Widget>
    </GridCell>
    <GridCell span={4} sm={6} fill>
      <Widget title="Usage">
        <StatGroup
          label="Disk"
          value="{Math.round((usedGi / storage) * 100)}%"
          unit="of {storage} GB"
          status={state}
          chartHeight={4}
          warnAt={0.8}
          errorAt={0.92}
          items={[
            {
              label: 'Connections',
              value: running ? connections : 0,
              unit: `of ${params.max_connections}`,
              meter: running ? connections / Number(params.max_connections) : 0
            },
            {
              label: 'Cache hit',
              value: fresh ? null : `${running ? figure('cacheHit').value : 0}%`,
              trend: figure('cacheHit').values
            }
          ]}
        >
          {#snippet chart()}
            <Progress value={usedGi} max={storage} size="sm" label="Disk used" labelHidden />
          {/snippet}
        </StatGroup>
      </Widget>
      {#if state === 'loading'}
        <Skeleton>{@render checks()}</Skeleton>
      {:else}
        {@render checks()}
      {/if}
    </GridCell>
  </Grid>
{/snippet}

{#snippet checks()}
  <Widget title="Health">
    {#snippet meta()}
      <span class="inline-flex items-center gap-2 text-callout text-muted">
        <StatusDot meta={verdict} label={verdict.label} />
        {verdict.label}
      </span>
    {/snippet}
    <CheckList
      label="Health checks"
      items={health.filter((item) => item.id !== 'disk' && item.id !== 'connections')}
    />
  </Widget>
{/snippet}

{#snippet overview()}
  <div class="flex flex-col gap-(--gap-card)">
    {@render figures('ready')}
    <div class="h-96 min-w-0">
      <Console
        tabs={[
          { id: 'logs', label: 'Logs' },
          { id: 'killed', label: 'Killed' },
          ...shells.map((s) => ({
            id: s.id,
            label: s.label,
            icon: SquareTerminal,
            closable: true
          }))
        ]}
        bind:value={pane}
        bind:expanded
        onclose={closeShell}
        actions={consoleActions}
        notice={pane === 'logs' && paused ? pausedNotice : undefined}
      >
        {#if pane === 'logs'}
          <LogViewer
            {lines}
            label="{chosen.short} logs"
            framed={false}
            height="100%"
            precise
            wrap
            filename={chosen.name}
          />
        {:else if pane === 'killed'}
          <div class="flex flex-1 items-center justify-center">
            <EmptyState size="sm" title="Nothing was killed in the last 24 hours">
              {#snippet icon()}<CircleCheck />{/snippet}
            </EmptyState>
          </div>
        {:else}
          {#each shells.filter((s) => s.id === pane) as shell (shell.id)}
            <div class="flex min-h-0 flex-1 flex-col gap-3">
              <div
                class="min-h-0 flex-1 overflow-auto font-mono text-caption whitespace-pre-wrap"
                role="log"
                aria-label="{shell.label} output"
              >
                {#each shell.lines as line, i (i)}<div>{line}</div>{/each}
              </div>
              <form class="flex items-center gap-2" onsubmit={(event) => runSql(event, shell)}>
                <div class="min-w-0 flex-1">
                  <Input
                    label="SQL command"
                    mono
                    placeholder="select version();"
                    autocomplete="off"
                    spellcheck={false}
                    bind:value={command}
                  />
                </div>
                <Button type="submit" disabled={!command.trim()}>Run</Button>
              </form>
            </div>
          {/each}
        {/if}
      </Console>
    </div>
  </div>
{/snippet}

{#snippet backupsTab()}
  <div class="flex flex-col gap-6">
    <p class="text-callout text-muted">
      Backups are on this server. If you lose the server, you lose the backups.
      <a class="text-link" href="/screens/org-settings">Add S3 storage</a>
    </p>
    <Widget>
      <SettingsList label="Protection">
        <div
          class="flex flex-col items-start justify-between gap-4 @2xl:flex-row @2xl:items-center"
        >
          <div class="flex min-w-0 flex-col gap-1">
            <p
              class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-body text-muted tabular-nums"
            >
              <span class="mr-1 inline-flex w-4 justify-center">
                <StatusDot meta={protection} label={protection.label} />
              </span>
              <span class="font-medium text-fg">{protection.label}</span>
              {#if lastBackup}
                <span class="text-faint" aria-hidden="true">·</span>
                <span>recoverable back to {when(earliest!)}</span>
                <span class="text-faint" aria-hidden="true">·</span>
                <span>last backup <RelativeTime date={lastBackup} /></span>
              {:else if !backingUp}
                <span class="text-faint" aria-hidden="true">·</span>
                <span>there is no backup to restore from yet</span>
              {/if}
            </p>
            {#if lastTest}
              <p class="flex items-center gap-1.5 pl-6 text-caption text-muted tabular-nums">
                <FlaskConical size={13} aria-hidden="true" />
                <span>Restore tested <RelativeTime date={lastTest.at} />, took 47s</span>
              </p>
            {/if}
          </div>
          {#if !fresh || backups.length}
            <div class="flex shrink-0 items-center gap-2">
              <Menu placement="bottom-end">
                {#snippet trigger(props)}
                  <Button {...props} size="sm" icon={Plus}>Save a point</Button>
                {/snippet}
                <MenuItem
                  icon={Flag}
                  description="Instant. Names this moment"
                  onclick={() => {
                    checkpointLabel = '';
                    checkpointOpen = true;
                  }}>Checkpoint</MenuItem
                >
                <MenuItem
                  icon={Archive}
                  description="A full copy. Takes a few minutes"
                  disabled={backingUp}
                  onclick={backUp}>Backup</MenuItem
                >
              </Menu>
              <Button
                size="sm"
                variant="primary"
                icon={RotateCcw}
                onclick={() => openRestore('replace')}>Restore</Button
              >
            </div>
          {/if}
        </div>
        <SettingRow
          label="Schedule"
          hint={scheduleHint}
          for={preset === 'custom' ? 'backup-cron' : 'backup-schedule'}
        >
          <div class="flex flex-col items-end gap-2 @2xl:flex-row @2xl:items-center">
            {#if preset === 'custom'}
              <form
                class="flex w-40 items-center gap-2 @2xl:w-48"
                onsubmit={(event) => {
                  event.preventDefault();
                  if (cronOk) saveSchedule(cronDraft.trim());
                }}
              >
                <div class="min-w-0 flex-1">
                  <Input
                    id="backup-cron"
                    label="Cron schedule"
                    mono
                    autocomplete="off"
                    spellcheck={false}
                    bind:value={cronDraft}
                  />
                </div>
                {#if cronDraft.trim() !== cron}
                  <Button type="submit" variant="primary" disabled={!cronOk}>Apply</Button>
                {/if}
              </form>
            {/if}
            <div class="w-40 @2xl:w-48">
              <Dropdown
                id="backup-schedule"
                ariaLabel="Backup schedule"
                options={schedules.map(({ value, label }) => ({ value, label }))}
                bind:value={preset}
                placement="bottom-end"
                onchange={pickSchedule}
              />
            </div>
          </div>
        </SettingRow>
      </SettingsList>
    </Widget>

    {#if operations.length}
      <Section title="Operations">
        <List label="Operations">
          {#each operations as op (op.id)}
            {@const meta =
              op.status === 'running'
                ? statusMeta('progress', 'Running', true)
                : op.status === 'done'
                  ? statusMeta('success', 'Done')
                  : statusMeta('neutral', op.status === 'undone' ? 'Undone' : 'Canceled')}
            <ListRow
              title={op.title}
              presence
              pinned={op.status === 'running' || op.status === 'done'}
            >
              {#snippet leading()}
                <StatusDot
                  {meta}
                  label={meta.label}
                  steps={op.status === 'running' ? stepsOf(op) : undefined}
                />
              {/snippet}
              {#snippet subtitle()}
                {#if op.status === 'running'}
                  Step {op.step + 1} of {phasesOf(op).length}, {phasesOf(op)[op.step]}
                {:else}
                  {meta.label}
                  <RelativeTime date={op.at} />
                  {#if op.status === 'done' && !op.copy && !op.upgrade}
                    · previous copy kept until {when(op.at + DAY)}
                  {/if}
                {/if}
              {/snippet}
              {#snippet actions()}
                {#if op.status === 'running'}
                  <Button size="sm" variant="ghost" icon={X} onclick={() => cancel(op)}
                    >Cancel</Button
                  >
                {:else if op.status === 'done' && !op.copy && !op.upgrade}
                  <Button
                    size="sm"
                    icon={Undo2}
                    onclick={() => {
                      undoing = op;
                      confirmUndo = true;
                    }}>Undo</Button
                  >
                {/if}
              {/snippet}
            </ListRow>
          {/each}
        </List>
      </Section>
    {/if}

    <Section
      title="Restore points"
      detail={backups.length ? `${backups.length} of 10 backups kept` : undefined}
    >
      {#if points.length}
        <List label="Restore points">
          {#each points as point (point.id)}
            {@const kind = kinds[point.kind]}
            {@const meta = point.running
              ? statusMeta('progress', 'Running', true)
              : statusMeta('success', point.kind === 'backup' ? 'Completed' : 'Restorable')}
            <ListRow title={point.title} presence>
              {#snippet leading()}<StatusDot {meta} label={meta.label} />{/snippet}
              {#snippet subtitle()}
                <span class="inline-flex flex-wrap items-center gap-x-1.5">
                  <kind.icon size={12} aria-hidden="true" />
                  {@render dotted([
                    !narrow && kind.label,
                    point.running ? 'Running' : when(point.at),
                    point.size
                  ])}
                </span>
              {/snippet}
              {#snippet trailing()}<RelativeTime date={point.at} />{/snippet}
              {#snippet actions()}
                {#if !point.running}
                  <Button size="sm" icon={RotateCcw} onclick={() => openRestore('replace', point)}>
                    Restore
                  </Button>
                  {@render more(point)}
                {/if}
              {/snippet}
            </ListRow>
          {/each}
        </List>
      {:else}
        <Widget>
          <EmptyState
            title="No backups yet"
            description="Back up now, or pick a schedule above to start automatically."
          >
            {#snippet icon()}<Archive />{/snippet}
            <Button variant="primary" onclick={backUp}>Back up now</Button>
          </EmptyState>
        </Widget>
      {/if}
    </Section>

    {#if backups.length}
      <Section title="Restore tests">
        {#snippet actions()}
          <Button
            size="sm"
            icon={FlaskConical}
            disabled={tests.some((t) => t.running)}
            onclick={test}>Test this backup</Button
          >
        {/snippet}
        {#if tests.length}
          <List label="Restore tests">
            {#each tests as t (t.id)}
              {@const meta = t.running
                ? statusMeta('progress', 'Running', true)
                : statusMeta('success', 'Passed')}
              <ListRow title={when(t.at)} presence>
                {#snippet leading()}<StatusDot {meta} label={meta.label} />{/snippet}
                {#snippet subtitle()}
                  <span class="inline-flex flex-wrap items-center gap-x-1.5">
                    {@render dotted(
                      t.running
                        ? ['Restoring into a throwaway copy']
                        : ['Passed', '14 tables checked', 'recovered in 47s']
                    )}
                  </span>
                {/snippet}
                {#snippet trailing()}<RelativeTime date={t.at} />{/snippet}
              </ListRow>
            {/each}
          </List>
        {:else}
          <Widget>
            <EmptyState
              title="Never tested"
              description="A test restores the latest backup into a throwaway copy, checks every table and deletes it."
            >
              {#snippet icon()}<FlaskConical />{/snippet}
            </EmptyState>
          </Widget>
        {/if}
      </Section>
    {/if}
  </div>
{/snippet}

{#snippet noQueries()}
  {#if queries.length}
    <EmptyState
      size="sm"
      kind="filtered"
      title="No queries match “{querySearch.trim()}”"
      clearLabel="Clear search"
      onclear={() => {
        querySearch = '';
        document.getElementById('query-search')?.focus();
      }}
    />
  {:else}
    <EmptyState size="sm" title="No queries since the reset">
      {#snippet icon()}<Activity />{/snippet}
    </EmptyState>
  {/if}
{/snippet}

{#snippet observe()}
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Tabs
        variant="accent"
        icons={false}
        label="Observe"
        tabs={[
          { id: 'metrics', label: 'Metrics' },
          { id: 'queries', label: 'Queries' }
        ]}
        bind:value={observing}
      />
      {#if fresh}
        <span></span>
      {:else if observing === 'metrics'}
        <div
          class="flex h-8 items-center gap-0.5 rounded-control bg-active p-0.5"
          role="group"
          aria-label="Time range"
        >
          <IconButton
            size="sm"
            variant="ghost"
            icon={ChevronLeft}
            label="Earlier"
            onclick={() => shift(-1)}
          />
          <Menu label="Time range" placement="bottom-end">
            {#snippet trigger(attrs, open)}
              <span class="inline-flex w-34">
                <SelectTrigger
                  {...attrs}
                  {open}
                  size="sm"
                  block
                  label="Range, {rangeLabel}"
                  value={rangeLabel}
                />
              </span>
            {/snippet}
            {#each spans as option (option.ms)}
              <MenuItem
                checked={end === null && span === option.ms}
                onclick={() => {
                  span = option.ms;
                  end = null;
                  now = Date.now();
                }}>{option.label}</MenuItem
              >
            {/each}
          </Menu>
          <IconButton
            size="sm"
            variant="ghost"
            icon={ChevronRight}
            label="Later"
            disabled={end === null}
            onclick={() => shift(1)}
          />
          <IconButton
            size="sm"
            variant="ghost"
            icon={ZoomOut}
            label="Zoom out"
            disabled={span >= 7 * DAY}
            onclick={zoomOut}
          />
          <IconButton
            size="sm"
            variant="ghost"
            icon={end === null ? Pause : Play}
            label={end === null ? 'Pause' : 'Follow live'}
            onclick={() => {
              if (end === null) end = now;
              else {
                end = null;
                now = Date.now();
              }
            }}
          />
        </div>
      {:else}
        <div class="flex items-center gap-2">
          <SearchField
            size="sm"
            id="query-search"
            placeholder="Filter queries"
            bind:value={querySearch}
          />
          <Button
            size="sm"
            variant="ghost"
            disabled={!queries.length}
            onclick={() => (confirmReset = true)}
          >
            Reset
          </Button>
        </div>
      {/if}
    </div>
    {#if fresh}
      <Widget>
        <EmptyState
          title="Nothing measured yet"
          description="Charts and query timings start once something connects."
        >
          {#snippet icon()}<Activity />{/snippet}
          <Button variant="primary" onclick={openConnect}>Get connection string</Button>
        </EmptyState>
      </Widget>
    {:else}
      <Swap key={observing}>
        {#if observing === 'metrics'}
          <div class="flex flex-col gap-6">
            {#each boards as board, i (board.title)}
              <Disclosure title={board.title} size="lg" bind:open={groupsOpen[i]}>
                <Grid>
                  {#each board.panels as panel (panel.id)}
                    {@const data = sample(panel.id, from, to, 120)}
                    <GridCell span={board.panels.length === 3 ? 4 : 6} md={6} sm={6}>
                      <MetricPanel
                        title={panel.title}
                        series={[
                          { id: panel.id, label: panel.series, points: data, tone: 'neutral' }
                        ]}
                        {from}
                        {to}
                        format={panel.format}
                        headline={headline(panel, data[data.length - 1].y)}
                        modes={panel.modes ?? ['lines', 'areas']}
                        bind:mode={
                          () => modes[panel.id] ?? panel.modes?.[0] ?? 'lines',
                          (mode) => (modes[panel.id] = mode)
                        }
                        bind:hover
                        table={false}
                        onzoom={zoom}
                      />
                    </GridCell>
                  {/each}
                </Grid>
              </Disclosure>
            {/each}
          </div>
        {:else}
          <div class="flex flex-col gap-3">
            <div class="flex">
              <SegmentedControl
                label="Rank queries by"
                size="sm"
                options={lenses}
                value={querySort?.dir === 'desc' ? querySort.id : ''}
                onchange={(id) => (querySort = { id, dir: 'desc' })}
              />
            </div>
            <Table
              label="Queries"
              columnMin="0"
              columns={queryColumns}
              rows={shownQueries}
              rowKey={(q) => q.id}
              rowLabel={(q) => `Show the full query: ${q.query.slice(0, 60)}`}
              onRowClick={(q) => {
                picked = q;
                reading = true;
              }}
              bind:sort={querySort}
              empty={noQueries}
            >
              {#snippet cell(q, col)}
                {#if col.id === 'query'}
                  <span class="block truncate font-mono text-caption">{q.query}</span>
                {:else if col.id === 'total'}
                  {ms(q.total)}
                  {#if !narrow}
                    <span class="ml-1.5 text-caption text-muted">
                      {Math.round((q.total / spent) * 100)}%
                    </span>
                  {/if}
                {:else if col.id === 'hit'}
                  {q.hit}%
                {:else if col.id === 'mean' || col.id === 'max'}
                  {ms(q[col.id])}
                {:else}
                  {compact.format(q[col.id as 'calls' | 'rows'])}
                {/if}
              {/snippet}
            </Table>
          </div>
        {/if}
      </Swap>
    {/if}
  </div>
{/snippet}

{#snippet security()}
  <Card title="Version and security">
    <SettingsList>
      <ActionRow
        label="Postgres {major}.11"
        hint="Supported until Nov {major === 16 ? 2028 : 2030}"
      >
        {#if major === 16}
          <Button
            size="sm"
            icon={CircleArrowUp}
            disabled={operations.some((o) => o.status === 'running')}
            onclick={() => (upgradeOpen = true)}>Upgrade to Postgres 18</Button
          >
        {:else}
          <StatusBadge meta={statusMeta('success', 'Newest version')} />
        {/if}
      </ActionRow>
      <ActionRow
        label="Automatic minor updates"
        hint="Off for this organization. Nothing changes until someone updates it here, or an org admin turns them on."
      >
        <Button size="sm" variant="ghost" href="/screens/org-settings">Organization settings</Button
        >
      </ActionRow>
      <ActionRow label="No known vulnerabilities" hint="Checked against postgresql.org 2h ago">
        <ShieldCheck class="text-success" size={16} aria-hidden="true" />
      </ActionRow>
    </SettingsList>
  </Card>
{/snippet}

{#snippet settingsTab()}
  <Grid align="start">
    <GridCell span={3} md={12} sm={6}>
      <SettingsRail
        groups={rail}
        activeId={section}
        label="Database settings"
        onselect={(id) => {
          section = id;
        }}
      />
    </GridCell>
    <GridCell span={7} md={12} sm={6}>
      {#if section === 'general'}
        <Card title="General">
          <SettingsList>
            <ActionRow label="Name" hint={name}>
              <Button size="sm" icon={Pencil} onclick={openRename}>Rename</Button>
            </ActionRow>
            <ActionRow label="Engine" hint="Postgres {major}"><span></span></ActionRow>
            <ActionRow label="Database and user" hint="app · app"><span></span></ActionRow>
          </SettingsList>
        </Card>
      {:else if section === 'resources'}
        <Card title="CPU and memory">
          {#snippet actions()}
            <span class="text-callout text-muted tabular-nums">{cores(cpu)} · {mb(memory)}</span>
          {/snippet}
          <div class="flex flex-col gap-6">
            <AmountSlider
              label="Memory"
              bind:value={memoryDraft}
              fitMarks
              stops={[128, 256, 384, 512, 768, 1024, 2048, 4096, 8192, 16384, 32768, 65536, 105216]}
              marks={[128, 768, 4096, 16384, 105216]}
              format={mb}
              parse={readMemory}
              fallback={512}
              limit={105216}
              limitLabel="{mb(105216)} available"
            />
            <AmountSlider
              label="CPU"
              bind:value={cpuDraft}
              fitMarks
              stops={[100, 250, 500, 1000, 2000, 4000, 8000, 12000, 24000, 50750]}
              marks={[100, 500, 2000, 12000, 50750]}
              format={vcpu}
              parse={readCpu}
              fallback={250}
              limit={50750}
              limitLabel="{vcpu(50750)} available"
            />
            {#if resized}
              <FormActions hint="Saving restarts the database">
                <Button
                  variant="ghost"
                  onclick={() => {
                    cpuDraft = cpu;
                    memoryDraft = memory;
                  }}>Discard</Button
                >
                <Button variant="primary" disabled={!running} onclick={saveResources}>Save</Button>
              </FormActions>
            {/if}
          </div>
        </Card>
        <Card title="Storage">
          <SettingsList label="Storage">
            <CapacityList
              label="Volume use"
              items={[{ id: 'volume', label: 'Used', value: usedGi, max: storage }]}
              format={(n) => `${n} GiB`}
              warning={0.8}
              error={0.92}
            />
            <SettingRow
              label="Size"
              for="storage-size"
              hint={`Can't shrink later${instances > 1 ? ` · ${storageDraft * instances} GiB across ${instances} instances` : ''}`}
            >
              {#if storageDraft > storage}
                <Button size="sm" variant="primary" onclick={() => (confirmGrow = true)}>
                  Grow to {storageDraft} GiB
                </Button>
              {/if}
              <Stepper
                id="storage-size"
                label="Size per instance"
                size="sm"
                suffix="GiB"
                min={storage}
                max={200}
                bind:value={storageDraft}
              />
            </SettingRow>
          </SettingsList>
        </Card>
        <Card title="Instances">
          <SettingsList label="Instances">
            <SettingRow
              label={instancesDraft > 1
                ? `1 primary, ${standbys(instancesDraft - 1)}`
                : '1 primary'}
              for="instances"
              hint={instancesDraft > instances
                ? 'New standbys copy the primary before serving.'
                : instancesDraft === 1
                  ? 'Nothing takes over if it fails.'
                  : 'Standbys serve reads and take over if the primary fails.'}
            >
              {#if instancesDraft !== instances}
                <Button
                  size="sm"
                  variant={instancesDraft < instances ? 'danger' : 'primary'}
                  onclick={() => (instancesDraft < instances ? (confirmScale = true) : scale())}
                  >Scale to {instancesDraft}</Button
                >
              {/if}
              <Stepper
                id="instances"
                label="Instances"
                size="sm"
                min={1}
                max={5}
                bind:value={instancesDraft}
              />
            </SettingRow>
            <List label="Running instances" inset={false}>
              {#each pods as p (p.name)}
                <ListRow title={p.role} subtitle={p.name} flush>
                  {#snippet titleSuffix()}<StatusBadge meta={badge} />{/snippet}
                </ListRow>
              {/each}
            </List>
          </SettingsList>
        </Card>
      {:else if section === 'protection'}
        <Card title="Protection">
          <SettingsList>
            {#each guards as guard (guard.key)}
              <ActionRow label={guard.label} hint={protections[guard.key] ? guard.on : guard.off}>
                <Switch label={guard.label} bind:checked={protections[guard.key]} />
              </ActionRow>
            {/each}
          </SettingsList>
        </Card>
      {:else if section === 'network'}
        <Card title="Public access">
          <div class="flex flex-col gap-3">
            <SettingsList>
              <ActionRow
                label="Reachable from the internet"
                hint={isPublic
                  ? 'On port 31432. Anyone with the password can connect.'
                  : 'Off. Only apps in this project can connect.'}
              >
                <Switch
                  label="Public access"
                  bind:checked={
                    () => isPublic, (on) => (on ? makePublic() : (confirmPrivate = true))
                  }
                />
              </ActionRow>
            </SettingsList>
            {#if isPublic}
              <SecretString
                masked="postgresql://app:••••••••@{name}.db.orchard.example:31432/app"
                resolve={async () =>
                  `postgresql://app:${password}@${name}.db.orchard.example:31432/app`}
                label="Public connection string"
              />
            {/if}
          </div>
        </Card>
      {:else if section === 'availability'}
        <Card title="High availability">
          <div class="flex flex-col gap-3">
            <Radio
              label="When a write counts as saved"
              options={replicationOptions}
              value={replication}
              onchange={(next) => {
                const before = replication;
                replication = next;
                done('High availability saved', () => (replication = before));
              }}
            />
            {#if instances < 2}
              <div>
                <Button size="sm" onclick={() => (section = 'resources')}>Add a standby</Button>
              </div>
            {/if}
          </div>
        </Card>
      {:else if section === 'pooler'}
        <Card title="Connection pooler">
          <div class="flex flex-col gap-4">
            <SettingsList>
              <ActionRow
                label="Pool connections"
                hint={pooling
                  ? 'Apps that connect through the pooler share a small set of server connections.'
                  : 'Apps connect to Postgres directly, one server connection each.'}
              >
                <Switch
                  label="Connection pooler"
                  bind:checked={pooling}
                  onchange={(on) =>
                    done(on ? 'Pooler turned on' : 'Pooler turned off', () => (pooling = !on))}
                />
              </ActionRow>
              {#if pooling}
                <SettingRow
                  label="Mode"
                  for="pooler-mode"
                  hint={poolerDraft.mode === 'transaction'
                    ? 'A server connection per transaction. Fits most apps.'
                    : 'A server connection per client. Needed for LISTEN and session settings.'}
                >
                  <div class="w-40 @2xl:w-60">
                    <Dropdown
                      id="pooler-mode"
                      ariaLabel="Pooler mode"
                      placement="bottom-end"
                      options={[
                        { value: 'transaction', label: 'Transaction' },
                        { value: 'session', label: 'Session' }
                      ]}
                      bind:value={poolerDraft.mode}
                    />
                  </div>
                </SettingRow>
                <SettingRow
                  label="Pool size"
                  for="pooler-size"
                  hint="Server connections per database and user"
                >
                  <Stepper
                    id="pooler-size"
                    label="Pool size"
                    size="sm"
                    min={1}
                    max={100}
                    bind:value={poolerDraft.size}
                  />
                </SettingRow>
                <SettingRow
                  label="Max client connections"
                  for="pooler-clients"
                  hint="Clients the pooler accepts before it refuses new ones"
                >
                  <Stepper
                    id="pooler-clients"
                    label="Max client connections"
                    size="sm"
                    min={50}
                    max={5000}
                    step={50}
                    bind:value={poolerDraft.clients}
                  />
                </SettingRow>
              {/if}
            </SettingsList>
            {#if pooling && poolerChanged}
              <FormActions hint="Clients reconnect once when the pooler restarts">
                <Button variant="ghost" onclick={() => (poolerDraft = { ...pooler })}
                  >Discard</Button
                >
                <Button
                  variant="primary"
                  onclick={() => {
                    pooler = { ...poolerDraft };
                    done('Pooler saved');
                  }}>Save</Button
                >
              </FormActions>
            {/if}
          </div>
        </Card>
      {:else if section === 'users'}
        <Card title="Users">
          {#snippet actions()}
            <Button size="sm" icon={UserPlus} onclick={openUser}>Add user</Button>
          {/snippet}
          <List inset={false} label="Database users">
            <ListRow flush pinned title="app" subtitle="Owner · used by apps in this project">
              {#snippet leading()}<ToneTile size={32}><UserRound size={16} /></ToneTile>{/snippet}
            </ListRow>
            {#each users as user (user.name)}
              <ListRow
                flush
                pinned
                presence
                title={user.name}
                subtitle={user.access === 'read' ? 'Read only' : 'Read and write'}
              >
                {#snippet leading()}<ToneTile size={32}><UserRound size={16} /></ToneTile>{/snippet}
                {#snippet actions()}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    label="Remove {user.name}"
                    onclick={() => {
                      removing = user;
                      confirmRemove = true;
                    }}
                  />
                {/snippet}
              </ListRow>
            {/each}
          </List>
        </Card>
      {:else if section === 'parameters'}
        <Card title="Postgres parameters">
          <div class="flex flex-col gap-6">
            {#each paramGroups as group (group.title)}
              <div class="flex flex-col gap-3">
                <SectionTitle title={group.title} level={3} />
                <SettingsList label={group.title}>
                  {#each group.rows as row (row.key)}
                    <SettingRow label={row.label} for="param-{row.key}">
                      {#snippet hint()}
                        <span class="flex flex-wrap items-center gap-x-1.5">
                          {@render dotted([
                            row.key,
                            row.fallback
                              ? `Default ${row.fallback}${row.kind === 'ms' ? ' (off)' : ''}`
                              : 'Automatic by default',
                            row.restart && 'Needs a restart'
                          ])}
                        </span>
                        {#if badParam(row)}
                          <span class="block text-error">
                            {row.key === 'max_connections'
                              ? 'Enter a number from 10 to 500'
                              : row.kind === 'ms'
                                ? 'Enter a whole number of milliseconds'
                                : 'Enter an amount like 64MB'}
                          </span>
                        {/if}
                      {/snippet}
                      <div class="w-28 @2xl:w-44">
                        {#if row.kind === 'choice'}
                          <Dropdown
                            id="param-{row.key}"
                            ariaLabel={row.label}
                            placement="bottom-end"
                            options={['on', 'off', 'local', 'remote_write', 'remote_apply'].map(
                              (value) => ({ value, label: value })
                            )}
                            bind:value={paramDraft[row.key]}
                          />
                        {:else}
                          <Input
                            id="param-{row.key}"
                            label={row.label}
                            mono
                            suffix={row.kind === 'ms' ? 'ms' : undefined}
                            error={badParam(row)}
                            bind:value={paramDraft[row.key]}
                          />
                        {/if}
                      </div>
                    </SettingRow>
                  {/each}
                </SettingsList>
              </div>
            {/each}
            {#if changed.length}
              <FormActions
                hint={changed.some((p) => p.restart) ? 'Saving restarts the database' : undefined}
              >
                <Button variant="ghost" onclick={() => (paramDraft = { ...params })}>Discard</Button
                >
                <Button
                  variant="primary"
                  disabled={!running || paramRows.some(badParam)}
                  onclick={saveParams}>Save</Button
                >
              </FormActions>
            {/if}
          </div>
        </Card>
      {:else if section === 'extensions'}
        <Card title="Extensions">
          {#snippet actions()}
            <SearchField
              size="sm"
              id="extension-search"
              placeholder="Search extensions"
              bind:value={extensionSearch}
            />
          {/snippet}
          {#if shownExtensions.length}
            <SettingsList label="Extensions">
              {#each shownExtensions as extension (extension.name)}
                <SettingRow label={extension.name} for="extension-{extension.name}">
                  {#snippet hint()}
                    <span class="flex flex-wrap items-center gap-x-1.5">
                      {@render dotted([extension.about, '1.10'])}
                    </span>
                    {#if extension.name === 'pg_stat_statements'}
                      <span class="block">Loads at startup, restarts the database</span>
                    {/if}
                  {/snippet}
                  <Switch
                    id="extension-{extension.name}"
                    label={extension.name}
                    disabled={!running}
                    bind:checked={
                      () => extension.on,
                      (on) => {
                        if (on && extension.name !== 'pg_stat_statements')
                          return toggleExtension(extension.name);
                        extensionPick = extension.name;
                        confirmExtension = true;
                      }
                    }
                  />
                </SettingRow>
              {/each}
            </SettingsList>
          {:else}
            <EmptyState
              size="sm"
              kind="filtered"
              title="No extensions match “{extensionSearch.trim()}”"
              clearLabel="Clear search"
              onclear={() => {
                extensionSearch = '';
                document.getElementById('extension-search')?.focus();
              }}
            />
          {/if}
        </Card>
      {:else}
        <Card title="Danger zone" tone="danger">
          <SettingsList>
            {#if status === 'stopped'}
              <ActionRow label="Start this database" hint="Apps reconnect once it is ready.">
                <Button size="sm" icon={Play} onclick={() => setRunning(true)}>Start</Button>
              </ActionRow>
            {:else}
              <ActionRow
                label="Stop this database"
                hint="Apps lose their connection until you start it again. Data stays on disk."
              >
                <Button
                  size="sm"
                  icon={Pause}
                  disabled={!running}
                  onclick={() => (confirmStop = true)}
                >
                  Stop
                </Button>
              </ActionRow>
            {/if}
            <ActionRow
              label="Move this database"
              hint="Move to another project or environment in this organization."
            >
              <Button size="sm" onclick={openMove}>Move database</Button>
            </ActionRow>
            <ActionRow
              label="Delete this database"
              hint={protections.deletion
                ? 'Deletion protection is on. Turn it off in Protection to delete.'
                : 'Kept for 30 days in Recently deleted on the project, then removed with its backups.'}
            >
              <Button
                size="sm"
                variant="danger"
                disabled={protections.deletion}
                onclick={() => (confirmDelete = true)}>Delete database</Button
              >
            </ActionRow>
          </SettingsList>
        </Card>
      {/if}
    </GridCell>
  </Grid>
{/snippet}

{#snippet tabContent()}
  {#if tab === 'overview'}
    {@render overview()}
  {:else if tab === 'backups'}
    {@render backupsTab()}
  {:else if tab === 'observe'}
    {@render observe()}
  {:else if tab === 'security'}
    {@render security()}
  {:else}
    {@render settingsTab()}
  {/if}
{/snippet}

{#snippet loading()}
  {#if tab === 'overview'}
    <div class="flex flex-col gap-(--gap-card)">
      {@render figures('loading')}
      <div class="h-96 min-w-0">
        <LogViewer lines={[]} label="{name} logs" toolbar={false} height="100%" loading />
      </div>
    </div>
  {:else}
    <Skeleton>{@render tabContent()}</Skeleton>
  {/if}
{/snippet}

{#snippet identity()}
  {#if view === 'loading'}
    <Skeleton><StatusBadge meta={badge} /></Skeleton>
    <Skeleton class="hidden @xl:block">
      <span class="text-callout">Postgres {major} · {instances} instances</span>
    </Skeleton>
  {:else if view !== 'error'}
    <StatusBadge meta={badge} />
    <span class="hidden min-w-0 truncate text-callout text-muted @xl:block">
      Postgres {major} · {instances}
      {instances === 1 ? 'instance' : 'instances'}
    </span>
  {/if}
{/snippet}

<Shell>
  <PageLayout class="[--section-r:var(--radius-card)]">
    {#snippet header()}
      <Breadcrumbs
        crumbs={[
          { label: 'Home', href: '/screens/your-apps' },
          { label: project, href: '/screens/project' },
          { label: name }
        ]}
      />
      <PageHeader title={name} badge={identity}>
        {#snippet meta()}
          {#if view !== 'error' && view !== 'loading'}
            <span class="text-callout @xl:hidden">
              Postgres {major} · {instances}
              {instances === 1 ? 'instance' : 'instances'}
            </span>
          {/if}
        {/snippet}
        {#snippet actions()}
          {#if view !== 'error' && status !== 'deleted'}
            {#if status === 'stopped'}
              <Button variant="primary" icon={Play} onclick={() => setRunning(true)}>Start</Button>
            {:else}
              <Button
                icon={RefreshCw}
                loading={status === 'restarting'}
                disabled={view === 'loading'}
                onclick={() => (confirmRestart = true)}>Restart</Button
              >
              <Button
                variant={fresh ? 'secondary' : 'primary'}
                icon={Plug}
                disabled={view === 'loading'}
                onclick={openConnect}
              >
                Connect
              </Button>
            {/if}
            <Menu placement="bottom-end">
              {#snippet trigger(props)}
                <Button
                  {...props}
                  variant="ghost"
                  icon={Ellipsis}
                  label="More actions"
                  disabled={view === 'loading'}
                />
              {/snippet}
              {#if status !== 'stopped'}
                <MenuItem icon={Square} disabled={!running} onclick={() => (confirmStop = true)}>
                  Stop
                </MenuItem>
              {/if}
              <MenuItem icon={Pencil} onclick={openRename}>Rename</MenuItem>
              <MenuItem icon={FolderInput} onclick={openMove}>Move to project</MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={Trash2}
                danger
                disabled={protections.deletion}
                onclick={() => (confirmDelete = true)}>Delete database</MenuItem
              >
            </Menu>
          {/if}
        {/snippet}
      </PageHeader>
      {#if view !== 'error' && status !== 'deleted'}
        <div class="flex min-w-0"><Tabs label="Database sections" {tabs} bind:value={tab} /></div>
      {/if}
    {/snippet}

    {#if view === 'error'}
      <EmptyState
        kind="error"
        title="Couldn't load this database"
        description="Orchard could not reach the cluster. Your data is not affected. Try again in a minute."
        onretry={retry}
      />
    {:else if status === 'deleted'}
      <Widget>
        <EmptyState
          title="This database was deleted"
          description="Orchard keeps it for 30 days. Bring it back to get the data and its backups."
        >
          {#snippet icon()}<Trash2 />{/snippet}
          <Button variant="primary" onclick={() => (status = 'ready')}>Bring it back</Button>
        </EmptyState>
      </Widget>
    {:else}
      <div class="@container min-w-0" bind:clientWidth={width} aria-busy={view === 'loading'}>
        {#if view === 'loading'}
          <div role="status" aria-label="Loading {name}">{@render loading()}</div>
        {:else}
          {@render tabContent()}
        {/if}
      </div>
    {/if}
  </PageLayout>

  <Dialog bind:open={connectOpen} title="Connect to {name}" size="md">
    <div class="flex flex-col gap-3">
      <SegmentedControl
        label="Where you connect from"
        grow
        options={[
          { value: 'private', label: 'Private', tip: 'From apps in this project' },
          { value: 'public', label: 'Public', tip: 'From anywhere on the internet' }
        ]}
        bind:value={network}
      />
      {#if network === 'public' && !isPublic}
        <ActionRow
          label="Public access is off"
          hint="Turn it on to connect from your computer or another host. Anyone with the password can connect."
        >
          <Button variant="primary" onclick={makePublic}>Turn on</Button>
        </ActionRow>
      {:else}
        <SegmentedControl
          label="Connection format"
          size="sm"
          grow
          options={[
            { value: 'uri', label: 'URI' },
            { value: 'psql', label: 'psql' },
            { value: 'env', label: '.env' },
            { value: 'jdbc', label: 'JDBC' }
          ]}
          bind:value={format}
        />
        {#if network === 'private'}
          <SegmentedControl
            label="Which instances"
            size="sm"
            grow
            options={[
              { value: 'rw', label: 'Primary', tip: 'Reads and writes, follows a failover' },
              {
                value: 'ro',
                label: 'Standbys',
                tip: 'Read only, load balanced',
                disabled: instances < 2
              },
              { value: 'r', label: 'Any', tip: 'Read only, every instance' }
            ]}
            bind:value={endpoint}
          />
        {/if}
        <SecretString
          masked={connection('••••••••')}
          resolve={async () => connection(password)}
          label="Connection string"
        />
        <p class="text-caption text-muted">
          {#if network === 'public'}
            Anyone with the password can connect.
            <button
              type="button"
              class="cursor-pointer text-fg underline underline-offset-2"
              onclick={() => {
                connectOpen = false;
                go('network');
              }}>Manage public access</button
            >
          {:else}
            Only works from apps in this project. They don't need to copy this: open an app's
            Variables and choose Use a resource.
          {/if}
        </p>
      {/if}
    </div>
  </Dialog>

  <Dialog bind:open={restoreOpen} size="md" closable={false} dismissable labelledby="restore-title">
    <form
      class="flex flex-col gap-(--gap-field)"
      onsubmit={(event) => {
        event.preventDefault();
        restore();
      }}
    >
      <DialogIntro
        id="restore-title"
        icon={restoreMode === 'copy' ? Copy : RotateCcw}
        tone="accent"
        title={restoreMode === 'copy' ? `Copy ${name}` : `Restore ${name}`}
      />
      <div class="flex flex-col gap-2.5">
        <span class="text-callout font-medium">Point</span>
        <SegmentedControl
          label="Point to restore to"
          size={narrow ? 'sm' : 'md'}
          grow
          options={[
            { value: 'latest', label: restoreMode === 'copy' ? 'Now' : 'Latest' },
            { value: 'backup', label: 'Backup', disabled: !backups.length },
            {
              value: 'checkpoint',
              label: narrow ? 'Saved' : 'Checkpoint',
              disabled: !checkpoints.length
            },
            { value: 'time', label: 'Time', disabled: !backups.length }
          ]}
          bind:value={restoreKind}
        />
        {#if restoreKind === 'backup'}
          <Dropdown
            size="lg"
            ariaLabel="Backup"
            options={backups.map((b) => ({ value: b.id, label: when(b.at), description: b.title }))}
            bind:value={restoreBackup}
          />
        {:else if restoreKind === 'checkpoint'}
          <Dropdown
            size="lg"
            ariaLabel="Checkpoint"
            options={checkpoints.map((c) => ({
              value: c.id,
              label: c.title,
              description: when(c.at)
            }))}
            bind:value={restoreCheckpoint}
          />
        {:else if restoreKind === 'time'}
          <Field
            label="Time"
            for="restore-time"
            error={timeOk ? null : 'Pick a time inside the recovery window'}
            hint="Any time from {when(earliest ?? start)} to now"
          >
            <Input
              id="restore-time"
              type="datetime-local"
              error={!timeOk}
              bind:value={restoreTime}
            />
          </Field>
        {:else}
          <p class="text-callout text-muted">
            {restoreMode === 'copy'
              ? 'A live copy of the data as it is right now.'
              : 'Everything that reached the backup store, usually all but the last few minutes.'}
          </p>
        {/if}
      </div>
      <div class="flex flex-col gap-2.5">
        <span class="text-callout font-medium">Where</span>
        <Radio
          label="Where to restore"
          options={[
            {
              value: 'replace',
              label: 'Replace this database',
              description:
                'Orchard takes a checkpoint first and keeps the current copy for 24 hours, so you can undo.'
            },
            {
              value: 'copy',
              label: 'Copy into a new database',
              description: 'This database keeps running as it is.'
            }
          ]}
          bind:value={restoreMode}
        />
        {#if restoreMode === 'copy'}
          <Field
            label="Name"
            for="copy-name"
            error={copyTaken
              ? 'This name is taken'
              : copyName.trim()
                ? null
                : 'Give the copy a name'}
          >
            <Input id="copy-name" autocomplete="off" spellcheck={false} bind:value={copyName} />
          </Field>
        {/if}
      </div>
      <p class="text-callout text-muted tabular-nums">
        {#if restoreMode === 'copy'}
          {copyName.trim() || 'The copy'} starts from {restorePoint}.
        {:else}
          {name} goes back to {restorePoint}. Apps reconnect on their own.
        {/if}
      </p>
    </form>
    {#snippet footer()}
      <Button variant="ghost" onclick={() => (restoreOpen = false)}>Cancel</Button>
      <Button variant="primary" disabled={!restoreReady} onclick={restore}>
        {restoreMode === 'copy' ? 'Create copy' : 'Restore'}
      </Button>
    {/snippet}
  </Dialog>

  <Dialog
    bind:open={checkpointOpen}
    size="sm"
    closable={false}
    dismissable
    labelledby="checkpoint-title"
  >
    <form
      class="flex flex-col gap-4"
      onsubmit={(event) => {
        event.preventDefault();
        checkpoint();
      }}
    >
      <DialogIntro
        id="checkpoint-title"
        icon={Flag}
        tone="accent"
        title="Take a checkpoint"
        description="A restore point you can come back to for 30 days."
      />
      <Field label="Label" for="checkpoint-label" hint="Optional">
        <Input
          id="checkpoint-label"
          placeholder="Before the users migration"
          maxlength={120}
          bind:value={checkpointLabel}
        />
      </Field>
    </form>
    {#snippet footer()}
      <Button variant="ghost" onclick={() => (checkpointOpen = false)}>Cancel</Button>
      <Button variant="primary" onclick={checkpoint}>Take checkpoint</Button>
    {/snippet}
  </Dialog>

  <Dialog
    bind:open={userOpen}
    size={created ? 'md' : 'sm'}
    closable={false}
    dismissable
    labelledby="user-title"
  >
    {#if created}
      <div class="flex flex-col gap-4">
        <DialogIntro
          id="user-title"
          title="{created.name} can log in"
          description="Copy the password now. It isn't shown again."
        >
          {#snippet media()}
            <ToneTile tone="success" solid size={44}><UserPlus size={20} /></ToneTile>
          {/snippet}
        </DialogIntro>
        <Field label="Password">
          <SecretString
            masked={'•'.repeat(24)}
            resolve={async () => created?.password ?? null}
            label="Password"
          />
        </Field>
        <Field label="Connection string">
          <SecretString
            masked="postgresql://{created.name}:••••••••@{name}-cluster-rw.ysws-{project}.svc.cluster.local:5432/app"
            resolve={async () =>
              created &&
              `postgresql://${created.name}:${created.password}@${name}-cluster-rw.ysws-${project}.svc.cluster.local:5432/app`}
            label="Connection string"
          />
        </Field>
      </div>
    {:else}
      <form
        class="flex flex-col gap-4"
        onsubmit={(event) => {
          event.preventDefault();
          addUser();
        }}
      >
        <DialogIntro id="user-title" icon={UserPlus} tone="accent" title="Add a user" />
        <Field label="Name" for="user-name" error={userProblem}>
          <Input
            id="user-name"
            mono
            placeholder="grafana"
            autocomplete="off"
            spellcheck={false}
            error={!!userProblem}
            bind:value={userName}
          />
        </Field>
        <Field label="Access">
          <SegmentedControl
            label="Access"
            grow
            options={[
              { value: 'read', label: 'Read only' },
              { value: 'write', label: 'Read and write' }
            ]}
            bind:value={userAccess}
          />
        </Field>
      </form>
    {/if}
    {#snippet footer()}
      {#if created}
        <Button variant="primary" onclick={() => (userOpen = false)}>Done</Button>
      {:else}
        <Button variant="ghost" onclick={() => (userOpen = false)}>Cancel</Button>
        <Button variant="primary" disabled={!userName || !!userProblem} onclick={addUser}>
          Add user
        </Button>
      {/if}
    {/snippet}
  </Dialog>

  <Dialog bind:open={renameOpen} title="Rename database" size="sm">
    <form
      onsubmit={(event) => {
        event.preventDefault();
        rename();
      }}
    >
      <Field label="Name" for="database-name" error={nameProblem}>
        <Input
          id="database-name"
          autocomplete="off"
          spellcheck={false}
          error={!!nameProblem}
          bind:value={nameDraft}
        />
      </Field>
    </form>
    {#snippet footer()}
      <Button variant="ghost" onclick={() => (renameOpen = false)}>Cancel</Button>
      <Button variant="primary" disabled={!!nameProblem} onclick={rename}>Rename</Button>
    {/snippet}
  </Dialog>

  <Dialog bind:open={moveOpen} title="Move {name}" size="sm">
    <Field label="Project" for="move-project">
      <Dropdown
        id="move-project"
        ariaLabel="Project"
        options={projects.map((value) => ({
          value,
          label: value,
          disabled: value === project,
          description: value === project ? 'Current project' : undefined
        }))}
        bind:value={moveTo}
      />
    </Field>
    {#snippet footer()}
      <Button variant="ghost" onclick={() => (moveOpen = false)}>Cancel</Button>
      <Button variant="primary" onclick={move}>Move</Button>
    {/snippet}
  </Dialog>

  <Dialog bind:open={reading} title="Query" size="lg">
    {#if picked}<CodeBlock code={picked.query} wrap maxHeight="24rem" />{/if}
  </Dialog>

  <ConfirmDialog
    bind:open={confirmRestart}
    title="Restart this database?"
    description="Instances restart one at a time. Expect a brief interruption while connections fail over."
    confirmLabel="Restart"
    danger={false}
    onconfirm={() => restart()}
  />
  <ConfirmDialog
    bind:open={confirmStop}
    title="Stop this database?"
    description="Apps using it will lose their connection until you start it again. Your data stays on disk."
    confirmLabel="Stop database"
    onconfirm={() => setRunning(false)}
  />
  <ConfirmDialog
    bind:open={confirmDelete}
    title="Delete {name}?"
    description="Apps using it lose their connection now. You can bring it back for 30 days. After that, Orchard removes it and its backups."
    confirmLabel="Delete database"
    confirmText={name}
    onconfirm={() => {
      status = 'deleted';
      done(`${name} deleted`, () => (status = 'ready'));
    }}
  />
  <ConfirmDialog
    bind:open={confirmPrivate}
    title="Turn off public access?"
    description="Clients connecting over the public address are disconnected. Apps in this project keep working."
    confirmLabel="Turn off"
    onconfirm={() => {
      isPublic = false;
      done('Public access is off', () => (isPublic = true));
    }}
  />
  <ConfirmDialog
    bind:open={confirmOff}
    danger={false}
    title="Turn off scheduled backups?"
    description="Archiving stops too, so nothing written after the last backup can be restored. Backing up by hand turns it back on."
    confirmLabel="Turn off"
    onconfirm={() => saveSchedule('')}
    oncancel={resetSchedule}
  />
  <ConfirmDialog
    bind:open={confirmUndo}
    danger={false}
    title="Undo this restore?"
    description="{name} swaps back to the copy from before the restore. Anything written since then moves aside."
    confirmLabel="Undo restore"
    onconfirm={() => {
      if (!undoing) return;
      undoing.status = 'undone';
      undoing.at = Date.now();
      done('Restore undone');
    }}
  />
  <ConfirmDialog
    bind:open={upgradeOpen}
    danger={false}
    icon={CircleArrowUp}
    title="Upgrade to Postgres 18?"
    description="Orchard rehearses on a copy first and changes nothing if that fails. The database is offline for a few minutes during the upgrade."
    confirmLabel="Upgrade"
    onconfirm={() =>
      begin(
        'Upgrade to Postgres 18',
        false,
        () => {
          major = 18;
          done('Upgraded to Postgres 18');
        },
        true
      )}
  />
  <ConfirmDialog
    bind:open={confirmReset}
    danger={false}
    title="Reset query statistics?"
    description="All recorded query timings and counts start over from zero. This doesn't affect your data or running queries."
    confirmLabel="Reset statistics"
    onconfirm={() => {
      queries = [];
      done('Query statistics reset');
    }}
  />
  <ConfirmDialog
    bind:open={confirmGrow}
    danger={false}
    title="Grow storage to {storageDraft} GiB?"
    description="Every instance's volume grows from {storage} GiB to {storageDraft} GiB without a restart. Storage can't shrink later."
    confirmLabel="Grow storage"
    onconfirm={() => {
      storage = storageDraft;
      done(`Storage grown to ${storage} GiB`);
    }}
  />
  <ConfirmDialog
    bind:open={confirmScale}
    title="Scale down to {instancesDraft}?"
    description="{standbys(instances - instancesDraft)} and the data on {instances -
      instancesDraft ===
    1
      ? 'its volume'
      : 'their volumes'} are deleted. The primary keeps running."
    confirmLabel="Scale to {instancesDraft}"
    onconfirm={scale}
  />
  <ConfirmDialog
    bind:open={confirmRemove}
    title="Remove {removing?.name ?? 'this user'}?"
    description="Anything logged in as this user is disconnected and can't log in again."
    confirmLabel="Remove user"
    onconfirm={() => {
      const before = users;
      const user = removing;
      users = users.filter((u) => u.name !== user?.name);
      done(`${user?.name} removed`, () => (users = before));
    }}
  />
  <ConfirmDialog
    bind:open={confirmExtension}
    danger={!!pickedExtension?.on}
    title={pickedExtension?.on ? `Remove ${extensionPick}?` : `Install ${extensionPick}?`}
    description={extensionPick === 'pg_stat_statements'
      ? 'The database restarts once. Expect a brief interruption.'
      : 'Queries that use it start to fail.'}
    confirmLabel={pickedExtension?.on ? 'Remove' : 'Install'}
    onconfirm={() => extensionPick && toggleExtension(extensionPick)}
  />
</Shell>
