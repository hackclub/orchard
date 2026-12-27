<script lang="ts">
  import { ImageField } from '@orchardlabs/ui';

  const picture =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><rect width="88" height="88" fill="#2f7d4f"/><circle cx="60" cy="30" r="12" fill="#f4d35e"/><path d="M0 88l30-40 22 26 12-14 24 28z" fill="#14532d"/></svg>'
    );
  const upload = (file: File) =>
    new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.readAsDataURL(file);
    });
  let icon = $state<string | null>(picture);
</script>

<ImageField {upload} bind:value={icon} />
