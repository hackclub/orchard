<script lang="ts">
  import { ColorField } from '@orchardlabs/ui';

  let value = $state('#4f6bed');
</script>

<div class="w-full max-w-72">
  <ColorField label="Accent" description="Buttons and links" bind:value />
</div>
