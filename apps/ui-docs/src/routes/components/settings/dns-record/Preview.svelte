<script lang="ts">
  import { DnsRecord } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-md">
  <DnsRecord
    records={[
      { type: 'A', name: '@', value: '203.0.113.10' },
      { type: 'CNAME', name: 'www', value: 'apps.example.com' }
    ]}
  />
</div>
