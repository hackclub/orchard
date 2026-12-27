<script lang="ts">
  import { AuthShell, Button, Input } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';
</script>

<Stage width={900} height={620}>
  <AuthShell>
    {#snippet headline()}sign in to <em>North Pier</em>.{/snippet}
    <div class="grid gap-4">
      <p class="text-title-3">Sign in</p>
      <Input placeholder="you@example.com" aria-label="Email" /><Button variant="primary"
        >Continue</Button
      >
    </div>
  </AuthShell>
</Stage>
