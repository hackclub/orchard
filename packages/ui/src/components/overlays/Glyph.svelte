<script lang="ts" module>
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
  } from 'lucide-svelte';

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
    size = 16,
    weight = 2
  }: { name: GlyphName; size?: number; weight?: number } = $props();

  const Icon = $derived(ICONS[name]);
</script>

<Icon {size} strokeWidth={weight} aria-hidden="true" />
