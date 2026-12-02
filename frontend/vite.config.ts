import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  const sslDir = path.resolve(process.cwd(), '../backend/ssl');
  const keyPath = path.join(sslDir, 'server.key');
  const certPath = path.join(sslDir, 'server.cert');
  const hasDevSsl =
    command === 'serve' && fs.existsSync(keyPath) && fs.existsSync(certPath);

  return {
    plugins: [react()],
    server: {
      host: 'localhost',
      port: 5173,
      ...(hasDevSsl
        ? {
            https: {
              key: fs.readFileSync(keyPath),
              cert: fs.readFileSync(certPath),
            },
          }
        : {}),
    },
  };
});
