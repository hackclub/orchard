<script lang="ts">
  import { MiddleTruncate } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'text',
      type: 'string',
      description: 'The whole text. A tooltip shows it when it is cut.'
    },
    { name: 'tail', type: 'number', description: 'How many letters to keep at the end.' },
    {
      name: 'side',
      type: "'top' | 'bottom'",
      default: "'top'",
      description: 'Where the tooltip opens.'
    },
    { name: 'mono', type: 'boolean', default: 'false', description: 'For ids and hashes.' }
  ];
</script>

<ComponentDoc
  title="Middle truncate"
  {props}
  guide={['Use it where the end tells two things apart.', 'Use it on sentences.']}
>
  <StateGrid columns={2}>
    <State label="Fits" align="fill">
      <div class="w-60"><MiddleTruncate text="web-7d9f" /></div>
    </State>
    <State label="Cut in the middle" align="fill">
      <div class="w-60">
        <MiddleTruncate text="registry.example.com/north-pier/storefront:2026-04-12" />
      </div>
    </State>
    <State label="Longer end" align="fill">
      <div class="w-60">
        <MiddleTruncate text="registry.example.com/north-pier/storefront:2026-04-12" tail={16} />
      </div>
    </State>
    <State label="Mono" align="fill">
      <div class="w-60">
        <MiddleTruncate mono text="sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b" />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-52">
      <MiddleTruncate text="storefront-production-7d9f4c-xk2vp" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-52">
      <MiddleTruncate text="Backups run every night and stay for thirty days" />
    </div>{/snippet}
</ComponentDoc>
