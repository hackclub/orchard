<script lang="ts">
  import { resourceStatus, ItemLine } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';
</script>

<div class="w-full max-w-lg">
  <ItemLine
    name="storefront"
    icon={Box}
    status={resourceStatus('running')}
    detail="shop.example.com"
    value="214 req/s"
    meta="4m ago"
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
    status={resourceStatus('failed')}
    detail="Every day at 02:00"
    meta="9h ago"
    href="#report"
  />
</div>
