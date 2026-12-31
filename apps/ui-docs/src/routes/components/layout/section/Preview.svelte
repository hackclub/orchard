<script lang="ts">
  import { Button, List, ListRow, Section } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-md">
  <Section title="Restore points" count={2} detail="4.2 GB">
    {#snippet actions()}<Button size="sm">Back up now</Button>{/snippet}
    <List label="Restore points">
      <ListRow title="Today at 02:00" trailing="4.2 GB" />
      <ListRow title="Yesterday at 02:00" trailing="4.1 GB" />
    </List>
  </Section>
</div>
