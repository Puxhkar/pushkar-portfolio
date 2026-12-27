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
  availability: 'Open to internships and freelance projects — the best way to reach me is email.',
};

export const FACTS = [
  ['education', 'B.E. in Artificial Intelligence & Machine Learning at Newton School of Technology (ADYPU), Pune, 2024–2028, CGPA 7.8/10. School: City Montessori School, Lucknow (Class XII 80%, Class X 89%).'],
  ['experience', 'Freelance Developer for MindreaderBio.Tech (USA, remote) since Sep 2025: built an investor dashboard in Next.js + Tailwind CSS for tracking diversified stock portfolios and reading in-depth clinical analysis reports, focused on performance and data clarity.'],
  ['digital home', 'My Digital Home (2026): a walkable 3D estate modelled in Blender and running in the browser with three.js and Rapier physics — walk, swim, ride a lift to a rooftop DJ lounge, and drive a Porsche 911 GT3 RS (up to ~220 km/h with boost).'],
  ['kavach', 'Kavach (2026, TypeScript): tests a voice agent before it meets real callers — AI callers that speak Indian languages (Gnani speech) stress-test the agent and score every call; it also works as a personal call shield. GitHub: github.com/Puxhkar/kavach'],
  ['splitr', 'Splitr.AI (Jan 2026): AI expense manager built from scratch — log expenses in plain English and the Google Gemini API categorises them. Next.js App Router, React 19, Clerk auth, Resend emails. Live: splitr-ecru.vercel.app'],
  ['codebox', 'StudentCodeBox (Nov 2025): SaaS coding platform — students pick problems, write code in a live editor and get real-time evaluation. Node.js + Express REST APIs, PostgreSQL, Clerk role-based access for instructors and students. Live: codebox2-0-seven.vercel.app'],
  ['messmatee', 'MessMatee (Sep 2025): mess management for my own college — QR-based entry, real-time food orders, admin and student dashboards, automated daily/weekly reports. Next.js, Node.js, Express, Prisma, PostgreSQL.'],
  ['more projects', 'Also: Virtual Space (2D spatial virtual office with proximity voice/video and private rooms), MediCore (book doctors and appointments, live demo), and my first 3D portfolio built with React Three Fiber.'],
  ['skills', 'Languages: Python, TypeScript, JavaScript, SQL, HTML, CSS. Frontend: React, Next.js, Tailwind. Backend: Node.js, Express, PostgreSQL, Prisma, MySQL, MongoDB. Also three.js, Blender, GSAP, voice agents and LLM APIs.'],
  ['achievements', 'Web Dev Competition Certificate of Achievement (NIRMAN Dev Club, NST-ADYPU, Jan 2025). Completed Hacktoberfest 2025. Takes part in IMS Olympiads. Volunteers with NGOs that care for cats and dogs.'],
  ['this site', 'This portfolio: Vite, three.js, GSAP ScrollTrigger + SplitText and Lenis. I (the mascot) am built from code — no model file — and drawn with a dither shader in red, black and paper dots. The chat runs on Claude.'],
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
  [/intern|hire|job|availab|freelanc|work with|opportunit|open to/i, () => `${PROFILE.availability} Email *${PROFILE.email}* and the real me will reply.`],
  [/contact|email|reach|mail|linkedin|github/i, () => `Easiest is email: *${PROFILE.email}*. Code lives on GitHub at *github.com/Puxhkar*.`],
  [/mindreader|freelance|experience|client|dashboard/i, () => 'At *MindreaderBio.Tech* I built an investor dashboard in Next.js + Tailwind — portfolio tracking plus in-depth clinical analysis reports.'],
  [/porsche|estate|digital home|3d|blender|three/i, () => 'My Digital Home is a 3D estate I modelled in *Blender* and run in the browser with three.js + Rapier. Yes, the *Porsche* is drivable.'],
  [/kavach|voice|call|agent|gnani/i, () => '*Kavach* sends AI callers that speak Indian languages to stress-test a voice agent and scores every call.'],
  [/splitr|expense|gemini|split/i, () => '*Splitr.AI* lets you log expenses in plain English and the Gemini API sorts them. Next.js, Clerk and Resend.'],
  [/codebox|coding platform|student/i, () => '*StudentCodeBox* is a coding platform: live editor, real-time evaluation, Express + PostgreSQL behind it.'],
  [/mess|college|qr/i, () => '*MessMatee* digitised my college mess — QR entry, live orders and automatic reports.'],
  [/skill|stack|tech|language|know/i, () => 'Mostly *TypeScript, React/Next.js, Node, PostgreSQL* and Python — plus three.js and Blender for the fun stuff.'],
  [/study|college|degree|education|cgpa|school|newton/i, () => 'B.E. in *AI & ML* at Newton School of Technology, Pune (2024–28), CGPA 7.8.'],
  [/spidy|your name|who|about|yourself|you\b/i, () => 'I\'m *Spidy*, Pushkar\'s assistant — call me Spidy or Pushkar. He\'s an AI & ML student who builds full-stack products, voice agents and 3D worlds.'],
];
export function offlineAnswer(q) {
  const hit = OFFLINE.find(([re]) => re.test(q));
  return hit ? hit[1]() : `Good question! My AI brain is napping right now — ask the real me at *${PROFILE.email}*.`;
}

export const SUGGESTIONS = ['What did you build at MindreaderBio?', 'Are you open to internships?', 'What\'s your tech stack?', 'Tell me about Kavach'];

// skills that fly out when you slap him (Simple Icons slugs) — in the order they pop out
export const SKILLS = [
  ['HTML', 'siHtml5'], ['CSS', 'siCss'], ['JavaScript', 'siJavascript'], ['TypeScript', 'siTypescript'], ['Python', 'siPython'],
  ['React', 'siReact'], ['Next.js', 'siNextdotjs'], ['Tailwind', 'siTailwindcss'], ['Node.js', 'siNodedotjs'], ['Express', 'siExpress'],
  ['PostgreSQL', 'siPostgresql'], ['Prisma', 'siPrisma'], ['MySQL', 'siMysql'], ['MongoDB', 'siMongodb'], ['three.js', 'siThreedotjs'],
  ['Blender', 'siBlender'], ['GSAP', 'siGsap'], ['Git', 'siGit'], ['Vercel', 'siVercel'], ['Clerk', 'siClerk'], ['Gemini API', 'siGooglegemini'],
];
