const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DB_PATH = process.env.WORKDOLLAR_DB_PATH ? path.resolve(process.env.WORKDOLLAR_DB_PATH) : path.join(__dirname, '..', 'data', 'db.json');

const DEFAULT_CATEGORIES = [
  'Web Development', 'Graphic Design', 'Video Editing', 'Writing & Translation',
  'Digital Marketing', 'Virtual Assistance', 'Mobile Applications', 'Data & Research',
  'Audio & Voice', 'Business Services'
];

const DEMO_JOBS = [
  { key: 'web-landing-01', title: 'Build a responsive landing page for a local bakery', category: 'Web Development', budget: 145, days: 12, description: 'Create a polished, mobile-first landing page for a fictional bakery brand. Include a hero section, menu highlights, opening hours, location details, contact form layout, and clear calls to action. Use accessible HTML and responsive CSS. This is a sample project for testing the WorkDollar workflow.' },
  { key: 'web-react-form-02', title: 'Fix validation and success states in a React contact form', category: 'Web Development', budget: 85, days: 8, description: 'Review a sample React contact form and improve client-side validation, loading states, inline error messages, and the success confirmation. Keep the component reusable and document the changes. Demo listing only.' },
  { key: 'web-wordpress-03', title: 'Customize a WordPress portfolio theme', category: 'Web Development', budget: 190, days: 18, description: 'Customize a fictional creative professional portfolio theme. Update page layouts, navigation, typography, project cards, and responsive behavior. Provide a short setup guide and avoid using unlicensed assets. Demo listing only.' },
  { key: 'web-product-page-04', title: 'Create a product feature page for a sample SaaS app', category: 'Web Development', budget: 125, days: 10, description: 'Design and build a product page for a fictional productivity SaaS. Include feature sections, pricing presentation, FAQs, and responsive layouts. Use placeholder brand content and accessible components. Sample marketplace project.' },
  { key: 'design-brand-05', title: 'Design a starter brand identity kit', category: 'Graphic Design', budget: 160, days: 14, description: 'Create a small brand identity kit for a fictional eco-friendly stationery shop: primary logo concept, color palette, typography pairing, and simple usage examples. Deliver editable source files and preview exports. Demo project.' },
  { key: 'design-social-06', title: 'Create 12 branded social media post templates', category: 'Graphic Design', budget: 75, days: 9, description: 'Design twelve reusable social post templates for an imaginary education brand. Focus on layout consistency, readable typography, and editable text areas. This is for content design, not artificial engagement or follower growth.' },
  { key: 'design-infographic-07', title: 'Turn a short research brief into an infographic', category: 'Graphic Design', budget: 95, days: 11, description: 'Transform a supplied fictional research brief into a clean infographic. Organize the information hierarchy, use simple charts and icons, and provide a high-resolution export plus editable source file. Sample task.' },
  { key: 'design-ebook-08', title: 'Design an ebook cover and three chapter opener pages', category: 'Graphic Design', budget: 68, days: 7, description: 'Create a coordinated ebook cover and three chapter opener pages for a fictional learning guide. Use a professional visual system and deliver source files with fonts or assets clearly licensed. Demo listing.' },
  { key: 'video-promo-09', title: 'Edit a 30-second promotional video from supplied footage', category: 'Video Editing', budget: 115, days: 10, description: 'Edit a short promotional video using fictional product footage supplied by the client. Add a clear opening hook, tasteful transitions, captions, and licensed background audio. Deliver a social-ready 1080p file. Demo task.' },
  { key: 'video-product-10', title: 'Create five short product showcase clips', category: 'Video Editing', budget: 98, days: 12, description: 'Cut five concise product showcase clips from supplied footage. Keep pacing consistent, add readable captions and simple end cards, and export in vertical and square formats. Do not promise audience or engagement numbers.' },
  { key: 'video-caption-11', title: 'Add accurate subtitles to a 12-minute tutorial video', category: 'Video Editing', budget: 52, days: 6, description: 'Create and synchronize subtitles for a supplied tutorial video. Provide an SRT file and a captioned MP4 preview. Check spelling, punctuation, speaker changes, and timing. Sample project for testing.' },
  { key: 'write-blog-12', title: 'Write four beginner-friendly blog articles about productivity', category: 'Writing & Translation', budget: 105, days: 14, description: 'Write four original, practical articles for a fictional productivity blog. Each article should have a clear outline, helpful headings, examples, and a concise summary. Use trustworthy references where needed and do not copy published text. Demo task.' },
  { key: 'write-product-13', title: 'Prepare 20 concise product descriptions for a demo shop', category: 'Writing & Translation', budget: 72, days: 9, description: 'Write twenty clear product descriptions based on a supplied fictional catalog. Keep tone consistent, highlight accurate features, and avoid unsupported claims. Return the copy in a structured spreadsheet. Sample project.' },
  { key: 'write-proof-14', title: 'Proofread a 2,500-word English guide', category: 'Writing & Translation', budget: 48, days: 5, description: 'Proofread a supplied English guide for grammar, spelling, clarity, and consistency. Preserve the author’s meaning and provide a tracked-changes document with a short list of recurring issues. Demo listing.' },
  { key: 'write-bn-15', title: 'Translate a short English guide into natural Bangla', category: 'Writing & Translation', budget: 58, days: 8, description: 'Translate a fictional 1,500-word public information guide from English into clear, natural Bangla. Preserve headings and key terms, and add notes for ambiguous phrases. Sample task only.' },
  { key: 'marketing-audit-16', title: 'Review a sample Google Ads account structure and suggest improvements', category: 'Digital Marketing', budget: 135, days: 10, description: 'Audit a fictional Google Ads account export and prepare recommendations for campaign structure, keyword grouping, landing page alignment, and conversion tracking. This is a strategy exercise; no live ad spend is required.' },
  { key: 'marketing-email-17', title: 'Set up a welcome email sequence for a fictional newsletter', category: 'Digital Marketing', budget: 92, days: 12, description: 'Plan a three-email welcome sequence for a fictional newsletter. Provide subject lines, draft copy, timing recommendations, and a simple automation map. Use permission-based email marketing practices. Demo task.' },
  { key: 'marketing-seo-18', title: 'Prepare a 30-day SEO content plan for a small business', category: 'Digital Marketing', budget: 122, days: 13, description: 'Build a practical 30-day content plan for an imaginary small business. Include search intent, topic clusters, draft titles, internal-link ideas, and suggested measurement. Do not promise guaranteed rankings.' },
  { key: 'va-catalog-19', title: 'Organize a sample product catalog in a spreadsheet', category: 'Virtual Assistance', budget: 82, days: 7, description: 'Clean a fictional 100-row product catalog. Standardize names and categories, flag missing fields, remove exact duplicates, and provide a short quality-control summary. Demo sample.' },
  { key: 'va-research-20', title: 'Research five competitor websites and summarize their features', category: 'Virtual Assistance', budget: 74, days: 9, description: 'Review five publicly accessible competitor websites for a fictional business category. Summarize positioning, visible features, pricing presentation, and content patterns in a concise comparison table. Sample task.' },
  { key: 'mobile-ui-21', title: 'Design a mobile app onboarding flow with four screens', category: 'Mobile Applications', budget: 165, days: 15, description: 'Create a four-screen onboarding flow for a fictional habit-tracking app. Include welcome, goal selection, notification preference, and completion screens. Deliver an organized Figma file and mobile layout notes. Demo project.' },
  { key: 'data-clean-22', title: 'Clean and format a sample sales spreadsheet', category: 'Data & Research', budget: 57, days: 6, description: 'Clean a supplied fictional sales spreadsheet. Standardize date formats, normalize category labels, flag incomplete rows, and create a simple summary table. Preserve the original source data in a separate sheet. Demo listing.' },
  { key: 'data-survey-23', title: 'Summarize survey responses for a fictional research exercise', category: 'Data & Research', budget: 105, days: 12, description: 'Analyze a fictional survey dataset and summarize response patterns, limitations, and key findings. Include clear charts and explain the method. Do not invent responses or overstate what the sample supports.' },
  { key: 'audio-podcast-24', title: 'Clean up audio for a 20-minute podcast episode', category: 'Audio & Voice', budget: 64, days: 8, description: 'Edit a supplied podcast recording by reducing distracting background noise, balancing levels, trimming long pauses, and exporting a clean WAV and MP3. Keep the speakers’ words intact. Sample task.' },
  { key: 'business-deck-25', title: 'Review a 10-slide pitch deck for clarity and consistency', category: 'Business Services', budget: 110, days: 10, description: 'Review a fictional startup pitch deck for narrative flow, visual consistency, readability, and clarity of the business model. Return annotated feedback and a prioritized revision checklist. Demo listing.' }
];

