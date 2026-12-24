const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');

const DEFAULT_CATEGORIES = [
  'Web Development', 'Graphic Design', 'Video Editing', 'Writing & Translation',
  'Digital Marketing', 'Virtual Assistance', 'Mobile Applications', 'Data & Research',
  'Audio & Voice', 'Business Services'
];
function newId() { return crypto.randomUUID(); }
function initialDb() {
  return { users: [], jobs: [], proposals: [], messages: [], transactions: [], notifications: [],
    categories: DEFAULT_CATEGORIES.map(name => ({ id: newId(), name, active: true })),
    settings: { commissionPercent: 5, signupDemoCredit: 25, demoPlatformRevenue: 0 } };
}
function loadDb() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (!fs.existsSync(DB_PATH)) { const fresh = initialDb(); fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2)); return fresh; }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    const base = initialDb();
    return { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) }, categories: raw.categories?.length ? raw.categories : base.categories };
  } catch (err) {
    const backup = `${DB_PATH}.corrupt-${Date.now()}`;
    try { fs.copyFileSync(DB_PATH, backup); } catch (_) {}
    throw new Error(`Database file could not be read. Backup attempted at ${backup}. ${err.message}`);
  }
}
const db = loadDb();
function saveDb() {
  const temp = `${DB_PATH}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_PATH);
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}
function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  try {
    const [saltHex, hashHex] = stored.split(':');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch (_) { return false; }
}
function addTransaction(userId, kind, amount, description, jobId) {
  db.transactions.unshift({ id: newId(), userId, kind, amount: Math.round(Number(amount) * 100) / 100, description,
    jobId: jobId || null, createdAt: new Date().toISOString(), currency: 'USD', isDemo: true });
  db.transactions = db.transactions.slice(0, 5000);
}
function ensureAdminFromEnv() {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  const adminName = String(process.env.ADMIN_NAME || 'WorkDollar Admin').trim();
  if (!adminEmail || !adminPassword) return;
  const existing = db.users.find(u => u.email === adminEmail);
  if (existing) {
    if (existing.role !== 'admin') { existing.role = 'admin'; saveDb(); }
    return;
  }
  const user = { id: newId(), name: adminName, email: adminEmail, country: 'Bangladesh', phone: '', referralCode: `WD${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    referredBy: null, passwordHash: hashPassword(adminPassword), role: 'admin', status: 'active', skills: [], bio: 'Platform administrator',
    demoBalance: 0, totalEarned: 0, createdAt: new Date().toISOString() };
  db.users.push(user); saveDb();
  console.log(`Admin account created: ${adminEmail}`);
}
module.exports = { db, saveDb, newId, addTransaction, hashPassword, verifyPassword, ensureAdminFromEnv };
