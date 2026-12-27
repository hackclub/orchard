<script lang="ts">
  import { RemoteImg, Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { cover } from '../../lists/art';
  import { logo } from '../samples';

  const props = [
    { name: 'src', type: 'string', description: 'The picture. It fades in once it has loaded.' },
    { name: 'alt', type: 'string', description: 'Text for screen readers.' },
    {
      name: 'eager',
      type: 'boolean',
      default: 'false',
      description: 'Loads straight away, for the top of a page.'
    },
    {
      name: 'onerror',
      type: '() => void',
      description: 'Runs when the picture fails, which also removes it.'
    },
    { name: 'class, style', type: 'string', description: 'For its size and shape.' }
  ];

  let failed = $state(false);
  let turn = $state(0);
</script>

<ComponentDoc
  title="Remote img"
  {props}
  guide={[
    'Give it a size, so nothing moves when it loads.',
    'Use it for icons that ship with the app.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Loaded">
      <RemoteImg src={logo} class="size-12" />
    </State>
    <State label="Wide" align="fill">
      <RemoteImg src={cover} class="h-32 w-full rounded-card object-cover" />
    </State>
    <State label="Fails to load">
      {#if failed}<p class="text-body text-muted">No picture</p>{:else}<RemoteImg
          src="data:image/png;base64,AAAA"
          class="size-12"
          onerror={() => (failed = true)}
        />{/if}
    </State>
    <State label="Fades in">
      <div class="grid gap-3">
        <div class="size-12">
          {#key turn}<RemoteImg src={`${logo}?${turn}`} class="size-12" />{/key}
        </div>
        <Button size="sm" onclick={() => (turn += 1)}>Load again</Button>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="flex items-center gap-3">
      <RemoteImg src={logo} class="size-8" />cms
    </div>{/snippet}
  {#snippet bad()}<div class="flex items-center gap-3">
      <RemoteImg src={logo} class="h-14 w-8" />cms
    </div>{/snippet}
</ComponentDoc>
