<script lang="ts">
  import ToastShown from '$lib/ToastShown.svelte';
</script>

<div class="grid w-48 grid-cols-1 gap-2">
  <ToastShown loose look="capsule" color="success" title="Storefront is live" />
  <ToastShown loose look="capsule" color="info" title="Backup at 02:00" />
</div>
