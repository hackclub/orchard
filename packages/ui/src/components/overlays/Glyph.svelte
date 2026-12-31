<script lang="ts" module>
  import Icon from '../icons/Icon.svelte';
  import type { IconText, IconWeight } from '../icons/icon';
  import {
    Box,
    Check,
    ChevronsUpDown,
    CircleAlert,
    Clock,
    Database,
    Folder,
    Info,
    Search,
    Trash2,
    TriangleAlert,
    X
  } from '@lucide/svelte';

  const ICONS = {
    check: Check,
    close: X,
    search: Search,
    updown: ChevronsUpDown,
    trash: Trash2,
    warning: TriangleAlert,
    error: CircleAlert,
    info: Info,
    project: Folder,
    deployment: Box,
    database: Database,
    job: Clock
  };

  export type GlyphName = keyof typeof ICONS;
</script>

<script lang="ts">
  let {
    name,
    text = 'body',
    weight = undefined
  }: { name: GlyphName; text?: IconText; weight?: IconWeight } = $props();
</script>

<Icon icon={ICONS[name]} {text} {weight} />
