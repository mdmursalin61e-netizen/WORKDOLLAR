/* WorkDollar starter — vanilla JS front end. All wallet amounts are simulation credits only. */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = {
  user: null, stats: {}, categories: [], page: 'home', jobs: [], myData: null,
  wallet: null, admin: null, search: '', category: '', myTab: 'posted',
  jobDetail: null, chatJobId: null, notifications: []
};

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}
function money(value) { return `$${Number(value || 0).toFixed(2)}`; }
function dateLabel(value) {
  if (!value) return '—';
  try { return new Intl.DateTimeFormat('en', { month:'short', day:'numeric', year:'numeric' }).format(new Date(value)); }
  catch (_) { return '—'; }
}
function initials(name = 'User') { return name.trim().split(/\s+/).slice(0,2).map(s => s[0] || '').join('').toUpperCase(); }
function statusClass(status) {
  if (['completed','accepted','active','open'].includes(status)) return 'success';
  if (['review','pending','paused'].includes(status)) return 'warning';
  if (['in_progress'].includes(status)) return 'info';
  return '';
}
function statusText(status) {
  return ({ open:'Open', in_progress:'In progress', review:'In review', completed:'Completed', cancelled:'Cancelled', paused:'Paused', pending:'Pending', accepted:'Selected', not_selected:'Not selected', active:'Active', suspended:'Suspended' })[status] || status;
}
async function api(url, options = {}) {
  const opts = { ...options, headers: { ...(options.body ? { 'Content-Type':'application/json' } : {}), ...(options.headers || {}) } };
  if (opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
  const response = await fetch(url, opts);
  const type = response.headers.get('content-type') || '';
  const payload = type.includes('application/json') ? await response.json() : {};
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}
function toast(message, type = 'success') {
  const root = $('#toast-root');
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.textContent = message;
  root.append(item);
  setTimeout(() => item.remove(), 3600);
}
function setMobileMenu(open) {
  document.body.classList.toggle('mobile-menu-open', Boolean(open));
  const button = $('.mobile-menu');
  if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
  const layer = $('.mobile-nav-layer');
  if (layer) layer.setAttribute('aria-hidden', open ? 'false' : 'true');
}
function setPage(page) {
  setMobileMenu(false);
  state.page = page;
  state.jobDetail = null;
  if (page === 'admin' && state.user?.role === 'admin' && location.pathname !== '/admin') history.pushState({ workdollarPage: 'admin' }, '', '/admin');
  else if (page !== 'admin' && location.pathname === '/admin') history.pushState({ workdollarPage: page }, '', '/');
  render();
  if (page === 'jobs') loadJobs();
  if (page === 'my-jobs' || page === 'finished') loadMyJobs();
  if (page === 'wallet' || page === 'wallet-report') loadWallet();
  if (page === 'freelancers') loadFreelancers();
  if (page === 'notifications') loadNotifications();
  if (page === 'admin') loadAdmin();
}
async function refreshMe() {
  const data = await api('/api/me');
  state.user = data.user; state.stats = data.stats;
  return data;
}
async function loadCategories() {
  const data = await api('/api/categories');
  state.categories = data.categories || [];
}
function header() {
  const root = $('#site-header');
  if (!state.user) {
    root.innerHTML = `<div class="nav-wrap">
      <a class="brand" href="#" data-page="home"><span class="brand-mark">W</span><span>WorkDollar<small>GLOBAL MARKETPLACE</small></span></a>
      <nav class="nav-links"><button class="nav-link" data-page="home">Home</button><a class="nav-link" href="#how-it-works">How it works</a><a class="nav-link" href="#categories">Categories</a></nav>
      <div class="nav-actions"><button class="btn btn-outline" data-page="login">Log in</button><button class="btn btn-primary" data-page="register">Create account</button></div>
    </div>`;
    return;
  }
  const links = [
    ['home','⌂','Home'], ['jobs','⌕','Find Jobs'], ['my-jobs','▤','My Jobs'],
    ['finished','✓','Finished Jobs'], ['freelancers','♙','Freelancers'], ['wallet-report','＄','Wallet Report']
  ];
  const drawerItem = (page, icon, label, extra = '') =>
    `<button class="mobile-nav-item ${state.page === page || (page === 'wallet-report' && state.page === 'wallet') ? 'active' : ''}" data-page="${page}"><span class="mobile-nav-icon">${icon}</span><span>${label}</span>${extra}</button>`;
  root.innerHTML = `<div class="nav-wrap">
    <a class="brand" href="#" data-page="home"><span class="brand-mark">W</span><span>WorkDollar<small>GLOBAL MARKETPLACE</small></span></a>
    <button class="mobile-find-job" data-page="jobs">⌕ Find Jobs</button>
    <nav class="nav-links">${links.map(([page, icon, label]) => `<button class="nav-link ${state.page === page ? 'active' : ''}" data-page="${page}">${icon} ${label}</button>`).join('')}${state.user.role === 'admin' ? `<button class="nav-link ${state.page === 'admin' ? 'active' : ''}" data-page="admin">⚙ Admin</button>` : ''}</nav>
    <div class="nav-actions">
      <button class="btn btn-primary desktop-post-job" data-action="post-job">＋ Post a Job</button>
      <button class="icon-btn desktop-notifications" aria-label="Notifications" data-action="notifications">♧${state.stats.notifications ? '<i class="dot"></i>' : ''}</button>
      <div class="user-chip"><span class="avatar">${escapeHtml(initials(state.user.name))}</span><span>${escapeHtml(state.user.name)}</span></div>
      <button class="icon-btn desktop-logout" title="Log out" data-action="logout">↪</button>
      <button class="mobile-menu" type="button" data-action="toggle-mobile-menu" aria-label="Open navigation menu" aria-expanded="false"><span></span><span></span><span></span></button>
    </div>
  </div>
  <div class="mobile-nav-layer" aria-hidden="true">
    <div class="mobile-nav-backdrop" data-action="close-mobile-menu"></div>
    <aside class="mobile-nav-drawer" id="mobile-nav-drawer" aria-label="Main navigation">
      <div class="mobile-nav-head">
        <div class="mobile-nav-profile"><span class="mobile-profile-avatar">${escapeHtml(initials(state.user.name))}</span><div><strong>${escapeHtml(state.user.name)}</strong><small>WorkDollar Member</small></div></div>
        <button class="mobile-nav-close" type="button" data-action="close-mobile-menu" aria-label="Close menu">×</button>
      </div>
      <div class="mobile-nav-content">
        <div class="mobile-nav-section">
          ${drawerItem('home','⌂','Home')}
          ${drawerItem('jobs','⌕','Find Jobs')}
          ${drawerItem('my-jobs','▤','My Jobs')}
          ${drawerItem('finished','✓','Finished Jobs')}
          ${drawerItem('freelancers','♙','Freelancers')}
          ${drawerItem('refer','🎁','Refer & Earn')}
        </div>
        <div class="mobile-nav-divider"></div>
        <div class="mobile-nav-section">
          ${drawerItem('notifications','♧','Notifications', state.stats.notifications ? `<b class="mobile-nav-badge">${Number(state.stats.notifications)}</b>` : '')}
          ${drawerItem('wallet-report','＄','Wallet Report')}
          ${drawerItem('deposit','＋','Deposit', '<small class="mobile-nav-note">Demo only</small>')}
          ${drawerItem('withdraw','↗','Withdraw', '<small class="mobile-nav-note">Unavailable</small>')}
        </div>
        <div class="mobile-nav-divider"></div>
        <div class="mobile-nav-section">
          ${drawerItem('settings','⚙','Settings')}
          ${state.user.role === 'admin' ? drawerItem('admin','▦','Admin Panel') : ''}
          <button class="mobile-nav-item logout-item" data-action="logout"><span class="mobile-nav-icon">⇥</span><span>Logout</span></button>
        </div>
        <div class="mobile-nav-footer">WorkDollar · Public demo preview<br><small>Demo credits have no cash value.</small></div>
      </div>
    </aside>
  </div>`;
}
function footer() {
  $('#site-footer').innerHTML = `WorkDollar · Global freelance marketplace starter · <strong>Demo wallet only</strong> · © ${new Date().getFullYear()}`;
}
function render() {
  header(); footer();
  const app = $('#app');
  if (!state.user) {
    if (state.page === 'register') app.innerHTML = registerPage();
    else if (state.page === 'login') app.innerHTML = loginPage();
    else app.innerHTML = landingPage();
    return;
  }
  const pageHtml = ({ home: dashboardPage, jobs: jobsPage, 'my-jobs': myJobsPage, finished: finishedPage,
    freelancers: freelancersPage, wallet: walletPage, 'wallet-report': walletPage, notifications: notificationsPage,
    refer: referPage, deposit: () => paymentUnavailablePage('Deposit'), withdraw: () => paymentUnavailablePage('Withdraw'),
    settings: profilePage, profile: profilePage, admin: adminPage })[state.page] || dashboardPage;
  app.innerHTML = `<div class="dashboard-top">
      <div class="balance-pill">◷ Pending: ${money(state.stats.pending || 0)}</div>
      <div class="balance-pill earned">＄ Earned: ${money(state.user.totalEarned || 0)}</div>
      <div class="balance-pill deposit">▣ Demo balance: ${money(state.user.demoBalance)}</div>
    </div>${pageHtml()}`;
}
function dashboardPage() {
  const content = `<section class="dashboard-welcome">
      <div><div class="hero-kicker"><span></span> YOUR WORKSPACE</div><h1>Welcome back, ${escapeHtml(state.user.name.split(' ')[0] || 'Member')}.</h1><p>Your projects, connections and updates — all in one place.</p><div class="welcome-actions"><button class="btn btn-light" data-page="jobs">Explore sample jobs <span>→</span></button><button class="welcome-link" data-action="post-job">＋ Post a project</button></div></div>
      <div class="welcome-art"><div class="welcome-art-circle"></div><div class="welcome-art-card"><span>WORKDOLLAR</span><strong>Make progress<br>one project at a time.</strong><small>PUBLIC DEMO WORKSPACE</small></div></div>
    </section>
    <div class="dashboard-section-heading"><div><div class="eyebrow">Quick access</div><h2 class="section-title">Your workspace tools</h2></div><span class="demo-pill">DEMO MODE</span></div>
    <div class="grid grid-3 workspace-shortcuts">
      <button class="card feature-card shortcut-card" data-page="jobs"><span class="feature-icon">⌕</span><strong>Find Jobs</strong><small>Browse sample projects and opportunities</small><span class="shortcut-arrow">↗</span></button>
      <button class="card feature-card shortcut-card" data-page="my-jobs"><span class="feature-icon">▤</span><strong>My Jobs</strong><small>Manage jobs and proposals</small><span class="shortcut-arrow">↗</span></button>
      <button class="card feature-card shortcut-card" data-page="freelancers"><span class="feature-icon">♙</span><strong>Freelancers</strong><small>Explore member profiles</small><span class="shortcut-arrow">↗</span></button>
      <button class="card feature-card shortcut-card" data-page="wallet-report"><span class="feature-icon">＄</span><strong>Wallet Report</strong><small>View simulated credit activity</small><span class="shortcut-arrow">↗</span></button>
      <button class="card feature-card shortcut-card" data-page="notifications"><span class="feature-icon">♧</span><strong>Notifications</strong><small>${Number(state.stats.notifications || 0)} unread updates</small><span class="shortcut-arrow">↗</span></button>
      <button class="card feature-card shortcut-card" data-page="settings"><span class="feature-icon">⚙</span><strong>Settings</strong><small>Update profile and skills</small><span class="shortcut-arrow">↗</span></button>
    </div>
    <div class="dashboard-demo-reminder"><span>ⓘ</span><div><strong>You’re using the WorkDollar demo.</strong><p>Test credits have no cash value. Sample listings are view-only; create your own test listing to explore the project workflow.</p></div></div>`;
  return dashboardShell('', content);
}
function landingPage() {
  const categories = [
    ['⌘','Web Development','Websites, apps & automation'],
    ['✦','Graphic Design','Branding & visual content'],
    ['▶','Video Editing','Short-form & long-form video'],
    ['✎','Writing & Translation','Clear words, every language'],
    ['◎','Digital Marketing','Strategy, SEO & campaigns'],
    ['▣','Virtual Assistance','Research & admin support'],
    ['▤','Mobile Applications','Mobile product experiences'],
    ['⌕','Data & Research','Insights, cleanup & reports'],
    ['♫','Audio & Voice','Audio editing & voice projects'],
    ['◈','Business Services','Planning & business support']
  ];
  return `<div class="public-home">
    <section class="hero hero-premium">
      <div class="hero-copy-block">
        <div class="hero-kicker"><span></span> One profile. Two ways to grow.</div>
        <h1>Good work starts<br><span>with a connection.</span></h1>
        <p class="hero-copy">Discover meaningful projects, share your skills, and keep every project conversation in one organized workspace.</p>
        <div class="hero-buttons">
          <button class="btn btn-primary btn-large" data-page="register">Explore WorkDollar <span>→</span></button>
          <button class="btn btn-quiet btn-large" data-page="login">Sign in</button>
        </div>
        <div class="hero-proof">
          <div><strong>25</strong><small>sample projects</small></div>
          <i></i>
          <div><strong>10</strong><small>work categories</small></div>
          <i></i>
          <div><strong>2 roles</strong><small>one account</small></div>
        </div>
      </div>
      <div class="hero-visual hero-preview">
        <div class="preview-orbit orbit-one"></div><div class="preview-orbit orbit-two"></div>
        <div class="preview-card">
          <div class="preview-card-head"><span class="preview-brand"><span class="brand-mark">W</span><span>WorkDollar<small>WORKSPACE PREVIEW</small></span></span><span class="preview-status">DEMO</span></div>
          <div class="preview-welcome"><small>YOUR NEXT STEP</small><strong>Find work that<br>fits your skills.</strong><span>Explore sample projects and learn the workflow.</span></div>
          <div class="preview-mini-grid">
            <div><span class="preview-mini-icon">⌕</span><strong>Find a project</strong><small>Browse opportunities</small></div>
            <div><span class="preview-mini-icon coral-icon">＋</span><strong>Post a job</strong><small>Describe your project</small></div>
          </div>
          <div class="preview-footer"><span><b></b> Sample environment</span><small>No real payments</small></div>
        </div>
        <div class="floating-note floating-note-top"><span>✦</span><div><strong>One simple workspace</strong><small>Projects · Messages · Delivery</small></div></div>
        <div class="floating-note floating-note-bottom"><span>✓</span><div><strong>Clear project flow</strong><small>Post → Apply → Deliver</small></div></div>
      </div>
    </section>

    <section class="category-section">
      <div class="section-heading-row"><div><div class="eyebrow">Explore possibilities</div><h2 class="section-title">A place for every kind of skill.</h2><p class="section-subtitle">Start with a category and discover the kind of work people can do together.</p></div><button class="text-arrow" data-page="register">Join the preview <span>→</span></button></div>
      <div class="category-grid">${categories.map(([icon,name,desc],i)=>`<button class="category-tile category-tone-${i%4}" data-page="register"><span class="category-icon">${icon}</span><span class="category-name">${name}</span><small>${desc}</small><span class="category-arrow">↗</span></button>`).join('')}</div>
    </section>

    <section class="workflow-section">
      <div class="workflow-intro"><div class="eyebrow">How it works</div><h2 class="section-title">From first idea<br>to finished work.</h2><p class="section-subtitle">A straightforward project flow helps clients and freelancers stay on the same page.</p></div>
      <div class="workflow-steps">
        <article class="workflow-step"><span class="step-number">01</span><div class="step-symbol">＋</div><h3>Create a project</h3><p>Describe the task, category, budget and expected delivery.</p></article>
        <article class="workflow-step"><span class="step-number">02</span><div class="step-symbol">↗</div><h3>Connect & collaborate</h3><p>Review proposals, choose a suitable match and discuss the work.</p></article>
        <article class="workflow-step"><span class="step-number">03</span><div class="step-symbol">✓</div><h3>Submit & review</h3><p>Share the finished work and review the delivery together.</p></article>
      </div>
    </section>
    <section class="public-cta"><div><div class="eyebrow">Ready to explore?</div><h2>Bring your next idea to life.</h2><p>Create a test account and explore the WorkDollar demo workspace.</p></div><button class="btn btn-light btn-large" data-page="register">Create an account <span>→</span></button></section>
    <div class="public-demo-note"><span>ⓘ</span><p><strong>Demo preview:</strong> The 25 listings are sample projects. Wallet credits are simulated only; this preview does not accept real deposits, withdrawals, or payments. Use test-only account details.</p></div>
  </div>`;
}
function registerPage() {
  return `<div class="auth-wrap"><section class="auth-card"><div class="auth-heading"><div class="brand-mark" style="margin:0 auto 13px">W</div><h1>Create Account</h1><p>Join the WorkDollar global freelance marketplace.</p></div>
    <form id="register-form"><div class="form-grid">
      <div class="form-field full"><label>Full Name <span class="required">*</span></label><div class="input-wrap"><span class="field-icon">♙</span><input name="name" required minlength="2" maxlength="80" placeholder="e.g. Rahim Ahmed" autocomplete="name"></div></div>
      <div class="form-field full"><label>Email Address <span class="required">*</span></label><div class="input-wrap"><span class="field-icon">✉</span><input name="email" type="email" required placeholder="name@example.com" autocomplete="email"></div></div>
      <div class="form-field full"><label>Country <span class="required">*</span></label><select name="country" required><option value="">Select your country</option>${countries().map(c=>`<option ${c==='Bangladesh'?'selected':''}>${c}</option>`).join('')}</select></div>
      <div class="form-field full"><label>Phone Number <span class="muted">(Optional)</span></label><div class="phone-row"><select name="dialCode" aria-label="Country code"><option value="+880" selected>+880</option><option value="+1">+1</option><option value="+44">+44</option><option value="+91">+91</option><option value="+92">+92</option><option value="+971">+971</option><option value="+61">+61</option></select><input name="phone" type="tel" maxlength="25" placeholder="Leave blank for this demo" autocomplete="off"></div><span class="form-note">Optional. Leave blank and do not enter a real phone number in this public preview.</span></div>
      <div class="form-field full"><label>Referral Code <span class="muted">(Optional)</span></label><div class="input-wrap"><span class="field-icon">♧</span><input name="referralCode" maxlength="24" value="${escapeHtml(new URLSearchParams(location.search).get('ref') || '')}" placeholder="Referral code"></div></div>
      <div class="form-field"><label>Password <span class="required">*</span></label><div class="input-wrap"><span class="field-icon">▣</span><input id="reg-password" name="password" type="password" required minlength="8" placeholder="Min. 8 characters" autocomplete="new-password"><button type="button" class="password-toggle" data-action="toggle-password" data-target="reg-password">Show</button></div></div>
      <div class="form-field"><label>Confirm Password <span class="required">*</span></label><div class="input-wrap"><span class="field-icon">▣</span><input id="reg-confirm" name="confirmPassword" type="password" required minlength="8" placeholder="Re-enter password" autocomplete="new-password"><button type="button" class="password-toggle" data-action="toggle-password" data-target="reg-confirm">Show</button></div></div>
    </div>
    <label class="checkbox-row"><input name="confirmAdult" type="checkbox" required><span>I confirm that I am 18 years of age or older and understand this is a test-only demo, not a real employment or payment service.</span></label>
    <label class="checkbox-row"><input name="acceptTerms" type="checkbox" required><span>I agree to the <a href="#" data-action="terms">Terms & Conditions</a> and <a href="#" data-action="privacy">Privacy Policy</a>. I will not post fraudulent, illegal, or platform-manipulating tasks.</span></label>
    <div class="demo-notice">Public preview notice: Use a test name and test email only. Do not enter personal, financial, or contact information. Demo accounts and activity may reset without notice. Demo USD credits have no cash value and cannot be withdrawn.</div>
    <button class="btn btn-primary btn-block" type="submit">Create Account →</button></form>
    <div class="auth-bottom">Already have an account? <a class="text-link" href="#" data-page="login">Log in</a></div>
  </section></div>`;
}
function loginPage() {
  return `<div class="auth-wrap"><section class="auth-card login-card"><div class="auth-heading"><div class="brand-mark" style="margin:0 auto 13px">W</div><h1>Welcome Back</h1><p>Log in to continue to your workspace.</p></div>
    <form id="login-form"><div class="form-grid"><div class="form-field full"><label>Email Address</label><div class="input-wrap"><span class="field-icon">✉</span><input name="email" type="email" required placeholder="name@example.com" autocomplete="email"></div></div><div class="form-field full"><label>Password</label><div class="input-wrap"><span class="field-icon">▣</span><input id="login-password" name="password" type="password" required placeholder="Your password" autocomplete="current-password"><button type="button" class="password-toggle" data-action="toggle-password" data-target="login-password">Show</button></div></div></div><button class="btn btn-primary btn-block" style="margin-top:22px" type="submit">Log in →</button></form>
    <div class="auth-bottom">New to WorkDollar? <a class="text-link" href="#" data-page="register">Create an account</a></div>
  </section></div>`;
}
function countries() { return ['Bangladesh','United States','United Kingdom','India','Pakistan','United Arab Emirates','Canada','Australia','Germany','France','Saudi Arabia','Singapore','Malaysia','Indonesia','Nigeria','South Africa','Other']; }
function dashboardShell(side, content) {
  const sideItems = [
    ['home','⌂','Home'],['jobs','⌕','Find Jobs'],['my-jobs','▤','My Jobs'],
    ['finished','✓','Finished Jobs'],['freelancers','♙','Freelancers'],['refer','🎁','Refer & Earn'],
    ['notifications','♧','Notifications'],['wallet-report','＄','Wallet Report'],
    ['deposit','＋','Deposit'],['withdraw','↗','Withdraw'],['settings','⚙','Settings']
  ];
  if (state.user.role === 'admin') sideItems.push(['admin','▦','Admin Panel']);
  return `<div class="content-layout"><aside class="card side-panel"><div class="side-title">WORKSPACE MENU</div>${sideItems.map(([page,icon,label])=>`<button class="side-link ${state.page===page || (page==='wallet-report'&&state.page==='wallet')?'active':''}" data-page="${page}"><span><span class="side-icon">${icon}</span>${label}</span><span>›</span></button>`).join('')}</aside><section class="main-panel">${content}</section></div>`;
}
function jobsPage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Marketplace</div><h1 class="section-title">Available Jobs</h1><p class="section-subtitle">Discover projects and send a proposal to clients around the world.</p></div><button class="btn btn-primary" data-action="post-job">＋ Post a Job</button></div>
    <div class="warning-banner">⚠ Keep conversations and project details inside WorkDollar. Never share passwords, private account access, or sensitive personal information. Artificial followers, subscribers, likes, reviews, spam, and account trading are not allowed.</div><div class="demo-job-note"><span class="demo-pill">DEMO SAMPLES</span><span><strong>25 sample projects</strong> are added for testing search, proposals, chat, delivery, and admin review. They are not live client requests.</span></div>
    <div class="toolbar"><div class="search-box"><input id="job-search" type="search" value="${escapeHtml(state.search)}" placeholder="Search jobs by title or keyword…"><button aria-label="Search" data-action="search-jobs">⌕</button></div><select id="job-category"><option value="">All categories</option>${state.categories.map(c=>`<option value="${escapeHtml(c.name)}" ${state.category===c.name?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}</select></div>
    <div class="card job-table"><div class="job-table-head"><span>Project title</span><span>Demo budget</span><span>Proposals</span><span>Client</span><span>Action</span></div><div id="jobs-list"><div class="empty-state"><span class="spinner"></span> Loading available jobs…</div></div></div>`;
  return dashboardShell('', content);
}
function myJobsPage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Your workspace</div><h1 class="section-title">My Jobs</h1><p class="section-subtitle">Manage projects you posted and proposals you sent.</p></div><button class="btn btn-primary" data-action="post-job">＋ Post a Job</button></div>
    <div class="tabs"><button class="tab-btn ${state.myTab==='posted'?'active':''}" data-tab="posted">Jobs I Posted</button><button class="tab-btn ${state.myTab==='applications'?'active':''}" data-tab="applications">My Applications</button></div><div id="my-jobs-list" class="list-card card"><div class="empty-state"><span class="spinner"></span> Loading your jobs…</div></div>`;
  return dashboardShell('', content);
}
function finishedPage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Project history</div><h1 class="section-title">Finished Jobs</h1><p class="section-subtitle">A record of completed projects where you were the client or freelancer.</p></div></div><div id="finished-list" class="card list-card"><div class="empty-state"><span class="spinner"></span> Loading completed jobs…</div></div>`;
  return dashboardShell('', content);
}
function freelancersPage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Talent directory</div><h1 class="section-title">Find Freelancers</h1><p class="section-subtitle">Explore members who can help with your next project.</p></div></div><div class="toolbar"><div class="search-box"><input id="freelancer-search" type="search" placeholder="Search name, country, or skill…"><button data-action="search-freelancers">⌕</button></div></div><div id="freelancers-list" class="grid grid-3"><div class="empty-state"><span class="spinner"></span> Loading freelancers…</div></div>`;
  return dashboardShell('', content);
}
function walletPage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Your account</div><h1 class="section-title">Wallet Report</h1><p class="section-subtitle">All amounts below are simulated USD credits, not money.</p></div></div><div class="grid grid-2"><div class="wallet-hero"><small>AVAILABLE DEMO BALANCE</small><strong>${money(state.user.demoBalance)}</strong><span>ⓘ No real deposits or withdrawals are available.</span></div><div class="card card-pad"><h3 style="margin:0 0 7px">Test your wallet</h3><p class="muted" style="line-height:1.55;margin:0 0 15px">Add a small amount of simulated credits to try posting jobs and testing project completion.</p><button class="btn btn-primary" data-action="demo-topup">＋ Add demo credits</button> <button class="btn btn-outline" disabled title="Real withdrawals are not enabled">Withdraw unavailable</button></div></div><div class="card list-card" style="margin-top:18px"><div class="page-head" style="margin-bottom:5px"><div><h3 style="margin:0">Transaction history</h3><p class="section-subtitle">Your recent demo wallet activity.</p></div><span class="progress-chip warning">DEMO LEDGER</span></div><div id="transactions-list"><div class="empty-state"><span class="spinner"></span> Loading transactions…</div></div></div>`;
  return dashboardShell('', content);
}
function profilePage() {
  const content = `<div class="page-head"><div><div class="eyebrow">Account settings</div><h1 class="section-title">${state.page === 'settings' ? 'Settings' : 'My Profile'}</h1><p class="section-subtitle">Manage your country, profile description, and professional skills.</p></div></div><div class="card card-pad"><form id="profile-form"><div class="form-grid"><div class="form-field full"><label>Full name</label><input value="${escapeHtml(state.user.name)}" disabled></div><div class="form-field"><label>Email address</label><input value="${escapeHtml(state.user.email)}" disabled></div><div class="form-field"><label>Country</label><select name="country">${countries().map(c=>`<option ${c===state.user.country?'selected':''}>${c}</option>`).join('')}</select></div><div class="form-field full"><label>About me</label><textarea name="bio" maxlength="500" placeholder="Describe your experience and the work you enjoy…">${escapeHtml(state.user.bio||'')}</textarea></div><div class="form-field full"><label>Skills (comma separated, up to 12)</label><input name="skills" value="${escapeHtml((state.user.skills||[]).join(', '))}" placeholder="e.g. React, Logo Design, Video Editing"></div></div><div class="modal-actions"><button class="btn btn-primary" type="submit">Save profile</button></div></form><div class="warning-banner" style="margin-top:18px;margin-bottom:0">Referral code: <strong>${escapeHtml(state.user.referralCode||'—')}</strong> · Share it with people you know. Referral rewards are not configured in this starter.</div></div>`;
  return dashboardShell('', content);
}
function referPage() {
  const code = state.user.referralCode || '—';
  const url = `${location.origin}/?ref=${encodeURIComponent(code)}`;
  const content = `<div class="page-head"><div><div class="eyebrow">Invite people</div><h1 class="section-title">Refer & Earn</h1><p class="section-subtitle">Share your invitation code with people you know.</p></div></div>
    <div class="card card-pad referral-card"><div class="referral-icon">🎁</div><h2>Your referral code</h2><div class="referral-code">${escapeHtml(code)}</div><button class="btn btn-primary" data-action="copy-referral" data-value="${escapeHtml(url)}">Copy invitation link</button><p class="muted" style="line-height:1.6;margin-top:16px">When someone creates a test account using your code, the referral is recorded. No cash reward, commission payout, or withdrawable bonus is enabled in this demo.</p></div>`;
  return dashboardShell('', content);
}
function notificationsPage() {
  const rows = state.notifications || [];
  const content = `<div class="page-head"><div><div class="eyebrow">Account updates</div><h1 class="section-title">Notifications</h1><p class="section-subtitle">Project and account activity updates.</p></div>${rows.some(n=>!n.read)?'<button class="btn btn-outline" data-action="read-notifications">Mark all read</button>':''}</div>
    <div class="card list-card" id="notifications-list">${rows.length ? rows.map(n=>`<div class="list-row notification-row ${n.read?'':'unread'}"><span class="tx-icon">♧</span><div class="list-row-main"><strong>${escapeHtml(n.title)}</strong><p>${escapeHtml(n.body)}</p><small class="muted">${dateLabel(n.createdAt)}</small></div>${n.read?'':'<span class="progress-chip info">NEW</span>'}</div>`).join('') : '<div class="empty-state">You have no notifications yet.</div>'}</div>`;
  return dashboardShell('', content);
}
function paymentUnavailablePage(kind) {
  const isDeposit = kind === 'Deposit';
  const content = `<div class="page-head"><div><div class="eyebrow">Demo wallet</div><h1 class="section-title">${kind}</h1><p class="section-subtitle">Payment features are not connected in this preview.</p></div></div>
    <div class="card card-pad payment-unavailable"><div class="feature-icon">${isDeposit?'＋':'↗'}</div><h2>${kind} is unavailable</h2><p class="muted">WorkDollar does not accept real deposits, bank transfers, card payments, or cash withdrawals. Only simulated demo credits are available.</p><button class="btn btn-primary" data-page="wallet-report">Open Wallet Report</button></div>`;
  return dashboardShell('', content);
}
async function loadNotifications() {
  try {
    const data = await api('/api/notifications');
    state.notifications = data.notifications || [];
    state.stats.notifications = state.notifications.filter(n => !n.read).length;
    if (state.page === 'notifications') { render(); return; }
    const root = $('#notifications-list');
    if (root) root.innerHTML = state.notifications.length ? state.notifications.map(n=>`<div class="list-row notification-row ${n.read?'':'unread'}"><span class="tx-icon">♧</span><div class="list-row-main"><strong>${escapeHtml(n.title)}</strong><p>${escapeHtml(n.body)}</p><small class="muted">${dateLabel(n.createdAt)}</small></div>${n.read?'':'<span class="progress-chip info">NEW</span>'}</div>`).join('') : '<div class="empty-state">You have no notifications yet.</div>';
  } catch (err) { toast(err.message, 'error'); }
}
function adminPage() {
  const a = state.admin;
  if (!a) return dashboardShell('', '<div class="card card-pad">Loading admin panel…</div>');
  const content = `<div class="page-head"><div><div class="eyebrow">Platform controls</div><h1 class="section-title">Admin Panel</h1><p class="section-subtitle">Manage users, job listings, categories, and demo settings.</p></div><span class="admin-label">ADMINISTRATOR</span></div>
    <div class="grid grid-5" style="margin-bottom:18px"><div class="card metric-card"><div class="metric-label">Total users</div><div class="metric-value">${a.counts.users}</div><div class="metric-foot">Registered accounts</div></div><div class="card metric-card"><div class="metric-label">Total jobs</div><div class="metric-value">${a.counts.jobs}</div><div class="metric-foot">Includes sample listings</div></div><div class="card metric-card"><div class="metric-label">Demo samples</div><div class="metric-value">${a.counts.demoJobs||0}</div><div class="metric-foot">Clearly labeled test projects</div></div><div class="card metric-card"><div class="metric-label">Open jobs</div><div class="metric-value">${a.counts.openJobs}</div><div class="metric-foot">Available to apply</div></div><div class="card metric-card"><div class="metric-label">Completed</div><div class="metric-value">${a.counts.completed}</div><div class="metric-foot">Completed projects</div></div></div>
    <div class="grid grid-2"><div class="card card-pad"><h3 style="margin:0 0 14px">Platform settings</h3><form id="admin-settings-form"><div class="form-field"><label>Demo platform commission (%)</label><input name="commissionPercent" type="number" min="0" max="25" step="0.5" value="${Number(a.settings.commissionPercent)}"></div><div class="form-field" style="margin-top:13px"><label>New account demo credits ($)</label><input name="signupDemoCredit" type="number" min="0" max="500" step="1" value="${Number(a.settings.signupDemoCredit)}"></div><p class="form-note">Commission and signup credits only affect simulated balances.</p><button class="btn btn-primary btn-small" type="submit">Save settings</button></form><div class="warning-banner" style="margin-top:15px;margin-bottom:0">Demo platform revenue: <strong>${money(a.settings.demoPlatformRevenue)}</strong></div></div>
    <div class="card card-pad"><h3 style="margin:0 0 14px">Manage categories</h3><form id="category-form" style="display:flex;gap:8px"><input class="search-input" name="name" placeholder="New category name" required maxlength="80"><button class="btn btn-primary btn-small">Add</button></form><div style="margin-top:12px;max-height:220px;overflow:auto">${a.categories.filter(c=>c.active).map(c=>`<div class="list-row" style="padding:9px 0"><span style="flex:1">${escapeHtml(c.name)}</span><button class="btn btn-danger btn-small" data-action="delete-category" data-id="${c.id}">Remove</button></div>`).join('') || '<p class="muted">No active categories.</p>'}</div></div></div>
    <div class="card list-card" style="margin-top:18px"><div class="page-head" style="margin-bottom:8px"><div><h3 style="margin:0">Recent users</h3><p class="section-subtitle">Suspend or reactivate accounts. You can also adjust demo credits.</p></div></div>${a.users.map(u=>`<div class="list-row"><span class="person-avatar">${escapeHtml(initials(u.name))}</span><div class="list-row-main"><strong>${escapeHtml(u.name)} ${u.role==='admin'?'<span class="admin-label">ADMIN</span>':''}</strong><p>${escapeHtml(u.email)} · ${escapeHtml(u.country||'—')} · Demo: ${money(u.demoBalance)}</p></div><span class="progress-chip ${statusClass(u.status)}">${statusText(u.status)}</span><div class="list-row-actions">${u.id!==state.user.id?`<button class="btn btn-outline btn-small" data-action="adjust-credit" data-id="${u.id}" data-name="${escapeHtml(u.name)}">Adjust demo</button><button class="btn ${u.status==='active'?'btn-danger':'btn-soft'} btn-small" data-action="toggle-user" data-id="${u.id}" data-status="${u.status}">${u.status==='active'?'Suspend':'Activate'}</button>`:''}</div></div>`).join('') || '<div class="empty-state">No users found.</div>'}</div>
    <div class="card list-card" style="margin-top:18px"><h3 style="margin:0 0 8px">Manage jobs</h3>${a.jobs.map(j=>`<div class="list-row"><div class="list-row-main"><strong>${escapeHtml(j.title)} ${j.isDemo?'<span class="demo-pill">DEMO</span>':''}</strong><p>${escapeHtml(j.category)} · ${money(j.budget)} demo · by ${escapeHtml(j.poster?.name||'Unknown')}</p></div><span class="progress-chip ${statusClass(j.status)}">${statusText(j.status)}</span><div class="list-row-actions"><button class="btn btn-outline btn-small" data-action="view-job" data-id="${j.id}">Review</button>${['open','paused'].includes(j.status)?`<button class="btn btn-outline btn-small" data-action="toggle-job" data-id="${j.id}" data-status="${j.status}">${j.status==='open'?'Pause':'Reopen'}</button>`:''}</div></div>`).join('') || '<div class="empty-state">No jobs yet.</div>'}</div>`;
  return dashboardShell('', content);
}

