let refined = $state(false);

export interface UiConfig {
  refined?: boolean;
}

export const ui = {
  get refined() {
    return refined;
  }
};

export function configureUi(config: UiConfig) {
  refined = config.refined ?? false;
  if (typeof document !== 'undefined')
    document.documentElement.classList.toggle('ui-refined', refined);
}
