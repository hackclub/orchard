<script lang="ts">
  import type { FilePickerProps } from '../../contracts';

  let {
    element = $bindable(),
    accept = undefined,
    multiple = false,
    directory = false,
    disabled = false,
    onfiles = undefined,
    onchange = undefined,
    trigger = undefined,
    ...rest
  }: FilePickerProps = $props();

  const open = () => element?.click();

  function change(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    onchange?.(event);
    if (!onfiles) return;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length) onfiles(files);
  }
</script>

<input
  {...rest}
  bind:this={element}
  type="file"
  {accept}
  {multiple}
  webkitdirectory={directory}
  {disabled}
  hidden
  tabindex="-1"
  onchange={change}
/>
{@render trigger?.(open)}
