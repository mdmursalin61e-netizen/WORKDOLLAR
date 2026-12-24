require('dotenv').config();
const { db, saveDb, newId, hashPassword } = require('../src/store');
const [emailArg, passwordArg, nameArg] = process.argv.slice(2);
const email = String(emailArg || '').trim().toLowerCase();
const password = String(passwordArg || '');
const name = String(nameArg || 'WorkDollar Admin').trim();
if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12) {
  console.error('Usage: npm run admin:create -- admin@example.com "AtLeast12Characters!" "Admin Name"');
  console.error('Use a unique email and a password with at least 12 characters.');
  process.exit(1);
}
const existing = db.users.find(u => u.email === email);
if (existing) {
  existing.role = 'admin';
  existing.status = 'active';
  existing.passwordHash = hashPassword(password);
  saveDb();
  console.log(`Existing account promoted to admin and password updated: ${email}`);
} else {
  db.users.push({ id: newId(), name, email, country: 'Bangladesh', phone: '', referralCode: `WD${require('node:crypto').randomBytes(3).toString('hex').toUpperCase()}`,
    referredBy: null, passwordHash: hashPassword(password), role: 'admin', status: 'active', skills: [], bio: 'Platform administrator',
    demoBalance: 0, totalEarned: 0, createdAt: new Date().toISOString() });
  saveDb();
  console.log(`Admin account created: ${email}`);
}
