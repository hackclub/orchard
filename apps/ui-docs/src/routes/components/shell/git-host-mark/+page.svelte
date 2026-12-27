<script lang="ts">
  import { GitHostMark, gitHostOf } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'host',
      type: "'github' | 'gitlab' | 'codeberg' | 'gitea' | 'bitbucket' | 'generic'",
      description: 'Which logo to draw. gitHostOf(provider, address) picks it.'
    },
    { name: 'size', type: 'number', default: '16', description: 'Width and height in pixels.' }
  ];

  const hosts = [
    ['github', 'GitHub'],
    ['gitlab', 'GitLab'],
    ['codeberg', 'Codeberg'],
    ['gitea', 'Gitea'],
    ['bitbucket', 'Bitbucket'],
    ['generic', 'Any other host']
  ] as const;
</script>

<ComponentDoc
  title="Git host mark"
  {props}
  guide={['Keep the name of the host beside it.', 'Use the logo as the only label.']}
>
  <StateGrid columns={2}>
    <State align="start" label="Hosts">
      <div class="flex flex-col gap-3">
        {#each hosts as [host, name] (host)}
          <span class="flex items-center gap-2 text-callout"><GitHostMark {host} />{name}</span>
        {/each}
      </div>
    </State>
    <State align="start" label="Large">
      <div class="flex flex-wrap items-center gap-4">
        {#each hosts as [host] (host)}<GitHostMark {host} size={32} />{/each}
      </div>
    </State>
    <State align="start" label="Picked from an address">
      <span class="flex items-center gap-2 text-callout"
        ><GitHostMark host={gitHostOf('gitea', 'codeberg.org')} />codeberg.org</span
      >
    </State>
  </StateGrid>

  {#snippet good()}<span class="flex items-center gap-2"
      ><GitHostMark host="gitlab" />gitlab.com</span
    >{/snippet}
  {#snippet bad()}<GitHostMark host="gitlab" />{/snippet}
</ComponentDoc>
