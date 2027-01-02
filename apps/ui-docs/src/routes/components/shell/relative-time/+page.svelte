<script lang="ts">
  import { RelativeTime } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'date',
      type: 'string | number | Date | null',
      description: 'When it happened. It counts up on its own.'
    }
  ];

  const now = Date.now();
</script>

<ComponentDoc
  title="Relative time"
  {props}
  guide={['Use it for things that just happened.', 'Use it for a date to come.']}
>
  <StateGrid columns={3}>
    <State label="Seconds">
      <RelativeTime date={now - 8_000} />
    </State>
    <State label="Minutes">
      <RelativeTime date={now - 12 * 60_000} />
    </State>
    <State label="Hours">
      <RelativeTime date={now - 5 * 3_600_000} />
    </State>
    <State label="Days">
      <RelativeTime date={now - 4 * 86_400_000} />
    </State>
    <State label="Weeks">
      <RelativeTime date={now - 20 * 86_400_000} />
    </State>
    <State label="Months">
      <RelativeTime date={now - 80 * 86_400_000} />
    </State>
    <State label="Never">
      <RelativeTime date={null} />
    </State>
  </StateGrid>

  {#snippet good()}<p class="text-body">Deployed <RelativeTime date={now - 240_000} /></p>{/snippet}
  {#snippet bad()}<p class="text-body">Renews <RelativeTime date={now + 86_400_000} /></p>{/snippet}
</ComponentDoc>
