<script lang="ts">
  import { Badge, tip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'tone',
      type: "'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'info'",
      default: "'neutral'",
      description: 'Colour of the badge.'
    },
    { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Height, 16 or 20 px.' },
    {
      name: 'tooltip',
      type: 'string',
      description: 'Shown on hover. Pass the full text when it can clip.'
    }
  ];

  const tones = [
    ['neutral', 'Draft'],
    ['accent', 'New'],
    ['success', 'Paid'],
    ['warning', 'Expiring'],
    ['error', 'Revoked'],
    ['info', 'Beta']
  ] as const;
  const long = 'feature/checkout-with-a-very-long-branch-name-from-the-issue-tracker';
</script>

<ComponentDoc title="Badge" {props} guide={['Use one or two words.', 'Put a sentence in a badge.']}>
  <StateGrid>
    {#each tones as [tone, text] (tone)}
      <State label="{tone}, md and sm">
        <div class="flex items-center gap-2">
          <Badge {tone}>{text}</Badge>
          <Badge {tone} size="sm">{text}</Badge>
        </div>
      </State>
    {/each}
    <State label="Count"><Badge>1,284</Badge></State>
    <State label="Long text">
      <div class="flex w-full min-w-0" data-allow-clip>
        <Badge tooltip={long}>{long}</Badge>
      </div>
    </State>
    <State label="Long text with its own tooltip">
      <div class="flex w-full min-w-0" data-allow-clip>
        <Badge tooltip="Branch"><span {@attach tip(long)}>{long}</span></Badge>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Badge tone="warning">Trial</Badge>
  {/snippet}
  {#snippet bad()}
    <Badge tone="warning">Your trial ends in 3 days</Badge>
  {/snippet}
</ComponentDoc>
