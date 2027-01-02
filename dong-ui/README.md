# dong-ui

Canonical shared design system for Dong's Hub and GitHub Pages apps.

## Files

- `theme.css` — Warm-cream light (`#f6f4ef` / `#ffffff`) and obsidian dark (`#141414` / `#1f1f1f`) HSL & hex tokens, optional `--app-accent`, `"Encode Sans"` typography with `tabular-nums` metrics, and shared primitives (`.dong-topbar.nav-glass`, clickable `.dong-topbar__title` Hub links, `.ui-card`, `.ui-chip` / `.ui-pill`, `.ui-btn` / `.ui-btn-ghost`, `.dong-theme-toggle`)
- `theme.js` — Reads and applies `localStorage` key `dong-ui-theme` across all same-origin apps with system fallback, `<meta name="theme-color">` sync, and cross-tab `storage` sync. Never auto-injects a toggle button; the light/dark switch lives only in the Hub (`index.html`).

## Drop-in

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Encode+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
<link rel="stylesheet" href="/dong-ui/theme.css?v=9" />
<link rel="stylesheet" href="styles.css" />
<script src="/dong-ui/theme.js?v=8"></script>
```

The theme toggle (`<button type="button" data-dong-theme-toggle aria-label="Toggle color theme"></button>`) belongs only in the Hub (`index.html`). Sub-apps omit the toggle and automatically inherit the Hub's saved light/dark theme via `dong-ui/theme.js`.

## Sub-app header

Sub-apps use `.dong-topbar.nav-glass`. The app title is the link back to the Hub — do not add a separate `← Hub` button.

```html
<header class="dong-topbar nav-glass">
  <h1 class="dong-topbar__title"><a href="/" aria-label="Back to Hub" title="Back to Hub">App title</a></h1>
  <div class="dong-topbar__actions">
    <!-- app controls -->
  </div>
</header>
```

The title link inherits the header typography and color, has no underline, a subtle hover opacity, and a comfortable tap target. `.dong-topbar__back` remains available for in-app back controls (for example Music's song-detail `← Back`).

## Unified app layer (v9)

Add `data-dong-ui` to `<html>` to opt in. Pages without it keep the earlier styles. Apps in other repos carry an identical copy of `theme.css` and `theme.js` in their own `dong-ui/` folder.

```html
<html lang="en" data-dong-ui>
...
<main class="ui-main ui-stack" id="main">
  <nav class="ui-tabs" aria-label="Sections">
    <button class="ui-tab" aria-selected="true">Today</button>
    <button class="ui-tab" aria-selected="false">History</button>
  </nav>
  <section class="ui-state ui-state--sync">
    <span class="ui-state__icon" aria-hidden="true"><svg class="ui-icon" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></span>
    <h2 class="ui-state__title">Connect sync</h2>
    <p class="ui-state__text">Connect sync to load your data on this device.</p>
    <div class="ui-state__actions"><button class="ui-btn">Connect sync</button></div>
  </section>
</main>
```

- **Colour:** `--ui-bg`, `--ui-surface`, `--ui-surface-2`, `--ui-text`, `--ui-text-muted`, `--ui-border`, `--ui-border-strong`, `--ui-primary`, `--ui-on-primary`, `--ui-accent`, `--ui-success`, `--ui-warning`, `--ui-danger`, `--ui-orange`, `--ui-violet`, `--ui-teal`. Each accent and status colour has a `-soft` tint. Use `--ui-primary` for fills and `--ui-accent` for text.
- **Type:** `--ui-text-xs` 12, `-sm` 14, `-md` 16, `-lg` 18, `-xl` 22, `-2xl` 28px.
- **Space and shape:** `--ui-space-1`…`-6` (4, 8, 12, 16, 24, 32px), `--ui-radius-sm` 8, `--ui-radius` 12, `--ui-radius-lg` 16, `--ui-radius-pill`, `--ui-tap` 44px.
- **Layout:** `.ui-main`, `.ui-main--wide`, `.ui-stack`, `.ui-row`, `.ui-row--between`, `.ui-grid`, `.ui-eyebrow`, `.ui-section-title`, `.ui-muted`.
- **Cards:** `.ui-card`, `.ui-card--inset`, `.ui-stat` > `.ui-stat__value` + `.ui-stat__label`.
- **Buttons:** `.ui-btn` with `.ui-btn-ghost`, `.ui-btn-quiet`, `.ui-btn-danger` or `.ui-btn--block`; `.ui-icon-btn` (needs `aria-label`); `svg.ui-icon`.
- **Chips and tabs:** `.ui-chip`, `.ui-pill` (`--accent`, `--success`, `--warning`, `--danger`), `.ui-tabs` > `.ui-tab`, `.ui-tabbar` > `.ui-tab`.
- **Forms:** `.ui-field`, `.ui-label`, `.ui-input`. Native fields get the same defaults.
- **Feedback:** `.ui-banner` (`--success`, `--warning`, `--danger`), `.ui-progress`, `.ui-dialog`, `.ui-spinner`, `.ui-skeleton`, `.ui-skip-link`, `.ui-sr-only`.
- **States:** `.ui-state` (`--loading` with `role="status"`, `--error` with `role="alert"`, `--sync`) > `.ui-state__icon`, `.ui-state__title`, `.ui-state__text`, `.ui-state__actions`.
- `data-ui-compact` exempts dense grids, such as calendars, from the 44px mobile minimum.
- The retired `/ui/shell.css` classes and `--dx-*` variables are mapped onto these tokens, so older apps can drop that stylesheet.

## API

```js
DongUI.initTheme({ toggleEl });
DongUI.setTheme("light" | "dark" | "system");
DongUI.toggleTheme();
DongUI.getTheme(); // "light" | "dark"
```

Canonical source: `Second Brain/shared/dong-ui/`.
