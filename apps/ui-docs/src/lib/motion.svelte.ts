type MotionTier = 'full' | 'reduced' | 'off';

const MOTION_KEY = 'ui-docs:motion';
const TIERS: readonly string[] = ['full', 'reduced', 'off'];

const isTier = (value: string | null): value is MotionTier =>
  value !== null && TIERS.includes(value);

function stored(): MotionTier | null {
  try {
    const value = localStorage.getItem(MOTION_KEY);
    return isTier(value) ? value : null;
  } catch {
    return null;
  }
}

class DocsMotion {
  choice = $state<MotionTier | null>(null);
  calm = $state(false);
  system = $derived<MotionTier>(this.calm ? 'reduced' : 'full');
  tier = $derived(this.choice ?? this.system);
  follows = $derived(this.choice === null && this.calm);
  note = $derived(
    {
      full: 'Everything moves',
      reduced: this.follows
        ? 'Your system asks for reduced motion, so only fades play'
        : 'Only fades play',
      off: 'Nothing moves'
    }[this.tier]
  );

  init() {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const listen = () => {
      this.calm = query.matches;
      this.#paint();
    };
    this.choice = stored();
    listen();
    query.addEventListener('change', listen);
    return () => query.removeEventListener('change', listen);
  }

  choose(value: string) {
    if (!isTier(value)) return;
    this.choice = value === this.system ? null : value;
    try {
      if (this.choice === null) localStorage.removeItem(MOTION_KEY);
      else localStorage.setItem(MOTION_KEY, this.choice);
    } catch {
      return this.#paint();
    }
    this.#paint();
  }

  #paint() {
    const { classList } = document.documentElement;
    classList.toggle('motion-reduce', this.tier !== 'full');
    classList.toggle('motion-off', this.tier === 'off');
    classList.toggle('motion-full', this.choice === 'full');
  }
}

export const motion = new DocsMotion();
