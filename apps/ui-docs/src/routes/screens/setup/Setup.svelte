<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    Alert,
    Button,
    CodeBlock,
    CommandSnippet,
    Dropdown,
    Field,
    FieldGrid,
    Input,
    Radio,
    SecretInput,
    SetupCard,
    SetupScene,
    SetupStep,
    Skeleton,
    Swap,
    ToastViewport,
    toasts
  } from '@orchardlabs/ui';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Phase =
    | 'passkey'
    | 'organization'
    | 'github'
    | 'storage'
    | 'limits'
    | 'network'
    | 'mcp'
    | 'email'
    | 'certificate'
    | 'telemetry'
    | 'done';

  const HOST = 'orchard.my';
  const ORDER: Phase[] = [
    'passkey',
    'organization',
    'github',
    'storage',
    'limits',
    'network',
    'mcp',
    'email',
    'certificate',
    'telemetry',
    'done'
  ];
  const BAND: Record<Phase, number> = {
    passkey: 0.2,
    organization: 0.3,
    github: 0.4,
    storage: 0.48,
    limits: 0.56,
    network: 0.64,
    mcp: 0.7,
    email: 0.76,
    certificate: 0.82,
    telemetry: 0.9,
    done: 1
  };
  const PROVIDERS = [
    { value: 'aws', label: 'Amazon S3', place: 'Region', example: 'us-east-1' },
    { value: 'r2', label: 'Cloudflare R2', place: 'Account ID', example: '' },
    { value: 'b2', label: 'Backblaze B2', place: 'Region', example: 'us-west-004' },
    { value: 'hetzner', label: 'Hetzner Object Storage', place: 'Location', example: 'fsn1' },
    { value: 'other', label: 'MinIO or another S3 service', place: 'Endpoint', example: '' }
  ];
  const LIMITS = [
    {
      value: 'off',
      label: 'Off',
      description:
        "Apps can use all of this server's resources, and one app can use up the whole server."
    },
    {
      value: 'on',
      label: 'On',
      description: 'Apps get the default limits, which you can change per organization.'
    }
  ];
  const REPORT_ITEMS = [
    'Which versions of Orchard and Node.js are running, on which CPU architecture.',
    'How many users there are, and how many were active in the last day, week and month.',
    'How many organizations, projects, deployments, databases, jobs and nodes exist, plus similar counts from installed grafts.',
    'How many builds succeeded and failed in the last 24 hours.',
    'Whether GitHub, email, backups, SSO, MCP and node scheduling are turned on.',
    'For an unexpected server error, its type, the route pattern, and the file, function and line in Orchard where it happened.'
  ];
  const REPORT = JSON.stringify(
    {
      orchard: '2.14.0',
      node: '22.12.0',
      arch: 'x64',
      users: { total: 1, day: 1, week: 1, month: 1 },
      counts: { organizations: 1, projects: 0, deployments: 0, databases: 0, jobs: 0, nodes: 1 },
      builds: { succeeded: 0, failed: 0 },
      features: { github: true, email: false, backups: true, sso: false, mcp: true }
    },
    null,
    2
  );

  const seed = () =>
    view === 'filled'
      ? {
          org: 'Hack Club',
          githubOrg: 'hackclub',
          storage: {
            provider: 'hetzner',
            place: 'fsn1',
            bucket: 'orchard-backups',
            access: 'orchard-backups-writer',
            secret: 'example-secret-key'
          },
          network: { ip: '203.0.113.10', apps: 'apps.orchard.my', target: 'cname.orchard.my' },
          mail: {
            host: 'smtp.example.com',
            port: '587',
            username: 'orchard',
            password: 'example-password',
            from: 'orchard@example.com'
          }
        }
      : {
          org: "Zoe's organization",
          githubOrg: '',
          storage: { provider: 'aws', place: '', bucket: '', access: '', secret: '' },
          network: { ip: '', apps: '', target: '' },
          mail: { host: '', port: '', username: '', password: '', from: '' }
        };
  const start = seed();

  let scene = $state<ReturnType<typeof SetupScene>>();
  let ready = $state(false);
  let phase = $state<Phase>('passkey');
  let changing = $state(false);
  let busy = $state<string | null>(null);

  let usePassword = $state(false);
  let password = $state('');
  let confirm = $state('');
  let passwordFault = $state<string | null>(null);

  let orgName = $state(start.org);
  let githubOrg = $state(start.githubOrg);
  let githubCreated = $state(false);
  let storage = $state(start.storage);
  let storageTest = $state<{ of: string; fault: string | null } | null>(null);
  let limits = $state('off');
  let network = $state(start.network);
  let mail = $state(start.mail);
  let mailTest = $state<{ of: string; fault: string | null } | null>(null);
  let certificateReady = $state(false);
  let showReport = $state(false);
  let answers = $state<Partial<Record<Phase, string | null>>>({});

  const provider = $derived(
    PROVIDERS.find((item) => item.value === storage.provider) ?? PROVIDERS[0]
  );
  const slug = $derived(
    orgName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'your-organization'
  );
  const storageResult = $derived(storageTest?.of === JSON.stringify(storage) ? storageTest : null);
  const mailResult = $derived(mailTest?.of === JSON.stringify(mail) ? mailTest : null);
  const settings = $derived([
    { phase: 'github' as const, title: 'GitHub App', value: answers.github },
    { phase: 'storage' as const, title: 'Storage', value: answers.storage },
    { phase: 'limits' as const, title: 'Resource limits', value: answers.limits },
    { phase: 'network' as const, title: 'Apps domain', value: answers.network },
    { phase: 'mcp' as const, title: 'MCP endpoint', value: answers.mcp },
    { phase: 'email' as const, title: 'Email', value: answers.email },
    { phase: 'telemetry' as const, title: 'Usage reports', value: answers.telemetry }
  ]);
  const summary = $derived(
    [
      { title: 'Skipped or not set', items: settings.filter((item) => !item.value) },
      { title: 'Configured', items: settings.filter((item) => item.value) }
    ].filter((group) => group.items.length)
  );

  const timers = new Set<ReturnType<typeof setTimeout>>();
  onDestroy(() => timers.forEach(clearTimeout));

  function after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }

  function work(name: string, then: () => void, ms = 700) {
    if (busy) return;
    busy = name;
    after(ms, () => {
      busy = null;
      then();
    });
  }

  function go(next: Phase) {
    phase = next;
    scene?.raiseBand(BAND[next]);
    if (next === 'certificate' && !certificateReady) {
      after(2600, () => (certificateReady = true));
    }
  }

  function finish(value: string | null) {
    answers[phase] = value;
    const next = changing ? 'done' : ORDER[ORDER.indexOf(phase) + 1];
    changing = false;
    go(next);
  }

  function change(target: Phase) {
    changing = true;
    go(target);
  }

  function addPasskey() {
    work('primary', () => {
      toasts.add({ title: 'Passkey added', color: 'success' });
      finish('Passkey');
    });
  }

  function savePassword() {
    if (password.length < 12) {
      passwordFault = 'A password needs at least 12 characters.';
      return;
    }
    if (password !== confirm) {
      passwordFault = "The passwords don't match.";
      return;
    }
    work('primary', () => {
      toasts.add({ title: 'Password set', color: 'success' });
      finish('Password');
    });
  }

  function testStorage() {
    const of = JSON.stringify(storage);
    const fault =
      storage.access.trim().length < 8
        ? 'The access key was refused. Check it, then test again.'
        : null;
    work('primary', () => (storageTest = { of, fault }));
  }

  function testMail() {
    const of = JSON.stringify(mail);
    const port = Number(mail.port || 587);
    const fault =
      Number.isInteger(port) && port > 0 && port < 65536
        ? null
        : 'Enter a port from 1 to 65535, then test again.';
    work('primary', () => (mailTest = { of, fault }));
  }
