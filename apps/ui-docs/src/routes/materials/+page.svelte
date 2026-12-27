<script lang="ts">
  import source from '../../../../../packages/ui/docs/materials.md?raw';
  import Block from '$lib/Block.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';

  const samples: Record<string, { title: string; detail: string; edge?: string }> = {
    thin: { title: 'Orchard in October', detail: '24 photos' },
    regular: { title: 'storefront-web', detail: 'Deployed 4 minutes ago' },
    thick: { title: 'Database backup', detail: 'Last backup finished at 09:42' },
    chrome: { title: 'Your apps', detail: 'Hack Club', edge: 'bottom' }
  };
  const materials = source
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => line.split('|').map((cell) => cell.trim().replaceAll('`', '')))
    .map(([, name, where]) => ({ name, where, ...samples[name] }));

  const swatches = [
    '--accent-solid',
    '--status-success-solid',
    '--status-warning-solid',
    '--status-error-solid',
    '--status-info-solid',
    '--status-deploy-solid'
  ];
  const text = [
    'The build picked up 14 changed files and reused the cache for the rest. Two workers restarted after the memory limit went up to 512 MB.',
    'Traffic moved to the new release at 09:41. The old one kept answering for 30 seconds, then stopped with no open requests.',
    'A certificate for shop.example.com was renewed and is valid for 90 days. DNS records match in all 3 regions.',
    'The nightly export wrote 1,284 rows to storage in 6 seconds. The next one runs at 02:00.'
  ];
</script>

<svelte:head><title>Materials - Orchard Design System</title></svelte:head>

<Page title="Materials">
  {#snippet actions()}<CopyText text={source} label="Copy materials guide" />{/snippet}
  <Block label="Materials">
    <div class="stages">
      {#each materials as { name, where, title, detail, edge } (name)}
        <section aria-labelledby="material-{name}">
          <h2 id="material-{name}" class="text-title-3 text-fg capitalize">{name}</h2>
          <p class="text-callout text-muted">{where}</p>
          <div class="stage" tabindex="0" role="region" aria-label="{name} over content">
            <div class="content">
              {#each text as paragraph, i (i)}
                <div class="blocks" aria-hidden="true">
                  <i style:background="white"></i>
                  {#each swatches as swatch (swatch)}<i style:background="var({swatch})"></i>{/each}
                  <i style:background="black"></i>
                </div>
                <p>{paragraph}</p>
              {/each}
            </div>
            <div class="surface" data-material={name} data-material-edge={edge}>
              <p class="title">{title}</p>
              <p class="detail">{detail}</p>
            </div>
          </div>
        </section>
      {/each}
    </div>
  </Block>
</Page>

<style>
  .stages {
    display: grid;
    gap: var(--gap-section) var(--gap-group);
  }
  section {
    min-width: 0;
  }
  .stage {
    display: grid;
    height: 20rem;
    margin-top: var(--gap-row);
    overflow-y: auto;
    border: 1px solid var(--border-default);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
  }
  .stage > * {
    grid-area: 1 / 1;
    min-width: 0;
  }
  .content {
    display: grid;
    gap: var(--gap-card);
    padding: var(--card-pad);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .blocks {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .blocks i {
    height: 3rem;
  }
  .surface {
    position: sticky;
    top: 5.5rem;
    align-self: start;
    justify-self: center;
    padding: var(--card-pad);
    corner-shape: var(--corner);
  }
  .title {
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
  }
  .detail {
    color: var(--material-text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  [data-material='thin'] {
    padding: var(--space-2) var(--space-3);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
  }
  [data-material='regular'] {
    width: 15rem;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    box-shadow: var(--shadow-glass);
  }
  [data-material='thick'] {
    width: min(20rem, 100% - 2 * var(--space-4));
    padding: var(--space-6);
    border-radius: calc(var(--radius-sheet) * var(--corner-scale));
    box-shadow: var(--shadow-glass);
  }
  [data-material='chrome'] {
    top: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
    width: 100%;
    height: var(--bar-height);
    padding-block: 0;
  }
  @media (width >= 64rem) {
    .stages {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
