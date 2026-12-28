<script lang="ts">
  import { Button, Progress } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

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
    {
      name: 'detail',
      type: 'string',
      description: 'Shown in place of the percentage. Hidden while the value is unknown.'
    },
    {
      name: 'working',
      type: 'boolean',
      default: 'false',
      description: 'Adds a sheen while the work goes on.'
    },
    { name: 'marker', type: 'number', description: 'Value to mark with a tick.' },
    {
      name: 'tone',
      type: "'accent' | 'neutral' | 'success' | 'warning' | 'error'",
      default: "'neutral'",
      description: 'Colour of the bar. Error is for something failed or over its limit.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Height of the bar.'
    },
    {
      name: 'working',
      type: 'boolean',
      default: 'false',
      description: 'Runs a light over the bar while work goes on.'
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
  {props}
  guide={['Show a value when you know it.', 'Fake one that never reaches the end.']}
>
  <StateGrid>
    {#each tones as tone, i (tone)}
      <State label={tone}>
        <Progress class="w-full" label="Storage" value={30 + i * 15} {tone} showValue />
      </State>
    {/each}
    <State label="Indeterminate">
      <div class="w-full" data-allow-clip><Progress label="Preparing" /></div>
    </State>
    <State label="Working">
      <Progress class="w-full" label="Uploading" value={48} showValue working />
    </State>
    <State label="Empty"><Progress class="w-full" label="Uploading" value={0} showValue /></State>
    <State label="Complete">
      <Progress class="w-full" label="Uploaded" value={100} tone="success" showValue />
    </State>
    <State label="Detail">
      <Progress class="w-full" label="Memory" value={612} max={1024} detail="612 of 1,024 MB" />
    </State>
    {#each sizes as size (size)}
      <State label="{size}, label hidden">
        <Progress class="w-full" label="Uploading, {size}" labelHidden value={60} {size} />
      </State>
    {/each}
    <State label="Delay, 1 second">
      <div class="flex w-full items-center justify-between gap-4">
        <div class="min-w-0 flex-1" data-allow-clip>
          {#if running}
            <Progress label="Exporting" delay={1000} />
          {:else}
            <span class="text-callout text-muted">Not started</span>
          {/if}
        </div>
        <Button size="sm" class="w-16" onclick={() => (running = !running)}
          >{running ? 'Stop' : 'Start'}</Button
        >
      </div>
    </State>
    <State label="Long text">
      <div class="w-full min-w-0" data-allow-clip>
        <Progress
          label="Uploading storefront-production-eu-west-1-database-export-2025.sql.gz"
          value={42}
          showValue
        />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Progress class="w-full max-w-60" label="Uploading" value={64} showValue />
  {/snippet}
  {#snippet bad()}
    <Progress class="w-full max-w-60" label="Almost there" value={99} showValue />
  {/snippet}
</ComponentDoc>
