<script lang="ts">
  import { Avatar, ItemLabel, StatusBadge, Table, resourceStatus } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'Required. The name.' },
    { name: 'detail', type: 'string | Snippet', description: 'Line under the name.' },
    { name: 'leading', type: 'Snippet', description: 'Avatar or icon before the text.' },
    {
      name: 'wrap',
      type: 'boolean',
      default: 'false',
      description: 'Wraps long text. Without it, the text is cut and shows in full on hover.'
    },
    { name: 'done', type: 'boolean', default: 'false', description: 'Strikes a finished item.' },
    { name: 'mono', type: 'boolean', default: 'false', description: 'For ids and image names.' }
  ];
  const columns = [
    { id: 'name', label: 'App' },
    { id: 'region', label: 'Region' }
  ];
  const rows = [
    { name: 'checkout-api', region: 'Helsinki' },
    { name: 'invoice-export-for-the-northern-warehouses', region: 'Ashburn' }
  ];
</script>

<ComponentDoc
  title="Item label"
  {props}
  guide={['Put one more fact under the name.', 'List everything about the item.']}
>
  <StateGrid columns={2}>
    <State label="Name"><ItemLabel title="checkout-api" /></State>
    <State label="Detail"><ItemLabel title="checkout-api" detail="Deployed 2h ago" /></State>
    <State label="Leading">
      <ItemLabel title="Marlowe Reyes" detail="marlowe@example.com">
        {#snippet leading()}<Avatar user={{ name: 'Marlowe Reyes' }} size={32} />{/snippet}
      </ItemLabel>
    </State>
    <State label="Status under the name">
      <ItemLabel title="checkout-api">
        {#snippet detail()}<StatusBadge
            variant="plain"
            meta={resourceStatus('running')}
          />{/snippet}
      </ItemLabel>
    </State>
    <State label="Done"><ItemLabel title="Rotate the database password" done /></State>
    <State label="Mono"><ItemLabel title="postgres:17-alpine" mono /></State>
    <State label="Cut">
      <div data-allow-clip class="w-48 min-w-0">
        <ItemLabel title={rows[1].name} detail="Deployed by the nightly export job" />
      </div>
    </State>
  </StateGrid>
  <StateGrid columns={1}>
    <State label="In a table, wrapped" align="fill">
      <div class="max-w-80">
        <Table {columns} {rows} rowKey={(row) => row.name}>
          {#snippet cell(row, column)}
            {#if column.id === 'name'}
              <ItemLabel title={row.name} detail="Deployed 2h ago" wrap />
            {:else}{row.region}{/if}
          {/snippet}
        </Table>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<ItemLabel title="checkout-api" detail="Deployed 2h ago" />{/snippet}
  {#snippet bad()}
    <ItemLabel title="checkout-api" detail="Helsinki, 2 copies, 512 MB, deployed 2h ago by Ines" />
  {/snippet}
</ComponentDoc>
