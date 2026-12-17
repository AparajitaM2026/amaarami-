#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/amaarami"
REPO_URL="https://github.com/AparajitaM2026/amaarami-.git"
DOMAIN="amaarami.com"

echo "=== 1. Installing Node.js 22, Nginx, Certbot & PM2 ==="
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get update
sudo apt-get install -y nodejs nginx certbot python3-certbot-nginx git
sudo npm install -g pm2

echo "=== 2. Cloning / Updating AmaarAmi Repository ==="
sudo mkdir -p /var/www
if [ ! -d "$APP_DIR/.git" ]; then
  sudo git clone "$REPO_URL" "$APP_DIR"
  sudo chown -R "$USER:$USER" "$APP_DIR"
else
  cd "$APP_DIR" && git pull origin main
fi

echo "=== 3. Installing Dependencies & Building ==="
cd "$APP_DIR"
npm install
npm run build

cd "$APP_DIR/server"
npm install
npx prisma generate

echo "=== 4. Starting Backend + Frontend with PM2 ==="
pm2 start "$APP_DIR/deploy/ecosystem.config.cjs"
pm2 save
pm2 startup

echo "=== 5. Configuring Nginx & SSL ==="
sudo cp "$APP_DIR/deploy/nginx.amaarami.conf" /etc/nginx/sites-available/amaarami.com
sudo ln -sf /etc/nginx/sites-available/amaarami.com /etc/nginx/sites-enabled/amaarami.com
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

echo "=== 6. Obtaining SSL Certificate ==="
sudo certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --non-interactive --agree-tos -m support@amaarami.com || true

echo "AmaarAmi is now live at https://$DOMAIN"
