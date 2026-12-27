<script lang="ts">
  import { ProductHeader } from '@orchardlabs/ui';
  import { logo } from '../samples';
  import Stage from '../Stage.svelte';
</script>

<Stage width={460} height={176} tall={264}
  ><div class="p-6">
    <ProductHeader
      title="Ghost"
      icon={logo}
      eyebrow="Publishing"
      description="A blog and newsletter with its own editor."
    />
  </div></Stage
>
