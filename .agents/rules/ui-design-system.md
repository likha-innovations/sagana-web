---
trigger: always_on
description: UI design tokens, component primitives, lucide-react icons, and sonner toast rules for sagana-web
---

# UI Design & Styling Rules (ui-craftsman)

## 1. Component Standards (Radix UI + CVA)
- Shared UI primitives live in `packages/ui/src/components/` (`@sagana/ui`). App-specific components live in `apps/<app>/src/components/`.
- Components must expose standard variant and size props via cva.
- No React.FC. Annotate props directly on function component signatures.

## 2. Styling & Theme Tokens
- Style using Tailwind CSS v4 utility classes and CSS theme variables defined in `packages/ui/src/styles.css`.
- Standard scale over arbitrary values (p-4, rounded-xl, gap-4).
- Use semantic theme tokens: bg-background, bg-card, bg-muted, bg-primary, bg-destructive, text-foreground, text-muted-foreground.

## 3. Icons & Feedback
- Icons must strictly come from lucide-react.
- Notifications and toasts must strictly use sonner (toast.success, toast.error).
