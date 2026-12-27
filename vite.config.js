import { defineConfig, loadEnv } from 'vite';
import { handleChat, nodeSender, clientIp, readJson } from './server/chat-core.js';
import { handleStt, handleTts } from './server/voice-core.js';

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
      // voice assistant: Gnani speech-to-text and text-to-speech (GNANI_API_KEY in .env.local)
      server.middlewares.use('/api/stt', (req, res) => handleStt(req, res, clientIp(req)));
      server.middlewares.use('/api/tts', (req, res) => handleTts(req, res, clientIp(req)));
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ['ANTHROPIC_', 'CHAT_', 'GNANI_', 'GEMINI_']));
  return {
    plugins: [chatApi()],
    build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  };
});
