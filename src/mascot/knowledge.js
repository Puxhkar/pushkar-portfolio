// =====================================================================================================
// Everything Mini Pushkar knows. Used twice:
//   • on the server, as the knowledge block in Claude's system prompt (api/chat.js)
//   • in the browser, for instant offline answers when the AI is unavailable or rate-limited
// Keep it factual — edit this file when something changes.
// =====================================================================================================

export const PROFILE = {
  name: 'Pushkar Gupta',
  role: 'AI & ML engineering student and full-stack developer',
  location: 'Pune, India',
  email: 'pushkar.gupta@adypu.edu.in',
  github: 'https://github.com/Puxhkar',
  linkedin: 'https://linkedin.com/in/pushkar-gupta',
  // ⚠️ confirm this line — it's what he'll say when asked about internships/jobs
  availability: 'Right now I\'m an AI Product Engineering Intern at Zeko AI, and I\'m always happy to hear about interesting roles and projects — email is the best way to reach me.',
};

export const FACTS = [
  ['education', 'B.E. in Artificial Intelligence & Machine Learning at Newton School of Technology (ADYPU), Pune, 2024–2028, CGPA 7.8/10. School: City Montessori School, Lucknow (Class XII 80%, Class X 89%).'],
  ['zeko current job work', "Currently (May 2026 – present) I work at Zeko AI (zeko.ai), an AI hiring platform, as an AI Product Engineering Intern in Research & Development. AI Interview and AI Simulation: I built LiveKit real-time AI interviews and the AI Fluency simulation with Bloom's taxonomy prompts, and model-level proctoring using MediaPipe face mesh, posture, body and voice tracking. Microsoft Teams apps and bots: I published Zeko's AI interview app on the Teams Store with an AI co-pilot panel secured by Azure AD SSO, built a notification dashboard and admin panel inside Teams with Adaptive Cards for one-click hiring actions, and the co-pilot auto-joins Teams meetings via Recall.ai and streams live follow-ups to hiring managers. Voice AI and calling agents: I built POFU (post-offer follow-up) and ER calling agents on Vapi, Plivo and LiveKit, hardened for partner edge cases; screening agents that extract CTC, notice period and location; an AI caller test platform; and a WhatsApp screening agent covering QR code, job match, resume screening, voice call and AI interview. Security, infrastructure and DevOps: I drove ISO 27001, DPDP, GDPR and SOC 2 readiness with Mitigata (audits, policies, client reviews), and managed CI/CD, Argo CD and SigNoz observability while helping cut AI and infra costs. Design system and UI: I redesigned the candidate and client UI with well-defined design tokens, solved tough UX problems in data-heavy recruiter dashboards, and migrated shared components from Radix to Base UI with light and dark themes and automated design-rule checks. Computer vision and AI avatar: I ran face mesh in a web worker, led AI avatar R&D with Blender, Three.js and talking-head models, and built posture, gaze and tab-switch detection linked to recordings, plus transcript PII redaction. Zeko tech stack: Next.js, React, TypeScript, Python, FastAPI, MongoDB, Redis, Azure OpenAI, Langfuse, LiveKit, Vapi, Plivo, Recall.ai, Teams SDK, Azure AD, MediaPipe, Three.js, Blender, Docker, Kubernetes, Argo CD, SigNoz."],
  ['experience mindreaderbio', 'Before Zeko, Sep 2025 – Feb 2026: Software Developer Intern (freelance, remote) at MindreaderBio.Tech (USA). I co-built an investment research and portfolio platform with stock management and risk warnings, built an investor dashboard in Next.js + Tailwind, team APIs and a reCAPTCHA lead pipeline, worked on Stripe subscriptions and NextAuth, led SEO (dynamic sitemaps, rich metadata, fast server rendering), built a Tiptap rich-text research editor with secure PDF delivery, an admin dashboard and a React Email + Resend campaign system, and prepared datasets and evaluation tasks for training AI models.'],
  ['digital home', 'My Digital Home (2026): a walkable 3D estate modelled in Blender and running in the browser with three.js and Rapier physics — walk, swim, ride a lift to a rooftop DJ lounge, and drive a Porsche 911 GT3 RS (up to ~220 km/h with boost).'],
  ['kavach', 'Kavach (2026, TypeScript): tests a voice agent before it meets real callers — AI callers that speak Indian languages (Gnani speech) stress-test the agent and score every call; it also works as a personal call shield. GitHub: github.com/Puxhkar/kavach'],
  ['splitr', 'Splitr.AI (Jan 2026): AI expense manager built from scratch — log expenses in plain English and the Google Gemini API categorises them. Next.js App Router, React 19, Clerk auth, Resend emails. Live: splitr-ecru.vercel.app'],
  ['codebox', 'StudentCodeBox (Nov 2025): SaaS coding platform — students pick problems, write code in a live editor and get real-time evaluation. Node.js + Express REST APIs, PostgreSQL, Clerk role-based access for instructors and students. Live: codebox2-0-seven.vercel.app'],
  ['messmatee', 'MessMatee (Sep 2025): mess management for my own college — QR-based entry, real-time food orders, admin and student dashboards, automated daily/weekly reports. Next.js, Node.js, Express, Prisma, PostgreSQL.'],
  ['more projects', 'Also: Virtual Space (2D spatial virtual office with proximity voice/video and private rooms), MediCore (book doctors and appointments, live demo), and my first 3D portfolio built with React Three Fiber.'],
  ['skills', 'Languages: Python, TypeScript, JavaScript, SQL, HTML, CSS. Frontend: React, Next.js, Tailwind. Backend: Node.js, Express, PostgreSQL, Prisma, MySQL, MongoDB. Also three.js, Blender, GSAP, voice agents and LLM APIs.'],
  ['achievements', 'Web Dev Competition Certificate of Achievement (NIRMAN Dev Club, NST-ADYPU, Jan 2025). Completed Hacktoberfest 2025. Takes part in IMS Olympiads. Volunteers with NGOs that care for cats and dogs.'],
  ['this site', 'This portfolio: Vite, three.js, GSAP ScrollTrigger + SplitText and Lenis. I (the mascot) am built from code — no model file — and drawn with a dither shader in red, black and paper dots. My brain runs on Google Gemini and my voice (speech-to-text and text-to-speech) on Gnani.'],
];

