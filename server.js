require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const { db, saveDb, newId, addTransaction, hashPassword, verifyPassword, ensureAdminFromEnv, ensureDemoJobs } = require('./src/store');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || 'local-demo-secret-change-this-before-deploying';
if (process.env.NODE_ENV === 'production' && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || SESSION_SECRET === 'local-demo-secret-change-this-before-deploying')) {
  throw new Error('Production requires a private SESSION_SECRET with at least 32 characters. Set it in your hosting environment.');
}
const COOKIE_NAME = 'workdollar_session';

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"],
  fontSrc: ["'self'", 'data:'], styleSrcAttr: ["'unsafe-inline'"], objectSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], upgradeInsecureRequests: null
}} }));
app.use(express.json({ limit: '150kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 35, standardHeaders: true, legacyHeaders: false }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 180, standardHeaders: true, legacyHeaders: false }));

function signSession(userId, expiresAt) {
  const payload = `${userId}.${expiresAt}`;
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${signature}`;
}
function verifySession(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expiresRaw, signature] = parts;
  const expiresAt = Number(expiresRaw);
  if (!userId || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(`${userId}.${expiresAt}`).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return userId;
}
function getCookie(req, name) {
  const header = req.headers.cookie || '';
  const pair = header.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : '';
}
function setSessionCookie(res, userId) {
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const token = signSession(userId, expiresAt);
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000, path: '/' });
}
function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
}
function safeUser(user) {
  if (!user) return null;
  const { passwordHash, ...data } = user;
  return data;
}
function auth(req, res, next) {
  const userId = verifySession(getCookie(req, COOKIE_NAME));
  const user = userId ? db.users.find(u => u.id === userId && u.status === 'active') : null;
  if (!user) return res.status(401).json({ error: 'Please log in to continue.' });
  req.user = user;
  next();
}
function admin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  next();
}
function text(value, max = 3000) { return String(value || '').trim().slice(0, max); }
function email(value) { return text(value, 160).toLowerCase(); }
function money(value) { const n = Number(value); return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN; }
function publicJob(job, viewerId) {
  const poster = db.users.find(u => u.id === job.posterId);
  const proposal = db.proposals.find(p => p.jobId === job.id && p.freelancerId === viewerId);
  const assigned = job.assignedTo ? db.users.find(u => u.id === job.assignedTo) : null;
  return { ...job, poster: poster ? { id: poster.id, name: poster.name, country: poster.country } : null,
    assignedFreelancer: assigned ? { id: assigned.id, name: assigned.name } : null,
    proposalCount: db.proposals.filter(p => p.jobId === job.id).length,
    myProposalStatus: proposal ? proposal.status : null,
    canApply: Boolean(viewerId && db.users.find(u => u.id === viewerId)?.role === 'user' && job.posterId !== viewerId && job.status === 'open' && !proposal) };
}
function canAccessJob(user, job) {
  return job && (job.posterId === user.id || job.assignedTo === user.id || (job.isDemo && user.role === 'admin') || db.proposals.some(p => p.jobId === job.id && p.freelancerId === user.id));
}
function addNotice(userId, title, body, link = '') {
  db.notifications.unshift({ id: newId(), userId, title, body, link, read: false, createdAt: new Date().toISOString() });
  db.notifications = db.notifications.slice(0, 500);
}
function fail(res, status, message) { return res.status(status).json({ error: message }); }

ensureAdminFromEnv();
const seededDemoJobs = ensureDemoJobs();
if (seededDemoJobs) console.log('Added ' + seededDemoJobs + ' WorkDollar demo sample jobs.');

// Auth
app.post('/api/auth/register', (req, res) => {
  const name = text(req.body.name, 80);
  const userEmail = email(req.body.email);
  const country = text(req.body.country, 80);
  const phone = text(req.body.phone, 30);
  const referralCode = text(req.body.referralCode, 24).toUpperCase();
  const password = String(req.body.password || '');
  if (name.length < 2) return fail(res, 400, 'Please enter your full name.');
  if (!/^\S+@\S+\.\S+$/.test(userEmail)) return fail(res, 400, 'Enter a valid email address.');
  if (!country) return fail(res, 400, 'Please select your country.');
  if (phone && phone.length < 5) return fail(res, 400, 'Enter a valid phone number or leave it blank.');
  if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters.');
  if (req.body.confirmAdult !== true) return fail(res, 403, 'This demo preview is only for people aged 18 or older.');
  if (req.body.acceptTerms !== true) return fail(res, 400, 'Please accept the Terms and Privacy Policy.');
  if (db.users.some(u => u.email === userEmail)) return fail(res, 409, 'An account with this email already exists.');
  const referrer = referralCode ? db.users.find(u => u.referralCode === referralCode) : null;
  const user = { id: newId(), name, email: userEmail, country, phone, referralCode: `WD${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    referredBy: referrer ? referrer.id : null, passwordHash: hashPassword(password), role: 'user', status: 'active',
    skills: [], bio: '', demoBalance: Number(db.settings.signupDemoCredit || 25), totalEarned: 0, createdAt: new Date().toISOString() };
  db.users.push(user);
  if (referrer) addNotice(referrer.id, 'New referral', `${name} joined using your referral code.`);
  addTransaction(user.id, 'welcome_credit', user.demoBalance, 'Welcome demo credits', null);
  saveDb();
  setSessionCookie(res, user.id);
  res.status(201).json({ user: safeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const userEmail = email(req.body.email);
  const password = String(req.body.password || '');
  const user = db.users.find(u => u.email === userEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) return fail(res, 401, 'Email or password is incorrect.');
  if (user.status !== 'active') return fail(res, 403, 'This account is currently unavailable. Contact support.');
  setSessionCookie(res, user.id);
  res.json({ user: safeUser(user) });
});
app.post('/api/auth/logout', (req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
app.get('/api/me', auth, (req, res) => {
  const user = req.user;
  const myJobs = db.jobs.filter(j => j.posterId === user.id);
  const myProposals = db.proposals.filter(p => p.freelancerId === user.id);
  const activeWork = db.jobs.filter(j => j.assignedTo === user.id && ['in_progress', 'review'].includes(j.status));
  res.json({ user: safeUser(user), stats: { posted: myJobs.length, applications: myProposals.length, activeWork: activeWork.length,
    completed: db.jobs.filter(j => j.status === 'completed' && (j.posterId === user.id || j.assignedTo === user.id)).length },
    transactions: db.transactions.filter(t => t.userId === user.id).slice(0, 8), notifications: db.notifications.filter(n => n.userId === user.id && !n.read).length,
    settings: { commissionPercent: db.settings.commissionPercent, currency: 'USD', demoOnly: true } });
});

// Public metadata and jobs
app.get('/api/categories', (req, res) => res.json({ categories: db.categories.filter(c => c.active).sort((a,b) => a.name.localeCompare(b.name)) }));
app.get('/api/jobs', (req, res) => {
  const search = text(req.query.search, 100).toLowerCase();
  const category = text(req.query.category, 80);
  const status = text(req.query.status, 40) || 'open';
  const jobs = db.jobs.filter(j => j.status === status && (!category || j.category === category) &&
    (!search || `${j.title} ${j.description} ${j.category}`.toLowerCase().includes(search)))
    .sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(j => publicJob(j, null));
  res.json({ jobs });
});
app.get('/api/freelancers', (req, res) => {
  const search = text(req.query.search, 100).toLowerCase();
  const users = db.users.filter(u => u.status === 'active' && u.role === 'user' &&
    (!search || `${u.name} ${u.country} ${(u.skills || []).join(' ')}`.toLowerCase().includes(search)))
    .slice(0, 100).map(u => ({ id: u.id, name: u.name, country: u.country, skills: u.skills || [], bio: u.bio || '', totalEarned: u.totalEarned || 0 }));
  res.json({ freelancers: users });
});

// Authenticated jobs and proposals
app.post('/api/jobs', auth, (req, res) => {
  const title = text(req.body.title, 120);
  const description = text(req.body.description, 5000);
  const category = text(req.body.category, 80);
  const budget = money(req.body.budget);
  const deadline = text(req.body.deadline, 30);
  if (title.length < 5 || description.length < 25) return fail(res, 400, 'Add a clear title and a description of at least 25 characters.');
  if (!db.categories.some(c => c.name === category && c.active)) return fail(res, 400, 'Please choose a valid category.');
  if (!Number.isFinite(budget) || budget < 1 || budget > 10000) return fail(res, 400, 'Demo budget must be between $1 and $10,000.');
  if (req.user.demoBalance < budget) return fail(res, 400, 'Your demo wallet does not have enough credits. Add demo credits first.');
  const job = { id: newId(), posterId: req.user.id, title, description, category, budget, deadline: deadline || null,
    status: 'open', assignedTo: null, delivery: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  req.user.demoBalance = money(req.user.demoBalance - budget);
  db.jobs.unshift(job);
  addTransaction(req.user.id, 'job_escrow', -budget, `Demo funds reserved for: ${title}`, job.id);
  saveDb();
  res.status(201).json({ job: publicJob(job, req.user.id), user: safeUser(req.user) });
});
app.get('/api/my/jobs', auth, (req, res) => {
  const posted = db.jobs.filter(j => j.posterId === req.user.id).map(j => ({ ...publicJob(j, req.user.id), proposals: db.proposals.filter(p => p.jobId === j.id).map(p => ({ ...p, freelancer: safeUser(db.users.find(u => u.id === p.freelancerId)) })) }));
  const applications = db.proposals.filter(p => p.freelancerId === req.user.id).map(p => ({ ...p, job: publicJob(db.jobs.find(j => j.id === p.jobId), req.user.id) })).filter(p => p.job);
  res.json({ posted, applications });
});
app.get('/api/jobs/:id', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job) return fail(res, 404, 'Job not found.');
  const canManage = job.posterId === req.user.id || (job.isDemo && req.user.role === 'admin');
  const visibleProposals = db.proposals.filter(p => p.jobId === job.id && (canManage || p.freelancerId === req.user.id));
  const resultJob = publicJob(job, req.user.id);
  if (req.user.role === 'admin') resultJob.canApply = false;
  res.json({ job: resultJob, proposals: visibleProposals.map(p => ({ ...p, freelancer: safeUser(db.users.find(u => u.id === p.freelancerId)) })) });
});
app.post('/api/jobs/:id/apply', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  const coverLetter = text(req.body.coverLetter, 2500);
  if (!job || job.status !== 'open') return fail(res, 404, 'This job is not available.');
  if (job.posterId === req.user.id) return fail(res, 400, 'You cannot apply to your own job.');
  if (coverLetter.length < 20) return fail(res, 400, 'Write a proposal of at least 20 characters.');
  if (db.proposals.some(p => p.jobId === job.id && p.freelancerId === req.user.id)) return fail(res, 409, 'You have already applied to this job.');
  const proposal = { id: newId(), jobId: job.id, freelancerId: req.user.id, coverLetter, status: 'pending', createdAt: new Date().toISOString() };
  db.proposals.push(proposal);
  addNotice(job.posterId, 'New job proposal', `${req.user.name} applied for “${job.title}”.`, job.id);
  saveDb();
  res.status(201).json({ proposal });
});
app.post('/api/jobs/:id/award/:proposalId', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  const proposal = db.proposals.find(p => p.id === req.params.proposalId && p.jobId === req.params.id);
  if (!job || (job.posterId !== req.user.id && !(job.isDemo && req.user.role === 'admin'))) return fail(res, 403, 'Only the job owner can choose a freelancer. Admins can manage clearly labeled demo sample jobs.');
  if (job.status !== 'open' || !proposal || proposal.status !== 'pending') return fail(res, 400, 'This proposal can no longer be selected.');
  proposal.status = 'accepted';
  job.status = 'in_progress'; job.assignedTo = proposal.freelancerId; job.updatedAt = new Date().toISOString();
  db.proposals.filter(p => p.jobId === job.id && p.id !== proposal.id && p.status === 'pending').forEach(p => { p.status = 'not_selected'; addNotice(p.freelancerId, 'Application update', `The client selected another freelancer for “${job.title}”.`); });
  addNotice(proposal.freelancerId, 'You were selected!', `You were selected for “${job.title}”. You can now message the client and submit your work.`, job.id);
  saveDb();
  res.json({ job: publicJob(job, req.user.id) });
});
app.post('/api/jobs/:id/submit', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  const delivery = text(req.body.delivery, 4000);
  if (!job || job.assignedTo !== req.user.id) return fail(res, 403, 'Only the assigned freelancer can submit this work.');
  if (job.status !== 'in_progress') return fail(res, 400, 'This job is not accepting a submission right now.');
  if (delivery.length < 10) return fail(res, 400, 'Add a delivery note or a link to your work.');
  job.delivery = { message: delivery, submittedAt: new Date().toISOString() };
  job.status = 'review'; job.updatedAt = new Date().toISOString();
  addNotice(job.posterId, 'Work submitted', `${req.user.name} submitted work for “${job.title}”.`, job.id);
  saveDb();
  res.json({ job: publicJob(job, req.user.id) });
});
app.post('/api/jobs/:id/approve', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job || (job.posterId !== req.user.id && !(job.isDemo && req.user.role === 'admin'))) return fail(res, 403, 'Only the job owner can approve the delivery. Admins can approve clearly labeled demo sample jobs.');
  if (job.status !== 'review' || !job.assignedTo) return fail(res, 400, 'There is no delivery awaiting approval.');
  const worker = db.users.find(u => u.id === job.assignedTo);
  if (!worker) return fail(res, 404, 'Freelancer account not found.');
  const commission = Math.min(25, Math.max(0, Number(db.settings.commissionPercent || 0)));
  const fee = money(job.budget * commission / 100);
  const payout = money(job.budget - fee);
  worker.demoBalance = money(worker.demoBalance + payout);
  worker.totalEarned = money((worker.totalEarned || 0) + payout);
  job.status = 'completed'; job.updatedAt = new Date().toISOString(); job.completedAt = new Date().toISOString();
  addTransaction(worker.id, 'job_earning', payout, `Demo earnings: ${job.title}`, job.id);
  if (fee > 0) db.settings.demoPlatformRevenue = money((db.settings.demoPlatformRevenue || 0) + fee);
  addNotice(worker.id, 'Payment released', `$${payout.toFixed(2)} demo earnings were added for “${job.title}”.`, job.id);
  saveDb();
  res.json({ job: publicJob(job, req.user.id), payout, fee, user: safeUser(req.user) });
});
app.post('/api/jobs/:id/revision', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job || job.posterId !== req.user.id || job.status !== 'review') return fail(res, 403, 'You cannot request a revision for this job.');
  job.status = 'in_progress'; job.updatedAt = new Date().toISOString();
  const note = text(req.body.note, 500) || 'Please review the requirements and make a revision.';
  addNotice(job.assignedTo, 'Revision requested', `${note} Job: ${job.title}` , job.id);
  saveDb();
  res.json({ job: publicJob(job, req.user.id) });
});
app.post('/api/jobs/:id/cancel', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job || job.posterId !== req.user.id || job.status !== 'open') return fail(res, 403, 'Only your open, unassigned job can be cancelled.');
  req.user.demoBalance = money(req.user.demoBalance + job.budget);
  job.status = 'cancelled'; job.updatedAt = new Date().toISOString();
  addTransaction(req.user.id, 'job_refund', job.budget, `Demo refund: ${job.title}`, job.id);
  saveDb();
  res.json({ ok: true, user: safeUser(req.user) });
});

