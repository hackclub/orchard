import { BadRequestException } from '@nestjs/common';

export const NOTES_MAX = 20000;

export function normalizeNotes(input: unknown): string | null {
  if (input !== null && input !== undefined && typeof input !== 'string') {
    throw new BadRequestException('Notes must be a string');
  }
  const trimmed = typeof input === 'string' ? input.trim() : '';
  if (trimmed.length > NOTES_MAX) {
    throw new BadRequestException(`Notes must be at most ${NOTES_MAX} characters`);
  }
  return trimmed || null;
}
