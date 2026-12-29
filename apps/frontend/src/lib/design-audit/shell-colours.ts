import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseRules } from "../../../../../packages/ui/test/css";
import { VAR, type Vars } from "../../../tests/look/shell-colours";
import {
  PREFERENCES,
  SCHEMES,
  type Scheme,
} from "../../../tests/look/preferences";
import { REPO_ROOT } from "../../../scripts/design-scan.mjs";
import { composePalette, type SimpleThemeColors } from "../theme/generate";
import { LEGACY_THEMES } from "../theme/legacy";
import { libraryVars } from "../theme/mapping";
import {
  DEFAULT_PRESET_ID,
  PALETTE_PRESETS,
  sanitizeSpec,
  type ThemeSpec,
} from "../theme/spec";

type Recorded = {
  default: Vars;
  others: Record<string, Record<string, string | null>>;
};

const FRONTEND = join(REPO_ROOT, "apps/frontend");
const LATE = "!late";
const COLOUR = /^(#|color-mix\((?!.*oklch))/;
const read = (path: string) => readFileSync(path, "utf8");

export function resolve(
  value: string,
  vars: Vars,
  seen: string[] = [],
): string {
  return value.replace(VAR, (whole, name: string, fallback?: string) => {
    if (!seen.includes(name) && vars[name] !== undefined) {
      return resolve(vars[name], vars, [...seen, name]);
    }
    return fallback === undefined
      ? whole
      : resolve(fallback.trim(), vars, seen);
  });
}

const LIBRARY_TOKENS = "@orchardlabs/ui/tokens.css";

function withImports(path: string, except?: string): string {
  return read(path).replace(/@import '([^']+)';/g, (_, from: string) => {
    if (from === except) return "";
    if (from === LIBRARY_TOKENS) {
      return withImports(join(REPO_ROOT, "packages/ui/src/tokens/index.css"));
    }
    if (from.startsWith("@orchardlabs/ui/components/")) {
      return withImports(
        join(
          REPO_ROOT,
          "packages/ui/src",
          from.slice("@orchardlabs/ui/".length),
        ),
      );
    }
    return from.startsWith(".") ? withImports(join(dirname(path), from)) : "";
  });
}

const APP_CSS = join(FRONTEND, "src/app.css");

export const RULES = parseRules(
  withImports(APP_CSS).replaceAll("!important", LATE),
);

export const appRules = (added = "") =>
  parseRules(withImports(APP_CSS, LIBRARY_TOKENS) + added);

const declared = (selector: string): Vars =>
  Object.assign(
    {},
    ...RULES.filter((rule) => rule.selector === selector).map(
      (rule) => rule.decls,
    ),
  );

const themeNames = [
  ...read(join(FRONTEND, "src/lib/stores/theme.ts")).matchAll(
    /\['(--[\w-]+)', '(\w+)'\]/g,
  ),
].map(([, name, key]) => [name, key]);

function theme(storage: Record<string, string>, scheme: Scheme) {
  const legacy = LEGACY_THEMES.find(
    ({ id }) => id === storage["active-theme-id"],
  );
  if (legacy)
    return { spec: legacy.spec, pins: legacy.colours, scheme: legacy.mode };
  const stored = JSON.parse(storage["orchard-theme"] ?? "{}") as {
    spec?: ThemeSpec;
    overrides?: Partial<SimpleThemeColors>;
  };
  const orchard = PALETTE_PRESETS.find(({ id }) => id === DEFAULT_PRESET_ID)!;
  return {
    spec: sanitizeSpec(stored.spec ?? orchard.spec),
    pins: stored.overrides ?? {},
    scheme,
  };
}

function rootVars(storage: Record<string, string>, system: Scheme): Vars {
  const { spec, pins, scheme } = theme(storage, system);
  const palette = composePalette(spec, scheme, pins);
  const dark = scheme === "dark";
  const high = storage["contrast-level"] === "high";
  const sheets = [
    declared(":root"),
    high ? declared("html.contrast-high") : {},
    dark ? declared(":root.dark") : {},
    dark && high ? declared("html.dark.contrast-high") : {},
    storage["reduce-transparency"] === "true"
      ? declared("html:root.reduce-transparency")
      : {},
  ];
  const vars: Vars = Object.assign({}, ...sheets);
  for (const [name, key] of themeNames) {
    vars[name] = palette.colors[key as keyof typeof palette.colors];
  }
  Object.assign(
    vars,
    libraryVars({ spec, scheme, palette, contrast: high ? "high" : "default" }),
  );
  for (const sheet of sheets) {
    for (const [name, value] of Object.entries(sheet)) {
      if (value.endsWith(LATE))
        vars[name] = value.slice(0, -LATE.length).trim();
    }
  }
  return Object.fromEntries(
    Object.entries(vars)
      .map(([name, value]) => [
        name,
        resolve(value, vars).replace(/\(\s+/g, "(").replace(/\s+\)/g, ")"),
      ])
      .filter(([, value]) => COLOUR.test(value)),
  );
}

export const LOOKS = SCHEMES.flatMap((scheme) => {
  const recorded = JSON.parse(
    read(join(FRONTEND, `tests/look/baseline/looks-${scheme}.generated.json`)),
  ) as Recorded;
  return Object.entries(PREFERENCES).map(([name, storage]) => {
    const accepted = { ...recorded.default, ...recorded.others[name] } as Vars;
    return {
      name: `${scheme}, ${name}`,
      accepted,
      now: { ...accepted, ...rootVars(storage, scheme) },
    };
  });
});

export type Look = (typeof LOOKS)[number];

export const LIBRARY_RULES = parseRules(
  withImports(join(REPO_ROOT, "packages/ui/src/tokens/index.css")),
);

export const LIBRARY_COLOURS = [
  ...new Set(
    LIBRARY_RULES.filter(({ selector }) =>
      selector.startsWith(":root"),
    ).flatMap(({ decls }) =>
      Object.keys(decls).filter((name) =>
        /^--(bg|text|border|status|accent|neutral|fill|on)-/.test(name),
      ),
    ),
  ),
].filter((name) => LOOKS.every(({ now }) => COLOUR.test(now[name] ?? "")));
