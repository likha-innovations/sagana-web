---
layout: home

hero:
  name: Sagana Web
  text: Admin & Superadmin Monorepo
  tagline: Plain pnpm workspaces with React 19, Vite 8, Tailwind CSS v4, Clerk Authentication, and TanStack Query v5
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: Architecture
      link: /guide/architecture

features:
  - title: Plain pnpm Monorepo
    details: Isolated apps (apps/admin, apps/superadmin) sharing @sagana/ui and @sagana/shared with zero build overhead.
  - title: Direct Named React 19 Imports
    details: Standard React 19 conventions without namespace pollution or legacy React.FC wrappers.
  - title: Shared Design System (@sagana/ui)
    details: Centralized Tailwind v4 @theme tokens, Spotify Mix typography, brand assets, and accessible UI primitives.
  - title: Dual Web Consoles
    details: Barangay Admin Console (port 5173) and Platform Superadmin Console (port 5174) with role-isolated AuthProvider guards.
  - title: Clerk Auth & DB Profile Sync
    details: Integrated Clerk authentication paired with /me PostgreSQL profile and role verification in @sagana/shared.
  - title: Typed Native API Fetcher
    details: Lightweight native fetch wrapper with automatic Clerk JWT injection, envelope unwrapping, and ApiError handling.
---
