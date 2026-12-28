<script lang="ts">
  import { LiveIsland, type LiveActivity } from '@orchardlabs/ui';

  const activities: LiveActivity[] = [
    {
      id: 'storefront',
      title: 'Storefront',
      context: 'Shop',
      status: 'running',
      phase: 'Queued',
      tone: 'neutral',
      message: 'Add gift cards to checkout',
      phases: [{ id: 'queue', label: 'Queued', ms: 0, tone: 'neutral', live: true }]
    }
  ];
</script>

<div class="grid w-full grid-cols-1 items-start gap-6 md:grid-cols-2">
  <LiveIsland inline {activities} />
  <LiveIsland inline open {activities} />
</div>
