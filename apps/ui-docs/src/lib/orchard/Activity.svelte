<script lang="ts">
  import Identicon from './Identicon.svelte';
  import Tile from './Tile.svelte';
  import Widget from './Widget.svelte';

  const builds = [
    { app: 'shipwright', message: 'Fix navbar overflow', when: '5m ago' },
    { app: 'mailer', message: 'Retry Slack posts on 429', when: '16m ago' },
    { app: 'game-server', message: 'Manual deploy', when: '21m ago' }
  ];
</script>

<Widget title="Needs attention">
  <div class="flex items-center gap-3">
    <Tile kind="app" />
    <div class="min-w-0">
      <p class="truncate text-body text-fg">worker</p>
      <p class="text-caption font-semibold text-error">Crashing</p>
    </div>
  </div>
</Widget>

<Widget title="Recent builds">
  {#snippet meta()}Today{/snippet}
  <div class="flex items-center gap-3">
    <Identicon name="api" size={36} />
    <div class="min-w-0 flex-1">
      <p class="truncate text-body font-medium text-fg">api</p>
      <p class="truncate text-callout text-muted">Bump prisma to 6.4</p>
    </div>
    <span class="text-callout text-muted tabular-nums">58s</span>
  </div>
  <ul class="grid grid-cols-1 gap-3 border-t border-edge pt-3">
    {#each builds as build (build.app)}
      <li class="flex items-center gap-3 text-callout">
        <Identicon name={build.app} size={24} />
        <span class="shrink-0 text-fg">{build.app}</span>
        <span class="min-w-0 flex-1 truncate text-muted">{build.message}</span>
        <span class="shrink-0 text-caption text-muted tabular-nums">{build.when}</span>
      </li>
    {/each}
  </ul>
</Widget>