export function knowledgeText() {
  const p = PROFILE;
  return [
    `Name: ${p.name}. Role: ${p.role}. Based in ${p.location}.`,
    `Contact: email ${p.email} · GitHub ${p.github} · LinkedIn ${p.linkedin}.`,
    `Availability: ${p.availability}`,
    ...FACTS.map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)}: ${v}`),
  ].join('\n');
}

// ------------------------------------------------------------------ offline answers (keyword match)
const OFFLINE = [
  [/zeko|currently|current(ly)? (job|role|work|company)|right now|where (do|are|is) (you|he|pushkar) (work|intern)|work(ing)? (at|for)|your (job|company|employer|internship|role)|what do you do( now)?\b|where.*(working|work)\b/i, () => 'Right now I\'m an *AI Product Engineering Intern* at *Zeko AI*, an AI hiring platform (since May 2026). I build *real-time AI interviews*, *voice calling agents*, Zeko\'s *Microsoft Teams app* and co-pilot, and proctoring with computer vision — plus security compliance and DevOps.'],
  [/intern|hire|job|availab|freelanc|work with|opportunit|open to/i, () => `${PROFILE.availability} Email *${PROFILE.email}* and the real me will reply.`],
  [/contact|email|reach|mail|linkedin|github/i, () => `Easiest is email: *${PROFILE.email}*. Code lives on GitHub at *github.com/Puxhkar*.`],
  [/mindreader|freelance|client|dashboard/i, () => 'At *MindreaderBio.Tech* (Sep 2025 – Feb 2026, remote) I co-built an investment research platform: an investor dashboard in Next.js + Tailwind, Stripe subscriptions, SEO and a research editor.'],
  [/experience|work history|worked|companies|internships? (have|did)/i, () => 'Now: *AI Product Engineering Intern* at *Zeko AI* (May 2026 – present) — AI interviews, voice agents, Teams apps. Before that: *Software Developer Intern* at *MindreaderBio.Tech* (USA, Sep 2025 – Feb 2026).'],
  [/porsche|estate|digital home|3d|blender|three/i, () => 'My Digital Home is a 3D estate I modelled in *Blender* and run in the browser with three.js + Rapier. Yes, the *Porsche* is drivable.'],
  [/kavach|voice|call|agent|gnani/i, () => '*Kavach* sends AI callers that speak Indian languages to stress-test a voice agent and scores every call.'],
  [/splitr|expense|gemini|split/i, () => '*Splitr.AI* lets you log expenses in plain English and the Gemini API sorts them. Next.js, Clerk and Resend.'],
  [/codebox|coding platform|student/i, () => '*StudentCodeBox* is a coding platform: live editor, real-time evaluation, Express + PostgreSQL behind it.'],
  [/mess|college|qr/i, () => '*MessMatee* digitised my college mess — QR entry, live orders and automatic reports.'],
  [/skill|stack|tech|language|know/i, () => 'Mostly *TypeScript, React/Next.js, Node, PostgreSQL* and Python — plus three.js and Blender for the fun stuff.'],
  [/study|college|degree|education|cgpa|school|newton/i, () => 'B.E. in *AI & ML* at Newton School of Technology, Pune (2024–28), CGPA 7.8.'],
  [/your name|who are you|what are you|are you (a )?(bot|ai|real)|yourself/i, () => 'I\'m *Pushkar* — well, the dotty version of him. I\'m an AI & ML student who builds full-stack products, voice agents and 3D worlds.'],
];
// small talk first (so "hi" doesn't match "who"), then the topic rules above, then a search over every fact
const SMALL_TALK = [
  [/^\s*(hi|hii+|hello|hey|yo|namaste|hola|good (morning|afternoon|evening))\b[\s!.?]*$/i, () => 'Hey! I\'m *Pushkar*. Ask me about my *projects*, *skills* or how to *hire* me!'],
  [/how are you|how('?s| is) it going|what'?s up|wassup/i, () => 'Running on coffee and good vibes ☕ — what would you like to know about Pushkar?'],
  [/thank|thanks|thx|awesome|great|cool|nice|love (it|this)/i, () => 'Happy to help! 🙌 Anything else about Pushkar\'s work?'],
  [/\b(bye|goodbye|see you|cya)\b/i, () => 'Bye! 👋 If you want to reach Pushkar, it\'s *' + PROFILE.email + '*.'],
];
// generic questions, checked after the specific topics
const GENERIC = [
  [/who (is|'?s) pushkar|tell me about (pushkar|him)|introduce|summary|about pushkar/i, () => 'Pushkar is an *AI & ML engineering student* in Pune and an *AI Product Engineering Intern* at *Zeko AI*, building AI interviews and voice agents — plus full-stack products and *3D web worlds* on the side.'],
  [/(what|which).*(project|built|build|made|work)|your (work|projects)|portfolio/i, () => 'Highlights: *My Digital Home* (a drivable 3D estate), *Kavach* (tests voice agents), *Splitr.AI* (AI expense splitter) and *StudentCodeBox* (a coding platform). Ask about any of them!'],
];
const STOP = new Set('a an the is are was were be to of in on at for and or but with about me my you your he his him i do does did can could would should what which who whom how when where why tell know please this that it its from by as any some'.split(' '));
const words = (t) => (t.toLowerCase().match(/[a-z0-9.+#]+/g) || []).map((w) => w.replace(/(ing|ed|es|s)$/, '')).filter((w) => w.length > 1 && !STOP.has(w));
const INDEX = FACTS.map(([k, v]) => ({ k, v, kw: new Set(words(k)), w: new Set(words(k + ' ' + v)) }));

export function offlineAnswer(q) {
  const talk = SMALL_TALK.find(([re]) => re.test(q));
  if (talk) return talk[1]();
  const hit = OFFLINE.find(([re]) => re.test(q)) || GENERIC.find(([re]) => re.test(q));
  if (hit) return hit[1]();
  // search every fact and answer with the best match (first two sentences)
  const qw = words(q);
  let best = null, score = 0;
  for (const f of INDEX) { const s = qw.filter((w) => f.w.has(w)).length + (qw.some((w) => f.kw.has(w)) ? 1 : 0); if (s > score) { score = s; best = f; } }
  if (best && score >= 1) {
    // answer with the sentence(s) of that fact that match best, not just its opening
    const sentences = best.v.split(/(?<=[.!?])\s+/), scored = sentences.map((t, i) => ({ t, i, s: words(t).filter((w) => qw.includes(w)).length }));
    const top = scored.reduce((a, b) => (b.s > a.s ? b : a), scored[0]);
    return top.s > 0 ? sentences.slice(top.i, top.i + 2).join(' ') : sentences.slice(0, 2).join(' ');
  }
  return 'Hmm, I\'m not sure about that one. I know Pushkar\'s *projects*, *skills*, *experience* and how to *reach him* — try asking about *Kavach* or his *tech stack*!';
}

export const SUGGESTIONS = ['Where are you working right now?', 'Are you open to internships?', 'What\'s your tech stack?', 'Tell me about Kavach'];

// skills that fly out when you slap him (Simple Icons slugs) — in the order they pop out
export const SKILLS = [
  ['HTML', 'siHtml5'], ['CSS', 'siCss'], ['JavaScript', 'siJavascript'], ['TypeScript', 'siTypescript'], ['Python', 'siPython'],
  ['React', 'siReact'], ['Next.js', 'siNextdotjs'], ['Tailwind', 'siTailwindcss'], ['Node.js', 'siNodedotjs'], ['Express', 'siExpress'],
  ['PostgreSQL', 'siPostgresql'], ['Prisma', 'siPrisma'], ['MySQL', 'siMysql'], ['MongoDB', 'siMongodb'], ['three.js', 'siThreedotjs'],
  ['Blender', 'siBlender'], ['GSAP', 'siGsap'], ['Git', 'siGit'], ['Vercel', 'siVercel'], ['Clerk', 'siClerk'], ['Gemini API', 'siGooglegemini'],
];
