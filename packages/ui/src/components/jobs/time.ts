import { elapsedSince } from '../shell/clock.svelte';

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const seconds = Math.floor(elapsedSince(new Date(iso).getTime()) / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
