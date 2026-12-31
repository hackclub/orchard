<script lang="ts">
  import { Card, Grid, GridCell } from '@orchardlabs/ui';
</script>

<div class="w-full">
  <Grid>
    <GridCell span={8} sm={6}><Card title="Requests">8 columns</Card></GridCell>
    <GridCell span={4} sm={6}><Card title="Usage">4 columns</Card></GridCell>
    <GridCell span={4}><Card title="CPU">4</Card></GridCell>
    <GridCell span={4}><Card title="Memory">4</Card></GridCell>
    <GridCell span={4} sm={6}><Card title="Network">4</Card></GridCell>
  </Grid>
</div>
