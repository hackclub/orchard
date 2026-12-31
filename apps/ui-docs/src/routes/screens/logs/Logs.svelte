<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Badge,
    Breadcrumbs,
    Button,
    ConfirmDialog,
    Dialog,
    EmptyState,
    Field,
    IconButton,
    Input,
    List,
    ListRow,
    LogViewer,
    Menu,
    MenuItem,
    MenuSeparator,
    PageLayout,
    Popover,
    RelativeTime,
    ResourceHeader,
    Ring,
    SelectTrigger,
    Skeleton,
    StatusBadge,
    StatusDot,
    Tabs,
    ToneTile,
    resourceStatus,
    statusMeta,
    toasts,
    type LogFilters,
    type LogLine
  } from '@orchardlabs/ui';
  import {
    Bell,
    Braces,
    CalendarRange,
    ChevronLeft,
    ChevronRight,
    Copy,
    Ellipsis,
    Eye,
    FolderOpen,
    GitCommitHorizontal,
    Github,
    Globe,
    HeartPulse,
    History,
    Pause,
    Pencil,
    Play,
    RefreshCw,
    ScrollText,
    ServerCog,
    Shield,
    SlidersHorizontal,
    Square,
    Trash2,
    X,
    ZoomOut
  } from 'lucide-svelte';
  import { lift } from '@orchardlabs/ui/motion';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  const MINUTE = 60_000;
  const now = Date.now();
  const deployedAt = now - 37 * MINUTE;
  const sections = [
    { id: 'overview', label: 'Overview', icon: ServerCog, href: '/screens/app?tab=overview' },
    { id: 'variables', label: 'Variables', icon: Braces, href: '/screens/app?tab=variables' },
    { id: 'activity', label: 'Activity', icon: History, href: '/screens/app?tab=activity' },
    { id: 'observe', label: 'Observe', icon: Eye, href: '/screens/logs' },
    { id: 'files', label: 'Files', icon: FolderOpen, href: '/screens/app?tab=files' },
    { id: 'network', label: 'Network', icon: Globe, href: '/screens/app?tab=network' },
    { id: 'security', label: 'Security', icon: Shield, href: '/screens/app?tab=security' },
    {
      id: 'settings',
      label: 'Settings',
      icon: SlidersHorizontal,
      href: '/screens/app?tab=settings'
    }
  ];
  const views = ['Metrics', 'Logs', 'Requests', 'Errors', 'Events'].map((label) => {
    const id = label.toLowerCase();
    return {
      id,
      label,
      href: id === 'logs' ? '/screens/logs' : `/screens/app?tab=observe&view=${id}`
    };
  });
  const presets = [
    { minutes: 15, label: 'Last 15m' },
    { minutes: 60, label: 'Last 1h' },
    { minutes: 360, label: 'Last 6h' },
    { minutes: 1440, label: 'Last 24h' },
    { minutes: 10_080, label: 'Last 7d' }
  ];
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
      icon: HeartPulse,
      href: '/screens/app?tab=settings&page=health'
    }
  ];

  let name = $state('web');
  let status = $state('running');
  let busy = $state<'restart' | 'redeploy' | 'start' | null>(null);
  let dialog = $state<'rename' | 'delete' | 'range' | null>(null);
  let draft = $state('');
  let problem = $state<string | null>(null);
  let left = $state(['alerts', 'health']);
  const setup = $derived(steps.filter(({ id }) => left.includes(id)));

  let pods = $state.raw(['36e8d', '47084']);
  let started = $state.raw(['36e8d', '47084']);
  let paused = $state(false);
  let following = $state(true);
  let filters = $state<Partial<LogFilters>>({});
  let span = $state(60);
  let end = $state<number | null>(null);
  let sequence = 0;
  let oldest = 0;
  let step = 2600;
  let latest = now;
  let lines = $state.raw(seed());
  let loadingEarlier = $state(false);
  let atStart = $state(false);
  let rangeFrom = $state('');
  let rangeTo = $state('');
  const to = $derived(end ?? now);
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
    const tail = setInterval(() => {
      if (paused || end !== null || !lines.length || !pods.length) return;
      sequence += 1;
      lines = [...lines.slice(-3000), lineAt(sequence, Date.now())];
    }, 2600);
    return () => {
      clearInterval(tail);
      for (const timer of timers) clearTimeout(timer);
      for (const id of waiting) toasts.remove(id);
    };
  });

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
    const source = pods[Math.abs(index) % pods.length] ?? '36e8d';
    const call = callAt(index);
    const text = `${call.method} ${call.path} ${call.status} ${call.ms}ms`;
    if (call.status === 500) {
      return {
        id: index,
        time,
        source,
        level: 'error',
        text: `${text} - PrismaClientKnownRequestError: Unique constraint failed on the fields: (\`slug\`)`
      };
    }
    return { id: index, time, source, level: call.ms > 1000 ? 'warn' : 'info', text };
  }

  function seed(): LogLine[] {
    return view === 'empty' ? [] : stretch(now, 60);
  }

  function stretch(stop: number, minutes: number) {
    step = Math.max(2600, (minutes * MINUTE) / 1400);
    latest = stop;
    const count = Math.min(1000, Math.floor((minutes * MINUTE) / step));
    oldest = sequence - count + 1;
    return Array.from({ length: count }, (_, i) => written(oldest + i));
  }

  function written(index: number) {
    const jitter = Math.floor(mixed(index) * step * 0.35);
    return lineAt(index, latest - (sequence - index) * step - jitter);
  }

  function pick(minutes: number, stop: number | null = null) {
    span = Math.max(1, minutes);
    end = stop;
    paused = false;
    following = true;
    lines = stretch(stop ?? Date.now(), span);
    atStart = false;
  }

  function shift(by: 1 | -1) {
    const next = (end ?? Date.now()) + by * span * MINUTE;
    pick(span, next >= Date.now() - MINUTE ? null : next);
  }

  async function loadEarlier() {
    const total = Math.floor((span * MINUTE) / step);
    const count = Math.min(200, total - (sequence - oldest + 1));
    if (count <= 0) {
      atStart = true;
      return;
    }
    loadingEarlier = true;
    await new Promise<void>((resolve) => after(500, resolve));
    oldest -= count;
    lines = [...Array.from({ length: count }, (_, i) => written(oldest + i)), ...lines];
    loadingEarlier = false;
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
    pick((stop - start) / MINUTE, stop);
    dialog = null;
  }

  function exportLines(format: 'text' | 'ndjson') {
    const query = (filters.query ?? '').toLowerCase();
    const chosen = lines.filter(
      ({ text, level, source }) =>
        text.toLowerCase().includes(query) &&
        (!filters.source || source === filters.source) &&
        (!filters.level ||
          filters.level === 'all' ||
          level === 'error' ||
          (filters.level === 'warn' && level === 'warn'))
    );
    const rows = chosen.map(({ time, level, source, text }) => {
      const at = new Date(time ?? now).toISOString();
      return format === 'ndjson'
        ? JSON.stringify({ time: at, level, pod: source, message: text })
        : `${at} ${level} ${source} ${text}`;
    });
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/plain' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${name}-logs.${format === 'ndjson' ? 'ndjson' : 'log'}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    done(`Exported ${rows.length.toLocaleString('en-US')} lines`);
  }

  function replacePods() {
    pods = started.map((_, i) =>
      Math.floor(mixed((Date.now() % 9973) + i) * 0xfffff)
        .toString(16)
        .padStart(5, '0')
    );
    started = pods;
  }

  function restart() {
    if (busy) return;
    busy = 'restart';
    status = 'restarting';
    const id = working(`Restarting ${name}`);
    after(1200, replacePods);
    after(2600, () => {
      busy = null;
      status = 'running';
      finished(id, `${name} restarted`);
    });
  }

  function redeploy() {
    if (busy) return;
    busy = 'redeploy';
    status = 'building';
    const id = working(`Building ${name}`);
    after(1800, () => {
      status = 'deploying';
      toasts.update(id, { title: `Rolling out ${name}`, color: 'loading' });
      replacePods();
    });
    after(4000, () => {
      busy = null;
      status = 'running';
      finished(id, `${name} is live`);
    });
  }

  function stop() {
    status = 'stopped';
    pods = [];
    done(`${name} stopped`, start);
  }

  function start() {
    if (busy) return;
    busy = 'start';
    status = 'starting';
    replacePods();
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

  function dismiss(ids: string[]) {
    const before = left;
    left = left.filter((id) => !ids.includes(id));
    done(ids.length === 1 ? 'Step dismissed' : 'Setup steps dismissed', () => (left = before));
  }
</script>

{#snippet badges()}
  {#if view === 'loading'}
    <Skeleton><StatusBadge meta={resourceStatus(status)} /></Skeleton>
    <Skeleton><Badge>Production</Badge></Skeleton>
  {:else if view !== 'error'}
    <StatusBadge meta={resourceStatus(status)} />
    <Badge>Production</Badge>
  {/if}
{/snippet}

{#snippet deployFacts()}
  <span class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-callout text-muted">
    <a
      {@attach lift('text')}
      class="flex min-h-6 min-w-0 items-center gap-1.5 rounded-control font-medium text-fg hover:underline"
      href="https://something.hackclub.com"
    >
      <Globe size={14} class="shrink-0 text-faint" aria-hidden="true" />
      <span class="truncate">something.hackclub.com</span>
    </a>
    <span class="flex min-h-6 items-center gap-1.5">
      <Github size={14} class="text-faint" aria-hidden="true" />main
      <GitCommitHorizontal size={14} class="ml-1.5 text-faint" aria-hidden="true" />65d1b34
    </span>
    <span>Deployed <RelativeTime date={deployedAt} /></span>
  </span>
{/snippet}

{#snippet facts()}
  {#if view === 'loading'}
    <Skeleton class="min-w-0">{@render deployFacts()}</Skeleton>
  {:else}
    {@render deployFacts()}
  {/if}
{/snippet}

{#snippet actions()}
  {#if setup.length}
    <div class="@max-[30rem]:order-1 @max-[30rem]:-ml-2 @max-[30rem]:basis-full">
      <Popover placement="bottom-end" label="Finish setting up" class="w-88">
        {#snippet trigger(attrs)}
          <Button {...attrs} variant="ghost" aria-label="Set up, {setup.length} left">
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
              <ListRow title={step.title} subtitle={step.hint} presence href={step.href}>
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
  {#if status === 'stopped'}
    <Button variant="primary" icon={Play} onclick={start}>Start</Button>
  {:else}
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
    {#if status !== 'stopped'}
      <MenuItem icon={Square} disabled={!!busy} onclick={stop}>Stop</MenuItem>
    {/if}
    <MenuItem icon={Pencil} onclick={() => show('rename', name)}>Rename</MenuItem>
    <MenuSeparator />
    <MenuItem icon={Trash2} danger onclick={() => show('delete')}>Delete app</MenuItem>
  </Menu>
{/snippet}

{#snippet divide()}<span class="mx-1 h-4 w-px shrink-0 bg-edge-strong"></span>{/snippet}

{#snippet rangeControls()}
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
            onclick={() => pick(preset.minutes)}>{preset.label}</MenuItem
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
      onclick={() => pick(Math.min(10_080, span * 2), end)}
    />
    {@render divide()}
    <IconButton
      size="sm"
      icon={paused ? Play : Pause}
      label={paused ? 'Resume logs' : 'Pause logs'}
      onclick={() => (paused = !paused)}
    />
  </div>
  <IconButton
    icon={Copy}
    label="Copy a link to this view"
    onclick={() => copy(`${location.origin}/screens/logs`, 'Link to this view')}
  />
{/snippet}

{#snippet dialogFooter(label: string, danger = false)}
  <Button variant="ghost" onclick={() => (dialog = null)}>Cancel</Button>
  <Button variant={danger ? 'danger' : 'primary'} type="submit" form="logs-form">{label}</Button>
{/snippet}

<Shell>
  <div class="@container h-full">
    <PageLayout fill>
      {#snippet header()}
        <Breadcrumbs
          crumbs={[
            { label: 'Home', href: '/screens/your-apps' },
            { label: 'hackclub-site', href: '/screens/project' },
            { label: name }
          ]}
        />
        <ResourceHeader
          title={name}
          {badges}
          {actions}
          facts={view === 'error' ? undefined : facts}
        />
        <Tabs class="max-w-full self-start" label="App sections" tabs={sections} value="observe" />
      {/snippet}
      <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <div
          class="flex flex-col gap-2 border-edge @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:gap-4 @3xl:border-b"
        >
          <div class="min-w-0 border-b border-edge @3xl:border-b-0">
            <div class="-mb-px">
              <Tabs variant="accent" label="Observe" tabs={views} value="logs" />
            </div>
          </div>
          <div class="flex min-w-0 items-center gap-2 @3xl:pb-2">{@render rangeControls()}</div>
        </div>
        {#if view === 'error'}
          <EmptyState
            kind="error"
            title="Couldn't load logs"
            description="Check your connection, then try again. The app keeps writing its logs."
            onretry={retry}
          />
        {:else if view !== 'loading' && !lines.length}
          <EmptyState
            title="No logs in the {rangeLabel.toLowerCase()}"
            description="This app has not written anything in this range. Look further back to find older lines."
          >
            {#snippet icon()}<ScrollText />{/snippet}
            <Button variant="primary" onclick={() => pick(1440)}>Show the last 24h</Button>
          </EmptyState>
        {:else}
          <div class="relative min-h-104 flex-1 max-sm:mx-2">
            <div class="absolute inset-0 max-sm:[&_.caption]:hidden">
              <LogViewer
                lines={view === 'loading' ? [] : lines}
                loading={view === 'loading'}
                bind:filters
                bind:following
                precise
                height="100%"
                filename="{name}-logs"
                sourceLabel="Pod"
                caption="Searching stored logs"
                {loadingEarlier}
                {atStart}
                onloadearlier={loadEarlier}
                onexport={exportLines}
                notice={paused ? pausedNotice : undefined}
              />
            </div>
          </div>
        {/if}
      </div>
    </PageLayout>
  </div>
</Shell>

{#snippet pausedNotice()}
  <StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
  <span>Paused</span>
  <Button size="sm" onclick={() => (paused = false)}>Resume</Button>
{/snippet}

<Dialog
  bind:open={() => dialog === 'rename', (open) => (dialog = open ? 'rename' : null)}
  title="Rename app"
  size="sm"
>
  <form
    id="logs-form"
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
  bind:open={() => dialog === 'range', (open) => (dialog = open ? 'range' : null)}
  title="Custom range"
  size="sm"
>
  <form
    id="logs-form"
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

<ConfirmDialog
  bind:open={() => dialog === 'delete', (open) => (dialog = open ? 'delete' : null)}
  title="Delete {name}"
  description="This removes its domains, variables and volume. You cannot undo it."
  confirmLabel="Delete app"
  confirmText={name}
  onconfirm={() => location.assign('/screens/project')}
/>
