module.exports = {
  apps: [
    {
      name: "amaarami-api",
      cwd: "/var/www/amaarami/server",
      script: "src/index.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 4000,
      },
    },
    {
      name: "amaarami-web",
      cwd: "/var/www/amaarami",
      script: "node_modules/vite/bin/vite.js",
      args: "preview --host 127.0.0.1 --port 3000",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
