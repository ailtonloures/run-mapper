# Stage 1: Build the Vite + React + TypeScript PWA
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source
COPY . .

# Optional OpenRouteService API key for snap-to-roads routing
ARG VITE_ORS_API_KEY=""
ENV VITE_ORS_API_KEY=${VITE_ORS_API_KEY}

RUN npm run build

# Stage 2: Serve static assets with Nginx
FROM nginx:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
