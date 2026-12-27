<script lang="ts">
  import { Avatar, ItemLabel } from '@orchardlabs/ui';

  const person = { name: 'Marlowe Reyes', email: 'marlowe@example.com' };
</script>

<ItemLabel title={person.name} detail={person.email}>
  {#snippet leading()}<Avatar user={person} size={32} />{/snippet}
</ItemLabel>