function newId() { return crypto.randomUUID(); }
function initialDb() {
  return {
    users: [], jobs: [], proposals: [], messages: [], transactions: [], notifications: [],
    categories: DEFAULT_CATEGORIES.map(name => ({ id: newId(), name, active: true })),
    settings: { commissionPercent: 5, signupDemoCredit: 25, demoPlatformRevenue: 0 }
  };
}
function loadDb() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const fresh = initialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2));
    return fresh;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    const base = initialDb();
    return {
      ...base,
      ...raw,
      settings: { ...base.settings, ...(raw.settings || {}) },
      categories: raw.categories && raw.categories.length ? raw.categories : base.categories
    };
  } catch (err) {
    const backup = DB_PATH + '.corrupt-' + Date.now();
    try { fs.copyFileSync(DB_PATH, backup); } catch (_) {}
    throw new Error('Database file could not be read. Backup attempted at ' + backup + '. ' + err.message);
  }
}
const db = loadDb();
function saveDb() {
  const temp = DB_PATH + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_PATH);
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return salt.toString('hex') + ':' + hash.toString('hex');
}
function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  try {
    const parts = stored.split(':');
    const expected = Buffer.from(parts[1], 'hex');
    const actual = crypto.scryptSync(password, Buffer.from(parts[0], 'hex'), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch (_) { return false; }
}
function addTransaction(userId, kind, amount, description, jobId) {
  db.transactions.unshift({
    id: newId(), userId, kind, amount: Math.round(Number(amount) * 100) / 100,
    description, jobId: jobId || null, createdAt: new Date().toISOString(), currency: 'USD', isDemo: true
  });
  db.transactions = db.transactions.slice(0, 5000);
}
function ensureAdminFromEnv() {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  const adminName = String(process.env.ADMIN_NAME || 'WorkDollar Admin').trim();
  if (!adminEmail || !adminPassword) return;
  const existing = db.users.find(u => u.email === adminEmail);
  if (existing) {
    if (existing.role !== 'admin' || existing.status !== 'active') {
      existing.role = 'admin';
      existing.status = 'active';
      saveDb();
    }
    return;
  }
  const user = {
    id: newId(), name: adminName, email: adminEmail, country: 'Bangladesh', phone: '',
    referralCode: 'WD' + crypto.randomBytes(3).toString('hex').toUpperCase(),
    referredBy: null, passwordHash: hashPassword(adminPassword), role: 'admin', status: 'active',
    skills: [], bio: 'Platform administrator', demoBalance: 0, totalEarned: 0,
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  saveDb();
  console.log('Admin account created: ' + adminEmail);
}
function ensureDemoJobs() {
  const enabled = String(process.env.SEED_DEMO_JOBS || 'true').toLowerCase() !== 'false';
  if (!enabled) return 0;
  let poster = db.users.find(u => u.email === 'demo-client@workdollar.local');
  let changed = false;
  if (!poster) {
    poster = {
      id: newId(), name: 'WorkDollar Demo Studio', email: 'demo-client@workdollar.local',
      country: 'Demo Workspace', phone: '', referralCode: 'WD-DEMO', referredBy: null,
      passwordHash: hashPassword(crypto.randomBytes(48).toString('hex')),
      role: 'demo', status: 'active', skills: [], bio: 'A clearly labeled sample client account. This is not a real customer.',
      demoBalance: 0, totalEarned: 0, isDemo: true, createdAt: new Date().toISOString()
    };
    db.users.push(poster);
    changed = true;
  }
  const existingKeys = new Set(db.jobs.filter(j => j.isDemo && j.demoKey).map(j => j.demoKey));
  const categoryNames = new Set(db.categories.map(c => c.name));
  let added = 0;
  const now = Date.now();
  DEMO_JOBS.forEach((sample, index) => {
    if (existingKeys.has(sample.key) || !categoryNames.has(sample.category)) return;
    const createdAt = new Date(now - ((index % 12) + 1) * 86400000).toISOString();
    const deadline = new Date(now + sample.days * 86400000).toISOString().slice(0, 10);
    db.jobs.push({
      id: newId(), posterId: poster.id, title: sample.title, description: sample.description,
      category: sample.category, budget: sample.budget, deadline, status: 'open',
      assignedTo: null, delivery: null, isDemo: true, demoKey: sample.key,
      createdAt, updatedAt: createdAt
    });
    added += 1;
  });
  if (changed || added) saveDb();
  return added;
}
module.exports = {
  db, saveDb, newId, addTransaction, hashPassword, verifyPassword,
  ensureAdminFromEnv, ensureDemoJobs
};