// Demo wallet — deliberately no real deposit or withdrawal rails.
app.post('/api/wallet/demo-topup', auth, (req, res) => {
  const amount = money(req.body.amount);
  if (!Number.isFinite(amount) || amount < 5 || amount > 100) return fail(res, 400, 'Demo top-up must be between $5 and $100.');
  req.user.demoBalance = money(req.user.demoBalance + amount);
  addTransaction(req.user.id, 'demo_topup', amount, 'Demo wallet top-up (not real money)', null);
  saveDb();
  res.json({ user: safeUser(req.user), message: 'Demo credits added. No real payment was made.' });
});
app.get('/api/wallet', auth, (req, res) => res.json({ balance: req.user.demoBalance, transactions: db.transactions.filter(t => t.userId === req.user.id).slice(0, 100), demoOnly: true }));

// Private job chat
app.get('/api/jobs/:id/messages', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!canAccessJob(req.user, job)) return fail(res, 403, 'You do not have access to this conversation.');
  const messages = db.messages.filter(m => m.jobId === job.id).map(m => ({ ...m, sender: safeUser(db.users.find(u => u.id === m.senderId)) }));
  res.json({ messages });
});
app.post('/api/jobs/:id/messages', auth, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!canAccessJob(req.user, job)) return fail(res, 403, 'You do not have access to this conversation.');
  const content = text(req.body.content, 2000);
  if (!content) return fail(res, 400, 'Message cannot be empty.');
  const message = { id: newId(), jobId: job.id, senderId: req.user.id, content, createdAt: new Date().toISOString() };
  db.messages.push(message);
  const recipientId = req.user.id === job.posterId ? job.assignedTo || db.proposals.find(p => p.jobId === job.id && p.freelancerId !== req.user.id)?.freelancerId : job.posterId;
  if (recipientId) addNotice(recipientId, 'New message', `${req.user.name} sent a message about “${job.title}”.`, job.id);
  saveDb();
  res.status(201).json({ message: { ...message, sender: safeUser(req.user) } });
});

