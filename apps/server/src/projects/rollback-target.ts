export interface RollbackCandidate {
  id: string;
  image: string;
  digest?: string | null;
  isActive: boolean;
  createdAt: Date;
}

const DIGEST_RE = /^sha256:[a-f0-9]{64}$/;

export function pinnedImageRef(image: string, digest: string | null | undefined): string {
  if (!digest || !DIGEST_RE.test(digest)) return image;
  const at = image.indexOf('@');
  return `${at === -1 ? image : image.slice(0, at)}@${digest}`;
}

export function digestOfRef(image: string): string | null {
  const at = image.lastIndexOf('@');
  if (at === -1) return null;
  const digest = image.slice(at + 1);
  return DIGEST_RE.test(digest) ? digest : null;
}

export function rollbackImageFor(entry: { image: string; digest?: string | null }): string {
  return pinnedImageRef(entry.image, entry.digest);
}

export function imageTagOf(image: string): string {
  const at = image.indexOf('@');
  const ref = at === -1 ? image : image.slice(0, at);
  const slash = ref.lastIndexOf('/');
  const colon = ref.lastIndexOf(':');
  return (colon > slash ? ref.slice(colon + 1) : 'latest').slice(0, 100);
}

export function pickPreviousImage<T extends RollbackCandidate>(
  history: T[],
  currentImage: string | null | undefined
): T | null {
  const sorted = [...history].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const active =
    sorted.find((h) => h.isActive) ??
    sorted.find((h) => rollbackImageFor(h) === currentImage) ??
    sorted.find((h) => h.image === currentImage);
  const baseline = active ? rollbackImageFor(active) : (currentImage ?? null);
  const baseImage = active?.image ?? currentImage ?? null;
  const older = active ? sorted.filter((h) => h.createdAt < active.createdAt) : sorted;
  return (
    older.find((h) => rollbackImageFor(h) !== baseline && !(!h.digest && h.image === baseImage)) ??
    null
  );
}
