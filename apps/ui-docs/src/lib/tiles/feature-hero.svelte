<script lang="ts">
  import { FeatureHero } from '@orchardlabs/ui';
  import { features } from '../../routes/components/activity/demo';

  const items = features.map(({ id, title, image }) => ({ id, title, image }));
</script>

<div class="w-full" style:zoom="0.75"><FeatureHero {items} interval={0} action="Deploy" /></div>
