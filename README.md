# Tutomanthra

Tutomanthra is a synchronized educational live platform providing interactive classroom sessions, game-based learning, and curriculum trajectory management.

## Architecture

This project is built using pure **JavaScript (ES6+)**:

- **Client**: React 19 (JSX), Vite, Tailwind CSS
- **Server**: Express 5, Node.js, MongoDB with Mongoose
- **Shared**: `@tutomanthra/shared` JavaScript library containing Zod runtime validation schemas and constants
- **Package Manager**: npm workspaces (`client`, `server`, `shared`)

## Prerequisites

- Node.js (v20+)
- npm (v10+)
- MongoDB (v7+)

## Setup & First-Admin Bootstrap

1. Copy and configure the server environment variables:
   ```bash
   cp server/.env.example server/.env
   ```
2. Bootstrap the initial administrator account (one-time CLI operation, no public registration endpoint exists):
   ```bash
   ADMIN_EMAIL="admin@tutomanthra.com" ADMIN_PASSWORD="yourSecurePassword123" npm run seed:admin
   ```

## Development Commands

```bash
# Install dependencies
npm install

# Start both frontend and backend in watch mode
npm run dev

# Run production frontend build
npm run build

# Run linting
npm run lint

# Format codebase
npm run format

# Check formatting
npm run format:check
```

## Workspaces

- `client/`: React 19 SPA powered by Vite and Tailwind CSS.
- `server/`: Express REST API and MongoDB connection layer.
- `shared/`: Common runtime Zod schemas and constants used across client and server.
