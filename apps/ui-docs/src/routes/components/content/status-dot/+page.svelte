<script lang="ts">
  import { Button, StatusDot, statusMeta, type DotStep, type StatusKind } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'meta',
      type: 'StatusMeta',
      description: 'Kind picks the colour. The ring turns only while pulse is true.'
    },
    { name: 'size', type: 'number', default: '8', description: 'Diameter in pixels.' },
    { name: 'tone', type: "'deploy'", description: 'Violet, for a rollout in progress.' },
    {
      name: 'steps',
      type: "('done' | 'active' | 'failed' | 'pending')[]",
      description: 'Draws the steps of a run as a gauge.'
    },
    { name: 'orbit', type: 'number', default: '2.25 x size', description: 'Ring diameter.' },
    {
      name: 'label',
      type: 'string',
      description: 'Name for screen readers. Leave out when text sits beside the dot.'
    },
    { name: 'tooltip', type: 'string', description: 'Shown on hover.' }
  ];

  const kinds: StatusKind[] = ['success', 'warning', 'error', 'info', 'neutral'];
  const steps: DotStep[] = ['done', 'done', 'active', 'pending'];
  const failed: DotStep[] = ['done', 'failed', 'pending', 'pending'];
  let running = $state(false);
  let stepping = $state(false);
  const meta = $derived(
    running ? statusMeta('progress', 'Building', true) : statusMeta('success', 'Ready')
  );
</script>

<ComponentDoc
  title="Status dot"
  {props}
  guide={['Put the name beside the dot.', 'Leave the colour to explain itself.']}
>
  <StateGrid>
    {#each kinds as kind (kind)}
      <State label={kind}><StatusDot meta={statusMeta(kind, kind)} label={kind} /></State>
    {/each}
    <State label="Progress, running">
      <div class="flex px-2">
        <StatusDot meta={statusMeta('progress', 'Building', true)} label="Building" />
      </div>
    </State>
    <State label="Deploy tone, running">
      <div class="flex px-2">
        <StatusDot
          meta={statusMeta('progress', 'Deploying', true)}
          tone="deploy"
          label="Deploying"
        />
      </div>
    </State>
    <State label="Steps">
      <div class="flex gap-8 px-3">
        <StatusDot
          meta={statusMeta('progress', 'Building', true)}
          size={12}
          {steps}
          label="Step 3 of 4"
        />
        <StatusDot
          meta={statusMeta('error', 'Failed')}
          size={12}
          steps={failed}
          label="Step 2 failed"
        />
      </div>
    </State>
    <State label="6, 8, 12 and 16 px">
      <div class="flex items-center gap-4">
        {#each [6, 8, 12, 16] as size (size)}
          <StatusDot meta={statusMeta('success', 'Ready')} {size} label="Ready, {size} px" />
        {/each}
      </div>
    </State>
    <State label="Starting and finishing">
      <div class="flex w-full items-center gap-3 pl-2">
        <StatusDot {meta} />
        <span class="text-body text-fg" aria-live="polite">{meta.label}</span>
        <Button size="sm" class="ml-auto" onclick={() => (running = !running)}>
          {running ? 'Finish' : 'Start'}
        </Button>
      </div>
    </State>
    <State label="Steps, then done">
      <div class="flex w-full items-center gap-3 pl-2">
        <StatusDot
          meta={stepping ? statusMeta('progress', 'Building') : statusMeta('success', 'Ready')}
          size={12}
          steps={stepping ? steps : undefined}
        />
        <span class="text-body text-fg" aria-live="polite">{stepping ? 'Building' : 'Ready'}</span>
        <Button size="sm" class="ml-auto" onclick={() => (stepping = !stepping)}>
          {stepping ? 'Finish' : 'Start'}
        </Button>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <span class="flex items-center gap-2 text-body text-fg">
      <StatusDot meta={statusMeta('success', 'Live')} /> storefront is live
    </span>
  {/snippet}
  {#snippet bad()}
    <StatusDot meta={statusMeta('success', 'Live')} />
  {/snippet}
</ComponentDoc>
