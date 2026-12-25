import { applyTheme, DEFAULT_THEME } from '@orchardlabs/ui/tokens';

const SCHEME_KEY = 'ui-docs:scheme';
const ACCENT_KEY = 'ui-docs:accent';

export const PRESETS = [
  { name: 'Orchard', hue: DEFAULT_THEME.accent.hue },
  { name: 'Amber', hue: 70 },
  { name: 'Green', hue: 150 },
  { name: 'Blue', hue: 250 },
  { name: 'Violet', hue: 300 }
];

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    return;
  }
}

class DocsTheme {
  dark = $state(false);
  hue = $state<number | null>(null);

  init() {
    this.dark = document.documentElement.classList.contains('dark');
    const stored = read(ACCENT_KEY);
    this.hue = stored === null || Number.isNaN(Number(stored)) ? null : Number(stored);
    this.apply();
  }

  apply() {
    const root = document.documentElement;
    root.classList.toggle('dark', this.dark);
    root.style.colorScheme = this.dark ? 'dark' : 'light';
    applyTheme(
      root,
      this.hue === null ? null : { accent: { hue: this.hue } },
      this.dark ? 'dark' : 'light'
    );
  }

  toggleScheme() {
    this.dark = !this.dark;
    write(SCHEME_KEY, this.dark ? 'dark' : 'light');
    this.apply();
  }

  setHue(hue: number) {
    this.hue = Math.round(hue);
    write(ACCENT_KEY, String(this.hue));
    this.apply();
  }

  reset() {
    this.hue = null;
    write(ACCENT_KEY, null);
    this.apply();
  }
}

export const theme = new DocsTheme();
