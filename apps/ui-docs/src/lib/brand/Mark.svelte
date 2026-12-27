<script lang="ts">
  import { IconButton, StatusBadge, Switch, Button, resourceStatus } from '@orchardlabs/ui';
  import { DEFAULT_THEME, themeVars } from '@orchardlabs/ui/tokens';
  import { Pause, Play } from 'lucide-svelte';

  const ring =
    'M54.0025 18.5359C56.5651 25.5766 54.0659 33.2235 48.3656 37.4967C48.7562 44.6101 44.5049 51.44 37.4641 54.0026C30.4233 56.5652 22.7752 54.0666 18.5021 48.3661C11.3891 48.7562 4.55993 44.5045 1.99747 37.4642C-0.565038 30.4238 1.93287 22.7759 7.63264 18.5026C7.24243 11.3895 11.4954 4.56003 18.5358 1.99753C25.5761 -0.564934 33.2228 1.93361 37.4962 7.63315C44.6097 7.24236 51.4399 11.495 54.0025 18.5359Z M48.802 20.4287C46.7767 14.8641 40.753 11.9111 35.1562 13.6323C34.9755 13.6879 34.795 13.748 34.6153 13.8134C34.5499 13.6337 34.48 13.4569 34.4064 13.2827C32.1274 7.88886 25.9933 5.17268 20.4287 7.19803C14.8641 9.22338 11.911 15.247 13.6323 20.8438C13.6879 21.0246 13.7479 21.205 13.8133 21.3847C13.6336 21.4501 13.4568 21.5201 13.2826 21.5937C7.8888 23.8727 5.17262 30.0068 7.19797 35.5714C9.28874 41.3157 15.6403 44.2775 21.3846 42.1867C23.4754 47.931 29.827 50.8928 35.5713 48.8021C41.3156 46.7113 44.2774 40.3597 42.1867 34.6154C47.931 32.5246 50.8928 26.1731 48.802 20.4287Z';
  const petals = [
    { x: 24.2143, y: 17.5991 },
    { x: 38.401, y: 24.2144 },
    { x: 17.599, y: 31.7856 },
    { x: 31.7857, y: 38.4009 }
  ];
  const at = (value: number) => `${((value - 5.5358 - 0.992) / 54.0162) * 100}%`;
  const light = Object.entries(themeVars(DEFAULT_THEME, 'light'))
    .map(([name, value]) => `${name}:${value}`)
    .join(';');

  let on = $state(true);
  let playing = $state(false);
  let deploying = $state(false);

  function deploy() {
    deploying = true;
    setTimeout(() => (deploying = false), 1800);
  }
</script>

<div class="relative aspect-square w-full" data-scheme="light" style={light}>
  <svg viewBox="0.9918 0.992 54.0162 54.0163" class="size-full" aria-hidden="true">
    <path d={ring} fill="#fff" fill-rule="evenodd" />
  </svg>
  {#each petals as petal, i (i)}
    <div class="petal" style:left={at(petal.x)} style:top={at(petal.y)}>
      {#if i === 0}
        <Button variant="primary" loading={deploying} onclick={deploy}>Deploy</Button>
      {:else if i === 1}
        <Switch bind:checked={on} aria-label="Example switch" />
      {:else if i === 2}
        <StatusBadge
          meta={deploying ? resourceStatus('running', 'building') : resourceStatus('running')}
        />
      {:else}
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? 'Pause' : 'Play'}
          size="lg"
          variant="secondary"
          onclick={() => (playing = !playing)}
        />
      {/if}
    </div>
  {/each}
</div>

<style>
  .petal {
    position: absolute;
    display: grid;
    place-items: center;
    width: 20.4969%;
    aspect-ratio: 1;
    border-radius: 999px;
    background: white;
    color: var(--text-default);
  }
</style>
