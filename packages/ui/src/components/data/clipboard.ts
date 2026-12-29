export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    const focused = document.activeElement as HTMLElement | null;
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    focused?.focus({ preventScroll: true });
    return copied;
  }
}

export const copiesImages = () =>
  typeof ClipboardItem !== 'undefined' &&
  !!navigator.clipboard?.write &&
  ClipboardItem.supports?.('image/png') !== false;

export async function copyImage(image: Promise<Blob | null>): Promise<boolean> {
  try {
    const png = image.then((blob) => blob ?? Promise.reject(new Error('No image')));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch {
    return false;
  }
}

export function saveText(text: string, name: string, type = 'text/plain') {
  saveBlob(new Blob([`${text}\n`], { type }), name);
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
