<script lang="ts">
  import { StatusBadge, resourceStatus, statusMeta, type DotStep } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';

  let { app } = $props();
${'</'}script>

<StatusBadge meta={resourceStatus(app.status, app.buildStatus)} />
<StatusBadge meta={resourceStatus(app.status)} variant="solid" />`;

  const props = [
    {
      name: 'meta',
      type: 'StatusMeta',
      description: 'Kind, label and pulse. Build it with a status helper or statusMeta.'
    },
    {
      name: 'variant',
      type: "'subtle' | 'plain' | 'solid'",
      default: "'subtle'",
      description: 'Tinted pill, dot with text, or a filled pill for use over media.'
    },
    { name: 'tone', type: "'deploy'", description: 'Violet, for a rollout in progress.' },
    {
      name: 'steps',
      type: "('done' | 'active' | 'failed' | 'pending')[]",
      description: 'Draws the steps of a run around the dot.'
    },
    {
      name: 'tooltip',
      type: 'string',
      description: 'Shown on hover. Labels over 32 characters set it themselves.'
    }
  ];

  const metas = [
    resourceStatus('running'),
    resourceStatus('unhealthy'),
    resourceStatus('failed'),
    statusMeta('info', 'Scheduled'),
    resourceStatus('stopped'),
    resourceStatus('running', 'building')
  ];
  const variants = ['subtle', 'plain', 'solid'] as const;
  const steps: DotStep[] = ['done', 'done', 'active', 'pending'];
  const long = statusMeta('warning', 'Waiting for the DNS records of shop.example.com to be added');
</script>

<ComponentDoc
  title="Status badge"
  description="The state of a resource as a dot and a word. The dot moves only while work runs."
  {usage}
  {props}
>
  <StateGrid>
    {#each metas as meta (meta.kind)}
      <State label={meta.kind}>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          {#each variants as variant (variant)}<StatusBadge {meta} {variant} />{/each}
        </div>
      </State>
    {/each}
    <State label="deploy tone">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        {#each variants as variant (variant)}
          <StatusBadge meta={resourceStatus('deploying')} tone="deploy" {variant} />
        {/each}
      </div>
    </State>
    <State label="steps">
      <StatusBadge meta={resourceStatus('deploying')} tone="deploy" {steps} />
    </State>
    <State label="long text">
      <div class="flex w-full min-w-0" data-allow-clip><StatusBadge meta={long} /></div>
    </State>
  </StateGrid>
</ComponentDoc>
