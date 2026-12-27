<script lang="ts">
  import { IconTile, Monogram } from '@orchardlabs/ui';
  import { logo } from '../samples';
</script>

<div class="flex gap-3">
  <IconTile src={logo} class="size-10" /><IconTile class="size-10"
    >{#snippet fallback()}<Monogram name="North Pier" size="lg" />{/snippet}</IconTile
  >
</div>
