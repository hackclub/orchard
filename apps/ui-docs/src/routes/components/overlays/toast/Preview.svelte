<script lang="ts">
  import { Button, toasts } from '@orchardlabs/ui';

  function deploy() {
    void toasts.promise(new Promise((done) => setTimeout(done, 1600)), {
      loading: 'Deploying storefront',
      success: 'Storefront is live',
      error: 'Storefront was not deployed'
    });
  }
</script>

<Button onclick={deploy}>Deploy storefront</Button>
