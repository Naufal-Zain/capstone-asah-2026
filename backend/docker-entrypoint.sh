#!/usr/bin/env bash
set -e

PORT="${PORT:-8000}"

# Update Apache listening port to match platform $PORT (e.g. Render)
sed -ri "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

# Create storage symlink if not present
php artisan storage:link --force || true

# Run database migrations automatically if enabled
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    php artisan migrate --force
fi

# Cache config & routes for production when APP_KEY is configured
if [ -n "${APP_KEY:-}" ]; then
    php artisan config:cache
    php artisan route:cache
fi

exec apache2-foreground
