import { BadRequestException, ConflictException } from '@nestjs/common';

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

export const NOTES_CONFLICT = 'Notes changed since you opened them';

export function parseExpectedNotes(input: unknown): string | null | undefined {
  return input === undefined ? undefined : normalizeNotes(input);
}

export async function writeNotes(
  model: {
    update: (args: any) => Promise<any>;
    updateMany: (args: any) => Promise<{ count: number }>;
    findUnique: (args: any) => Promise<{ notes: string | null } | null>;
  },
  id: string,
  next: string | null,
  expected: string | null | undefined
) {
  if (expected === undefined) {
    return model.update({ where: { id }, data: { notes: next } });
  }
  const { count } = await model.updateMany({
    where: { id, notes: expected },
    data: { notes: next }
  });
  if (count === 0) {
    const current = await model.findUnique({ where: { id }, select: { notes: true } });
    throw new ConflictException({
      statusCode: 409,
      message: NOTES_CONFLICT,
      error: 'Conflict',
      notes: current?.notes ?? null
    });
  }
  return null;
}
