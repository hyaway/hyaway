# Build stage
FROM node:24-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable

# Install dependencies first (better caching)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source
COPY . .

ARG VITE_APP_COMMIT_DATE
ARG VITE_APP_COMMIT

# Build with optional app URL (for OG tags, canonical URLs)
# Leave empty for private/localhost instances - app works fine without it
ARG VITE_APP_URL=""
ENV VITE_APP_URL=${VITE_APP_URL}

# Override PWA app name and icon variant
# VITE_APP_NAME defaults to "hyAway", VITE_APP_ICON_VARIANT can be "dev" for blue icons
ARG VITE_APP_NAME="hyAway"
ARG VITE_APP_ICON_VARIANT=""
ENV VITE_APP_NAME=${VITE_APP_NAME}
ENV VITE_APP_ICON_VARIANT=${VITE_APP_ICON_VARIANT}

# ⚠️ DANGER ZONE: Preset Hydrus credentials
# These values are embedded in the JavaScript bundle and exposed to ALL users.
# Only use for trusted private instances where all users share the same Hydrus access.
ARG VITE_HYDRUS_ENDPOINT=""
ARG VITE_HYDRUS_ACCESS_KEY=""
ENV VITE_HYDRUS_ENDPOINT=${VITE_HYDRUS_ENDPOINT}
ENV VITE_HYDRUS_ACCESS_KEY=${VITE_HYDRUS_ACCESS_KEY}

RUN pnpm build

# Production stage
FROM nginx:alpine

# Security: remove unnecessary components
RUN rm -rf /usr/share/nginx/html/*

COPY --from=builder /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Security: make content read-only at runtime
RUN chown -R nginx:nginx /usr/share/nginx/html && \
    chmod -R 755 /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1
