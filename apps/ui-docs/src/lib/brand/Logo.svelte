<script lang="ts">
  import tile from './logo-tile.svg';
  import wordmark from './wordmark.svg';
</script>

<span class="flex items-center gap-2">
  <img src={tile} alt="" width="32" height="32" class="size-9" />
  <span class="flex flex-col items-start gap-1.5">
    <span class="text-[12px] leading-[9px] font-bold text-white">Hack Club</span>
    <img src={wordmark} alt="Orchard" width="102" height="21" class="h-[21px] w-auto" />
  </span>
  <span class="tag">UI</span>
</span>

<style>
  .tag {
    align-self: flex-end;
    padding: 0.125rem 0.375rem;
    border-radius: 0.375rem;
    background: var(--brand-deep);
    color: white;
    font-size: var(--text-callout);
    font-weight: 550;
    line-height: 1.125rem;
  }
</style>
