<script lang="ts">
  import { Field, FieldGrid, Input } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-lg">
  <FieldGrid ratio="golden">
    <Field label="Port"><Input value="5432" /></Field>
    <Field label="Host"><Input value="db.example.com" /></Field>
  </FieldGrid>
</div>
