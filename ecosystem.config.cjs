/**
 * HatiTiga Web Solutions (Webdagang.id)
 * Production PM2 Ecosystem Configuration
 * 
 * Manage Express Backend API (Cluster Mode) and VPS Deploy Agent (Fork Mode)
 * Usage:
 *   pm2 start ecosystem.config.cjs
 *   pm2 save
 *   pm2 startup
 */

module.exports = {
  apps: [
    {
      name: 'hatitiga-backend-api',
      cwd: './backend',
      script: 'index.js',
      instances: 2,
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      restart_delay: 3000,
      env: {
        PORT: 5000,
        NODE_ENV: 'production'
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'hatitiga-deploy-agent',
      cwd: './vps-deploy-agent',
      script: 'index.js',
      instances: 1,
      exec_mode: 'fork', // Wajib fork untuk menghindari duplikasi realtime listener WebSocket
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      restart_delay: 5000,
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/agent-error.log',
      out_file: './logs/agent-out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};
