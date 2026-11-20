import { defineConfig, loadEnv } from 'vite';
import { handleChat, nodeSender, clientIp, readJson } from './server/chat-core.js';

// In development, serve /api/chat from the same handler Vercel runs in production.
// Put ANTHROPIC_API_KEY in .env.local (never commit it); without it the mascot answers offline.
function chatApi() {
  return {
    name: 'mini-pushkar-chat',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        await handleChat({ body: await readJson(req), ip: clientIp(req), send: nodeSender(res) });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ['ANTHROPIC_', 'CHAT_']));
  return {
    plugins: [chatApi()],
    build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  };
});
