<script lang="ts">
  import { Progress } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Progress } from '@orchardlabs/ui';
${'</'}script>

<Progress label="Uploading" value={42} showValue />
<Progress label="Preparing" />`;

  const props = [
    {
      name: 'value',
      type: 'number | null',
      default: 'null',
      description: 'How far along. Null when that is unknown.'
    },
    { name: 'max', type: 'number', default: '100', description: 'The value that means done.' },
    { name: 'label', type: 'string', description: 'What is running.' },
    {
      name: 'labelHidden',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the label for screen readers only.'
    },
    {
      name: 'showValue',
      type: 'boolean',
      default: 'false',
      description: 'Shows the percentage beside the label.'
    },
    { name: 'detail', type: 'string', description: 'Shown in place of the percentage.' },
    {
      name: 'tone',
      type: "'accent' | 'neutral' | 'success' | 'warning' | 'error'",
      default: "'accent'",
      description: 'Colour of the bar.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Height of the bar.'
    },
    {
      name: 'delay',
      type: 'number',
      default: '0',
      description: 'Milliseconds to wait before it appears, so quick work shows nothing.'
    }
  ];

  const tones = ['accent', 'neutral', 'success', 'warning', 'error'] as const;
  const sizes = ['sm', 'md', 'lg'] as const;

  let running = $state(false);
</script>

<ComponentDoc
  title="Progress"
  description="How far along work is, or that it is running when that is unknown."
  {usage}
  {props}
>
  <StateGrid>
    {#each tones as tone, i (tone)}
      <State label={tone}>
        <Progress class="w-full" label="Storage" value={30 + i * 15} {tone} showValue />
      </State>
    {/each}
    <State label="indeterminate">
      <div class="w-full" data-allow-clip><Progress label="Preparing" /></div>
    </State>
    <State label="empty"><Progress class="w-full" label="Uploading" value={0} showValue /></State>
    <State label="complete">
      <Progress class="w-full" label="Uploaded" value={100} tone="success" showValue />
    </State>
    <State label="detail">
      <Progress class="w-full" label="Memory" value={612} max={1024} detail="612 of 1,024 MB" />
    </State>
    {#each sizes as size (size)}
      <State label="{size}, label hidden">
        <Progress class="w-full" label="Uploading, {size}" labelHidden value={60} {size} />
      </State>
    {/each}
    <State label="delay, 1 second">
      <div class="flex w-full items-center justify-between gap-4">
        <div class="min-w-0 flex-1" data-allow-clip>
          {#if running}
            <Progress label="Exporting" delay={1000} />
          {:else}
            <span class="text-callout text-muted">Not started</span>
          {/if}
        </div>
        <button
          type="button"
          class="h-9 w-16 shrink-0 rounded-control border border-edge bg-surface text-callout hover:bg-hover"
          onclick={() => (running = !running)}>{running ? 'Stop' : 'Start'}</button
        >
      </div>
    </State>
    <State label="long text">
      <div class="w-full min-w-0" data-allow-clip>
        <Progress
          label="Uploading storefront-production-eu-west-1-database-export-2025.sql.gz"
          value={42}
          showValue
        />
      </div>
    </State>
  </StateGrid>
</ComponentDoc>
