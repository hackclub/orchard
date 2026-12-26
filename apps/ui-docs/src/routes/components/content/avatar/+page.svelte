<script lang="ts">
  import { Bot } from 'lucide-svelte';
  import { Avatar } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Avatar } from '@orchardlabs/ui';

  let { user } = $props();
${'</'}script>

<Avatar {user} size={32} alt={user.name} />`;

  const props = [
    {
      name: 'user',
      type: 'AvatarUser | null',
      description: 'Image, then initials from the name, username or email.'
    },
    { name: 'seed', type: 'string', description: 'Text to take initials from without a user.' },
    { name: 'size', type: 'number', default: '32', description: 'Width and height in pixels.' },
    {
      name: 'alt',
      type: 'string',
      default: "''",
      description: 'Name for screen readers. Leave empty when the name is beside it.'
    },
    {
      name: 'loading',
      type: "'eager' | 'lazy'",
      default: "'eager'",
      description: 'Use lazy in long lists.'
    },
    {
      name: 'fallback',
      type: 'Snippet',
      description: 'Drawn in place of the initials.'
    }
  ];

  const picture = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="teal"/><circle cx="32" cy="25" r="11" fill="white"/><path d="M10 64a22 22 0 0 1 44 0" fill="white"/></svg>'
  )}`;
  const sizes = [20, 24, 32, 40, 64];
  const sizeList = sizes.join(', ');
  const longName = 'Wilhelmina Featherstonehaugh-Cholmondeley of the Platform Infrastructure Team';
</script>

<ComponentDoc
  title="Avatar"
  description="A person or a team. Falls back to initials when there is no image or it fails."
  {usage}
  {props}
>
  <StateGrid>
    <State label="image">
      <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} size={40} alt="Ada Lovelace" />
    </State>
    <State label="initials">
      <Avatar user={{ name: 'Ada Lovelace' }} size={40} alt="Ada Lovelace" />
    </State>
    <State label="image that fails">
      <Avatar
        user={{ name: 'Grace Hopper', imageUrl: 'data:image/png;base64,AAAA' }}
        size={40}
        alt="Grace Hopper"
      />
    </State>
    <State label="from an email">
      <Avatar user={{ email: 'alan.turing@example.com' }} size={40} alt="Alan Turing" />
    </State>
    <State label="from a seed"><Avatar seed="platform" size={40} alt="Platform team" /></State>
    <State label="nobody"><Avatar size={40} alt="Unassigned" /></State>
    <State label="custom fallback">
      <Avatar size={40}>
        {#snippet fallback()}
          <span class="grid size-10 place-items-center rounded-control bg-active text-muted">
            <Bot size={20} />
          </span>
        {/snippet}
      </Avatar>
    </State>
    <State label="image, default size">
      <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} class="shrink-0" />
    </State>
    <State label="initials, default size">
      <Avatar user={{ name: 'Ada Lovelace' }} class="shrink-0" />
    </State>
    <State label="image at {sizeList} px">
      <div class="flex items-center gap-2">
        {#each sizes as size (size)}
          <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} {size} />
        {/each}
      </div>
    </State>
    <State label="initials at {sizeList} px">
      <div class="flex items-center gap-2">
        {#each sizes as size (size)}<Avatar user={{ name: 'Ada Lovelace' }} {size} />{/each}
      </div>
    </State>
    <State label="beside a long name">
      <div class="flex w-full min-w-0 items-center gap-2" data-allow-clip>
        <Avatar user={{ name: longName }} class="shrink-0" />
        <span class="truncate text-body text-fg" title={longName}>{longName}</span>
      </div>
    </State>
  </StateGrid>
</ComponentDoc>
