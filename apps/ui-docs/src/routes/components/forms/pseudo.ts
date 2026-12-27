type State = 'hover' | 'focus';

const PSEUDO: [RegExp, string][] = [
  [/:focus-visible/g, '.show-focus'],
  [/:focus-within/g, '.show-focus-within'],
  [/:focus(?![\w-])/g, '.show-focus'],
  [/:hover/g, '.show-hover']
];

let sheet: CSSStyleSheet | undefined;

function copyRule(rule: CSSRule): string {
  if (rule instanceof CSSStyleRule) {
    const selector = PSEUDO.reduce(
      (text, [pattern, name]) => text.replace(pattern, name),
      rule.selectorText
    );
    return selector === rule.selectorText ? '' : `${selector} { ${rule.style.cssText} }`;
  }
  if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
    const inner = copyRules(rule.cssRules);
    const name = rule instanceof CSSMediaRule ? '@media' : '@supports';
    return inner && `${name} ${rule.conditionText} { ${inner} }`;
  }
  return '';
}

function copyRules(rules: CSSRuleList): string {
  return [...rules].map(copyRule).filter(Boolean).join('\n');
}

function readable(item: CSSStyleSheet): string {
  try {
    return copyRules(item.cssRules);
  } catch {
    return '';
  }
}

function refresh() {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  sheet.replaceSync([...document.styleSheets].map(readable).join('\n'));
}

export function show(state: State, selector: string) {
  return (root: HTMLElement) => {
    refresh();
    for (const target of root.querySelectorAll(selector)) {
      target.classList.add(`show-${state}`);
      for (let el = target.parentElement; el && root.contains(el); el = el.parentElement)
        el.classList.add(state === 'hover' ? 'show-hover' : 'show-focus-within');
    }
  };
}
