<script lang="ts">
  let { fill, flip = false }: { fill: string; flip?: boolean } = $props();

  const wave =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='213' height='35'%3E%3Cpath d='M0 17.5C35.5-6 71-6 106.5 17.5C142 41 177.5 41 213 17.5V35H0Z'/%3E%3C/svg%3E\")";
</script>

<div
  aria-hidden="true"
  class="wave"
  style:background={fill}
  style:mask-image={wave}
  style:transform={flip ? 'scaleY(-1)' : undefined}
></div>

<style>
  .wave {
    height: 35px;
    margin-bottom: -1px;
    mask-size: 213px 35px;
    mask-repeat: repeat-x;
    pointer-events: none;
  }
</style>
