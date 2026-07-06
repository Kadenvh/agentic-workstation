# Stage 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package*.json ./
RUN npm ci

# Copy application source code
COPY . .

# Build Vite frontend assets and esbuild compile the server
RUN npm run build

# Stage 2: Production run stage
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy dependency manifests and install ONLY production dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy built artifacts from builder stage
COPY --from=builder /app/dist ./dist

# Create folders for persistent volume mount bindings
RUN mkdir -p runtime-state workspaces

# Expose port 3000 for the unified web interface & API server
EXPOSE 3000

# Declare persistent volumes so user's workstation db state and code projects survive container restarts
VOLUME ["/app/runtime-state", "/app/workspaces"]

# Run the compiled production bundle
CMD ["npm", "run", "start"]