async function loadJobs() {
  if (!state.user || !['home','jobs'].includes(state.page)) return;
  try {
    const params = new URLSearchParams();
    if (state.search) params.set('search', state.search);
    if (state.category) params.set('category', state.category);
    const data = await api(`/api/jobs?${params}`);
    state.jobs = data.jobs || [];
    const root = $('#jobs-list'); if (!root) return;
    root.innerHTML = state.jobs.length ? state.jobs.map(j=>`<div class="job-row"><div class="job-name"><span class="job-symbol">${categoryIcon(j.category)}</span><div><strong>${escapeHtml(j.title)} ${j.isDemo?'<span class="demo-pill">DEMO</span>':''}</strong><small>${escapeHtml(j.category)} · ${j.isDemo?'Sample listing':'Client listing'} · Posted ${dateLabel(j.createdAt)}</small></div></div><div class="money">${money(j.budget)}</div><div><span class="progress-chip">${j.proposalCount} proposal${j.proposalCount===1?'':'s'}</span></div><div><strong style="font-size:12px">${escapeHtml(j.poster?.name||'Client')}</strong><small class="muted" style="display:block;margin-top:4px">${escapeHtml(j.poster?.country||'')}</small></div><div class="job-action"><button class="btn btn-primary btn-small" data-action="view-job" data-id="${j.id}">View job</button></div></div>`).join('') : `<div class="empty-state"><div class="empty-icon">⌕</div><h3>No jobs found</h3><p>Try another search or post the first job in this category.</p><button class="btn btn-outline btn-small" data-action="post-job">Post a job</button></div>`;
  } catch (err) { toast(err.message,'error'); }
}
function categoryIcon(category='') {
  const t = category.toLowerCase();
  if (t.includes('design')) return '✦'; if (t.includes('video')) return '▶'; if (t.includes('writing')) return '✎';
  if (t.includes('web') || t.includes('mobile')) return '⌘'; if (t.includes('marketing')) return '◎'; return '◈';
}
async function loadMyJobs() {
  if (!state.user || !['my-jobs','finished'].includes(state.page)) return;
  try {
    state.myData = await api('/api/my/jobs');
    if (state.page === 'my-jobs') renderMyJobs(); else renderFinished();
  } catch (err) { toast(err.message,'error'); }
}
function renderMyJobs() {
  const root = $('#my-jobs-list'); if (!root || !state.myData) return;
  if (state.myTab === 'posted') {
    const rows = state.myData.posted || [];
    root.innerHTML = rows.length ? rows.map(j=>`<div class="list-row"><div class="job-symbol">${categoryIcon(j.category)}</div><div class="list-row-main"><strong>${escapeHtml(j.title)}</strong><p>${escapeHtml(j.category)} · ${money(j.budget)} demo budget · ${j.proposalCount} proposal(s) · ${dateLabel(j.createdAt)}</p></div><span class="progress-chip ${statusClass(j.status)}">${statusText(j.status)}</span><div class="list-row-actions"><button class="btn btn-outline btn-small" data-action="view-job" data-id="${j.id}">Details</button>${j.status==='open'?`<button class="btn btn-danger btn-small" data-action="cancel-job" data-id="${j.id}">Cancel</button>`:''}${j.status==='review'?`<button class="btn btn-primary btn-small" data-action="approve-work" data-id="${j.id}">Approve delivery</button>`:''}</div></div>${j.proposals?.length?`<div style="padding:0 0 14px 50px"><strong style="font-size:11px;color:#71817c">PROPOSALS</strong>${j.proposals.map(p=>`<div class="list-row" style="padding:10px 0"><span class="person-avatar">${escapeHtml(initials(p.freelancer?.name||'F'))}</span><div class="list-row-main"><strong>${escapeHtml(p.freelancer?.name||'Freelancer')} <span class="progress-chip ${statusClass(p.status)}">${statusText(p.status)}</span></strong><p>${escapeHtml(p.coverLetter)}</p></div><div class="list-row-actions">${['open','in_progress','review'].includes(j.status)?`<button class="btn btn-outline btn-small" data-action="open-chat" data-id="${j.id}">Message</button>`:''}${p.status==='pending'&&j.status==='open'?`<button class="btn btn-primary btn-small" data-action="award" data-job="${j.id}" data-proposal="${p.id}">Choose</button>`:''}</div></div>`).join('')}</div>`:''}`).join('') : `<div class="empty-state"><div class="empty-icon">▤</div><h3>You haven't posted a job yet</h3><p>Publish a project and invite professionals to send proposals.</p><button class="btn btn-primary btn-small" data-action="post-job">＋ Post a Job</button></div>`;
  } else {
    const rows = state.myData.applications || [];
    root.innerHTML = rows.length ? rows.map(p=>`<div class="list-row"><div class="job-symbol">${categoryIcon(p.job?.category)}</div><div class="list-row-main"><strong>${escapeHtml(p.job?.title||'Project')}</strong><p>${escapeHtml(p.job?.category||'')} · Client: ${escapeHtml(p.job?.poster?.name||'')} · ${money(p.job?.budget)}</p><p style="margin-top:6px">${escapeHtml(p.coverLetter)}</p></div><span class="progress-chip ${statusClass(p.status)}">${statusText(p.status)}</span><div class="list-row-actions"><button class="btn btn-outline btn-small" data-action="view-job" data-id="${p.jobId}">Details</button>${['accepted','pending'].includes(p.status)?`<button class="btn btn-outline btn-small" data-action="open-chat" data-id="${p.jobId}">Message</button>`:''}${p.status==='accepted'&&p.job?.status==='in_progress'?`<button class="btn btn-primary btn-small" data-action="submit-work" data-id="${p.jobId}">Submit work</button>`:''}</div></div>`).join('') : `<div class="empty-state"><div class="empty-icon">✉</div><h3>No applications yet</h3><p>Browse available jobs and send your first proposal.</p><button class="btn btn-outline btn-small" data-page="home">Find jobs</button></div>`;
  }
}
function renderFinished() {
  const root = $('#finished-list'); if (!root || !state.myData) return;
  const all = [...(state.myData.posted||[]).map(j=>({...j,myRole:'Client'})), ...(state.myData.applications||[]).filter(p=>p.job?.status==='completed').map(p=>({...p.job,myRole:'Freelancer'}))].filter((j,i,a)=>a.findIndex(x=>x.id===j.id)===i && j.status==='completed');
  root.innerHTML = all.length ? all.map(j=>`<div class="list-row"><div class="job-symbol">✓</div><div class="list-row-main"><strong>${escapeHtml(j.title)}</strong><p>${escapeHtml(j.myRole)} · ${escapeHtml(j.category)} · Completed ${dateLabel(j.completedAt)}</p></div><span class="money">${money(j.budget)}</span><span class="progress-chip success">Completed</span></div>`).join('') : `<div class="empty-state"><div class="empty-icon">✓</div><h3>No completed projects yet</h3><p>Your completed jobs will appear here.</p></div>`;
}
async function loadFreelancers() {
  const root = $('#freelancers-list'); if (!root) return;
  try {
    const data = await api('/api/freelancers');
    root.innerHTML = data.freelancers.length ? data.freelancers.map(u=>`<article class="card person-card"><div class="person-top"><span class="person-avatar">${escapeHtml(initials(u.name))}</span><div><strong>${escapeHtml(u.name)}</strong><div class="muted" style="font-size:11px;margin-top:4px">⌖ ${escapeHtml(u.country||'Location not set')}</div></div></div><p>${escapeHtml(u.bio||'This member has not added a profile summary yet.')}</p><div class="skill-list">${(u.skills||[]).slice(0,5).map(s=>`<span class="skill-tag">${escapeHtml(s)}</span>`).join('') || '<span class="skill-tag">New member</span>'}</div><div class="muted" style="font-size:11px">Demo earnings: ${money(u.totalEarned)}</div></article>`).join('') : `<div class="empty-state card" style="grid-column:1/-1">No freelancers found yet.</div>`;
  } catch(err) { toast(err.message,'error'); }
}
async function loadWallet() {
  try {
    state.wallet = await api('/api/wallet');
    const root = $('#transactions-list'); if (!root) return;
    root.innerHTML = state.wallet.transactions.length ? state.wallet.transactions.map(t=>`<div class="transaction-row"><span class="tx-icon">${t.amount>=0?'＋':'−'}</span><div class="tx-main"><strong>${escapeHtml(t.description)}</strong><small>${dateLabel(t.createdAt)} · ${escapeHtml(t.kind.replaceAll('_',' '))}</small></div><span class="tx-amount ${t.amount>=0?'positive':''}">${t.amount>=0?'+':''}${money(t.amount)}</span></div>`).join('') : '<div class="empty-state">No transactions yet.</div>';
  } catch(err) { toast(err.message,'error'); }
}
async function loadAdmin() {
  if (state.user?.role !== 'admin') return;
  try { state.admin = await api('/api/admin/overview'); render(); }
  catch(err) { toast(err.message,'error'); }
}
function modal(title, body, footer = '') {
  $('#modal-root').innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><h2>${escapeHtml(title)}</h2></div><button class="modal-close" data-action="close-modal" aria-label="Close">×</button></div>${body}${footer}</section></div>`;
}
function closeModal() { $('#modal-root').innerHTML = ''; state.chatJobId = null; }
async function openJob(id) {
  try {
    const data = await api(`/api/jobs/${id}`);
    const j = data.job;
    const myJob = j.posterId === state.user.id;
    const canManage = myJob || (j.isDemo && state.user.role === 'admin');
    const body = `<div class="warning-banner">${j.isDemo?'This is a WorkDollar demo sample, not a live client request. Sample jobs are view-only; post your own test listing to try the workflow with another test account.':'This job uses demo USD credits only. Do not share passwords or private account access.'}</div><div class="grid grid-2" style="gap:12px;margin-bottom:14px"><div><div class="muted" style="font-size:11px">CATEGORY</div><strong>${escapeHtml(j.category)}</strong></div><div><div class="muted" style="font-size:11px">DEMO BUDGET</div><strong class="money">${money(j.budget)}</strong></div><div><div class="muted" style="font-size:11px">CLIENT</div><strong>${escapeHtml(j.poster?.name||'')}</strong></div><div><div class="muted" style="font-size:11px">STATUS</div><span class="progress-chip ${statusClass(j.status)}">${statusText(j.status)}</span></div></div><h3 style="font-size:14px">Project description</h3><p style="color:#60736b;line-height:1.65;white-space:pre-wrap">${escapeHtml(j.description)}</p>${j.deadline?`<p class="muted">Deadline: ${dateLabel(j.deadline)}</p>`:''}${j.delivery?`<div class="warning-banner"><strong>Submitted delivery</strong><br>${escapeHtml(j.delivery.message)}</div>`:''}${canManage?`<h3 style="font-size:14px;margin-top:20px">Proposals (${data.proposals.length})</h3>${data.proposals.map(p=>`<div class="list-row"><span class="person-avatar">${escapeHtml(initials(p.freelancer?.name||'F'))}</span><div class="list-row-main"><strong>${escapeHtml(p.freelancer?.name||'Freelancer')}</strong><p>${escapeHtml(p.coverLetter)}</p></div><span class="progress-chip ${statusClass(p.status)}">${statusText(p.status)}</span>${p.status==='pending'&&j.status==='open'?`<button class="btn btn-primary btn-small" data-action="award" data-job="${j.id}" data-proposal="${p.id}">Choose</button>`:''}<button class="btn btn-outline btn-small" data-action="open-chat" data-id="${j.id}">Chat</button></div>`).join('')||'<p class="muted">No proposals yet.</p>'}`:''}`;
    const footer = `<div class="modal-actions">${!myJob&&j.canApply?`<button class="btn btn-primary" data-action="apply-job" data-id="${j.id}">Send proposal</button>`:''}${canManage&&j.status==='review'?`<button class="btn btn-primary" data-action="approve-work" data-id="${j.id}">Approve delivery</button>`:''}${j.assignedTo===state.user.id&&j.status==='in_progress'?`<button class="btn btn-primary" data-action="submit-work" data-id="${j.id}">Submit work</button>`:''}<button class="btn btn-outline" data-action="close-modal">Close</button></div>`;
    modal(j.title, body, footer);
  } catch(err) { toast(err.message,'error'); }
}
function postJobModal() {
  const body = `<form id="post-job-form"><div class="form-grid"><div class="form-field full"><label>Project title</label><input name="title" required minlength="5" maxlength="120" placeholder="e.g. Build a responsive company website"></div><div class="form-field"><label>Category</label><select name="category" required>${state.categories.map(c=>`<option>${escapeHtml(c.name)}</option>`).join('')}</select></div><div class="form-field"><label>Demo budget (USD)</label><input name="budget" type="number" min="1" max="10000" step="0.01" required placeholder="e.g. 150"></div><div class="form-field full"><label>Project details</label><textarea name="description" required minlength="25" maxlength="5000" placeholder="Describe the work, expected deliverables, and requirements…"></textarea></div><div class="form-field"><label>Target deadline (optional)</label><input name="deadline" type="date" min="${new Date().toISOString().slice(0,10)}"></div></div><div class="demo-notice" style="margin-top:16px">The project budget will be reserved from your demo wallet. It is simulated credit only and has no cash value. Do not request fake followers, likes, reviews, or other artificial engagement.</div><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Cancel</button><button type="submit" class="btn btn-primary">Publish job</button></div></form>`;
  modal('Post a new job', body);
}
function applyModal(id) {
  const body = `<form id="apply-form" data-job="${id}"><div class="form-field"><label>Proposal / cover letter</label><textarea name="coverLetter" required minlength="20" maxlength="2500" placeholder="Tell the client how you will complete this project…"></textarea></div><p class="form-note">Be clear about your approach, relevant skills, and delivery plan.</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Send proposal</button></div></form>`;
  modal('Apply to this job', body);
}
function submitWorkModal(id) {
  const body = `<form id="submit-work-form" data-job="${id}"><div class="form-field"><label>Delivery note or work link</label><textarea name="delivery" required minlength="10" maxlength="4000" placeholder="Explain what you completed. You can include a link to your deliverable…"></textarea></div><p class="form-note">Do not paste passwords, private account credentials, or sensitive personal data.</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Cancel</button><button type="submit" class="btn btn-primary">Submit for review</button></div></form>`;
  modal('Submit completed work', body);
}
async function openChat(jobId) {
  state.chatJobId = jobId;
  try {
    const data = await api(`/api/jobs/${jobId}/messages`);
    const messages = data.messages || [];
    const body = `<div class="chat-box"><div id="chat-messages" class="chat-messages">${messages.length?messages.map(m=>chatBubble(m)).join(''):'<div class="muted" style="text-align:center;margin:auto">Start the conversation about this project.</div>'}</div><form id="chat-form" data-job="${jobId}" class="chat-compose"><input name="content" maxlength="2000" placeholder="Write a message…" required><button class="btn btn-primary btn-small">Send</button></form></div>`;
    modal('Project conversation', body);
    const box = $('#chat-messages'); if (box) box.scrollTop = box.scrollHeight;
  } catch(err) { toast(err.message,'error'); }
}
function chatBubble(m) {
  const mine = m.senderId === state.user.id;
  return `<div class="chat-bubble ${mine?'mine':''}">${escapeHtml(m.content)}<small>${mine?'You':escapeHtml(m.sender?.name||'Member')} · ${new Date(m.createdAt).toLocaleString()}</small></div>`;
}
async function refreshChat() {
  if (!state.chatJobId) return;
  const data = await api(`/api/jobs/${state.chatJobId}/messages`);
  const root = $('#chat-messages'); if (!root) return;
  root.innerHTML = data.messages.length ? data.messages.map(chatBubble).join('') : '<div class="muted" style="text-align:center;margin:auto">Start the conversation about this project.</div>';
  root.scrollTop = root.scrollHeight;
}
function showNotifications() {
  api('/api/notifications').then(data => {
    const rows = data.notifications || [];
    const body = `<div>${rows.length?rows.map(n=>`<div class="list-row"><span class="tx-icon">♧</span><div class="list-row-main"><strong>${escapeHtml(n.title)}</strong><p>${escapeHtml(n.body)}</p><small class="muted">${dateLabel(n.createdAt)}</small></div></div>`).join(''):'<div class="empty-state">You have no notifications.</div>'}</div><div class="modal-actions"><button class="btn btn-outline" data-action="close-modal">Close</button><button class="btn btn-primary" data-action="read-notifications">Mark all read</button></div>`;
    modal('Notifications', body);
  }).catch(err=>toast(err.message,'error'));
}

// Click delegation keeps all markup free of inline JavaScript handlers.
document.addEventListener('click', async event => {
  const target = event.target.closest('[data-page],[data-action],[data-tab]');
  if (!target) return;
  if (target.dataset.page) {
    event.preventDefault();
    const page = target.dataset.page;
    if (['register','login','home'].includes(page) && !state.user) { state.page = page; render(); }
    else if (state.user && page === 'register') { setPage('home'); }
    else setPage(page);
    return;
  }
  if (target.dataset.tab) {
    state.myTab = target.dataset.tab; $$('.tab-btn').forEach(b=>b.classList.toggle('active',b===target)); renderMyJobs(); return;
  }
  const action = target.dataset.action;
  try {
    if (action === 'toggle-password') { const field = document.getElementById(target.dataset.target); if (field) { field.type = field.type === 'password' ? 'text' : 'password'; target.textContent = field.type === 'password' ? 'Show' : 'Hide'; } }
    else if (action === 'reload') { location.reload(); }
    else if (action === 'toggle-mobile-menu') { setMobileMenu(!document.body.classList.contains('mobile-menu-open')); }
    else if (action === 'close-mobile-menu') { setMobileMenu(false); }
    else if (action === 'copy-referral') {
      const value = target.dataset.value || '';
      try { await navigator.clipboard.writeText(value); toast('Invitation link copied.'); }
      catch (_) { window.prompt('Copy this invitation link:', value); }
    }
    else if (action === 'logout') { setMobileMenu(false); await api('/api/auth/logout',{method:'POST'}); state.user=null;state.stats={};state.page='register';render();toast('You have logged out.'); }
    else if (action === 'post-job') postJobModal();
    else if (action === 'close-modal' || (action==='backdrop-close' && event.target===target)) closeModal();
    else if (action === 'view-job') openJob(target.dataset.id);
    else if (action === 'apply-job') applyModal(target.dataset.id);
    else if (action === 'submit-work') submitWorkModal(target.dataset.id);
    else if (action === 'open-chat') openChat(target.dataset.id);
    else if (action === 'notifications') showNotifications();
    else if (action === 'demo-topup') demoTopupModal();
    else if (action === 'search-jobs') { state.search=$('#job-search')?.value.trim()||'';state.category=$('#job-category')?.value||'';loadJobs(); }
    else if (action === 'search-freelancers') { const q=$('#freelancer-search')?.value||'';const data=await api(`/api/freelancers?search=${encodeURIComponent(q)}`);renderFreelancerCards(data.freelancers); }
    else if (action === 'award') { const ok=confirm('Choose this freelancer? Other pending proposals will be marked as not selected.');if(!ok)return;await api(`/api/jobs/${target.dataset.job}/award/${target.dataset.proposal}`,{method:'POST'});closeModal();await refreshMe();await loadMyJobs();toast('Freelancer selected. The project is now in progress.'); }
    else if (action === 'approve-work') { const ok=confirm('Approve this delivery and release demo credits to the freelancer?');if(!ok)return;const result=await api(`/api/jobs/${target.dataset.id}/approve`,{method:'POST'});closeModal();await refreshMe();await loadMyJobs();toast(`Delivery approved. ${money(result.payout)} demo credits released.`); }
    else if (action === 'cancel-job') { if(!confirm('Cancel this open job and return its demo budget to your wallet?'))return;await api(`/api/jobs/${target.dataset.id}/cancel`,{method:'POST'});await refreshMe();await loadMyJobs();render();toast('Job cancelled and demo credits returned.'); }
    else if (action === 'terms' || action === 'privacy') { event.preventDefault();modal(action==='terms'?'Terms & Conditions':'Privacy Policy',`<div class="warning-banner">This starter includes sample policy text only. Before a public launch, replace it with reviewed legal documents for the countries where the service operates.</div><p style="line-height:1.7;color:#60736b">Use the marketplace responsibly. Do not post illegal work, request account passwords, sell artificial social engagement, manipulate platform metrics, or attempt to deceive clients. Keep communication professional and report suspicious activity to the platform administrator.</p><div class="modal-actions"><button class="btn btn-primary" data-action="close-modal">Close</button></div>`); }
    else if (action === 'read-notifications') {
      await api('/api/notifications/read',{method:'POST'});
      closeModal();
      await refreshMe();
      if (state.page === 'notifications') await loadNotifications();
      render();
      toast('Notifications marked as read.');
    }
    else if (action === 'delete-category') { if(!confirm('Remove this category?'))return;await api(`/api/admin/categories/${target.dataset.id}`,{method:'DELETE'});await loadAdmin();toast('Category removed.'); }
    else if (action === 'toggle-user') { const next=target.dataset.status==='active'?'suspended':'active';if(!confirm(`${next==='suspended'?'Suspend':'Activate'} this account?`))return;await api(`/api/admin/users/${target.dataset.id}/status`,{method:'PATCH',body:{status:next}});await loadAdmin();toast(`Account ${next}.`); }
    else if (action === 'adjust-credit') adjustCreditModal(target.dataset.id,target.dataset.name);
    else if (action === 'toggle-job') { const next=target.dataset.status==='open'?'paused':'open';await api(`/api/admin/jobs/${target.dataset.id}/status`,{method:'PATCH',body:{status:next}});await loadAdmin();toast(`Job ${next}.`); }
  } catch(err) { toast(err.message,'error'); }
});
function renderFreelancerCards(users) {
  const root=$('#freelancers-list');if(!root)return;
  root.innerHTML=users.length?users.map(u=>`<article class="card person-card"><div class="person-top"><span class="person-avatar">${escapeHtml(initials(u.name))}</span><div><strong>${escapeHtml(u.name)}</strong><div class="muted" style="font-size:11px;margin-top:4px">⌖ ${escapeHtml(u.country||'')}</div></div></div><p>${escapeHtml(u.bio||'This member has not added a profile summary yet.')}</p><div class="skill-list">${(u.skills||[]).map(s=>`<span class="skill-tag">${escapeHtml(s)}</span>`).join('')||'<span class="skill-tag">New member</span>'}</div><div class="muted" style="font-size:11px">Demo earnings: ${money(u.totalEarned)}</div></article>`).join(''):'<div class="empty-state card" style="grid-column:1/-1">No freelancers found.</div>';
}
function demoTopupModal() {
  const body=`<form id="topup-form"><div class="form-field"><label>Amount to add (demo USD)</label><select name="amount"><option value="5">$5.00</option><option value="10">$10.00</option><option value="25" selected>$25.00</option><option value="50">$50.00</option><option value="100">$100.00</option></select></div><div class="demo-notice" style="margin-top:15px">This action does not charge a card or transfer money. It only changes the local demo balance.</div><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Cancel</button><button class="btn btn-primary">Add demo credits</button></div></form>`;
  modal('Add demo credits',body);
}
function adjustCreditModal(id,name) {
  const body=`<form id="adjust-credit-form" data-id="${id}"><p class="muted">Adjust simulated USD credits for <strong>${escapeHtml(name)}</strong>. Positive adds credits; negative removes credits.</p><div class="form-field"><label>Adjustment amount</label><input name="amount" type="number" step="0.01" min="-10000" max="10000" required placeholder="e.g. 10 or -5"></div><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Cancel</button><button class="btn btn-primary">Apply adjustment</button></div></form>`;
  modal('Adjust demo balance',body);
}

// Forms
 document.addEventListener('submit', async event => {
  const form = event.target;
  const known = ['register-form','login-form','post-job-form','apply-form','submit-work-form','chat-form','topup-form','profile-form','admin-settings-form','category-form','adjust-credit-form'];
  if (!known.includes(form.id)) return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  const submit = form.querySelector('[type="submit"],button:not([type])');
  if (submit) { submit.disabled = true; submit.dataset.originalText = submit.textContent; submit.textContent = 'Please wait…'; }
  try {
    if (form.id === 'register-form') {
      if (data.password !== data.confirmPassword) throw new Error('Passwords do not match.');
      const payload = { name:data.name,email:data.email,country:data.country,phone:data.phone ? `${data.dialCode||''} ${data.phone}` : '',referralCode:data.referralCode,password:data.password,confirmAdult:data.confirmAdult==='on',acceptTerms:data.acceptTerms==='on' };
      const result = await api('/api/auth/register',{method:'POST',body:payload});
      state.user=result.user;await loadCategories();await refreshMe();setPage('home');toast('Account created successfully. Welcome to WorkDollar!');
    } else if (form.id === 'login-form') {
      const result=await api('/api/auth/login',{method:'POST',body:data});state.user=result.user;await loadCategories();await refreshMe();setPage('home');toast('Welcome back!');
    } else if (form.id === 'post-job-form') {
      const result=await api('/api/jobs',{method:'POST',body:data});closeModal();await refreshMe();setPage('my-jobs');toast('Your job has been published.');
    } else if (form.id === 'apply-form') {
      await api(`/api/jobs/${form.dataset.job}/apply`,{method:'POST',body:data});closeModal();await refreshMe();toast('Proposal sent to the client.');
    } else if (form.id === 'submit-work-form') {
      await api(`/api/jobs/${form.dataset.job}/submit`,{method:'POST',body:data});closeModal();await loadMyJobs();toast('Work submitted for client review.');
    } else if (form.id === 'chat-form') {
      await api(`/api/jobs/${form.dataset.job}/messages`,{method:'POST',body:data});form.reset();await refreshChat();
    } else if (form.id === 'topup-form') {
      const result=await api('/api/wallet/demo-topup',{method:'POST',body:{amount:Number(data.amount)}});closeModal();await refreshMe();if(state.page==='wallet')loadWallet();render();toast(result.message);
    } else if (form.id === 'profile-form') {
      const result=await api('/api/profile',{method:'PATCH',body:{bio:data.bio,country:data.country,skills:(data.skills||'').split(',').map(s=>s.trim()).filter(Boolean)}});state.user=result.user;render();toast('Profile updated.');
    } else if (form.id === 'admin-settings-form') {
      await api('/api/admin/settings',{method:'PATCH',body:{commissionPercent:Number(data.commissionPercent),signupDemoCredit:Number(data.signupDemoCredit)}});await loadAdmin();toast('Platform settings saved.');
    } else if (form.id === 'category-form') {
      await api('/api/admin/categories',{method:'POST',body:{name:data.name}});form.reset();await loadAdmin();toast('Category added.');
    } else if (form.id === 'adjust-credit-form') {
      await api(`/api/admin/users/${form.dataset.id}/demo-credit`,{method:'POST',body:{amount:Number(data.amount)}});closeModal();await loadAdmin();toast('Demo balance adjusted.');
    }
  } catch(err) { toast(err.message,'error'); }
  finally { if (submit && submit.isConnected) { submit.disabled=false; submit.textContent=submit.dataset.originalText || 'Submit'; } }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeModal(); setMobileMenu(false); }
  if (event.key === 'Enter' && event.target.id === 'job-search') { state.search=event.target.value.trim();state.category=$('#job-category')?.value||'';loadJobs(); }
  if (event.key === 'Enter' && event.target.id === 'freelancer-search') { const q=event.target.value;api(`/api/freelancers?search=${encodeURIComponent(q)}`).then(d=>renderFreelancerCards(d.freelancers)).catch(e=>toast(e.message,'error')); }
});
document.addEventListener('change', event => {
  if (event.target.id === 'job-category') { state.category=event.target.value;state.search=$('#job-search')?.value.trim()||'';loadJobs(); }
});

async function boot() {
  try {
    await loadCategories();
    const requestedPage = location.pathname.split('/').filter(Boolean).join('/').toLowerCase();
    try {
      await refreshMe();
      state.page = requestedPage === 'admin' && state.user.role === 'admin' ? 'admin' : 'home';
    } catch (_) {
      state.user = null;
      state.page = requestedPage === 'admin' ? 'login' : 'register';
      if (requestedPage === 'admin') history.replaceState({}, '', '/login');
    }
    render();
    if (state.user && state.page === 'jobs') loadJobs();
    if (state.user && state.page === 'notifications') loadNotifications();
    if (state.user && state.page === 'admin') loadAdmin();
  } catch(err) {
    $('#app').innerHTML=`<div class="card card-pad"><h2>WorkDollar could not start</h2><p class="muted">${escapeHtml(err.message)}</p><button class="btn btn-primary" data-action="reload">Reload page</button></div>`;
  }
}
window.addEventListener('popstate', () => {
  const requestedPage = location.pathname.split('/').filter(Boolean).join('/').toLowerCase();
  if (!state.user) {
    state.page = ['login','register'].includes(requestedPage) ? requestedPage : 'login';
    render();
    return;
  }
  state.page = requestedPage === 'admin' && state.user.role === 'admin' ? 'admin' : 'home';
  render();
  if (state.page === 'admin') loadAdmin();
  else if (state.page === 'jobs') loadJobs();
  else if (state.page === 'my-jobs' || state.page === 'finished') loadMyJobs();
  else if (state.page === 'wallet' || state.page === 'wallet-report') loadWallet();
  else if (state.page === 'freelancers') loadFreelancers();
  else if (state.page === 'notifications') loadNotifications();
});
boot();
