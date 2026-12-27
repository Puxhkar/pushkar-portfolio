// Vercel serverless function: POST /api/stt — speech to text (Gnani Prisma). Needs GNANI_API_KEY.
import { handleStt } from '../server/voice-core.js';
import { clientIp } from '../server/chat-core.js';

export const config = { maxDuration: 30, api: { bodyParser: false } };
export default (req, res) => handleStt(req, res, clientIp(req));
