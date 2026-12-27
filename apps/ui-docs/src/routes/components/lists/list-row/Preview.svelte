<script lang="ts">
  import { Avatar, MenuItem, HoverActions, List, ListRow } from '@orchardlabs/ui';

  const people = [
    { name: 'Marlowe Reyes', email: 'marlowe@example.com', seen: 'Active now' },
    { name: 'Ines Okafor', email: 'ines@example.com', seen: '2h ago' }
  ];
</script>

<div class="w-full max-w-md">
  <List label="Members">
    {#each people as person (person.email)}
      <ListRow
        title={person.name}
        subtitle={person.email}
        trailing={person.seen}
        href="#{person.email}"
      >
        {#snippet leading()}<Avatar user={person} size={32} />{/snippet}
        {#snippet actions()}
          <HoverActions layout="inline" label="Actions for {person.name}">
            {#snippet menu()}
              <MenuItem>Change role</MenuItem>
              <MenuItem danger>Remove member</MenuItem>
            {/snippet}
          </HoverActions>
        {/snippet}
      </ListRow>
    {/each}
  </List>
</div>
