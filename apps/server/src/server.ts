import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { redis, redisPub, redisSub } from './config/redis.js';
import { attachSocketServer } from './socket/index.js';

async function main() {
  await prisma.$connect();
  const app = createApp();
  const server = http.createServer(app);
  attachSocketServer(server);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`ChatMe backend listening on http://0.0.0.0:${env.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await Promise.allSettled([prisma.$disconnect(), redis.quit(), redisPub.quit(), redisSub.quit()]);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
