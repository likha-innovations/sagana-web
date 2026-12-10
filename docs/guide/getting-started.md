# Getting Started

Quick start guide for configuring, building, and running the Sagana Web pnpm monorepo.

## Prerequisites

- Node.js 24 or higher
- pnpm 10 or higher
- Clerk account with valid publishable keys
- Running instance of `sagana-backend`

## Installation

Clone the repository and install all workspace dependencies using `pnpm`:

```bash
git clone https://github.com/likha-innovations/sagana-web.git
cd sagana-web
pnpm install
```

## Environment Setup

Each app loads its own `.env` file from its workspace directory:

```bash
cp apps/admin/.env.example apps/admin/.env
cp apps/superadmin/.env.example apps/superadmin/.env
```

Ensure both `.env` files define:

```sh
# Clerk Authentication
VITE_CLERK_PUBLISHABLE_KEY="pk_test_..."

# Backend API & Socket URL
VITE_BACKEND_URL="http://localhost:3000"
```

## Available Scripts

| Script | Purpose |
|---|---|
| `pnpm dev` | Starts both Admin (`http://localhost:5173`) and Superadmin (`http://localhost:5174`) in parallel |
| `pnpm dev:admin` (or `pnpm start`) | Starts Admin dev server (`http://localhost:5173`) |
| `pnpm dev:superadmin` | Starts Superadmin dev server (`http://localhost:5174`) |
| `pnpm test` | Runs Jest unit test suites across workspaces (`packages/shared`, `apps/admin`) |
| `pnpm build` | Compiles TypeScript (`tsc -b`) and builds all apps (`apps/admin`, `apps/superadmin`) |
| `pnpm lint` | Runs ESLint across the entire monorepo |
| `pnpm docs:dev` | Launches the VitePress documentation server |
| `pnpm docs:build` | Compiles static documentation pages |
| `pnpm docs:preview` | Previews the compiled documentation build |
