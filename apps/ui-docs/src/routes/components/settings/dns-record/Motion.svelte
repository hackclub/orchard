<script lang="ts">
  import { DnsRecord, type DnsEntry } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const RECORDS: DnsEntry[] = [
    { type: 'A', name: '@', value: '203.0.113.10' },
    { type: 'CNAME', name: 'www', value: 'apps.example.com' },
    { type: 'TXT', name: '_verify', value: 'storefront-4821' }
  ];
  const records = $derived(turn % 2 ? RECORDS : RECORDS.slice(0, 2));
</script>

<div class="w-full max-w-md"><DnsRecord {records} /></div>
