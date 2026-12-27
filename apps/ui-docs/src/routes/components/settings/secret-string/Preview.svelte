<script lang="ts">
  import { SecretString } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-72">
  <SecretString
    masked="postgres://app:••••••••@db.internal/shop"
    resolve={async () => 'postgres://app:demo-password@db.internal/shop'}
    label="Connection string"
  />
</div>
