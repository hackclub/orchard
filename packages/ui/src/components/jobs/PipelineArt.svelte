<script lang="ts">
  const lines = ['42%', '60%'];
</script>

<div class="art" aria-hidden="true">
  {#each lines as width (width)}
    <div class="node">
      <span class="tag"></span>
      <div class="card" data-surface="strip">
        <span class="spot"></span>
        <span class="line" style:width></span>
      </div>
    </div>
  {/each}
</div>

<style>
  .art {
    display: flex;
    flex-direction: column;
    width: 15rem;
    max-width: 100%;
    opacity: 0.75;
  }
  .node + .node::before {
    content: '';
    display: block;
    width: 2px;
    height: calc(var(--space-1) * 4.4);
    margin-left: calc(var(--space-1) * 3.6 + 9px);
    background: linear-gradient(var(--border-default) 50%, transparent 0) 0 0 / 100% var(--space-2);
  }
  .tag {
    display: block;
    width: calc(var(--space-1) * 12.8);
    height: calc(var(--space-1) * 3.4);
    margin-bottom: -1px;
    margin-left: calc(var(--space-1) * 3.2);
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: calc(var(--radius-floor) * var(--corner-scale))
      calc(var(--radius-floor) * var(--corner-scale)) 0 0;
    corner-shape: var(--corner);
    background: var(--fill-soft);
  }
  .card {
    display: flex;
    align-items: center;
    gap: calc(var(--space-1) * 2.4);
    padding: var(--space-4);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .spot {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--fill-medium);
  }
  .line {
    height: 7px;
    border-radius: var(--radius-floor);
    background: var(--bg-sunken);
  }
</style>
