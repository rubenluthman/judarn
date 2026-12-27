/// CSS custom properties of the Judarn web tokens, for Apple hosts that render HTML (a WebKit preview, PDF export).
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnWebCSS {
    /// Only custom-property declarations inside `:root`, `[data-theme]`, `[data-contrast]`, `.palette-dark`
    /// and the color-scheme and contrast media queries. It styles no element, so a host page can add it
    /// to its style sheet and refer to `var(--jd-…)`.
    public static let variables: String = """
    :root {
      --jd-space-half: 4px;
      --jd-space-1: 8px;
      --jd-space-2: 16px;
      --jd-space-3: 24px;
      --jd-space-4: 32px;
      --jd-space-touch: 44px;
      --jd-space-6: 48px;
      --jd-space-8: 64px;
      --jd-space-12: 96px;
      --jd-space-16: 128px;
      --jd-pad-default: 16px;
      --jd-pad-large: 32px;
      --jd-gap-tight: 8px;
      --jd-gap-normal: 16px;
      --jd-rule: 1px;
      --jd-rule-bold: 2px;
      --jd-rule-heavy: 4px;
      --jd-measure-body: 65ch;
      --jd-measure-compact: 45ch;
      --jd-measure-sidebar: 260px;
      --jd-radius-subtle: 6px;
      --jd-radius-control: 10px;
      --jd-radius-card: 16px;
      --jd-radius-badge: 9999px;
      --space-half: var(--jd-space-half);
      --space-1: var(--jd-space-1);
      --space-2: var(--jd-space-2);
      --space-3: var(--jd-space-3);
      --space-4: var(--jd-space-4);
      --space-touch: var(--jd-space-touch);
      --space-6: var(--jd-space-6);
      --space-8: var(--jd-space-8);
      --space-12: var(--jd-space-12);
      --space-16: var(--jd-space-16);
      --pad-default: var(--jd-pad-default);
      --pad-large: var(--jd-pad-large);
      --gap-tight: var(--jd-gap-tight);
      --gap-normal: var(--jd-gap-normal);
      --rule: var(--jd-rule);
      --rule-bold: var(--jd-rule-bold);
      --rule-heavy: var(--jd-rule-heavy);
      --measure-body: var(--jd-measure-body);
      --measure-compact: var(--jd-measure-compact);
      --measure-sidebar: var(--jd-measure-sidebar);
      --radius-subtle: var(--jd-radius-subtle);
      --radius-control: var(--jd-radius-control);
      --radius-card: var(--jd-radius-card);
      --radius-badge: var(--jd-radius-badge);
      --jd-substrate: oklch(1.000 0.000 0);
      --jd-surface-elevated: oklch(0.980 0.000 0);
      --jd-surface-recessed: oklch(0.958 0.000 0);
      --_jd-ring-light: 1;
      --_jd-heat-1: 0.9;
      --_jd-heat-2: 0.81;
      --_jd-heat-3: 0.72;
      --_jd-heat-4: 0.63;
      --_jd-heat-1-more: 0.9;
      --_jd-heat-2-more: 0.83;
      --_jd-heat-3-more: 0.76;
      --_jd-heat-4-more: 0.695;
      --jd-ink-100: oklch(0.080 0.000 0);
      --jd-ink-60: oklch(0.520 0.005 92);
      --jd-ink-30: oklch(0.780 0.005 92);
      --jd-ink100: var(--jd-ink-100);
      --jd-ink60: var(--jd-ink-60);
      --jd-ink30: var(--jd-ink-30);
      --jd-signal-error: oklch(0.530 0.214 25);
      --jd-signal-error-hc: oklch(0.415 0.168 25);
      --jd-black: var(--jd-ink-100);
      --jd-white: var(--jd-surface-elevated);
      --jd-paper: var(--jd-substrate);
      --jd-line: var(--jd-ink-100);
      --black: var(--jd-black);
      --white: var(--jd-white);
      --paper: var(--jd-paper);
      --ink-100: var(--jd-ink-100);
      --ink-60: var(--jd-ink-60);
      --ink-30: var(--jd-ink-30);
      --signal-error: var(--jd-signal-error);
      --line: var(--jd-line);
      --accent: var(--jd-accent, var(--jd-ink-100));
      --accent-fg: var(--jd-accent-fg, var(--accent));
      --_jd-ring-on: var(--_jd-ring-light) * clamp(0, (l - 0.75) * 1000, 1) * clamp(0, (c - 0.03) * 1000, 1) * clamp(0, (h - 75) * 1000, 1) * clamp(0, (125 - h) * 1000, 1);
      --_jd-ring: 0 0 0 4px oklch(from var(--accent) l c h / calc(var(--_jd-ring-on))), 0 0 0 5px oklch(from var(--accent) 0.08 0 0 / calc(var(--_jd-ring-on)));
      --accent-ink: var(--jd-accent-ink, #ffffff);
      --accent-2: var(--jd-accent-2, oklch(0.520 0.005 92));
      --jd-primary: var(--accent);
      --jd-secondary: var(--jd-ink-60);
      --jd-tertiary: var(--jd-ink-30);
      --primary: var(--jd-primary);
      --secondary: var(--jd-secondary);
      --tertiary: var(--jd-tertiary);
      --jd-fg1: var(--jd-ink-100);
      --jd-fg2: var(--jd-ink-60);
      --jd-fg3: var(--jd-ink-30);
      --jd-bg1: var(--jd-substrate);
      --jd-bg2: var(--jd-surface-elevated);
      --fg1: var(--jd-fg1);
      --fg2: var(--jd-fg2);
      --fg3: var(--jd-fg3);
      --bg1: var(--jd-bg1);
      --bg2: var(--jd-bg2);
      --jd-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --jd-font-bold: var(--jd-font-sans);
      --font-sans: var(--jd-font-sans);
      --font-bold: var(--jd-font-bold);
      --jd-font-display: var(--jd-font-sans);
      --jd-font-body: var(--jd-font-sans);
      --jd-font-data: var(--jd-font-sans);
      --jd-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      --font-display: var(--jd-font-display);
      --font-body: var(--jd-font-body);
      --font-data: var(--jd-font-data);
      --font-mono: var(--jd-font-mono);
      --jd-weight-regular: 400;
      --jd-weight-medium: 500;
      --jd-weight-bold: 800;
      --jd-weight-black: 900;
      --weight-regular: var(--jd-weight-regular);
      --weight-medium: var(--jd-weight-medium);
      --weight-bold: var(--jd-weight-bold);
      --weight-black: var(--jd-weight-black);
      --jd-track-display: -0.02em;
      --jd-track-head: -0.01em;
      --jd-track-body: 0em;
      --jd-track-label: 0.06em;
      --jd-track-micro: 0.08em;
      --track-display: var(--jd-track-display);
      --track-head: var(--jd-track-head);
      --track-body: var(--jd-track-body);
      --track-label: var(--jd-track-label);
      --track-micro: var(--jd-track-micro);
      --jd-size-display: 6rem;
      --jd-size-h1: 4rem;
      --jd-size-h2: 2.75rem;
      --jd-size-h3: 2rem;
      --jd-size-h4: 1.5rem;
      --jd-size-body-lg: 1.25rem;
      --jd-size-body: 1rem;
      --jd-size-small: 0.875rem;
      --jd-size-label: 0.75rem;
      --jd-size-micro: 0.625rem;
      --jd-size-data: 0.875rem;
      --jd-size-mono: 0.75rem;
      --jd-size-figure: 4rem;
      --size-display: var(--jd-size-display);
      --size-h1: var(--jd-size-h1);
      --size-h2: var(--jd-size-h2);
      --size-h3: var(--jd-size-h3);
      --size-h4: var(--jd-size-h4);
      --size-body-lg: var(--jd-size-body-lg);
      --size-body: var(--jd-size-body);
      --size-small: var(--jd-size-small);
      --size-label: var(--jd-size-label);
      --size-micro: var(--jd-size-micro);
      --size-data: var(--jd-size-data);
      --size-mono: var(--jd-size-mono);
      --size-figure: var(--jd-size-figure);
      --_jd-ext-sans: var(--jd-font-sans-extent);
      --_jd-ext-display: var(--jd-font-display-extent, var(--_jd-ext-sans));
      --_jd-ext-body: var(--jd-font-body-extent, var(--_jd-ext-sans));
      --_jd-ext-body-bold: var(--jd-font-body-bold-extent, var(--_jd-ext-body));
      --_jd-ext-data: var(--jd-font-data-extent, var(--_jd-ext-sans));
      --_jd-ext-mono: var(--jd-font-mono-extent);
      --_jd-lh-body-lg: calc((var(--_jd-ext-body) + 0.03) * 1.25rem);
      --_jd-lh-body: calc((var(--_jd-ext-body) + 0.03) * 1rem);
      --_jd-lh-small: calc((var(--_jd-ext-body) + 0.03) * 0.875rem);
      --_jd-lh-label: calc((var(--_jd-ext-sans) + 0.03) * 0.75rem);
      --_jd-lh-micro: calc((var(--_jd-ext-sans) + 0.03) * 0.625rem);
      --_jd-lh-data: calc((var(--_jd-ext-data) + 0.03) * 0.875rem);
      --_jd-lh-mono: calc((var(--_jd-ext-mono) + 0.03) * 0.75rem);
      --_jd-lh-figure: calc((var(--_jd-ext-display) + 0.03) * 4rem);
      --jd-lh-display: max(var(--_jd-lhr-title-display) * 6rem, min(var(--_jd-lhr-body, 1.25) * 6rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 6rem, 24px) - 16px) + 0.98 * max(0px, 6rem - 24px) - 0.02 * max(0px, 6rem - 32px) + 0.016 * max(0px, 6rem - 44px) + 0.044 * max(0px, 6rem - 64px)));
      --jd-lh-h1: max(var(--_jd-lhr-title-display) * 4rem, min(var(--_jd-lhr-body, 1.25) * 4rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 4rem, 24px) - 16px) + 0.98 * max(0px, 4rem - 24px) - 0.02 * max(0px, 4rem - 32px) + 0.016 * max(0px, 4rem - 44px) + 0.044 * max(0px, 4rem - 64px)));
      --jd-lh-h2: max(var(--_jd-lhr-title-display) * 2.75rem, min(var(--_jd-lhr-body, 1.25) * 2.75rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 2.75rem, 24px) - 16px) + 0.98 * max(0px, 2.75rem - 24px) - 0.02 * max(0px, 2.75rem - 32px) + 0.016 * max(0px, 2.75rem - 44px) + 0.044 * max(0px, 2.75rem - 64px)));
      --jd-lh-h3: max(var(--_jd-lhr-title-display) * 2rem, min(var(--_jd-lhr-body, 1.25) * 2rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 2rem, 24px) - 16px) + 0.98 * max(0px, 2rem - 24px) - 0.02 * max(0px, 2rem - 32px) + 0.016 * max(0px, 2rem - 44px) + 0.044 * max(0px, 2rem - 64px)));
      --jd-lh-h4: max(var(--_jd-lhr-title-body) * 1.5rem, min(var(--_jd-lhr-body, 1.25) * 1.5rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 1.5rem, 24px) - 16px) + 0.98 * max(0px, 1.5rem - 24px) - 0.02 * max(0px, 1.5rem - 32px) + 0.016 * max(0px, 1.5rem - 44px) + 0.044 * max(0px, 1.5rem - 64px)));
      --jd-lh-body-lg: var(--_jd-lh-body-lg, 1.5rem);
      --jd-lh-body: var(--_jd-lh-body, 1.25rem);
      --jd-lh-small: var(--_jd-lh-small, 1.0625rem);
      --jd-lh-label: var(--_jd-lh-label, 0.9375rem);
      --jd-lh-micro: var(--_jd-lh-micro, 0.75rem);
      --jd-lh-data: var(--_jd-lh-data, 1.0625rem);
      --jd-lh-mono: var(--_jd-lh-mono, 0.9375rem);
      --jd-lh-figure: var(--_jd-lh-figure, 4.75rem);
      --_jd-lh-sans-body-lg: calc((var(--_jd-ext-sans) + 0.03) * 1.25rem);
      --_jd-lh-sans-body: calc((var(--_jd-ext-sans) + 0.03) * 1rem);
      --_jd-lh-sans-small: calc((var(--_jd-ext-sans) + 0.03) * 0.875rem);
      --_jd-lh-display-h4: calc((var(--_jd-ext-display) + 0.03) * 1.5rem);
      --_jd-lh-body-bold-h4: calc((var(--_jd-ext-body-bold) + 0.03) * 1.5rem);
      --jd-lh-sans-body-lg: var(--_jd-lh-sans-body-lg, 1.5rem);
      --jd-lh-sans-body: var(--_jd-lh-sans-body, 1.25rem);
      --jd-lh-sans-small: var(--_jd-lh-sans-small, 1.0625rem);
      --jd-lh-display-h4: var(--_jd-lh-display-h4, 1.8125rem);
      --jd-lh-body-bold-h4: var(--_jd-lh-body-bold-h4, 1.8125rem);
      --_jd-lhr-display: calc(var(--_jd-ext-display) + 0.03);
      --_jd-lhr-body: calc(var(--_jd-ext-body) + 0.03);
      --_jd-lhr-body-bold: calc(var(--_jd-ext-body-bold) + 0.03);
      --_jd-lhr-title-display: calc(var(--jd-font-display-title-extent, 0) + 0.03);
      --_jd-lhr-title-body: calc(var(--jd-font-body-title-extent, 0) + 0.03);
      --jd-lh-title: max(var(--_jd-lhr-title-display) * 1em, min(var(--_jd-lhr-body, 1.25) * 1em, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 1em, 24px) - 16px) + 0.98 * max(0px, 1em - 24px) - 0.02 * max(0px, 1em - 32px) + 0.016 * max(0px, 1em - 44px) + 0.044 * max(0px, 1em - 64px)));
      --jd-lh-title-body: max(var(--_jd-lhr-title-body) * 1em, min(var(--_jd-lhr-body, 1.25) * 1em, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 1em, 24px) - 16px) + 0.98 * max(0px, 1em - 24px) - 0.02 * max(0px, 1em - 32px) + 0.016 * max(0px, 1em - 44px) + 0.044 * max(0px, 1em - 64px)));
      --jd-lh-h3-narrow: max(var(--_jd-lhr-title-display) * 1.5rem, min(var(--_jd-lhr-body, 1.25) * 1.5rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 1.5rem, 24px) - 16px) + 0.98 * max(0px, 1.5rem - 24px) - 0.02 * max(0px, 1.5rem - 32px) + 0.016 * max(0px, 1.5rem - 44px) + 0.044 * max(0px, 1.5rem - 64px)));
      --jd-lh-title-narrow: max(var(--_jd-lhr-title-body) * 1.25rem, min(var(--_jd-lhr-body, 1.25) * 1.25rem, var(--_jd-lhr-body, 1.25) * 16px + (3.3 - 2 * var(--_jd-lhr-body, 1.25)) * (clamp(16px, 1.25rem, 24px) - 16px) + 0.98 * max(0px, 1.25rem - 24px) - 0.02 * max(0px, 1.25rem - 32px) + 0.016 * max(0px, 1.25rem - 44px) + 0.044 * max(0px, 1.25rem - 64px)));
      --jd-title-room: max(0px, (var(--_jd-lhr-display, 1.1873) * 1em - 1lh + 1px) / 2);
      --jd-title-room-body: max(0px, (var(--_jd-lhr-body-bold, 1.1873) * 1em - 1lh + 1px) / 2);
      --lh-tight: var(--jd-lh-title);
      --lh-head: var(--jd-lh-title);
      --lh-body: var(--_jd-lhr-body, 1.25);
      --_jd-lhr-prose: calc(var(--_jd-ext-body) + 0.28);
      --jd-lh-prose: var(--_jd-lhr-prose, 1.4402);
    }

    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --jd-substrate: oklch(0.205 0.000 0);
        --jd-surface-elevated: oklch(0.252 0.000 0);
        --jd-surface-recessed: oklch(0.173 0.000 0);
        --_jd-ring-light: 0;
        --_jd-heat-1: 0.33;
        --_jd-heat-2: 0.4;
        --_jd-heat-3: 0.47;
        --_jd-heat-4: 0.535;
        --_jd-heat-1-more: 0.27;
        --_jd-heat-2-more: 0.325;
        --_jd-heat-3-more: 0.38;
        --_jd-heat-4-more: 0.435;
        --jd-ink-100: oklch(0.980 0.000 0);
        --jd-ink-60: oklch(0.720 0.005 92);
        --jd-ink-30: oklch(0.350 0.004 92);
        --jd-signal-error: oklch(0.680 0.200 25);
        --jd-signal-error-hc: oklch(0.762 0.141 25);
        --accent-ink: var(--jd-accent-ink, #000000);
      }
    }

    :root[data-theme="dark"] {
      --accent-ink: var(--jd-accent-ink, #000000);
    }

    [data-theme="dark"],
    .palette-dark {
      --jd-substrate: oklch(0.205 0.000 0);
      --jd-surface-elevated: oklch(0.252 0.000 0);
      --jd-surface-recessed: oklch(0.173 0.000 0);
      --_jd-ring-light: 0;
      --_jd-heat-1: 0.33;
      --_jd-heat-2: 0.4;
      --_jd-heat-3: 0.47;
      --_jd-heat-4: 0.535;
      --_jd-heat-1-more: 0.27;
      --_jd-heat-2-more: 0.325;
      --_jd-heat-3-more: 0.38;
      --_jd-heat-4-more: 0.435;
      --jd-ink-100: oklch(0.980 0.000 0);
      --jd-ink-60: oklch(0.720 0.005 92);
      --jd-ink-30: oklch(0.350 0.004 92);
      --jd-signal-error: oklch(0.680 0.200 25);
      --jd-signal-error-hc: oklch(0.762 0.141 25);
      --jd-ink100: var(--jd-ink-100);
      --jd-ink60: var(--jd-ink-60);
      --jd-ink30: var(--jd-ink-30);
      --jd-black: var(--jd-ink-100);
      --jd-white: var(--jd-surface-elevated);
      --jd-paper: var(--jd-substrate);
      --jd-line: var(--jd-ink-100);
      --black: var(--jd-black);
      --white: var(--jd-white);
      --paper: var(--jd-paper);
      --ink-100: var(--jd-ink-100);
      --ink-60: var(--jd-ink-60);
      --ink-30: var(--jd-ink-30);
      --signal-error: var(--jd-signal-error);
      --line: var(--jd-line);
      --rule: var(--jd-rule);
      --accent: var(--jd-accent, var(--jd-ink-100));
      --accent-fg: var(--jd-accent-fg, var(--accent));
      --_jd-ring-on: var(--_jd-ring-light) * clamp(0, (l - 0.75) * 1000, 1) * clamp(0, (c - 0.03) * 1000, 1) * clamp(0, (h - 75) * 1000, 1) * clamp(0, (125 - h) * 1000, 1);
      --_jd-ring: 0 0 0 4px oklch(from var(--accent) l c h / calc(var(--_jd-ring-on))), 0 0 0 5px oklch(from var(--accent) 0.08 0 0 / calc(var(--_jd-ring-on)));
      --accent-2: var(--jd-accent-2, oklch(0.520 0.005 92));
      --accent-ink: var(--jd-accent-ink, #000000);
      --jd-primary: var(--accent);
      --jd-secondary: var(--jd-ink-60);
      --jd-tertiary: var(--jd-ink-30);
      --primary: var(--jd-primary);
      --secondary: var(--jd-secondary);
      --tertiary: var(--jd-tertiary);
      --jd-fg1: var(--jd-ink-100);
      --jd-fg2: var(--jd-ink-60);
      --jd-fg3: var(--jd-ink-30);
      --jd-bg1: var(--jd-substrate);
      --jd-bg2: var(--jd-surface-elevated);
      --fg1: var(--jd-fg1);
      --fg2: var(--jd-fg2);
      --fg3: var(--jd-fg3);
      --bg1: var(--jd-bg1);
      --bg2: var(--jd-bg2);
    }

    [data-theme="light"] {
      --jd-substrate: oklch(1.000 0.000 0);
      --jd-surface-elevated: oklch(0.980 0.000 0);
      --jd-surface-recessed: oklch(0.958 0.000 0);
      --_jd-ring-light: 1;
      --_jd-heat-1: 0.9;
      --_jd-heat-2: 0.81;
      --_jd-heat-3: 0.72;
      --_jd-heat-4: 0.63;
      --_jd-heat-1-more: 0.9;
      --_jd-heat-2-more: 0.83;
      --_jd-heat-3-more: 0.76;
      --_jd-heat-4-more: 0.695;
      --jd-ink-100: oklch(0.080 0.000 0);
      --jd-ink-60: oklch(0.520 0.005 92);
      --jd-ink-30: oklch(0.780 0.005 92);
      --jd-signal-error: oklch(0.530 0.214 25);
      --jd-signal-error-hc: oklch(0.415 0.168 25);
      --jd-ink100: var(--jd-ink-100);
      --jd-ink60: var(--jd-ink-60);
      --jd-ink30: var(--jd-ink-30);
      --jd-black: var(--jd-ink-100);
      --jd-white: var(--jd-surface-elevated);
      --jd-paper: var(--jd-substrate);
      --jd-line: var(--jd-ink-100);
      --black: var(--jd-black);
      --white: var(--jd-white);
      --paper: var(--jd-paper);
      --ink-100: var(--jd-ink-100);
      --ink-60: var(--jd-ink-60);
      --ink-30: var(--jd-ink-30);
      --signal-error: var(--jd-signal-error);
      --line: var(--jd-line);
      --rule: var(--jd-rule);
      --accent: var(--jd-accent, var(--jd-ink-100));
      --accent-fg: var(--jd-accent-fg, var(--accent));
      --_jd-ring-on: var(--_jd-ring-light) * clamp(0, (l - 0.75) * 1000, 1) * clamp(0, (c - 0.03) * 1000, 1) * clamp(0, (h - 75) * 1000, 1) * clamp(0, (125 - h) * 1000, 1);
      --_jd-ring: 0 0 0 4px oklch(from var(--accent) l c h / calc(var(--_jd-ring-on))), 0 0 0 5px oklch(from var(--accent) 0.08 0 0 / calc(var(--_jd-ring-on)));
      --accent-2: var(--jd-accent-2, oklch(0.520 0.005 92));
      --accent-ink: var(--jd-accent-ink, #ffffff);
      --jd-primary: var(--accent);
      --jd-secondary: var(--jd-ink-60);
      --jd-tertiary: var(--jd-ink-30);
      --primary: var(--jd-primary);
      --secondary: var(--jd-secondary);
      --tertiary: var(--jd-tertiary);
      --jd-fg1: var(--jd-ink-100);
      --jd-fg2: var(--jd-ink-60);
      --jd-fg3: var(--jd-ink-30);
      --jd-bg1: var(--jd-substrate);
      --jd-bg2: var(--jd-surface-elevated);
      --fg1: var(--jd-fg1);
      --fg2: var(--jd-fg2);
      --fg3: var(--jd-fg3);
      --bg1: var(--jd-bg1);
      --bg2: var(--jd-bg2);
    }

    @media (prefers-contrast: more) {
      :root:not([data-contrast="normal"]),
      [data-theme]:not([data-contrast="normal"]),
      .palette-dark:not([data-contrast="normal"]) {
        --jd-rule: var(--jd-rule-bold);
        --rule: var(--jd-rule-bold);
        --jd-ink-60: var(--jd-ink-100);
        --_jd-label-ink-hc: var(--jd-ink-100);
        --jd-ink-30: var(--jd-ink-100);
        --jd-signal-error: var(--jd-signal-error-hc);
        --accent-fg: var(--jd-accent-fg-more, var(--jd-accent-fg, var(--accent)));
      }
    }

    :root[data-contrast="high"],
    [data-contrast="high"],
    [data-contrast="high"] [data-theme],
    [data-contrast="high"] .palette-dark,
    [data-theme][data-contrast="high"],
    .palette-dark[data-contrast="high"] {
      --jd-rule: var(--jd-rule-bold);
      --rule: var(--jd-rule-bold);
      --jd-ink-60: var(--jd-ink-100);
      --_jd-label-ink-hc: var(--jd-ink-100);
      --jd-ink-30: var(--jd-ink-100);
      --jd-signal-error: var(--jd-signal-error-hc);
      --jd-ink60: var(--jd-ink-60);
      --jd-ink30: var(--jd-ink-30);
      --ink-60: var(--jd-ink-60);
      --ink-30: var(--jd-ink-30);
      --signal-error: var(--jd-signal-error);
      --jd-secondary: var(--jd-ink-60);
      --jd-tertiary: var(--jd-ink-30);
      --secondary: var(--jd-secondary);
      --tertiary: var(--jd-tertiary);
      --jd-fg2: var(--jd-ink-60);
      --jd-fg3: var(--jd-ink-30);
      --fg2: var(--jd-fg2);
      --fg3: var(--jd-fg3);
      --accent-fg: var(--jd-accent-fg-more, var(--jd-accent-fg, var(--accent)));
    }
    """
}
