# WorkDollar — Global Freelance Marketplace Starter

এই Repository-টি আপনার দেওয়া স্ক্রিনশটের ধারণা অনুসারে তৈরি একটি চালু করা যায় এমন marketplace prototype। ডিজাইনে সাদা-সবুজ রঙ, Create Account / Login পেজ, লগইনের পর marketplace dashboard এবং job list রাখা হয়েছে। এটি এখন লোকাল কম্পিউটারে চালিয়ে পরীক্ষা করার জন্য।

## Public demo preview notice

This Render deployment is a **temporary public demo preview**, not a production hiring or payment platform. Visitors must be 18 or older to create an account. Use test-only names and email addresses; do not submit real phone numbers, identity documents, financial details, passwords used elsewhere, or confidential client information. The free web service uses an ephemeral filesystem, so accounts, messages, proposals, and other activity can reset when the service sleeps, restarts, or redeploys. It has no durable database or backups. Do not rely on it for real projects, contracts, employment, or payments.

A durable public launch requires a separately approved paid database/hosting budget, migration and tested backups, email verification, security/privacy/legal review, support and dispute processes, and proper adult-operated compliance. The Render demo preview intentionally runs without an Admin account until the owner configures their own ADMIN_EMAIL and strong ADMIN_PASSWORD in the Render service environment; do not commit those values to GitHub. No real-money payments or withdrawals are enabled.

## কী কী কাজ করে

- Account registration এবং login/logout
- নাম, ইমেইল, দেশ, ফোন, ঐচ্ছিক referral code এবং password confirmation
- একই account দিয়ে job post করা এবং অন্যের job-এ proposal পাঠানো
- Job search এবং category filter
- Client proposal দেখে freelancer নির্বাচন করতে পারে
- Project chat / message
- Freelancer delivery note বা work link submit করতে পারে
- Client delivery approve করলে simulated USD credits freelancer-এর demo wallet-এ যায়
- Job cancel করলে reserved demo credits poster-এর wallet-এ ফেরত আসে
- Wallet transaction history এবং demo top-up
- Profile bio, country এবং skills edit
- Admin panel: users suspend/activate, demo credit adjust, category add/remove, job pause/reopen এবং platform demo settings
- Responsive layout: desktop, tablet ও mobile
- 25টি clearly labeled demo sample project (web, design, video, writing, marketing, virtual assistance, mobile, data, audio, business)
- Demo sample projects automatically seed when the server starts; repeatable command: `npm run demo:seed`
- Admin can review demo proposals, select a freelancer, and approve demo deliveries to test the complete workflow
- `npm run check` performs Node.js syntax checks for the server and frontend

## গুরুত্বপূর্ণ সীমা

**এখানে কোনো বাস্তব টাকা নেই।** Deposit, card payment, bank transfer, cryptocurrency payment, real USD custody, cash withdrawal, বা payout gateway যুক্ত করা হয়নি। Wallet-এর সব USD কেবল local demo credits। কোনো user এগুলো বাস্তবে তুলতে পারবে না।

বাস্তব আন্তর্জাতিক অর্থ লেনদেন চালুর আগে সংশ্লিষ্ট দেশের আইন, বাংলাদেশে প্রযোজ্য নিয়ম, অনুমোদিত payment provider, marketplace payout/escrow সুবিধা, পরিচয় যাচাই, fraud prevention, refund/dispute এবং tax/accounting ব্যবস্থা নিয়ে যোগ্য প্রাপ্তবয়স্ক/আইনি ও আর্থিক পেশাজীবীর সহায়তায় আলাদা পরিকল্পনা দরকার। এই starter-কে সরাসরি live-money service হিসেবে deploy করবেন না।

**সোশ্যাল মিডিয়া কাজের নীতি:** কনটেন্ট তৈরি, ভিডিও সম্পাদনা, বৈধ ad campaign management এবং analytics-এর মতো কাজ রাখা যায়। কিন্তু fake followers/subscribers/likes/reviews, spam, account buying/selling, password চাওয়া বা platform metrics কৃত্রিমভাবে বাড়ানোর কাজ এই marketplace-এ অনুমোদিত নয়।

## Windows 10 / VS Code-এ চালানোর নিয়ম

1. ZIP Extract করুন। Extract করা `workdollar-starter` ফোল্ডারটি VS Code-এ খুলুন।
2. VS Code-এর Terminal → New Terminal খুলুন। টার্মিনাল যেন `workdollar-starter` ফোল্ডারের ভিতরে থাকে।
3. নিচের কমান্ডগুলো চালান:

```powershell
npm install
npm run dev
```

