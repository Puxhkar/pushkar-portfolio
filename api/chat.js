// Vercel serverless function: POST /api/chat  →  streams Mini Pushkar's answer as plain text.
// Set ANTHROPIC_API_KEY in the Vercel project's environment variables.
import { handleChat, nodeSender, clientIp, readJson } from '../server/chat-core.js';

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 405; res.setHeader('allow', 'POST'); return res.end(); }
  const body = await readJson(req);
  await handleChat({ body, ip: clientIp(req), send: nodeSender(res) });
}
