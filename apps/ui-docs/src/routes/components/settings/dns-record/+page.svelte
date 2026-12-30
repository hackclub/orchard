<script lang="ts">
  import { DnsRecord } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'records',
      type: 'DnsEntry[]',
      description: 'Each has a type, name and value, and an optional ttl and proxied flag.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'DNS records'",
      description: 'Name for screen readers.'
    }
  ];
  const keys = [{ keys: ['Tab'], action: 'Moves between the copy buttons.' }];
</script>

<ComponentDoc
  title="DNS record"
  {props}
  {keys}
  guide={[
    'Give the name as the DNS provider wants it.',
    'Make people cut the domain off themselves.'
  ]}
>
  <StateGrid columns={1}>
    <State align="fill" label="One record"
      ><DnsRecord records={[{ type: 'CNAME', name: 'www', value: 'apps.example.com' }]} /></State
    >
    <State align="fill" label="Several"
      ><DnsRecord
        label="Records for shop.example.com"
        records={[
          { type: 'A', name: '@', value: '203.0.113.10' },
          { type: 'AAAA', name: '@', value: '2001:db8::10' }
        ]}
      /></State
    >
    <State align="fill" label="With proxy"
      ><DnsRecord
        label="Proxied record"
        records={[
          { type: 'CNAME', name: 'www', value: 'apps.example.com', ttl: 'Auto', proxied: true }
        ]}
      /></State
    >
    <State align="fill" label="Long values"
      ><DnsRecord
        label="Verification record"
        records={[
          {
            type: 'TXT',
            name: '_verify.shop',
            value:
              'domain-verification=7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26'
          }
        ]}
      /></State
    >
  </StateGrid>

  {#snippet good()}<DnsRecord
      records={[{ type: 'CNAME', name: 'www', value: 'apps.example.com' }]}
    />{/snippet}
  {#snippet bad()}<DnsRecord
      records={[{ type: 'CNAME', name: 'www.example.com.', value: 'apps.example.com' }]}
    />{/snippet}
</ComponentDoc>
