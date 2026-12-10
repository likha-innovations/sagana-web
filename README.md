<div align="center">
  <img src="packages/ui/assets/sagana-logo.png" alt="Sagana logo" width="150" />

# Sagana Web

Web administration monorepo for the Sagana composting system

Barangay admin console · Superadmin console · Shared UI & SDK · Real-time monitoring

[Explore the docs](docs/index.md) · [Report a bug or request a feature](https://github.com/likha-innovations/sagana-web/issues) · [Contact](mailto:likhainnovations.tech@gmail.com)

[![Contributors](https://img.shields.io/github/contributors/likha-innovations/sagana-web)](https://github.com/likha-innovations/sagana-web/graphs/contributors) [![Forks](https://img.shields.io/github/forks/likha-innovations/sagana-web)](https://github.com/likha-innovations/sagana-web/forks) [![Stars](https://img.shields.io/github/stars/likha-innovations/sagana-web)](https://github.com/likha-innovations/sagana-web/stargazers) [![Issues](https://img.shields.io/github/issues/likha-innovations/sagana-web)](https://github.com/likha-innovations/sagana-web/issues)

</div>

## Contents

- [About](#about)
- [Monorepo structure](#monorepo-structure)
- [Features](#features)
- [Built with](#built-with)
- [Getting started](#getting-started)
- [Commands](#commands)
- [Sagana ecosystem](#sagana-ecosystem)
- [Contact](#contact)

## About

Sagana Web is a pnpm workspaces monorepo housing the web administration consoles (`@sagana/admin` and `@sagana/superadmin`) and shared internal packages (`@sagana/ui` and `@sagana/shared`) for the Sagana composting system.

`@sagana/admin` connects to `sagana-backend` via REST and Socket.IO for live barangay operations, while `@sagana/superadmin` provides the role-gated shell and overview scaffold with platform-wide metrics pending backend endpoints.

## Monorepo structure

| Workspace | Package | Description |
| --- | --- | --- |
| `apps/admin` | `@sagana/admin` | Barangay Admin Web Console (`http://localhost:5173`) |
| `apps/superadmin` | `@sagana/superadmin` | Platform Superadmin Console (`http://localhost:5174`) |
| `packages/ui` | `@sagana/ui` | Shared UI components, Tailwind theme tokens, fonts, and brand assets |
| `packages/shared` | `@sagana/shared` | Shared API client, Clerk `AuthProvider`, `SocketProvider`, hooks, utilities, and core types |

This repository uses plain pnpm workspaces without Turborepo; internal packages export raw TypeScript and CSS compiled directly by Vite. See [architecture](docs/guide/architecture.md).

## Features

- **Authentication and role-based access:** Clerk sign-in, password reset, and per-app role enforcement (`admin` and `superadmin`).
- **Barangay dashboard:** View KPIs, active batch charts, user status breakdowns, and recent batches with live Socket.IO updates.
- **Operator management:** Inspect operator accounts, suspend or archive operators, and manage or renew barangay registration codes.
- **Machine monitoring:** Track barangay machines, view device details, and inspect live sensor readings.
- **Compost batches:** Browse and inspect compost batch records.
- **Report exports:** Export dashboard, operator, machine, and batch reports to PDF and CSV.
- **Superadmin console:** Role-gated platform console scaffold wired to `@sagana/ui` and `@sagana/shared`.

## Built with

[React](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [React Router](https://reactrouter.com/) · [TanStack Query](https://tanstack.com/query) · [Clerk](https://clerk.com/) · [Socket.IO](https://socket.io/) · [pnpm](https://pnpm.io/)

## Getting started

### Prerequisites

- Node.js 24, matching CI, and pnpm 10.32.1.
- A Clerk application with valid publishable keys and a running `sagana-backend` instance.

### Installation

```bash
git clone https://github.com/likha-innovations/sagana-web.git
cd sagana-web
pnpm install --frozen-lockfile
cp apps/admin/.env.example apps/admin/.env
cp apps/superadmin/.env.example apps/superadmin/.env
```

Configure `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_BACKEND_URL` in each app's `.env` file using [`apps/admin/.env.example`](apps/admin/.env.example) and [`apps/superadmin/.env.example`](apps/superadmin/.env.example). Keep credentials private. See [environment variables](docs/reference/env-vars.md) and [getting started](docs/guide/getting-started.md).

```bash
pnpm dev
```

This starts the Admin console on `http://localhost:5173` and the Superadmin console on `http://localhost:5174`.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start both Admin and Superadmin dev servers in parallel |
| `pnpm dev:admin` (or `pnpm start`) | Start the Admin Vite dev server (`http://localhost:5173`) |
| `pnpm dev:superadmin` | Start the Superadmin Vite dev server (`http://localhost:5174`) |
| `pnpm build` | Compile TypeScript and build all apps (`build:admin`, `build:superadmin`) |
| `pnpm test` | Run Jest unit test suites across workspaces |
| `pnpm lint` | Run ESLint across the entire monorepo |
| `pnpm preview:admin` / `pnpm preview:superadmin` | Preview production builds locally |
| `pnpm docs:dev` | Start the VitePress documentation server |
| `pnpm docs:build` | Build the VitePress documentation |

## Sagana ecosystem

- **sagana-web:** Web administration monorepo (Admin and Superadmin consoles).
- **sagana-mobile:** Operator mobile application.
- **sagana-backend:** API, database, and device messaging services.
- **sagana-ai:** AI component.
- **sagana-firmware:** Machine firmware.

The backend and mobile repositories are available at [sagana-backend](https://github.com/likha-innovations/sagana-backend) and [sagana-mobile](https://github.com/likha-innovations/sagana-mobile).

## Contact

Likha Innovations · [Email](mailto:likhainnovations.tech@gmail.com) · [Facebook](https://www.facebook.com/profile.php?id=61593904382435)

## License

This repository is private and does not specify an open-source license.
