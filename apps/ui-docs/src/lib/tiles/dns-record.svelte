<script lang="ts">
  import { DnsRecord } from '@orchardlabs/ui';
</script>

<div class="w-full">
  <DnsRecord records={[{ type: 'A', name: '@', value: '192.0.2.1' }]} />
</div>
