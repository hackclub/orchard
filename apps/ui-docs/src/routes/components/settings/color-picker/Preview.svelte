<script lang="ts">
  import { ColorPicker } from '@orchardlabs/ui';

  let accent = $state('#4f6bed');
</script>

<ColorPicker label="Accent" bind:value={accent} against="var(--bg-app)" />
