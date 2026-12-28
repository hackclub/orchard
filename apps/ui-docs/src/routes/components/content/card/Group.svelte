<script lang="ts">
  import { Button, Card, group, reflow } from '@orchardlabs/ui';
  import { cover } from '../../lists/art';

  const all = [
    { id: 'storefront', name: 'Storefront', note: 'shop.example.com' },
    { id: 'checkout', name: 'Checkout API', note: 'api.example.com' },
    { id: 'reports', name: 'Nightly reports', note: 'Runs at 02:00' }
  ];
  let shown = $state(all);
</script>

<div class="grid w-full gap-4">
  <div
    class="grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] gap-4"
    data-testid="card-group"
    {@attach group('dim')}
    {@attach reflow()}
  >
    {#each shown as project (project.id)}
      <Card padding="sm" href="#{project.id}">
        <span class="picture" data-lift-media>
          <img src={cover} alt="" width="400" height="200" data-lift-picture />
        </span>
        <span class="mt-3 block truncate text-body font-medium text-fg">{project.name}</span>
        <span class="block truncate text-callout text-muted">{project.note}</span>
      </Card>
    {/each}
  </div>
  <div class="flex gap-2">
    <Button size="sm" disabled={!shown.length} onclick={() => (shown = shown.slice(1))}
      >Remove first</Button
    >
    <Button size="sm" disabled={shown.length === all.length} onclick={() => (shown = all)}
      >Restore</Button
    >
  </div>
</div>

<style>
  .picture {
    display: block;
    overflow: clip;
    border-radius: calc(var(--radius-inner) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  img {
    width: 100%;
    height: 6rem;
    object-fit: cover;
  }
</style>