4. Browser-এ খুলুন: `http://localhost:3000`
5. Create Account থেকে সাধারণ user account খুলুন। একই account দিয়ে job post এবং অন্য job-এ apply—দুটোই করতে পারবেন।

Node.js 20 বা তার পরের সংস্করণ দরকার। আপনার Node.js সংস্করণ দেখতে:

```powershell
node -v
npm -v
```

## Admin account তৈরি

প্রথমে VS Code terminal-এ `workdollar-starter` folder-এ থাকুন। এরপর নিজের email ও নিজের শক্তিশালী password দিয়ে এই command চালান:

```powershell
npm run admin:create -- admin@example.com "ReplaceWithYourOwn12CharPassword!" "WorkDollar Admin"
```

`admin@example.com` এবং password নিজের মতো বদলে দেবেন। তারপর `npm run dev` চালু করে ওই email/password দিয়ে Login করুন। Header ও workspace menu-তে Admin Panel দেখা যাবে। Password কাউকে দেবেন না।

Admin account তৈরি করার সময় server বন্ধ রাখুন। আগে থেকেই server চালু থাকলে terminal-এ `Ctrl+C` চাপুন, admin command চালান, তারপর আবার `npm run dev` চালু করুন।

## ডেটা কোথায় থাকে

প্রথমবার server চালালে `data/db.json` ফাইল নিজে তৈরি হবে। লোকাল পরীক্ষায় account, jobs, proposals, messages ও demo wallet data এই ফাইলে থাকবে। `data/db.json` Git-এ commit করা হয় না। Project মুছে ফেললে বা data file মুছলে local demo data হারাতে পারেন—তাই backup ছাড়া ফাইলটি মুছবেন না।

এই JSON store একটি single-process prototype storage। Public production marketplace-এর জন্য database migration, automated backups, robust session storage, email verification, CAPTCHA, audit logging, abuse monitoring, security review এবং privacy/legal pages দরকার। Cloud deployment-এ ephemeral filesystem ব্যবহার করলে data হারাতে পারে; production-এর আগে managed database যেমন PostgreSQL ব্যবহার করে backend migrate করতে হবে।

## Configuration

`.env.example` ফাইলটি দেখে `.env` নামে একটি কপি তৈরি করতে পারেন। Production-এ যাওয়ার আগে অবশ্যই নিজের লম্বা random `SESSION_SECRET`, `NODE_ENV=production`, HTTPS এবং নিরাপদ admin credential ব্যবহার করতে হবে। `.env` কখনো GitHub-এ upload করবেন না।

## বর্তমান প্রজেক্টের ফোল্ডার

```text
workdollar-starter/
├─ data/                 # Local demo data তৈরি হবে
├─ public/
│  ├─ app.js             # Frontend screens and interactions
│  ├─ index.html
│  └─ styles.css
├─ scripts/
│  └─ create-admin.js
├─ src/
│  └─ store.js           # Local prototype data store and password hashing
├─ .env.example
├─ .gitignore
├─ package.json
├─ README.md
└─ server.js             # API and web server
```

## Demo sample jobs

প্রথমবার server চালুর সময় ২৫টি sample job স্বয়ংক্রিয়ভাবে যোগ হয়। এগুলো `WorkDollar Demo Studio` নামে স্পষ্টভাবে চিহ্নিত একটি demo client-এর sample listing; প্রকৃত কোনো গ্রাহকের job নয়। নতুন sample job seed করতে চাইলে server বন্ধ করে চালান:

```powershell
npm run demo:seed
```

একই command একাধিকবার চালালেও একই ২৫টি sample listing duplicate হবে না। একজন user এই demo job-এ proposal দিতে পারে। Admin Panel থেকে job-এর `Review` খুলে proposal বেছে নিয়ে demo workflow পরীক্ষা করা যায়। Demo jobs-এর review/award শুধুমাত্র admin account-এর জন্য চালু।

## Code checks

```powershell
npm run check
```

This checks JavaScript syntax for the server, frontend, store, and scripts. A GitHub Actions workflow also runs these checks on pushes and pull requests.

## পরের ধাপে

এই ZIP চালিয়ে signup page, dashboard ও job workflow পরীক্ষা করুন। তারপর আপনার VS Code-এ চলা project-এর screenshot / error / পরিবর্তনের নির্দেশ দিলে সেই অনুযায়ী UI ও features উন্নত করা যাবে। GitHub বা Render-এ live করার আগে database ও production security প্রস্তুত করা আবশ্যক।

### এক ক্লিকে চালানো

Node.js আগে থেকে ইনস্টল থাকলে `START-WORKDOLLAR.bat`-এ double-click করতে পারেন। প্রথমবার এটি dependency install করবে, তারপর local server চালু করবে। Browser-এ `http://localhost:3000` খুলুন।
