<script lang="ts">
  import { Field, Input, Disclosure } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-sm">
  <Disclosure title="Build settings" note="Vite" open>
    <Field label="Build command"><Input value="pnpm build" mono /></Field>
  </Disclosure>
</div>
