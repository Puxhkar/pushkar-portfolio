// Vercel serverless function: POST /api/tts — text to speech (Gnani Timbre). Needs GNANI_API_KEY.
import { handleTts } from '../server/voice-core.js';
import { clientIp } from '../server/chat-core.js';

export const config = { maxDuration: 30 };
export default (req, res) => handleTts(req, res, clientIp(req));
