import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const ROOT = '../../../../../../packages/ui/docs/';
const files = import.meta.glob<string>('../../../../../../packages/ui/docs/**/*.md', {
  query: '?raw',
  import: 'default'
});

export const GET: RequestHandler = async ({ params }) => {
  const load = files[ROOT + params.file];
  if (!load) error(404, 'No such document');
  return new Response(await load(), {
    headers: { 'content-type': 'text/markdown; charset=utf-8' }
  });
};
