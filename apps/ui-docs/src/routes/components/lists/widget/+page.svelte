<script lang="ts">
  import { IconButton, Metric, List, ListRow, Widget } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Maximize2, RefreshCw } from 'lucide-svelte';
  import Spark from '../Spark.svelte';

  const props = [
    { name: 'title', type: 'string', description: 'Heading, and the name of the section.' },
    {
      name: 'meta',
      type: 'string | Snippet',
      description: 'Fact or small buttons at the end of the header.'
    },
    {
      name: 'fill',
      type: 'boolean',
      default: 'false',
      description: 'Takes the height left in a flex column and scrolls inside.'
    },
    { name: 'class', type: 'string', description: 'Extra classes on the section.' }
  ];

  const errors = [
    'Connection refused by orders-primary',
    'Request timed out after 30s',
    'Payment provider returned 502',
    'Session store is full',
    'Image resize ran out of memory',
    'Webhook signature did not match'
  ];
</script>

<ComponentDoc
  title="Widget"
  {props}
  guide={['Answer one question in each widget.', 'Put unrelated facts in one widget.']}
>
  <StateGrid columns={2}>
    <State label="Text in the header" align="fill">
      <Widget title="Requests" meta="Last hour">
        <Metric label="Per second" value="214" detail="12% more than yesterday" />
      </Widget>
    </State>
    <State label="Buttons in the header" align="fill">
      <Widget title="Error rate">
        {#snippet meta()}
          <IconButton size="sm" icon={RefreshCw} label="Refresh" />
          <IconButton size="sm" icon={Maximize2} label="Expand" />
        {/snippet}
        <div class="text-muted"><Spark values={[2, 3, 2, 5, 9, 4, 3, 2, 2, 1]} height={56} /></div>
      </Widget>
    </State>
    <State label="Fill" align="fill">
      <div class="flex h-56 flex-col">
        <Widget title="Latest errors" meta="6 today" fill>
          <List inset={false} label="Latest errors">
            {#each errors as error, i (error)}
              <ListRow flush title={error} trailing="{i + 1}h ago" />
            {/each}
          </List>
        </Widget>
      </div>
    </State>
    <State label="Without a title" align="fill">
      <Widget><Metric label="Uptime" value="99.98" unit="%" detail="Last 30 days" /></Widget>
    </State>
    <State label="Long title" align="fill">
      <Widget title="Requests by country, region and edge location" meta="Last 30 days">
        <Metric label="Countries" value="64" />
      </Widget>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Widget title="Memory" meta="Now"><Metric label="In use" value="318" unit="MB" /></Widget>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Widget title="Overview">
        <Metric label="Memory" value="318" unit="MB" />
        <Metric label="Members" value="7" />
        <Metric label="Next invoice" value="€42" />
      </Widget>
    </div>
  {/snippet}
</ComponentDoc>
