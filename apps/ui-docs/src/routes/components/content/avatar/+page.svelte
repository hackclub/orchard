<script lang="ts">
  import { Bot } from 'lucide-svelte';
  import { Avatar, tip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'user',
      type: 'AvatarUser | null',
      description: 'Image, then initials from the name, username or email.'
    },
    { name: 'seed', type: 'string', description: 'Text to take initials from without a user.' },
    { name: 'size', type: 'number', default: '32', description: 'Width and height in pixels.' },
    {
      name: 'shape',
      type: "'person' | 'organization'",
      default: "'person'",
      description: 'A circle for a person, a rounded square for an organization.'
    },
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
      description: 'Drawn in place of the initials. Receives the classes that shape it.'
    }
  ];

  const picture = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="teal"/><circle cx="32" cy="25" r="11" fill="white"/><path d="M10 64a22 22 0 0 1 44 0" fill="white"/></svg>'
  )}`;
  const logo = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="indigo"/><path d="M16 28h32v20H16z" fill="white"/><path d="M12 28l6-12h28l6 12z" fill="gold"/></svg>'
  )}`;
  const sizes = [20, 24, 32, 40, 64];
  const sizeList = sizes.join(', ');
  const longName = 'Wilhelmina Featherstonehaugh-Cholmondeley of the Platform Infrastructure Team';
</script>

<ComponentDoc
  title="Avatar"
  {props}
  guide={['Put the name beside a small avatar.', 'Expect initials alone to name someone.']}
>
  <StateGrid>
    <State label="Image">
      <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} size={40} alt="Ada Lovelace" />
    </State>
    <State label="Initials">
      <Avatar user={{ name: 'Ada Lovelace' }} size={40} alt="Ada Lovelace" />
    </State>
    <State label="Image that fails">
      <Avatar
        user={{ name: 'Grace Hopper', imageUrl: 'data:image/png;base64,AAAA' }}
        size={40}
        alt="Grace Hopper"
      />
    </State>
    <State label="From an email">
      <Avatar user={{ email: 'alan.turing@example.com' }} size={40} alt="Alan Turing" />
    </State>
    <State label="From a seed"><Avatar seed="platform" size={40} alt="Platform team" /></State>
    <State label="Nobody"><Avatar size={40} alt="Unassigned" /></State>
    <State label="Custom fallback">
      <Avatar size={40}>
        {#snippet fallback()}
          <span class="grid size-10 place-items-center rounded-control bg-active text-muted">
            <Bot size={20} />
          </span>
        {/snippet}
      </Avatar>
    </State>
    <State label="Image, default size">
      <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} />
    </State>
    <State label="Initials, default size">
      <Avatar user={{ name: 'Ada Lovelace' }} />
    </State>
    <State label="Image at {sizeList} px">
      <div class="flex flex-wrap items-center gap-2">
        {#each sizes as size (size)}
          <Avatar user={{ name: 'Ada Lovelace', imageUrl: picture }} {size} />
        {/each}
      </div>
    </State>
    <State label="Initials at {sizeList} px">
      <div class="flex flex-wrap items-center gap-2">
        {#each sizes as size (size)}<Avatar user={{ name: 'Ada Lovelace' }} {size} />{/each}
      </div>
    </State>
    <State label="Organization logo at {sizeList} px">
      <div class="flex flex-wrap items-center gap-2">
        {#each sizes as size (size)}
          <Avatar user={{ name: 'Corner Shop', imageUrl: logo }} {size} shape="organization" />
        {/each}
      </div>
    </State>
    <State label="Organization initials at {sizeList} px">
      <div class="flex flex-wrap items-center gap-2">
        {#each sizes as size (size)}
          <Avatar user={{ name: 'Corner Shop' }} {size} shape="organization" />
        {/each}
      </div>
    </State>
    <State label="Beside a long name">
      <div class="flex w-full min-w-0 items-center gap-2" data-allow-clip>
        <Avatar user={{ name: longName }} class="shrink-0" />
        <span class="truncate text-body text-fg" {@attach tip(() => longName)}>{longName}</span>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="flex items-center gap-2 text-body text-fg">
      <Avatar user={{ name: 'Ada Lovelace' }} size={28} /> Ada Lovelace
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="flex gap-2">
      <Avatar user={{ name: 'Ada Lovelace' }} size={28} />
      <Avatar user={{ name: 'Alan Lee' }} size={28} />
    </div>
  {/snippet}
</ComponentDoc>
