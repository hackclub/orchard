<script lang="ts">
  import { Card, Grid, GridCell } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-xs">
  <Grid>
    <GridCell span={12}><Card padding="sm">Requests</Card></GridCell>
    <GridCell span={6}><Card padding="sm">CPU</Card></GridCell>
    <GridCell span={6}><Card padding="sm">Memory</Card></GridCell>
  </Grid>
</div>
