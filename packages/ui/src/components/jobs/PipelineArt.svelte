<script lang="ts">
  const lines = ['42%', '60%'];
</script>

<div class="art" aria-hidden="true">
  {#each lines as width (width)}
    <div class="node">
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
  }
  .node + .node::before {
    content: '';
    display: block;
    width: 2px;
    height: var(--space-4);
    margin-left: calc(var(--card-pad) + 9px);
    background: var(--border-default);
  }
  .card {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    height: var(--row-list-lg);
    padding: 0 var(--card-pad);
    border-radius: calc(var(--radius-strip) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .spot {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border: 1.5px solid var(--border-default);
    border-radius: 50%;
  }
  .line {
    height: 8px;
    border-radius: var(--radius-floor);
    background: var(--bg-active);
  }
</style>
