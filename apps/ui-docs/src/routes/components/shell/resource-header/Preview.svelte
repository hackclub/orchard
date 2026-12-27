<script lang="ts">
  import { AppIcon, ResourceHeader } from '@orchardlabs/ui';
</script>

<div class="max-w-full">
  <ResourceHeader title="storefront"
    >{#snippet leading()}<AppIcon name="storefront" size="lg" />{/snippet}{#snippet facts()}<span
        >shop.example.com</span
      >{/snippet}</ResourceHeader
  >
</div>