// Notifications and profile
app.get('/api/notifications', auth, (req, res) => res.json({ notifications: db.notifications.filter(n => n.userId === req.user.id).slice(0, 50) }));
app.post('/api/notifications/read', auth, (req, res) => { db.notifications.filter(n => n.userId === req.user.id).forEach(n => n.read = true); saveDb(); res.json({ ok: true }); });
app.patch('/api/profile', auth, (req, res) => {
  req.user.bio = text(req.body.bio, 500);
  req.user.skills = [...new Set((Array.isArray(req.body.skills) ? req.body.skills : []).map(v => text(v, 35)).filter(Boolean))].slice(0, 12);
  req.user.country = text(req.body.country, 80) || req.user.country;
  saveDb();
  res.json({ user: safeUser(req.user) });
});

// Admin tools
app.get('/api/admin/overview', auth, admin, (req, res) => {
  res.json({ counts: { users: db.users.filter(u => u.role !== 'demo').length, jobs: db.jobs.length, demoJobs: db.jobs.filter(j => j.isDemo).length, openJobs: db.jobs.filter(j => j.status === 'open').length,
    activeJobs: db.jobs.filter(j => ['in_progress','review'].includes(j.status)).length, completed: db.jobs.filter(j => j.status === 'completed').length },
    users: db.users.filter(u => u.role !== 'demo').map(safeUser).sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)).slice(0, 100),
    jobs: db.jobs.slice(0, 100).map(j => publicJob(j, req.user.id)), categories: db.categories,
    settings: { commissionPercent: db.settings.commissionPercent, signupDemoCredit: db.settings.signupDemoCredit, demoPlatformRevenue: db.settings.demoPlatformRevenue || 0 } });
});
app.post('/api/admin/categories', auth, admin, (req, res) => {
  const name = text(req.body.name, 80);
  if (name.length < 2) return fail(res, 400, 'Category name is too short.');
  if (db.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) return fail(res, 409, 'This category already exists.');
  const category = { id: newId(), name, active: true };
  db.categories.push(category); saveDb(); res.status(201).json({ category });
});
app.delete('/api/admin/categories/:id', auth, admin, (req, res) => {
  const category = db.categories.find(c => c.id === req.params.id);
  if (!category) return fail(res, 404, 'Category not found.');
  if (db.jobs.some(j => j.category === category.name && !['completed','cancelled'].includes(j.status))) return fail(res, 400, 'This category is used by an active job.');
  category.active = false; saveDb(); res.json({ ok: true });
});
app.patch('/api/admin/settings', auth, admin, (req, res) => {
  if (req.body.commissionPercent !== undefined) {
    const pct = Number(req.body.commissionPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 25) return fail(res, 400, 'Commission must be between 0 and 25 percent.');
    db.settings.commissionPercent = pct;
  }
  if (req.body.signupDemoCredit !== undefined) {
    const credit = money(req.body.signupDemoCredit);
    if (!Number.isFinite(credit) || credit < 0 || credit > 500) return fail(res, 400, 'Signup demo credits must be between $0 and $500.');
    db.settings.signupDemoCredit = credit;
  }
  saveDb(); res.json({ settings: db.settings });
});
app.patch('/api/admin/users/:id/status', auth, admin, (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return fail(res, 404, 'User not found.');
  if (target.id === req.user.id) return fail(res, 400, 'You cannot change your own account status.');
  if (!['active','suspended'].includes(req.body.status)) return fail(res, 400, 'Invalid account status.');
  target.status = req.body.status; saveDb(); res.json({ user: safeUser(target) });
});
app.post('/api/admin/users/:id/demo-credit', auth, admin, (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  const amount = money(req.body.amount);
  if (!target || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 10000) return fail(res, 400, 'Enter a valid demo credit adjustment.');
  if (target.demoBalance + amount < 0) return fail(res, 400, 'Demo balance cannot become negative.');
  target.demoBalance = money(target.demoBalance + amount);
  addTransaction(target.id, 'admin_adjustment', amount, `Admin demo balance adjustment by ${req.user.name}`, null);
  saveDb(); res.json({ user: safeUser(target) });
});
app.patch('/api/admin/jobs/:id/status', auth, admin, (req, res) => {
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job) return fail(res, 404, 'Job not found.');
  const allowed = ['open','paused','cancelled'];
  if (!allowed.includes(req.body.status)) return fail(res, 400, 'Invalid job status.');
  if (['completed','in_progress','review'].includes(job.status)) return fail(res, 400, 'Active delivery jobs cannot be changed here.');
  job.status = req.body.status; job.updatedAt = new Date().toISOString(); saveDb(); res.json({ job: publicJob(job, req.user.id) });
});

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'WorkDollar', mode: 'public-demo-preview', realPayments: false, timestamp: new Date().toISOString() }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Something went wrong. Please try again.' }); });

app.listen(PORT, () => console.log(`WorkDollar is running at http://localhost:${PORT}`));
