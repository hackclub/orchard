<script lang="ts">
  import { resourceStatus, ItemLine } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const busy = $derived(turn % 2 === 1);
</script>

<div class="w-full max-w-lg">
  <ItemLine
    name="storefront"
    icon={Box}
    status={resourceStatus(busy ? 'building' : 'running')}
    detail="shop.example.com"
    value={busy ? '198 req/s' : '214 req/s'}
    meta={busy ? 'Just now' : '4m ago'}
    href="#storefront"
  />
  <ItemLine
    name="orders-primary"
    icon={Database}
    status={resourceStatus('running')}
    detail="Postgres 17"
    value="4.2 GB"
    meta="1h ago"
    href="#orders"
  />
  <ItemLine
    name="nightly-report"
    icon={Timer}
    status={resourceStatus(busy ? 'running' : 'failed')}
    detail="Every day at 02:00"
    meta={busy ? 'Just now' : '9h ago'}
    href="#report"
  />
</div>