</script>

{#snippet main(label: string, run: () => void, disabled = false)}
  <Button
    variant="primary"
    size="lg"
    shape="capsule"
    loading={busy === 'primary'}
    disabled={disabled || (!!busy && busy !== 'primary')}
    onclick={run}>{label}</Button
  >
{/snippet}

{#snippet other(label: string, run: () => void)}
  <Button
    variant="ghost"
    size="lg"
    shape="capsule"
    loading={busy === label}
    disabled={!!busy && busy !== label}
    onclick={run}>{label}</Button
  >
{/snippet}

{#snippet skip()}
  {@render other('Skip for now', () => work('Skip for now', () => finish(null), 300))}
{/snippet}

<h1 class="sr-only">Set up Orchard</h1>
<div class="absolute inset-0 overflow-clip contain-paint" data-allow-clip>
  <SetupScene bind:this={scene} onSettled={() => (ready = true)} />

  <div
    class="fixed inset-0 z-4 flex items-start justify-center overflow-y-auto px-6 pt-[clamp(4.4rem,14vh,8rem)] pb-[clamp(2.5rem,6vh,3.4rem)]"
  >
    {#if ready}
      <SetupCard total={ORDER.length - 1} index={ORDER.indexOf(phase)}>
        <Swap key={`${phase}${usePassword}${githubCreated}`}>
          {#if view === 'loading'}
            <SetupStep title="Loading setup">
              <div class="grid justify-items-center gap-3" role="status" aria-label="Loading setup">
                <Skeleton width="14rem" height="0.875rem" />
                <Skeleton width="10rem" height="0.875rem" />
                <div class="mt-4 w-full"><Skeleton height="2.5rem" rounded="0.75rem" /></div>
              </div>
            </SetupStep>
          {:else if view === 'error'}
            <SetupStep title="Setup is waiting" fields>
              <Alert tone="error" title="Setup did not load">
                Check that the server is running, then try again.
                <div class="mt-3">
                  <CommandSnippet
                    prompt=""
                    label="Copy request"
                    command="GET /apiv1/setup/state 503"
                    wrap
                  />
                </div>
              </Alert>
              {#snippet actions()}{@render main('Try again', () => retry?.())}{/snippet}
            </SetupStep>
          {:else if phase === 'passkey' && !usePassword}
            <SetupStep
              title="Create your passkey"
              text="It stays on this device, and you have no password to remember."
            >
              {#snippet actions()}
                {@render main('Create passkey', addPasskey)}
                {@render other('Set a password instead', () => (usePassword = true))}
              {/snippet}
            </SetupStep>
          {:else if phase === 'passkey'}
            <SetupStep
              title="Set a password"
              text="Use at least 12 characters. You can add a passkey later."
              fields
            >
              <Field label="New password">
                <SecretInput
                  size="lg"
                  autocomplete="new-password"
                  bind:value={password}
                  oninput={() => (passwordFault = null)}
                />
              </Field>
              <Field label="Confirm password" error={passwordFault}>
                <SecretInput
                  size="lg"
                  autocomplete="new-password"
                  bind:value={confirm}
                  oninput={() => (passwordFault = null)}
                />
              </Field>
              {#snippet actions()}
                {@render main('Set password', savePassword, !password || !confirm)}
                {@render other('Use a passkey instead', () => (usePassword = false))}
              {/snippet}
            </SetupStep>
          {:else if phase === 'organization'}
            <SetupStep
              title="Name your organization"
              text="Orchard created one for you. Rename it, or keep this name."
              fields
            >
              <Field label="Organization name">
                <Input size="lg" autocomplete="organization" bind:value={orgName} />
              </Field>
              <p class="truncate text-caption text-muted">
                <span class="text-faint">https://</span>{HOST}/<span class="text-accent"
                  >{slug}</span
                >
              </p>
              {#snippet actions()}
                {@render main(
                  'Save',
                  () => work('primary', () => finish(orgName.trim())),
                  !orgName.trim()
                )}
                {@render other('Keep it', () => {
                  orgName = start.org;
                  finish(start.org);
                })}
              {/snippet}
            </SetupStep>
          {:else if phase === 'github' && githubCreated}
            <SetupStep title="GitHub is connected">
              {#snippet text()}
                Created as <span class="font-medium text-fg"
                  >orchard-{githubOrg.trim() || 'my'}</span
                >. Install it on the accounts whose repositories you want to deploy.
              {/snippet}
              {#snippet actions()}
                {@render main('Install the App', () =>
                  work('primary', () => {
                    toasts.add({ title: 'App installed', color: 'success' });
                    finish('Installed');
                  })
                )}
                {@render other('Continue', () => finish('Created'))}
              {/snippet}
            </SetupStep>
          {:else if phase === 'github'}
            <SetupStep
              title="Connect GitHub"
              text="Create a GitHub App in one click. Without it, private repositories and rebuilds on push don't work. Public repositories still deploy."
              fields
            >
              <Field
                label="GitHub organization"
                hint="Leave it blank to create the App on your personal account."
              >
                <Input
                  size="lg"
                  placeholder="hackclub"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={githubOrg}
                />
              </Field>
              {#snippet actions()}
                {@render main('Create GitHub App', () =>
                  work('primary', () => (githubCreated = true))
                )}
                {@render skip()}
              {/snippet}
            </SetupStep>
          {:else if phase === 'storage'}
            <SetupStep
              title="Add S3 storage"
              text="Optional. Without it, you lose your backups if you lose this server, and you can't deploy from a local directory."
              fields
            >
              <Field label="Provider">
                <Dropdown size="lg" options={PROVIDERS} bind:value={storage.provider} />
              </Field>
              <Field label={provider.place}>
                <Input
                  size="lg"
                  placeholder={provider.value === 'other'
                    ? 'https://s3.example.com'
                    : provider.example}
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={storage.place}
                />
              </Field>
              <Field label="Bucket">
                <Input
                  size="lg"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={storage.bucket}
                />
              </Field>
              <FieldGrid>
                <Field label="Access key">
                  <Input
                    size="lg"
                    autocomplete="off"
                    spellcheck="false"
                    bind:value={storage.access}
                  />
                </Field>
                <Field label="Secret key">
                  <SecretInput size="lg" autocomplete="off" bind:value={storage.secret} />
                </Field>
              </FieldGrid>
              {#snippet result()}
                {#if storageResult?.fault}
                  <Alert tone="error">{storageResult.fault}</Alert>
                {:else if storageResult}
                  <Alert tone="success">Connection works.</Alert>
                {/if}
              {/snippet}
              {#snippet actions()}
                {#if storageResult && !storageResult.fault}
                  {@render main('Save and continue', () =>
                    work('primary', () => finish(storage.bucket.trim()))
                  )}
                {:else}
                  {@render main(
                    'Test connection',
                    testStorage,
                    !storage.bucket.trim() || !storage.access.trim() || !storage.secret
                  )}
                {/if}
                {@render skip()}
              {/snippet}
            </SetupStep>
          {:else if phase === 'limits'}
            <SetupStep
              title="Resource limits"
              text="You can change this later in Instance admin."
              fields
            >
              <Radio
                label="Resource limits"
                variant="cards"
                columns={1}
                options={LIMITS}
                bind:value={limits}
              />
              {#snippet actions()}
                {@render main('Continue', () =>
                  work('primary', () => finish(limits === 'on' ? 'On' : 'Off'))
                )}
              {/snippet}
            </SetupStep>
          {:else if phase === 'network'}
            <SetupStep
              title="Confirm your network"
              text="This instance wasn't installed with the script, so check these before you deploy."
              fields
            >
              <Field
                label="Public IP"
                hint="Public ports and databases use it. Leave blank to keep them unavailable."
              >
                <Input
                  size="lg"
                  placeholder="203.0.113.10"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={network.ip}
                />
              </Field>
              <Field
                label="Apps domain"
                hint={`Needs a wildcard DNS record, *.${network.apps.trim() || 'apps.example.com'}. If blank, apps get no URL.`}
              >
                <Input
                  size="lg"
                  placeholder="apps.example.com"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={network.apps}
                />
              </Field>
              <Field
                label="Custom domains target"
                hint="People point a CNAME here. If blank, Orchard can't check their domains."
              >
                <Input
                  size="lg"
                  placeholder="orchard.example.com"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={network.target}
                />
              </Field>
              {#snippet actions()}
                {@render main('Save and continue', () =>
                  work('primary', () => finish(network.apps.trim() || null))
                )}
                {@render skip()}
              {/snippet}
            </SetupStep>
          {:else if phase === 'mcp'}
            <SetupStep
              title="MCP endpoint"
              text="AI agents connect here to manage this instance."
              address={`https://mcp.${HOST}`}
            >
              {#snippet actions()}
                {@render main('Keep it on', () => finish('On'))}
                {@render other('Turn it off', () => work('Turn it off', () => finish(null)))}
              {/snippet}
            </SetupStep>
          {:else if phase === 'email'}
            <SetupStep
              title="Set up email"
              text="Optional. Without it, there are no email sign-in codes, and invitations are links you copy."
              fields
            >
              <Field label="SMTP host">
                <Input
                  size="lg"
                  placeholder="smtp.example.com"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={mail.host}
                />
              </Field>
              <FieldGrid>
                <Field label="Port">
                  <Input
                    size="lg"
                    placeholder="587"
                    inputmode="numeric"
                    autocomplete="off"
                    bind:value={mail.port}
                  />
                </Field>
                <Field label="Username">
                  <Input
                    size="lg"
                    autocomplete="off"
                    spellcheck="false"
                    bind:value={mail.username}
                  />
                </Field>
              </FieldGrid>
              <Field label="Password">
                <SecretInput size="lg" autocomplete="new-password" bind:value={mail.password} />
              </Field>
              <Field label="From address">
                <Input
                  size="lg"
                  type="email"
                  placeholder="orchard@example.com"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={mail.from}
                />
              </Field>
              {#snippet result()}
                {#if mailResult?.fault}
                  <Alert tone="error">{mailResult.fault}</Alert>
                {:else if mailResult}
                  <Alert tone="success">Test email sent to zoe@example.com.</Alert>
                {/if}
              {/snippet}
              {#snippet actions()}
                {#if mailResult && !mailResult.fault}
                  {@render main('Save and continue', () =>
                    work('primary', () => finish(mail.host.trim()))
                  )}
                {:else}
                  {@render main('Send a test email', testMail, !mail.host.trim())}
                {/if}
                {@render skip()}
              {/snippet}
            </SetupStep>
          {:else if phase === 'certificate'}
            <SetupStep
              title={certificateReady ? 'Certificate issued' : 'Issuing your certificate'}
              status={certificateReady ? HOST : 'Waiting on cert-manager'}
              text={certificateReady ? 'It renews automatically.' : undefined}
              busy={!certificateReady}
            >
              {#snippet actions()}
                {#if certificateReady}
                  {@render main('Continue', () => finish('Issued'))}
                {:else}
                  {@render other('Continue while it retries', () => finish('Issuing'))}
                {/if}
              {/snippet}
            </SetupStep>
          {:else if phase === 'telemetry'}
            <SetupStep
              title="Help improve Orchard"
              text="Send the Orchard team a short, anonymous report once a day. It tells us which features people rely on and which crashes to fix first."
            >
              <ul
                class="grid list-disc gap-1.5 pl-4 text-left text-caption text-muted marker:text-accent"
              >
                {#each REPORT_ITEMS as item (item)}<li>{item}</li>{/each}
              </ul>
              <p class="mt-3.5 text-left text-caption text-muted">
                Orchard collects nothing from users unless statistics are enabled.
              </p>
              <div class="mt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={showReport}
                  onclick={() => (showReport = !showReport)}
                  >{showReport ? 'Hide the report' : 'See the exact report'}</Button
                >
              </div>
              {#if showReport}
                <div class="mt-3 text-left"><CodeBlock code={REPORT} language="json" wrap /></div>
              {/if}
              {#snippet actions()}
                {@render main('Share anonymous reports', () => work('primary', () => finish('On')))}
                {@render other("Don't share", () => work("Don't share", () => finish(null)))}
              {/snippet}
            </SetupStep>
          {:else}
            <SetupStep title="You're set" address={`https://${HOST}`}>
              {#each summary as group (group.title)}
                <h3 class="mt-5 mb-1.5 text-left text-caption font-semibold text-muted">
                  {group.title}
                </h3>
                <ul class="divide-y divide-edge border-t border-edge text-left">
                  {#each group.items as item (item.phase)}
                    <li class="-mr-2.5 flex items-baseline gap-2 py-1.5 text-callout">
                      <span class="font-medium">{item.title}</span>
                      <span class="min-w-0 flex-1 truncate text-right text-muted"
                        >{item.value ?? 'Skipped'}</span
                      >
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Change ${item.title}`}
                        onclick={() => change(item.phase)}>Change</Button
                      >
                    </li>
                  {/each}
                </ul>
              {/each}
              {#snippet actions()}
                {@render main('Go to Orchard', () =>
                  work('primary', () => location.assign('/screens/your-apps'))
                )}
              {/snippet}
            </SetupStep>
          {/if}
        </Swap>
      </SetupCard>
    {/if}
  </div>
</div>
<ToastViewport />
