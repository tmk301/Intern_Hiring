# syntax=docker/dockerfile:1

# ==============================================================================
# Stage 1: Build Vite production bundle with pnpm
# ==============================================================================
FROM node:22-alpine AS builder

WORKDIR /app

# Pin pnpm 9 to match lockfileVersion '9.0' cleanly in CI/Docker
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Vite injects VITE_* variables at build time
# Note: VITE_API_BASE_URL must be a full origin (e.g. https://api.example.com) with no trailing slash
ARG VITE_API_BASE_URL=http://localhost:8080
ARG VITE_SUPABASE_URL=
ARG VITE_SUPABASE_ANON_KEY=
ARG VITE_TEST_MODE=false
ARG VITE_SANITY_PROJECT_ID=
ARG VITE_SANITY_DATASET=production
ARG VITE_SANITY_API_VERSION=2025-01-01
ARG VITE_SANITY_STUDIO_URL=

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_TEST_MODE=$VITE_TEST_MODE \
    VITE_SANITY_PROJECT_ID=$VITE_SANITY_PROJECT_ID \
    VITE_SANITY_DATASET=$VITE_SANITY_DATASET \
    VITE_SANITY_API_VERSION=$VITE_SANITY_API_VERSION \
    VITE_SANITY_STUDIO_URL=$VITE_SANITY_STUDIO_URL

RUN pnpm run build

# ==============================================================================
# Stage 2: Hardened unprivileged Nginx runtime (listens on port 8080)
# ==============================================================================
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
