<script lang="ts">
  import { Aura, SegmentedControl } from '@orchardlabs/ui';
  import { cover } from '../../lists/art';
  import { dusk, reef } from '../samples';

  const pictures: Record<string, string> = {
    Terra: '/screens/terra-banner.webp',
    Harbour: cover,
    Reef: reef,
    Dusk: dusk
  };
  let picked = $state('Terra');
</script>

<div class="grid w-full gap-4">
  <Aura src={pictures[picked]} class="h-56 rounded-card" />
  <div class="flex items-center gap-3">
    <img src={pictures[picked]} alt={picked} class="size-9 rounded-control object-cover" />
    <SegmentedControl
      label="Picture"
      options={Object.keys(pictures).map((name) => ({ value: name, label: name }))}
      bind:value={picked}
    />
  </div>
</div>
