<script lang="ts">
  import { Button, List, ListRow, SectionTitle } from '@orchardlabs/ui';
</script>

<div class="grid w-full max-w-md gap-3">
  <SectionTitle title="Restore points" size="md" count={2}>
    {#snippet actions()}<Button size="sm">Back up now</Button>{/snippet}
  </SectionTitle>
  <List label="Restore points">
    <ListRow title="Today at 02:00" trailing="4.2 GB" />
    <ListRow title="Yesterday at 02:00" trailing="4.1 GB" />
  </List>
</div>
