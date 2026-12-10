# Design System & Tokens

Documentation for the shared visual design system in `packages/ui` (`@sagana/ui`).

## Shared Theme & Assets (`@sagana/ui`)

- **Theme & Typography**: `packages/ui/src/styles.css` defines the `@theme` tokens and `Spotify Mix` `@font-face` rules (backed by `packages/ui/fonts/*.woff2`).
- **Consumer App Setup**: Each app's `src/index.css` imports Tailwind v4, registers `@source "../../../packages/ui/src";` for utility scanning, and imports `@sagana/ui/styles.css`.
- **Shared Primitives**: `Skeleton`, `PageHeader`, `StatsGrid`, `FilterToolbar`, `Pagination`, `CustomDropdown`, `DateRangeCalendar`, `ExportDropdown`, and `ErrorBoundary`.

## Brand Color Palette

Defined in `packages/ui/src/styles.css` `@theme`:

| Token | Value | Role |
|---|---|---|
| `--color-page` / `--color-background` | `#F7F6F1` | Warm cream page canvas |
| `--color-primary` | `#718619` | Sagana Olive Harvest Green (primary actions, active accents) |
| `--color-primary-foreground` | `#FAF9EE` | Light cream text on primary surfaces |
| `--color-foreground` | `#414141` | Soft charcoal body text |
| `--color-card` | `#FFFFFF` | Card surface background |
| `--color-popover` | `#FAF9EE` | Dropdown and popover surface |
| `--color-secondary` / `--color-muted` | `#E2E1DC` | Warm stone neutral surface |
| `--color-muted-foreground` | `#96958F` | Subdued labels and placeholders |
| `--color-text-email` | `#7C7D74` | Secondary labels and email text |
| `--color-border` | `#DCDBD5` | Dividers and card borders |
| `--color-input` | `#C8C7BE` | Input borders |
| `--color-destructive` | `#E84C4C` | Coral alert color for error states |
| `--color-positive` | `#518251` | Positive status accent |
| `--color-ring` | `#718619` | Focus indicator ring |

## Antislop Dials

Configured per `DESIGN.md`:

- **ENERGY (2)**: High readability with natural earth-tone contrast.
- **RHYTHM (2)**: Standard component pacing with uniform card elevation and grid proportions.
- **MOTION (1)**: Functional micro-interactions only on hover and focus; no decorative floating or bouncing animations.

## Mobile-First Tap Target Standard

- All interactive buttons, form inputs, and navigation toggles enforce a minimum `44px` tap target (`min-h-11`).
- Focus rings are preserved on all controls for keyboard accessibility (`Tab` and `Shift+Tab`).
