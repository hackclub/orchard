<script lang="ts">
  import { Card, Metric, Sparkline, StatGroup } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'label', type: 'string', description: 'What the leading value measures.' },
    {
      name: 'value',
      type: 'string | number | null',
      description: 'The leading value. null shows the missing text, never a zero.'
    },
    { name: 'unit', type: 'string', description: 'Unit, smaller and muted beside the value.' },
    { name: 'detail', type: 'string', description: 'One line under the value.' },
    {
      name: 'tone',
      type: "'neutral' | 'success' | 'warning' | 'error'",
      default: "'neutral'",
      description: 'Colour of the detail line.'
    },
    {
      name: 'size',
      type: "'hero' | 'lead'",
      default: "'lead'",
      description: 'Hero is 32 and used once per screen. Lead is 20.'
    },
    {
      name: 'layout',
      type: "'rows' | 'columns'",
      default: "'rows'",
      description: 'Supporting values as rows under the lead, or side by side.'
    },
    {
      name: 'items',
      type: 'StatItem[]',
      description:
        'At most two supporting values: label, value, unit, and a meter from 0 to 1 or a trend to draw. Never the lead again.'
    },
    { name: 'chart', type: 'Snippet', description: 'A chart under the leading value.' },
    {
      name: 'chartHeight',
      type: 'number',
      default: '48',
      description: 'Height the chart keeps in every state, so nothing moves.'
    },
    {
      name: 'status',
      type: "'ready' | 'loading' | 'error' | 'stale'",
      default: "'ready'",
      description:
        'Loading shows placeholders. Error says it could not load. Stale mutes the last values.'
    },
    { name: 'onretry', type: '() => void', description: 'Shows Try again when the load failed.' },
    { name: 'asOf', type: 'string', description: 'When a stale value was read, such as 23:41.' },
    {
      name: 'missing',
      type: 'string',
      default: "'No data yet'",
      description: 'Shown for a null value. An item can set its own.'
    },
    { name: 'failed', type: 'string', description: 'The sentence for a failed load.' },
    {
      name: 'warnAt',
      type: 'number',
      default: '0.8',
      description: 'A meter turns amber from this share.'
    },
    {
      name: 'errorAt',
      type: 'number',
      default: '0.9',
      description: 'A meter turns red from this share.'
    },
    { name: 'class', type: 'string', description: 'Extra classes on the group.' }
  ];

  const trend = [4, 6, 5, 8, 7, 9, 12, 10, 11, 14, 13, 15];
  const items = [
    { label: 'CPU', value: '1.7', unit: 'of 2 cores', meter: 0.85 },
    { label: 'Disk', value: '18.6', unit: 'of 20 GB', meter: 0.93 }
  ];
</script>

<ComponentDoc
  title="Stat group"
  {props}
  guide={['Lead with one value and mute the rest.', 'Give four values the same size.']}
>
  <StateGrid columns={2}>
    <State label="Hero with a chart" align="fill">
      <Card>
        <StatGroup
          label="Requests"
          value="214"
          unit="/s"
          size="hero"
          detail="12% more than yesterday"
        >
          {#snippet chart()}<Sparkline values={trend} height={48} label="Requests" />{/snippet}
        </StatGroup>
      </Card>
    </State>
    <State label="Lead with meters" align="fill">
      <Card><StatGroup label="Memory" value="78%" unit="of 4 GB" {items} /></Card>
    </State>
    <State label="Trends" align="fill">
      <Card>
        <StatGroup
          label="Error rate"
          value="0.2"
          unit="%"
          detail="Up since the last deploy"
          tone="warning"
          items={[
            { label: '4xx', value: '12', unit: '/min', trend: [3, 4, 2, 5, 4, 6, 12] },
            { label: '5xx', value: '1', unit: '/min', trend: [0, 0, 1, 0, 0, 0, 1] }
          ]}
        />
      </Card>
    </State>
    <State label="Columns" align="fill">
      <Card><StatGroup label="Memory" value="78%" unit="of 4 GB" layout="columns" {items} /></Card>
    </State>
    <State label="Narrow" align="fill">
      <div class="w-48">
        <Card><StatGroup label="Memory" value="78%" unit="of 4 GB" {items} /></Card>
      </div>
    </State>
    <State label="Loading" align="fill">
      <Card>
        <StatGroup label="Requests" value="214" status="loading" {items}>
          {#snippet chart()}<Sparkline values={trend} height={48} label="Requests" />{/snippet}
        </StatGroup>
      </Card>
    </State>
    <State label="Nothing yet" align="fill">
      <Card>
        <StatGroup
          label="Requests"
          value={null}
          missing="No requests yet"
          items={[{ label: 'CPU', value: null, meter: null }]}
        >
          {#snippet chart()}<Sparkline values={trend} height={48} label="Requests" />{/snippet}
        </StatGroup>
      </Card>
    </State>
    <State label="Failed" align="fill">
      <Card>
        <StatGroup label="Requests" value="214" status="error" onretry={() => {}} {items}>
          {#snippet chart()}<Sparkline values={trend} height={48} label="Requests" />{/snippet}
        </StatGroup>
      </Card>
    </State>
    <State label="Stale" align="fill">
      <Card>
        <StatGroup label="Requests" value="214" unit="/s" status="stale" asOf="23:41" {items}>
          {#snippet chart()}<Sparkline values={trend} height={48} label="Requests" />{/snippet}
        </StatGroup>
      </Card>
    </State>
    <State label="Long text" align="fill">
      <div class="w-56">
        <Card>
          <StatGroup
            label="Requests to the storefront in every region"
            value="1,276,747,120"
            unit="requests since midnight"
            detail="12% more than the same time yesterday"
            items={[
              { label: 'Largest response body', value: '318', unit: 'of 500 GB', meter: 0.64 }
            ]}
          />
        </Card>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Card><StatGroup label="Memory" value="78%" unit="of 4 GB" {items} /></Card>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full grid-cols-2 gap-4">
      <Card><Metric label="CPU" value="0.4" /></Card>
      <Card><Metric label="Memory" value="3.1" /></Card>
      <Card><Metric label="Disk" value="18.6" /></Card>
      <Card><Metric label="Pods" value="3" /></Card>
    </div>
  {/snippet}
</ComponentDoc>
