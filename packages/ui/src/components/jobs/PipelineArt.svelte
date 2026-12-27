<script lang="ts">
  const lines = ['42%', '60%'];
</script>

<div class="art" aria-hidden="true">
  {#each lines as width (width)}
    <div class="node">
      <span class="tag"></span>
      <div class="card">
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
    height: 1.1rem;
    margin-left: calc(0.9rem + 9px);
    border-left: 2px dashed var(--border-default);
  }
  .tag {
    display: block;
    width: 3.2rem;
    height: 0.85rem;
    margin-bottom: -1px;
    margin-left: 0.8rem;
    border: 1px solid var(--border-default);
    border-bottom: none;
    border-radius: 0.45rem 0.45rem 0 0;
    background: var(--bg-sunken);
  }
  .card {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 1rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    border-top-left-radius: 0;
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .spot {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border: 1.5px solid var(--border-default);
    border-radius: var(--radius-pill);
  }
  .line {
    height: 7px;
    border-radius: var(--radius-pill);
    background: var(--bg-sunken);
  }
</style>
