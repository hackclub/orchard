import { error, redirect } from '@sveltejs/kit';
import { movedTo } from '$lib/nav';

export const GET = ({ url }) => {
  const next = movedTo(url.pathname);
  if (next) redirect(308, `${next}${url.search}`);
  error(404, 'Not found');
};
