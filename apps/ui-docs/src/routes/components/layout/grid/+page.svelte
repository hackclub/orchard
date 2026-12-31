<script lang="ts">
  import { Card, Grid, GridCell } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'align',
      type: "'stretch' | 'start'",
      default: "'stretch'",
      description: 'Stretch gives cards in a row one height. Start lets each keep its own.'
    },
    { name: 'children', type: 'Snippet', description: 'Grid cells.' },
    {
      name: 'span',
      type: '3 | 4 | 5 | 6 | 7 | 8 | 9 | 12',
      default: '12',
      description: 'On GridCell: columns of 12 it takes from 960 wide.'
    },
    {
      name: 'md',
      type: '3 | 4 | 5 | 6 | 7 | 8 | 9 | 12',
      description: 'On GridCell: columns of 12 between 720 and 960. The same as span when left out.'
    },
    {
      name: 'sm',
      type: '3 | 6',
      description:
        'On GridCell: columns of 6 between 480 and 720. A span of 3, 4 or 6 takes half, the others the full row.'
    },
    {
      name: 'rows',
      type: '1 | 2 | 3',
      default: '1',
      description: 'On GridCell: rows it takes, for a tall cell beside two short ones.'
    },
    {
      name: 'fill',
      type: 'boolean',
      default: 'false',
      description: 'On GridCell: what is inside grows to the height of the row.'
    }
  ];
</script>

<ComponentDoc
  title="Grid"
  {props}
  guide={['Use one of the five splits.', 'Give a card a width of its own.']}
>
  <StateGrid columns={1}>
    <State label="8 and 4" align="fill">
      <Grid>
        <GridCell span={8} sm={6} fill><Card title="Requests">The hero</Card></GridCell>
        <GridCell span={4} sm={6} fill><Card title="Usage">What supports it</Card></GridCell>
      </Grid>
    </State>
    <State label="6 and 6" align="fill">
      <Grid>
        <GridCell span={6} fill><Card title="Restarts">6</Card></GridCell>
        <GridCell span={6} fill><Card title="Warnings">6</Card></GridCell>
      </Grid>
    </State>
    <State label="4, 4 and 4" align="fill">
      <Grid>
        <GridCell span={4} fill><Card title="CPU">4</Card></GridCell>
        <GridCell span={4} fill><Card title="Memory">4</Card></GridCell>
        <GridCell span={4} sm={6} fill><Card title="Network">4</Card></GridCell>
      </Grid>
    </State>
    <State label="5 and 7" align="fill">
      <Grid>
        <GridCell span={5} fill><Card title="Deploys">The list</Card></GridCell>
        <GridCell span={7} fill><Card title="Deploy">The chosen one</Card></GridCell>
      </Grid>
    </State>
    <State label="Two rows beside one" align="fill">
      <Grid>
        <GridCell span={8} sm={6} rows={2} fill><Card title="Logs">Two rows high</Card></GridCell>
        <GridCell span={4} sm={6} fill><Card title="Pods">One row</Card></GridCell>
        <GridCell span={4} sm={6} fill><Card title="Checks">One row</Card></GridCell>
      </Grid>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Grid>
        <GridCell span={8} sm={6} fill><Card title="Requests">8</Card></GridCell>
        <GridCell span={4} sm={6} fill><Card title="Usage">4</Card></GridCell>
      </Grid>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full grid-cols-2 gap-4">
      <Card title="CPU">1</Card>
      <Card title="Memory">2</Card>
      <Card title="Pods">3</Card>
      <Card title="Disk">4</Card>
    </div>
  {/snippet}
</ComponentDoc>
