<script lang="ts">
  import { Badge } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Badge } from '@orchardlabs/ui';
${'</'}script>

<Badge>Preview</Badge>
<Badge tone="accent" size="sm">New</Badge>`;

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

<ComponentDoc
  title="Badge"
  description="A short label for a count, a plan or a kind. Use StatusBadge for live state."
  {usage}
  {props}
>
  <StateGrid>
    {#each tones as [tone, text] (tone)}
      <State label="{tone}, md and sm">
        <div class="flex items-center gap-2">
          <Badge {tone}>{text}</Badge>
          <Badge {tone} size="sm">{text}</Badge>
        </div>
      </State>
    {/each}
    <State label="count"><Badge>1,284</Badge></State>
    <State label="long text">
      <div class="flex w-full min-w-0" data-allow-clip>
        <Badge tooltip={long}>{long}</Badge>
      </div>
    </State>
  </StateGrid>
</ComponentDoc>
