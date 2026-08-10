# VeryRare Media

Premium, self-hosted media platform under Very Rare Society.

## Priorities

Long-term maintainability, security, and clean architecture come before speed. Do not take shortcuts that trade correctness or clarity for faster delivery.

## Stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS
- Framer Motion for animation
- Docker for self-hosted deployment

## Brand

Black / gold / red palette. UI should read as premium and cinematic — not generic SaaS.

## Architecture

- Layered architecture: UI components never contain business logic. Business logic and data access belong in dedicated layers (services, hooks, lib), not in component bodies.
- Strict TypeScript everywhere. Never use `any` — use precise types, `unknown` with narrowing, or generics instead.

## Security

- Never commit secrets (API keys, tokens, credentials). Use environment variables and keep them out of version control.
