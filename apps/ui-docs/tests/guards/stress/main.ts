import { mount, tick } from 'svelte';
import '../../../src/app.css';
import Stress from './Stress.svelte';

const { classList } = document.documentElement;
classList.add('motion-reduce', 'motion-off');
classList.toggle('dark', localStorage.getItem('ui-docs:scheme') === 'dark');

mount(Stress, {
  target: document.querySelector('[data-page]')!,
  props: { part: location.pathname.split('/').filter(Boolean).at(-1)! }
});
await tick();
document.documentElement.dataset.ready = '';
