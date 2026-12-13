import { execFile } from 'node:child_process';
import { defineConfig, type Connect } from 'vite';
import react from '@vitejs/plugin-react';

function pingDevices(message: string): void {
  execFile('kdeconnect-cli', ['--id-only', '--list-available'], (error, stdout) => {
    if (error) return;
    for (const line of String(stdout).split('\n')) {
      const device = line.trim();
      if (!device) continue;
      execFile('kdeconnect-cli', ['-d', device, '--ping-msg', message], () => {});
    }
  });
}

const phoneBridge: Connect.NextHandleFunction = (req, res, next) => {
  if (req.method !== 'POST' || req.url !== '/api/phone-notify') {
    next();
    return;
  }

  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 2000) req.destroy();
  });
  req.on('end', () => {
    try {
      const data = JSON.parse(raw) as { message?: unknown };
      const message = typeof data.message === 'string' ? data.message.trim().slice(0, 200) : '';
      if (message) pingDevices(message);
      res.statusCode = 204;
      res.end();
    } catch {
      res.statusCode = 400;
      res.end();
    }
  });
};

function phoneNotifyBridge() {
  return {
    name: 'shuffle-phone-notify',
    configureServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use(phoneBridge);
    },
    configurePreviewServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use(phoneBridge);
    },
  };
}

export default defineConfig({
  plugins: [react(), phoneNotifyBridge()],
});
