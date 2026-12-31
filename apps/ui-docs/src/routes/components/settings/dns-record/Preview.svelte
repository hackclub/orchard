<script lang="ts">
  import { DnsRecord } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-xl">
  <DnsRecord
    records={[
      { type: 'A', name: '@', value: '203.0.113.10', ttl: 300 },
      { type: 'CNAME', name: 'www', value: 'apps.example.com', ttl: 3600 }
    ]}
  />
</div>
