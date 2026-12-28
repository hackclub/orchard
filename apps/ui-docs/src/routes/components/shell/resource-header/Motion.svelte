<script lang="ts">
  import { AppIcon, ResourceHeader, StatusBadge, resourceStatus } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();
</script>

<div class="max-w-full">
  <ResourceHeader title="storefront"
    >{#snippet leading()}<AppIcon
        name="storefront"
        size="lg"
      />{/snippet}{#snippet badges()}{#if turn % 2}<StatusBadge
          meta={resourceStatus('building')}
        />{/if}{/snippet}{#snippet facts()}<span>shop.example.com</span>{/snippet}</ResourceHeader
  >
</div>
