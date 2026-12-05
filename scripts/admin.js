(function () {
  const root = document.getElementById('admin-root');
  const toastEl = document.getElementById('toast');
  const confirmModal = document.getElementById('confirm-modal');
  const confirmMsg = document.getElementById('confirm-message');
  const confirmOk = document.getElementById('confirm-ok');
  const confirmCancel = document.getElementById('confirm-cancel');

  const INQUIRY_STATUSES = [
    'New', 'Contacted', 'Requirement Review', 'Quotation Sent',
    'Approved', 'Installation Scheduled', 'Completed', 'Cancelled'
  ];
  const QUOTATION_STATUSES = ['Draft', 'Sent', 'Approved', 'Declined', 'Expired'];
  const SUPPORT_STATUSES = ['New', 'In Progress', 'Resolved', 'Closed'];
  const CLIENT_STATUSES = ['Active', 'Inactive', 'Suspended'];

  let state = {
    auth: null,
    tab: 'dashboard',
    dashboard: null,
    content: {},
    services: [],
    projects: [],
    inquiries: [],
    selectedInquiry: null,
    inquiryFilter: '',
    inquirySearch: '',
    inquirySort: 'desc',
    quotations: [],
    apks: [],
    editingApk: null,
    pendingApkFile: null,
    support: [],
    supportFilter: '',
    supportSearch: '',
    clients: [],
    clientFilter: '',
    clientSearch: ''
  };

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 4000);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function askConfirm(message) {
    return new Promise((resolve) => {
      confirmMsg.textContent = message;
      confirmModal.removeAttribute('hidden');
      const cleanup = (val) => {
        confirmModal.setAttribute('hidden', '');
        confirmOk.removeEventListener('click', onOk);
        confirmCancel.removeEventListener('click', onCancel);
        resolve(val);
      };
      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);
      confirmOk.addEventListener('click', onOk);
      confirmCancel.addEventListener('click', onCancel);
    });
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...opts });
    const json = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
    if (!res.ok || !json.success) {
      if (res.status === 401 && state.auth?.authenticated) {
        state.auth = { ...state.auth, authenticated: false };
        render();
      }
      throw new Error(json.error || `Request failed (${res.status})`);
    }
    return json.data;
  }

  async function checkAuthAndBoot() {
    try {
      state.auth = await api('/api/admin/auth/status');
      if (state.auth.authenticated) {
        await loadTabData(state.tab);
      }
      render();
    } catch (e) {
      root.innerHTML = `<div class="container" style="padding:48px 0;"><div class="panel-3d card-pad"><p class="card-text">${esc(e.message)}</p></div></div>`;
    }
  }

  async function loadTabData(tab) {
    if (tab === 'dashboard') {
      state.dashboard = await api('/api/admin/dashboard');
    } else if (tab === 'content') {
      state.content = await api('/api/admin/content');
    } else if (tab === 'catalog') {
      const [s, p] = await Promise.all([api('/api/admin/services'), api('/api/admin/projects')]);
      state.services = s;
      state.projects = p;
    } else if (tab === 'inquiries') {
      const params = new URLSearchParams({
        status: state.inquiryFilter,
        q: state.inquirySearch,
        sort: state.inquirySort
      });
      state.inquiries = await api(`/api/admin/inquiries?${params.toString()}`);
    } else if (tab === 'quotations') {
      const [q, inq] = await Promise.all([api('/api/admin/quotations'), api('/api/admin/inquiries')]);
      state.quotations = q;
      state.inquiries = inq;
    } else if (tab === 'apks') {
      state.apks = await api('/api/admin/apks');
    } else if (tab === 'support') {
      const params = new URLSearchParams({ status: state.supportFilter, q: state.supportSearch });
      const [sup, c] = await Promise.all([
        api(`/api/admin/support?${params.toString()}`),
        api('/api/admin/content')
      ]);
      state.support = sup;
      state.content = c;
    } else if (tab === 'clients') {
      state.clients = await api('/api/admin/clients');
    }
  }

  function evaluatePasswordStrength(pwd) {
    const rules = {
      len: pwd.length >= 12,
      upper: /[A-Z]/.test(pwd),
      lower: /[a-z]/.test(pwd),
      num: /[0-9]/.test(pwd),
      special: /[^A-Za-z0-9]/.test(pwd)
    };
    const score = Object.values(rules).filter(Boolean).length;
    let label = 'Too Weak';
    let color = '#dc2626';
    if (score === 5) { label = 'Strong'; color = '#16a34a'; }
    else if (score >= 4) { label = 'Good'; color = '#0284c7'; }
    else if (score >= 2) { label = 'Fair'; color = '#d97706'; }
    return { rules, score, pct: Math.round((score / 5) * 100), label, color, valid: score === 5 };
  }

  function renderAuthScreen() {
    const isSetup = state.auth?.needsSetup;
    root.innerHTML = `
      <div class="container" style="padding:56px 0;">
        <div class="panel-3d card-pad" style="max-width:490px;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="eyebrow-3d">${isSetup ? 'Initial Owner Setup' : 'Secure Admin Portal'}</span>
            <a class="badge-3d" style="text-decoration:none;" href="/#/home">Public Site</a>
          </div>

          <div id="admin-login-view">
            <h1 class="section-title" style="font-size:1.75rem;">
              ${isSetup ? 'Create Owner Administrator' : 'Administrator Sign In'}
            </h1>
            <p class="card-text" style="margin:8px 0 20px;">
              ${isSetup
                ? 'No administrator account exists yet. Create the primary owner account to unlock website management.'
                : 'Public admin registration is disabled. Sign in with your owner or administrator credentials.'}
            </p>
            <form id="auth-form" style="display:grid;gap:14px;">
              ${isSetup ? `
                <div class="form-field">
                  <label class="form-label" for="auth-name">Owner Name</label>
                  <input id="auth-name" class="input-3d" type="text" required placeholder="Founder / Owner Name" />
                </div>` : ''}
              <div class="form-field">
                <label class="form-label" for="auth-email">Administrator Email</label>
                <input id="auth-email" class="input-3d" type="email" required placeholder="owner@aetherishome.com" autocomplete="email" />
              </div>
              <div class="form-field">
                <label class="form-label" for="auth-pass">Password</label>
                <input id="auth-pass" class="input-3d" type="password" required minlength="8" placeholder="Minimum 8 characters" autocomplete="current-password" />
              </div>
              ${!isSetup ? `
                <div style="display:flex;justify-content:flex-end;margin-top:-4px;">
                  <a href="#forgot-password" id="admin-forgot-toggle" style="color:var(--electric-blue-bright);font-weight:600;font-size:0.88rem;text-decoration:underline;cursor:pointer;">Forgot Password?</a>
                </div>
              ` : ''}
              <button type="submit" class="btn-3d btn-3d-primary">
                ${isSetup ? 'Create Owner Account & Enter Portal' : 'Sign In to Admin Portal'}
              </button>
            </form>
          </div>

          ${!isSetup ? `
            <div id="admin-forgot-view" hidden style="display:none;gap:14px;">
              <h1 class="section-title" style="font-size:1.65rem;margin:0;">Owner Password Recovery</h1>
              <p class="card-text" style="margin:0;">
                Enter your registered Administrator Email and the Secure Recovery Code to verify your identity.
              </p>

              <form id="admin-forgot-verify-form" style="display:grid;gap:12px;">
                <div class="form-field">
                  <label class="form-label" for="admin-fg-email">Registered Administrator Email</label>
                  <input id="admin-fg-email" class="input-3d" type="email" required placeholder="owner@aetherishome.com" autocomplete="email" />
                </div>
                <div class="form-field">
                  <label class="form-label" for="admin-fg-code">Secure Recovery Code</label>
                  <div style="display:flex;gap:8px;">
                    <input id="admin-fg-code" class="input-3d" type="password" required placeholder="Enter Recovery Code" autocomplete="off" />
                    <button type="button" class="btn-3d btn-3d-secondary" data-toggle-vis="admin-fg-code" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                  </div>
                </div>
                <div id="admin-fg-error" class="card-text" hidden style="color:#b91c1c;font-size:0.85rem;font-weight:600;margin:0;"></div>
                <button type="submit" class="btn-3d btn-3d-primary">Verify Recovery Code</button>
              </form>

              <form id="admin-forgot-reset-form" hidden style="display:none;gap:12px;">
                <input id="admin-rs-token" type="hidden" />
                <div class="form-field">
                  <label class="form-label" for="admin-rs-pass">New Password</label>
                  <div style="display:flex;gap:8px;">
                    <input id="admin-rs-pass" class="input-3d" type="password" required minlength="12" placeholder="Minimum 12 characters" autocomplete="new-password" />
                    <button type="button" class="btn-3d btn-3d-secondary" data-toggle-vis="admin-rs-pass" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                  </div>
                </div>
                <div class="form-field">
                  <label class="form-label" for="admin-rs-confirm">Confirm New Password</label>
                  <div style="display:flex;gap:8px;">
                    <input id="admin-rs-confirm" class="input-3d" type="password" required minlength="12" placeholder="Re-enter new password" autocomplete="new-password" />
                    <button type="button" class="btn-3d btn-3d-secondary" data-toggle-vis="admin-rs-confirm" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                  </div>
                </div>
                <div style="display:grid;gap:6px;">
                  <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
                    <span>Password Strength</span>
                    <strong id="admin-strength-label">Too Weak</strong>
                  </div>
                  <div class="apk-progress-track"><div id="admin-strength-fill" class="apk-progress-fill" style="width:0%;"></div></div>
                  <div id="admin-strength-rules" class="card-text" style="font-size:0.78rem;margin:2px 0 0;">12+ chars • Uppercase • Lowercase • Number • Special character</div>
                </div>
                <div id="admin-rs-error" class="card-text" hidden style="color:#b91c1c;font-size:0.85rem;font-weight:600;margin:0;"></div>
                <button type="submit" class="btn-3d btn-3d-primary">Reset Password</button>
              </form>

              <div>
                <button type="button" id="admin-fg-back" class="btn-3d btn-3d-secondary" style="width:100%;">Back to Login</button>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    root.querySelectorAll('[data-toggle-vis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-toggle-vis'));
        if (!target) return;
        const isPwd = target.type === 'password';
        target.type = isPwd ? 'text' : 'password';
        btn.textContent = isPwd ? 'Hide' : 'Show';
      });
    });

    const loginView = document.getElementById('admin-login-view');
    const forgotView = document.getElementById('admin-forgot-view');
    document.getElementById('admin-forgot-toggle')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (!loginView || !forgotView) return;
      loginView.hidden = true;
      loginView.style.display = 'none';
      forgotView.hidden = false;
      forgotView.style.display = 'grid';
      const emailVal = document.getElementById('auth-email')?.value.trim();
      if (emailVal) document.getElementById('admin-fg-email').value = emailVal;
    });
    document.getElementById('admin-fg-back')?.addEventListener('click', () => {
      if (!loginView || !forgotView) return;
      forgotView.hidden = true;
      forgotView.style.display = 'none';
      loginView.hidden = false;
      loginView.style.display = 'block';
    });

    document.getElementById('admin-forgot-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('admin-fg-error');
      errEl.hidden = true;
      try {
        const data = await api('/api/admin/forgot-password/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('admin-fg-email').value.trim(),
            recovery_code: document.getElementById('admin-fg-code').value.trim()
          })
        });
        document.getElementById('admin-rs-token').value = data.resetToken;
        document.getElementById('admin-forgot-verify-form').style.display = 'none';
        const resetForm = document.getElementById('admin-forgot-reset-form');
        resetForm.hidden = false;
        resetForm.style.display = 'grid';
        showToast('Recovery code verified. Create your new strong password.');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
        showToast(err.message);
      }
    });

    document.getElementById('admin-rs-pass')?.addEventListener('input', (e) => {
      const s = evaluatePasswordStrength(e.target.value);
      const fill = document.getElementById('admin-strength-fill');
      const label = document.getElementById('admin-strength-label');
      if (fill) { fill.style.width = `${s.pct}%`; fill.style.background = s.color; }
      if (label) { label.textContent = s.label; label.style.color = s.color; }
    });

    document.getElementById('admin-forgot-reset-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('admin-rs-error');
      errEl.hidden = true;
      const new_password = document.getElementById('admin-rs-pass').value;
      const confirm_password = document.getElementById('admin-rs-confirm').value;
      const s = evaluatePasswordStrength(new_password);
      if (!s.valid) {
        errEl.textContent = 'Password must be 12+ characters with uppercase, lowercase, number, and special character.';
        errEl.hidden = false;
        return;
      }
      if (new_password !== confirm_password) {
        errEl.textContent = 'Passwords do not match.';
        errEl.hidden = false;
        return;
      }
      try {
        await api('/api/admin/forgot-password/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reset_token: document.getElementById('admin-rs-token').value,
            new_password,
            confirm_password
          })
        });
        showToast('Password reset successfully. Please sign in with your new password.');
        renderAuthScreen();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
        showToast(err.message);
      }
    });

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const email = document.getElementById('auth-email').value.trim();
        const password = document.getElementById('auth-pass').value;
        if (isSetup) {
          const name = document.getElementById('auth-name').value.trim();
          state.auth = {
            needsSetup: false,
            authenticated: true,
            ...(await api('/api/admin/setup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, email, password })
            }))
          };
          showToast('Owner administrator account created.');
        } else {
          state.auth = {
            needsSetup: false,
            authenticated: true,
            ...(await api('/api/admin/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, password })
            }))
          };
          showToast('Signed in to Admin Portal.');
        }
        await loadTabData('dashboard');
        render();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderDashboardTab() {
    const d = state.dashboard || { metrics: {}, statusBreakdown: [], recentMessages: [], recentContent: [] };
    const m = d.metrics || {};
    const maxCount = Math.max(1, ...(d.statusBreakdown || []).map((x) => x.count));

    return `
      <div class="kpi-grid">
        <div class="card-3d card-pad"><span class="badge-3d">Total Inquiries</span><div class="kpi-value">${m.totalInquiries ?? 0}</div></div>
        <div class="card-3d card-pad"><span class="badge-3d">New Inquiries</span><div class="kpi-value">${m.newInquiries ?? 0}</div></div>
        <div class="card-3d card-pad"><span class="badge-3d">Under Review</span><div class="kpi-value">${m.underReview ?? 0}</div></div>
        <div class="card-3d card-pad"><span class="badge-3d">Quotations</span><div class="kpi-value">${m.quotations ?? 0}</div></div>
        <div class="card-3d card-pad"><span class="badge-3d">Approved Projects</span><div class="kpi-value">${m.approvedProjects ?? 0}</div></div>
        <div class="card-3d card-pad"><span class="badge-3d">Completed</span><div class="kpi-value">${m.completedProjects ?? 0}</div></div>
      </div>

      <div class="grid-2">
        <div class="panel-3d card-pad">
          <h2 class="card-title">Inquiry Status Breakdown</h2>
          ${(d.statusBreakdown || []).length === 0
            ? '<p class="card-text">No customer inquiries recorded yet.</p>'
            : `<div style="display:grid;gap:10px;margin-top:12px;">
                ${d.statusBreakdown.map((s) => `
                  <div class="bar-row">
                    <span>${esc(s.status)}</span>
                    <div class="bar-track"><div class="bar-fill" style="width:${Math.round((s.count / maxCount) * 100)}%;"></div></div>
                    <strong style="text-align:right;">${s.count}</strong>
                  </div>
                `).join('')}
              </div>`}
        </div>

        <div class="panel-3d card-pad">
          <h2 class="card-title">Recent Customer Support Messages</h2>
          ${(d.recentMessages || []).length === 0
            ? '<p class="card-text">No support messages yet.</p>'
            : `<div style="display:grid;gap:10px;margin-top:10px;">
                ${d.recentMessages.map((msg) => `
                  <div style="padding:10px 12px;border-radius:12px;background:rgba(255,255,255,0.65);border:1px solid var(--glass-border);">
                    <div style="display:flex;justify-content:space-between;gap:8px;">
                      <strong>${esc(msg.name)}</strong>
                      <span class="badge-3d">${esc(msg.status)}</span>
                    </div>
                    <div class="card-text" style="font-size:0.84rem;">${esc(msg.subject)} • ${esc(msg.email)}</div>
                  </div>
                `).join('')}
              </div>`}
        </div>
      </div>

      <div class="panel-3d card-pad">
        <h2 class="card-title">Recently Updated Website Content</h2>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;">
          ${(d.recentContent || []).map((rc) => `
            <span class="badge-3d">${esc(rc.key)} • ${esc(rc.updated_at)}</span>
          `).join('')}
        </div>
      </div>

      ${['owner', 'admin'].includes(String(state.auth?.admin?.role || '').toLowerCase()) ? `
        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <h2 class="card-title" style="margin:0;">Security: Recovery Code Settings</h2>
              <p class="card-text" style="margin:4px 0 0;font-size:0.86rem;">Update the hashed password recovery code used for Forgot Password verification.</p>
            </div>
            <span class="badge-3d">PBKDF2-SHA256 Protected</span>
          </div>
          <form id="admin-recovery-code-form" class="grid-3" style="align-items:end;">
            <div class="form-field">
              <label class="form-label" for="rec-curr-pass">Current Admin Password</label>
              <input id="rec-curr-pass" class="input-3d" type="password" required placeholder="Enter current password" />
            </div>
            <div class="form-field">
              <label class="form-label" for="rec-new-code">New Recovery Code</label>
              <input id="rec-new-code" class="input-3d" type="password" required minlength="4" placeholder="New recovery code (4+ chars)" />
            </div>
            <div>
              <button type="submit" class="btn-3d btn-3d-primary" style="width:100%;">Update Recovery Code</button>
            </div>
          </form>
        </div>
      ` : ''}
    `;
  }

  function renderContentTab() {
    const val = (k) => esc(state.content[k]?.draft_value ?? '');
    return `
      <form id="cms-form" class="panel-3d card-pad" style="display:grid;gap:16px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <h2 class="card-title">Website Content Management</h2>
            <p class="card-text">Save drafts, preview on the public site, or publish immediately.</p>
          </div>
          <div class="cta-row">
            <a class="btn-3d btn-3d-secondary" href="/#/home" target="_blank" rel="noopener">Preview Site</a>
            <button type="submit" class="btn-3d btn-3d-secondary">Save Draft</button>
            <button id="cms-publish-btn" type="button" class="btn-3d btn-3d-primary">Save &amp; Publish Live</button>
          </div>
        </div>

        <div class="grid-2">
          <div class="form-field"><label class="form-label">Hero Eyebrow</label><input name="hero_eyebrow" class="input-3d" value="${val('hero_eyebrow')}" /></div>
          <div class="form-field"><label class="form-label">Hero Headline</label><input name="hero_title" class="input-3d" value="${val('hero_title')}" /></div>
        </div>
        <div class="form-field"><label class="form-label">Hero Subtitle</label><textarea name="hero_subtitle" class="textarea-3d" style="min-height:80px;">${val('hero_subtitle')}</textarea></div>
        <div class="grid-2">
          <div class="form-field">
            <label class="form-label">Hero Banner Image URL</label>
            <input id="hero-banner-input" name="hero_banner_url" class="input-3d" value="${val('hero_banner_url')}" placeholder="/uploads/media/..." />
          </div>
          <div class="form-field">
            <label class="form-label">Upload Banner Image</label>
            <input id="hero-banner-upload" type="file" accept=".png,.jpg,.jpeg,.webp" class="input-3d" />
          </div>
        </div>

        <div class="grid-2">
          <div class="form-field"><label class="form-label">About Company</label><textarea name="about_company" class="textarea-3d" style="min-height:84px;">${val('about_company')}</textarea></div>
          <div class="form-field"><label class="form-label">Technology Summary</label><textarea name="technology_summary" class="textarea-3d" style="min-height:84px;">${val('technology_summary')}</textarea></div>
        </div>
        <div class="grid-2">
          <div class="form-field"><label class="form-label">Founder Heading</label><input name="founder_title" class="input-3d" value="${val('founder_title')}" /></div>
          <div class="form-field"><label class="form-label">Footer Tagline</label><input name="footer_tagline" class="input-3d" value="${val('footer_tagline')}" /></div>
        </div>
        <div class="form-field"><label class="form-label">About Founder Bio</label><textarea name="founder_bio" class="textarea-3d" style="min-height:90px;">${val('founder_bio')}</textarea></div>
        <div class="grid-2">
          <div class="form-field"><label class="form-label">Mission</label><textarea name="mission" class="textarea-3d" style="min-height:76px;">${val('mission')}</textarea></div>
          <div class="form-field"><label class="form-label">Vision</label><textarea name="vision" class="textarea-3d" style="min-height:76px;">${val('vision')}</textarea></div>
        </div>
        <div class="grid-2">
          <div class="form-field"><label class="form-label">Voice Assistant Heading</label><input name="voice_assistant_title" class="input-3d" value="${val('voice_assistant_title')}" /></div>
          <div class="form-field"><label class="form-label">Voice Assistant Subtitle</label><input name="voice_assistant_subtitle" class="input-3d" value="${val('voice_assistant_subtitle')}" /></div>
        </div>
        <div class="grid-2">
          <div class="form-field"><label class="form-label">Voice Assistant CTA</label><input name="voice_assistant_cta" class="input-3d" value="${val('voice_assistant_cta')}" /></div>
          <div class="form-field"><label class="form-label">Voice Assistant Photo URL</label><input name="voice_assistant_image_url" class="input-3d" value="${val('voice_assistant_image_url')}" placeholder="/uploads/media/..." /></div>
        </div>
        <div class="grid-2">
          <div class="form-field"><label class="form-label">Schedule Section Heading</label><input name="schedule_section_title" class="input-3d" value="${val('schedule_section_title')}" /></div>
          <div class="form-field"><label class="form-label">Closing Tagline</label><input name="closing_tagline" class="input-3d" value="${val('closing_tagline')}" /></div>
        </div>
        <div class="form-field"><label class="form-label">FAQs (JSON array of {q, a})</label><textarea name="faqs_json" class="textarea-3d" style="min-height:110px;font-family:monospace;font-size:0.84rem;">${val('faqs_json')}</textarea></div>
      </form>
    `;
  }

  function renderCatalogTab() {
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad" style="display:grid;gap:14px;">
          <h2 class="card-title">Services Management</h2>
          <form id="service-form" style="display:grid;gap:10px;">
            <input type="hidden" id="srv-id" />
            <input id="srv-title" class="input-3d" required placeholder="Service Title" />
            <div class="grid-2">
              <input id="srv-cat" class="input-3d" required placeholder="Category (Residential/Commercial)" />
              <input id="srv-order" class="input-3d" type="number" value="1" placeholder="Order" />
            </div>
            <input id="srv-img" class="input-3d" placeholder="Optional Image URL (/uploads/media/...)" />
            <textarea id="srv-desc" class="textarea-3d" style="min-height:80px;" required placeholder="Service description"></textarea>
            <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;">
              <input id="srv-pub" type="checkbox" checked /> Published on public website
            </label>
            <button type="submit" class="btn-3d btn-3d-primary">Save Service</button>
          </form>
          <div style="display:grid;gap:10px;">
            ${state.services.length === 0 ? '<p class="card-text">No custom services added yet (public site shows defaults).</p>' : state.services.map((s) => `
              <div class="card-3d" style="padding:14px;">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <strong>${esc(s.title)}</strong>
                  <span class="badge-3d">${s.published ? 'Published' : 'Draft'} • #${s.display_order}</span>
                </div>
                <p class="card-text" style="margin:6px 0 10px;font-size:0.86rem;">${esc(s.category)} — ${esc(s.description)}</p>
                <div class="cta-row">
                  <button type="button" class="btn-3d btn-3d-secondary" style="min-height:36px;padding:6px 12px;font-size:0.82rem;" data-edit-service="${s.id}">Edit</button>
                  <button type="button" class="btn-3d btn-3d-secondary" style="min-height:36px;padding:6px 12px;font-size:0.82rem;" data-del-service="${s.id}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="panel-3d card-pad" style="display:grid;gap:14px;">
          <h2 class="card-title">Projects Management</h2>
          <form id="project-form" style="display:grid;gap:10px;">
            <input type="hidden" id="prj-id" />
            <input id="prj-title" class="input-3d" required placeholder="Project Title" />
            <input id="prj-cat" class="input-3d" required placeholder="Category (Villa / Commercial / Retrofit)" />
            <div class="grid-2">
              <input id="prj-photo" class="input-3d" placeholder="Photo URL (/uploads/media/...)" />
              <input id="prj-photo-upload" type="file" accept=".png,.jpg,.jpeg,.webp" class="input-3d" />
            </div>
            <textarea id="prj-desc" class="textarea-3d" style="min-height:80px;" required placeholder="Project description"></textarea>
            <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;">
              <input id="prj-pub" type="checkbox" checked /> Published on public website
            </label>
            <button type="submit" class="btn-3d btn-3d-primary">Save Project</button>
          </form>
          <div style="display:grid;gap:10px;">
            ${state.projects.length === 0 ? '<p class="card-text">No projects added yet.</p>' : state.projects.map((p) => `
              <div class="card-3d" style="padding:14px;">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <strong>${esc(p.title)}</strong>
                  <span class="badge-3d">${p.published ? 'Published' : 'Draft'}</span>
                </div>
                <p class="card-text" style="margin:6px 0 10px;font-size:0.86rem;">${esc(p.category)} — ${esc(p.description)}</p>
                <div class="cta-row">
                  <button type="button" class="btn-3d btn-3d-secondary" style="min-height:36px;padding:6px 12px;font-size:0.82rem;" data-edit-project="${p.id}">Edit</button>
                  <button type="button" class="btn-3d btn-3d-secondary" style="min-height:36px;padding:6px 12px;font-size:0.82rem;" data-del-project="${p.id}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderInquiriesTab() {
    const sel = state.selectedInquiry;
    let history = [];
    try { if (sel?.history_json) history = JSON.parse(sel.history_json); } catch (_) {}

    return `
      <div class="panel-3d card-pad" style="display:grid;gap:14px;">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
          <h2 class="card-title">Customer Inquiries (${state.inquiries.length})</h2>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <input id="inq-search" class="input-3d" style="width:200px;min-height:40px;" value="${esc(state.inquirySearch)}" placeholder="Search name, email, phone..." />
            <select id="inq-filter" class="select-3d" style="width:180px;min-height:40px;">
              <option value="">All Statuses</option>
              ${INQUIRY_STATUSES.map((s) => `<option value="${s}" ${state.inquiryFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <select id="inq-sort" class="select-3d" style="width:140px;min-height:40px;">
              <option value="desc" ${state.inquirySort === 'desc' ? 'selected' : ''}>Newest First</option>
              <option value="asc" ${state.inquirySort === 'asc' ? 'selected' : ''}>Oldest First</option>
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr><th>Customer</th><th>Property</th><th>Location &amp; Rooms</th><th>Status</th><th>Date</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${state.inquiries.length === 0
                ? '<tr><td colspan="6" class="card-text">No customer inquiries match your criteria.</td></tr>'
                : state.inquiries.map((inq) => `
                  <tr>
                    <td><strong>${esc(inq.customer_name)}</strong><br><span class="card-text" style="font-size:0.82rem;">${esc(inq.email)} • ${esc(inq.phone)}</span></td>
                    <td>${esc(inq.property_type)}</td>
                    <td>${esc(inq.location)} (${inq.rooms_count} rooms)</td>
                    <td><span class="badge-3d">${esc(inq.status)}</span></td>
                    <td style="font-size:0.82rem;">${esc(inq.created_at)}</td>
                    <td>
                      <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-view-inq="${inq.id}">Manage</button>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      ${sel ? `
        <div class="panel-3d card-pad" style="display:grid;gap:14px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
            <h3 class="card-title">Inquiry #${sel.id} — ${esc(sel.customer_name)}</h3>
            <div class="cta-row">
              <a class="btn-3d btn-3d-secondary" style="min-height:38px;padding:6px 14px;font-size:0.84rem;" href="mailto:${esc(sel.email)}">Email</a>
              ${sel.phone ? `<a class="btn-3d btn-3d-secondary" style="min-height:38px;padding:6px 14px;font-size:0.84rem;" href="tel:${esc(sel.phone)}">Call</a>` : ''}
              <button type="button" class="btn-3d btn-3d-primary" style="min-height:38px;padding:6px 14px;font-size:0.84rem;" data-quote-from-inq="${sel.id}">Create Quotation</button>
            </div>
          </div>
          <p class="card-text"><strong>Required Services:</strong> ${esc(sel.required_services || 'Not specified')}</p>
          <p class="card-text"><strong>Requirements / Message:</strong> ${esc(sel.requirements || sel.message)}</p>
          <form id="inq-update-form" style="display:grid;gap:12px;">
            <div class="grid-2">
              <div class="form-field">
                <label class="form-label">Inquiry Status</label>
                <select id="inq-status" class="select-3d">
                  ${INQUIRY_STATUSES.map((s) => `<option value="${s}" ${sel.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Internal Notes</label>
                <input id="inq-notes" class="input-3d" value="${esc(sel.internal_notes)}" placeholder="Site visit notes, follow-up details..." />
              </div>
            </div>
            <div class="cta-row">
              <button type="submit" class="btn-3d btn-3d-primary">Update Inquiry</button>
              <button type="button" id="inq-delete-btn" class="btn-3d btn-3d-secondary">Delete Inquiry</button>
            </div>
          </form>
          <div>
            <strong style="font-size:0.86rem;">Inquiry History</strong>
            <ul class="bullet-list">${history.map((h) => `<li><strong>${esc(h.status)}</strong> (${esc(h.at)}): ${esc(h.note)}</li>`).join('')}</ul>
          </div>
        </div>
      ` : ''}
    `;
  }

  function renderQuotationsTab() {
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <h2 class="card-title">Create / Edit Custom Quotation</h2>
          <form id="quote-form" style="display:grid;gap:10px;">
            <input type="hidden" id="qt-id" />
            <input type="hidden" id="qt-inq-id" />
            <input id="qt-name" class="input-3d" required placeholder="Customer Name" />
            <div class="grid-2">
              <input id="qt-email" class="input-3d" type="email" required placeholder="Customer Email" />
              <input id="qt-phone" class="input-3d" placeholder="Phone Number" />
            </div>
            <textarea id="qt-reqs" class="textarea-3d" style="min-height:76px;" required placeholder="Project Requirements"></textarea>
            <textarea id="qt-services" class="textarea-3d" style="min-height:76px;" required placeholder="Included Hardware & Services"></textarea>
            <div class="grid-3">
              <input id="qt-amount" class="input-3d" placeholder="Optional Amount (e.g. Custom / INR)" />
              <input id="qt-valid" class="input-3d" type="date" />
              <select id="qt-status" class="select-3d">
                ${QUOTATION_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <input id="qt-notes" class="input-3d" placeholder="Additional Terms / Notes" />
            <button type="submit" class="btn-3d btn-3d-primary">Save Quotation</button>
          </form>
        </div>

        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <h2 class="card-title">Saved Quotations (${state.quotations.length})</h2>
          ${state.quotations.length === 0 ? '<p class="card-text">No quotations created yet.</p>' : state.quotations.map((q) => `
            <div class="card-3d" style="padding:14px;">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong>${esc(q.quote_number)} — ${esc(q.customer_name)}</strong>
                <span class="badge-3d">${esc(q.status)}</span>
              </div>
              <p class="card-text" style="margin:6px 0 10px;font-size:0.86rem;">${esc(q.service_details)}</p>
              <div class="cta-row">
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-print-quote="${q.id}">Document / Print</button>
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-edit-quote="${q.id}">Edit</button>
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-del-quote="${q.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n) return '0 KB';
    if (n >= 1048576) return `${(n / 1048576).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(n / 1024))} KB`;
  }

  function uploadWithProgress(url, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => {
        let json = {};
        try { json = JSON.parse(xhr.responseText || '{}'); } catch { /* ignore */ }
        if (xhr.status >= 200 && xhr.status < 300 && json.success) {
          resolve(json.data);
        } else {
          reject(new Error(json.error || `Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading APK.'));
      xhr.send(formData);
    });
  }

  function renderApksTab() {
    const apks = state.apks || [];
    const publishedApks = apks.filter((a) => a.published);
    const latestPublished = publishedApks.find((a) => a.is_latest) || publishedApks[0] || null;
    const totalDownloads = apks.reduce((sum, a) => sum + Number(a.download_count || 0), 0);
    const lastUpdatedRaw = apks
      .map((a) => a.updated_at || a.uploaded_at || '')
      .filter(Boolean)
      .sort()
      .reverse()[0];
    const lastUpdated = lastUpdatedRaw ? lastUpdatedRaw.slice(0, 10) : '—';
    const nextCode = apks.reduce((mx, a) => Math.max(mx, Number(a.version_code || 0)), 0) + 1;
    const todayStr = new Date().toISOString().slice(0, 10);
    const ed = state.editingApk;

    return `
      <div style="display:grid;gap:20px;">
        <div class="kpi-grid">
          <div class="panel-3d card-pad">
            <span class="badge-3d">Total APK Releases</span>
            <div class="kpi-value">${apks.length}</div>
          </div>
          <div class="panel-3d card-pad">
            <span class="badge-3d">Current Latest Version</span>
            <div class="kpi-value" style="font-size:1.45rem;">${latestPublished ? `v${esc(latestPublished.version)}` : 'None'}</div>
            <div class="card-text" style="font-size:0.8rem;margin-top:4px;">${latestPublished ? `Code ${esc(latestPublished.version_code || 1)}` : 'No published build'}</div>
          </div>
          <div class="panel-3d card-pad">
            <span class="badge-3d">Published Application</span>
            <div class="kpi-value" style="font-size:1.15rem;line-height:1.3;">${latestPublished ? esc(latestPublished.app_name || 'UniSpace Automation') : 'Unavailable'}</div>
            <div class="card-text" style="font-size:0.8rem;margin-top:4px;">${publishedApks.length} published release${publishedApks.length === 1 ? '' : 's'}</div>
          </div>
          <div class="panel-3d card-pad">
            <span class="badge-3d">Total Downloads</span>
            <div class="kpi-value">${totalDownloads}</div>
          </div>
          <div class="panel-3d card-pad">
            <span class="badge-3d">Last Updated Date</span>
            <div class="kpi-value" style="font-size:1.35rem;">${esc(lastUpdated)}</div>
          </div>
        </div>

        <div class="panel-3d card-pad" style="display:grid;gap:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <h2 class="card-title" style="margin:0;">Upload New Application</h2>
              <p class="card-text" style="margin:4px 0 0;font-size:0.86rem;">Upload a signed Android <code>.apk</code> package to Supabase Storage (<code>unispace-apk-releases</code>).</p>
            </div>
            <span class="badge-3d">Release Date: ${todayStr}</span>
          </div>

          <form id="apk-form" style="display:grid;gap:14px;">
            <div id="apk-dropzone" class="apk-dropzone" tabindex="0" role="button" aria-label="Drag and drop APK file or browse">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="color:var(--electric-blue-bright);">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              <strong id="apk-drop-title">Drag &amp; Drop your .apk file here</strong>
              <span id="apk-file-meta" class="card-text" style="font-size:0.84rem;margin:0;">Only signed Android .apk archives are accepted</span>
              <button type="button" id="apk-browse-btn" class="btn-3d btn-3d-secondary" style="min-height:36px;padding:6px 14px;font-size:0.84rem;">Browse Files</button>
              <input id="apk-file" type="file" accept=".apk,application/vnd.android.package-archive" hidden />
            </div>

            <div class="grid-2">
              <div class="form-field">
                <label class="form-label" for="apk-app-name">Application Name</label>
                <input id="apk-app-name" class="input-3d" required value="UniSpace Automation" placeholder="UniSpace Automation" />
              </div>
              <div class="form-field">
                <label class="form-label" for="apk-title">Release Title</label>
                <input id="apk-title" class="input-3d" placeholder="e.g. Stability & Remote Sync Update" />
              </div>
            </div>

            <div class="grid-3">
              <div class="form-field">
                <label class="form-label" for="apk-version">Version Name</label>
                <input id="apk-version" class="input-3d" required placeholder="e.g. 1.0.1" />
              </div>
              <div class="form-field">
                <label class="form-label" for="apk-version-code">Version Code</label>
                <input id="apk-version-code" class="input-3d" type="number" min="1" required value="${nextCode}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="apk-calc-size">APK File Size</label>
                <input id="apk-calc-size" class="input-3d" readonly value="Auto-calculated on select" />
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="apk-desc">Short Summary (for Client Portal)</label>
              <input id="apk-desc" class="input-3d" placeholder="Companion Android app for UniSpace smart home control" />
            </div>

            <div class="form-field">
              <label class="form-label" for="apk-notes">Release Notes / What's New</label>
              <textarea id="apk-notes" class="textarea-3d" style="min-height:84px;" placeholder="Describe new features, improvements, and bug fixes..."></textarea>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;">
              <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;cursor:pointer;">
                <input type="radio" name="apk-publish-mode" value="publish" checked /> Publish Now
              </label>
              <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;cursor:pointer;">
                <input type="radio" name="apk-publish-mode" value="draft" /> Save as Draft
              </label>
              <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;cursor:pointer;">
                <input id="apk-latest" type="checkbox" checked /> Set as Latest Published Release
              </label>
            </div>

            <div id="apk-upload-progress" class="apk-progress-wrap" hidden>
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
                <span id="apk-progress-label">Uploading APK...</span>
                <strong id="apk-progress-pct">0%</strong>
              </div>
              <div class="apk-progress-track"><div id="apk-progress-fill" class="apk-progress-fill"></div></div>
            </div>

            <div id="apk-upload-status" class="card-text" style="margin:0;font-size:0.86rem;" hidden></div>

            <div class="cta-row">
              <button type="submit" id="apk-submit-btn" class="btn-3d btn-3d-primary">Upload APK Release</button>
            </div>
          </form>
        </div>

        ${ed ? `
          <div class="panel-3d card-pad" style="display:grid;gap:12px;border:1px solid var(--electric-blue);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <h2 class="card-title" style="margin:0;">Edit Release Details — v${esc(ed.version)}</h2>
              <button type="button" id="apk-edit-cancel" class="btn-3d btn-3d-secondary apk-action-btn">Close</button>
            </div>
            <form id="apk-edit-form" style="display:grid;gap:12px;">
              <div class="grid-2">
                <div class="form-field">
                  <label class="form-label" for="edit-apk-app-name">Application Name</label>
                  <input id="edit-apk-app-name" class="input-3d" required value="${esc(ed.app_name || 'UniSpace Automation')}" />
                </div>
                <div class="form-field">
                  <label class="form-label" for="edit-apk-title">Release Title</label>
                  <input id="edit-apk-title" class="input-3d" value="${esc(ed.release_title || '')}" />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-field">
                  <label class="form-label" for="edit-apk-version">Version Name</label>
                  <input id="edit-apk-version" class="input-3d" required value="${esc(ed.version)}" />
                </div>
                <div class="form-field">
                  <label class="form-label" for="edit-apk-code">Version Code</label>
                  <input id="edit-apk-code" class="input-3d" type="number" min="1" required value="${esc(ed.version_code || 1)}" />
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="edit-apk-desc">Short Summary</label>
                <input id="edit-apk-desc" class="input-3d" value="${esc(ed.description || '')}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="edit-apk-notes">Release Notes</label>
                <textarea id="edit-apk-notes" class="textarea-3d" style="min-height:80px;">${esc(ed.release_notes || '')}</textarea>
              </div>
              <div style="display:flex;gap:18px;flex-wrap:wrap;">
                <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;"><input id="edit-apk-pub" type="checkbox" ${ed.published ? 'checked' : ''} /> Published</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:0.9rem;"><input id="edit-apk-latest" type="checkbox" ${ed.is_latest ? 'checked' : ''} /> Latest Published Release</label>
              </div>
              <div class="cta-row">
                <button type="submit" class="btn-3d btn-3d-primary">Save Release Changes</button>
              </div>
            </form>
          </div>
        ` : ''}

        <div class="panel-3d card-pad" style="display:grid;gap:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <h2 class="card-title" style="margin:0;">Application Release Management (${apks.length})</h2>
            <input id="apk-replace-file" type="file" accept=".apk,application/vnd.android.package-archive" hidden />
          </div>
          ${apks.length === 0 ? '<p class="card-text">No APK releases uploaded yet.</p>' : `
            <div class="table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Application Name</th>
                    <th>File Size</th>
                    <th>Release Date</th>
                    <th>Status</th>
                    <th>Downloads</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${apks.map((a) => `
                    <tr>
                      <td>
                        <strong>v${esc(a.version)}</strong>
                        <div class="card-text" style="font-size:0.78rem;margin:2px 0 0;">Code ${esc(a.version_code || 1)}${a.release_title ? ` • ${esc(a.release_title)}` : ''}</div>
                      </td>
                      <td>${esc(a.app_name || 'UniSpace Automation')}</td>
                      <td>${formatBytes(a.file_size)}</td>
                      <td>${esc(String(a.uploaded_at || '').slice(0, 10) || '—')}</td>
                      <td>
                        <div style="display:flex;flex-wrap:wrap;gap:6px;">
                          <span class="status-pill ${a.published ? 'is-published' : 'is-draft'}">${a.published ? 'Published' : 'Draft'}</span>
                          ${a.is_latest && a.published ? '<span class="status-pill is-latest">Latest</span>' : ''}
                        </div>
                      </td>
                      <td><strong>${esc(a.download_count || 0)}</strong></td>
                      <td>
                        <div class="apk-actions-row">
                          <button type="button" class="btn-3d btn-3d-secondary apk-action-btn" data-toggle-apk-pub="${a.id}">${a.published ? 'Unpublish' : 'Publish'}</button>
                          ${a.published && !a.is_latest ? `<button type="button" class="btn-3d btn-3d-secondary apk-action-btn" data-latest-apk="${a.id}">Set Latest</button>` : ''}
                          <button type="button" class="btn-3d btn-3d-secondary apk-action-btn" data-edit-apk="${a.id}">Edit</button>
                          <button type="button" class="btn-3d btn-3d-secondary apk-action-btn" data-replace-apk="${a.id}">Replace APK</button>
                          <a class="btn-3d btn-3d-secondary apk-action-btn" href="/api/admin/apks/${a.id}/download" download="UniSpaceAutomation-v${esc(a.version)}.apk">Download</a>
                          <button type="button" class="btn-3d btn-3d-secondary apk-action-btn" data-del-apk="${a.id}">Delete</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderSupportTab() {
    const val = (k) => esc(state.content[k]?.draft_value ?? '');
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;">
            <h2 class="card-title">Support Requests (${state.support.length})</h2>
            <div style="display:flex;gap:8px;">
              <input id="sup-search" class="input-3d" style="width:150px;min-height:38px;" value="${esc(state.supportSearch)}" placeholder="Search..." />
              <select id="sup-filter" class="select-3d" style="width:130px;min-height:38px;">
                <option value="">All</option>
                ${SUPPORT_STATUSES.map((s) => `<option value="${s}" ${state.supportFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>
          ${state.support.length === 0 ? '<p class="card-text">No support requests found.</p>' : state.support.map((sr) => `
            <div class="card-3d" style="padding:14px;display:grid;gap:8px;">
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <strong>${esc(sr.name)} — ${esc(sr.subject)}</strong>
                <span class="badge-3d">${esc(sr.status)}</span>
              </div>
              <p class="card-text" style="font-size:0.86rem;">${esc(sr.email)} • ${esc(sr.message)}</p>
              <div class="grid-2">
                <select class="select-3d" style="min-height:38px;" data-sup-status="${sr.id}">
                  ${SUPPORT_STATUSES.map((st) => `<option value="${st}" ${sr.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
                <input class="input-3d" style="min-height:38px;" data-sup-notes="${sr.id}" value="${esc(sr.admin_notes)}" placeholder="Admin notes..." />
              </div>
              <div class="cta-row">
                <button type="button" class="btn-3d btn-3d-primary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-save-sup="${sr.id}">Save</button>
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-del-sup="${sr.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>

        <form id="contact-settings-form" class="panel-3d card-pad" style="display:grid;gap:12px;">
          <h2 class="card-title">Public Contact &amp; Social Links</h2>
          <div class="form-field"><label class="form-label">Business Email</label><input name="contact_email" class="input-3d" value="${val('contact_email')}" /></div>
          <div class="form-field"><label class="form-label">Phone Number</label><input name="contact_phone" class="input-3d" value="${val('contact_phone')}" /></div>
          <div class="form-field"><label class="form-label">Business Address</label><input name="contact_address" class="input-3d" value="${val('contact_address')}" /></div>
          <div class="form-field"><label class="form-label">Social Links JSON</label><textarea name="social_links" class="textarea-3d" style="min-height:80px;font-family:monospace;font-size:0.84rem;">${val('social_links')}</textarea></div>
          <button type="submit" class="btn-3d btn-3d-primary">Save &amp; Publish Contact Info</button>
        </form>
      </div>
    `;
  }

  function renderClientsTab() {
    const q = state.clientSearch.trim().toLowerCase();
    const filtered = state.clients.filter((c) => {
      if (state.clientFilter && c.status !== state.clientFilter) return false;
      if (!q) return true;
      return [c.client_id, c.full_name, c.email, c.phone, c.location].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });

    return `
      <div class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <h2 class="card-title">Create / Edit Client Account</h2>
          <p class="card-text" style="font-size:0.86rem;">
            Assign a Unique Client ID, registered email, and initial password. Share credentials privately with the client.
          </p>
          <form id="client-admin-form" style="display:grid;gap:10px;">
            <input type="hidden" id="cl-id" />
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="cl-client-id" class="input-3d" required placeholder="Unique Client ID (e.g. CL-2026-1042)" style="flex:1;" />
              <button type="button" id="cl-gen-id" class="btn-3d btn-3d-secondary" style="white-space:nowrap;">Generate ID</button>
            </div>
            <input id="cl-name" class="input-3d" required placeholder="Client Full Name" />
            <div class="grid-2">
              <input id="cl-email" class="input-3d" type="email" required placeholder="Registered Email Address" />
              <input id="cl-phone" class="input-3d" placeholder="Phone Number" />
            </div>
            <div class="grid-2">
              <input id="cl-location" class="input-3d" placeholder="City / Installation Location" />
              <select id="cl-status" class="select-3d">
                ${CLIENT_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <textarea id="cl-install" class="textarea-3d" style="min-height:72px;" placeholder="Installation Details &amp; Configured Rooms / Modes"></textarea>
            <input id="cl-password" class="input-3d" type="password" placeholder="Password (required for new account; leave blank to keep existing)" />
            <div class="cta-row">
              <button type="submit" class="btn-3d btn-3d-primary">Save Client Account</button>
              <button type="button" id="cl-reset-form" class="btn-3d btn-3d-secondary">Clear Form</button>
            </div>
          </form>
        </div>

        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
            <h2 class="card-title">Client Accounts (${filtered.length})</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input id="cl-search" class="input-3d" style="min-height:36px;padding:6px 10px;width:180px;" placeholder="Search ID, name, email..." value="${esc(state.clientSearch)}" />
              <select id="cl-filter" class="select-3d" style="min-height:36px;padding:6px 10px;width:auto;">
                <option value="">All Statuses</option>
                ${CLIENT_STATUSES.map((s) => `<option value="${s}" ${state.clientFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>

          ${filtered.length === 0 ? '<p class="card-text">No client accounts found.</p>' : filtered.map((c) => `
            <div class="card-3d" style="padding:14px;display:grid;gap:8px;">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
                <div>
                  <strong>${esc(c.full_name)}</strong>
                  <div style="font-size:0.82rem;color:var(--text-muted);">ID: <code>${esc(c.client_id)}</code> • ${esc(c.email)}</div>
                </div>
                <span class="badge-3d">${esc(c.status)}</span>
              </div>
              ${c.location || c.phone ? `<div style="font-size:0.82rem;color:var(--text-muted);">${esc(c.phone || '')}${c.phone && c.location ? ' • ' : ''}${esc(c.location || '')}</div>` : ''}
              ${c.installation_details ? `<p class="card-text" style="margin:0;font-size:0.84rem;">${esc(c.installation_details)}</p>` : ''}
              <div class="cta-row">
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-edit-client="${c.id}">Edit / Reset Password</button>
                ${c.status === 'Active'
                  ? `<button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-status-client="${c.id}" data-next-status="Suspended">Suspend</button>`
                  : `<button type="button" class="btn-3d btn-3d-primary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-status-client="${c.id}" data-next-status="Active">Activate</button>`
                }
                <button type="button" class="btn-3d btn-3d-secondary" style="min-height:34px;padding:6px 12px;font-size:0.8rem;" data-del-client="${c.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function render() {
    if (!state.auth?.authenticated) {
      renderAuthScreen();
      return;
    }

    const pkgIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 9.4l-9-5.19"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>';
    const tabs = [
      ['dashboard', 'Dashboard'],
      ['content', 'Website Content'],
      ['catalog', 'Services & Projects'],
      ['inquiries', 'Customer Inquiries'],
      ['quotations', 'Quotations'],
      ['apks', 'Application Management', pkgIcon],
      ['clients', 'Client Accounts'],
      ['support', 'Support & Contact']
    ];

    let bodyHtml = '';
    if (state.tab === 'dashboard') bodyHtml = renderDashboardTab();
    else if (state.tab === 'content') bodyHtml = renderContentTab();
    else if (state.tab === 'catalog') bodyHtml = renderCatalogTab();
    else if (state.tab === 'inquiries') bodyHtml = renderInquiriesTab();
    else if (state.tab === 'quotations') bodyHtml = renderQuotationsTab();
    else if (state.tab === 'apks') bodyHtml = renderApksTab();
    else if (state.tab === 'clients') bodyHtml = renderClientsTab();
    else if (state.tab === 'support') bodyHtml = renderSupportTab();

    root.innerHTML = `
      <div class="admin-shell">
        <aside class="panel-3d admin-sidebar">
          <div class="brand">
            <span class="brand-mark">UA</span>
            <span class="brand-wordmark">
              <span class="brand-primary">UniSpace</span>
              <span class="brand-secondary">Automation</span>
            </span>
          </div>
          <nav class="admin-nav" aria-label="Admin sections">
            ${tabs.map(([id, label, icon]) => `
              <button type="button" class="admin-nav-btn ${state.tab === id ? 'is-active' : ''}" data-admin-tab="${id}">${icon || ''}${label}</button>
            `).join('')}
          </nav>
          <div style="margin-top:auto;display:grid;gap:8px;">
            <a class="btn-3d btn-3d-secondary" href="/#/home">View Public Website</a>
            <button id="admin-logout-btn" type="button" class="btn-3d btn-3d-secondary">Sign Out</button>
          </div>
        </aside>

        <main class="admin-main">
          <header class="panel-3d admin-topbar">
            <div>
              <div class="eyebrow-3d">${esc(state.auth.admin?.role || 'owner')}</div>
              <div style="font-weight:700;margin-top:4px;">${esc(state.auth.admin?.name || 'Administrator')} (${esc(state.auth.admin?.email || '')})</div>
            </div>
            <span class="badge-3d">Glacier Blue CMS</span>
          </header>
          ${bodyHtml}
        </main>
      </div>
    `;

    bindAdminEvents();
  }

  function bindAdminEvents() {
    root.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.tab = btn.getAttribute('data-admin-tab');
        state.selectedInquiry = null;
        await loadTabData(state.tab);
        render();
      });
    });

    document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
      await api('/api/admin/logout', { method: 'POST' });
      state.auth = { ...state.auth, authenticated: false, admin: null };
      render();
      showToast('Signed out.');
    });

    // Security: Recovery Code Update
    document.getElementById('admin-recovery-code-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/admin/recovery-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            current_password: document.getElementById('rec-curr-pass').value,
            new_recovery_code: document.getElementById('rec-new-code').value.trim()
          })
        });
        document.getElementById('rec-curr-pass').value = '';
        document.getElementById('rec-new-code').value = '';
        showToast('Recovery code updated securely.');
      } catch (err) {
        showToast(err.message);
      }
    });

    // Content CMS
    const cmsForm = document.getElementById('cms-form');
    if (cmsForm) {
      const saveContent = async (publish) => {
        const updates = {};
        new FormData(cmsForm).forEach((v, k) => { updates[k] = v; });
        await api('/api/admin/content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates, publish })
        });
        showToast(publish ? 'Website content saved & published live!' : 'Draft saved.');
      };
      cmsForm.addEventListener('submit', async (e) => { e.preventDefault(); await saveContent(false); });
      document.getElementById('cms-publish-btn')?.addEventListener('click', () => saveContent(true));
      document.getElementById('hero-banner-upload')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('image', file);
        const res = await api('/api/admin/media', { method: 'POST', body: fd });
        document.getElementById('hero-banner-input').value = res.url;
        showToast('Banner uploaded. Click Save & Publish Live to apply.');
      });
    }

    // Services & Projects
    const srvForm = document.getElementById('service-form');
    if (srvForm) {
      srvForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('srv-id').value;
        const payload = {
          title: document.getElementById('srv-title').value,
          category: document.getElementById('srv-cat').value,
          display_order: Number(document.getElementById('srv-order').value || 0),
          image_url: document.getElementById('srv-img').value,
          description: document.getElementById('srv-desc').value,
          published: document.getElementById('srv-pub').checked
        };
        await api(id ? `/api/admin/services/${id}` : '/api/admin/services', {
          method: id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        await loadTabData('catalog');
        render();
        showToast('Service saved.');
      });
      root.querySelectorAll('[data-edit-service]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = state.services.find((x) => x.id === Number(b.getAttribute('data-edit-service')));
          if (!s) return;
          document.getElementById('srv-id').value = s.id;
          document.getElementById('srv-title').value = s.title;
          document.getElementById('srv-cat').value = s.category;
          document.getElementById('srv-order').value = s.display_order;
          document.getElementById('srv-img').value = s.image_url;
          document.getElementById('srv-desc').value = s.description;
          document.getElementById('srv-pub').checked = !!s.published;
        });
      });
      root.querySelectorAll('[data-del-service]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!await askConfirm('Delete this service permanently?')) return;
          await api(`/api/admin/services/${b.getAttribute('data-del-service')}`, { method: 'DELETE' });
          await loadTabData('catalog');
          render();
          showToast('Service deleted.');
        });
      });
    }

    const prjForm = document.getElementById('project-form');
    if (prjForm) {
      document.getElementById('prj-photo-upload')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('image', file);
        const res = await api('/api/admin/media', { method: 'POST', body: fd });
        document.getElementById('prj-photo').value = res.url;
        showToast('Project photo uploaded.');
      });
      prjForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('prj-id').value;
        const payload = {
          title: document.getElementById('prj-title').value,
          category: document.getElementById('prj-cat').value,
          photo_url: document.getElementById('prj-photo').value,
          description: document.getElementById('prj-desc').value,
          published: document.getElementById('prj-pub').checked
        };
        await api(id ? `/api/admin/projects/${id}` : '/api/admin/projects', {
          method: id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        await loadTabData('catalog');
        render();
        showToast('Project saved.');
      });
      root.querySelectorAll('[data-edit-project]').forEach((b) => {
        b.addEventListener('click', () => {
          const p = state.projects.find((x) => x.id === Number(b.getAttribute('data-edit-project')));
          if (!p) return;
          document.getElementById('prj-id').value = p.id;
          document.getElementById('prj-title').value = p.title;
          document.getElementById('prj-cat').value = p.category;
          document.getElementById('prj-photo').value = p.photo_url;
          document.getElementById('prj-desc').value = p.description;
          document.getElementById('prj-pub').checked = !!p.published;
        });
      });
      root.querySelectorAll('[data-del-project]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!await askConfirm('Delete this project permanently?')) return;
          await api(`/api/admin/projects/${b.getAttribute('data-del-project')}`, { method: 'DELETE' });
          await loadTabData('catalog');
          render();
          showToast('Project deleted.');
        });
      });
    }

    // Inquiries
    document.getElementById('inq-search')?.addEventListener('change', async (e) => {
      state.inquirySearch = e.target.value;
      await loadTabData('inquiries');
      render();
    });
    document.getElementById('inq-filter')?.addEventListener('change', async (e) => {
      state.inquiryFilter = e.target.value;
      await loadTabData('inquiries');
      render();
    });
    document.getElementById('inq-sort')?.addEventListener('change', async (e) => {
      state.inquirySort = e.target.value;
      await loadTabData('inquiries');
      render();
    });
    root.querySelectorAll('[data-view-inq]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedInquiry = state.inquiries.find((x) => x.id === Number(b.getAttribute('data-view-inq'))) || null;
        render();
      });
    });
    document.getElementById('inq-update-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await api(`/api/admin/inquiries/${state.selectedInquiry.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: document.getElementById('inq-status').value,
          internal_notes: document.getElementById('inq-notes').value
        })
      });
      await loadTabData('inquiries');
      state.selectedInquiry = state.inquiries.find((x) => x.id === state.selectedInquiry.id) || null;
      render();
      showToast('Inquiry updated.');
    });
    document.getElementById('inq-delete-btn')?.addEventListener('click', async () => {
      if (!await askConfirm('Delete this customer inquiry permanently?')) return;
      await api(`/api/admin/inquiries/${state.selectedInquiry.id}`, { method: 'DELETE' });
      state.selectedInquiry = null;
      await loadTabData('inquiries');
      render();
      showToast('Inquiry deleted.');
    });
    root.querySelectorAll('[data-quote-from-inq]').forEach((b) => {
      b.addEventListener('click', async () => {
        const inq = state.inquiries.find((x) => x.id === Number(b.getAttribute('data-quote-from-inq')));
        state.tab = 'quotations';
        await loadTabData('quotations');
        render();
        if (inq) {
          document.getElementById('qt-inq-id').value = inq.id;
          document.getElementById('qt-name').value = inq.customer_name;
          document.getElementById('qt-email').value = inq.email;
          document.getElementById('qt-phone').value = inq.phone;
          document.getElementById('qt-reqs').value = inq.requirements || inq.message;
          document.getElementById('qt-services').value = inq.required_services || inq.property_type;
        }
      });
    });

    // Quotations
    document.getElementById('quote-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('qt-id').value;
      const payload = {
        inquiry_id: document.getElementById('qt-inq-id').value || null,
        customer_name: document.getElementById('qt-name').value,
        customer_email: document.getElementById('qt-email').value,
        customer_phone: document.getElementById('qt-phone').value,
        project_requirements: document.getElementById('qt-reqs').value,
        service_details: document.getElementById('qt-services').value,
        optional_amount: document.getElementById('qt-amount').value,
        validity_date: document.getElementById('qt-valid').value,
        status: document.getElementById('qt-status').value,
        notes: document.getElementById('qt-notes').value
      };
      await api(id ? `/api/admin/quotations/${id}` : '/api/admin/quotations', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      await loadTabData('quotations');
      render();
      showToast('Quotation saved.');
    });
    root.querySelectorAll('[data-edit-quote]').forEach((b) => {
      b.addEventListener('click', () => {
        const q = state.quotations.find((x) => x.id === Number(b.getAttribute('data-edit-quote')));
        if (!q) return;
        document.getElementById('qt-id').value = q.id;
        document.getElementById('qt-inq-id').value = q.inquiry_id || '';
        document.getElementById('qt-name').value = q.customer_name;
        document.getElementById('qt-email').value = q.customer_email;
        document.getElementById('qt-phone').value = q.customer_phone;
        document.getElementById('qt-reqs').value = q.project_requirements;
        document.getElementById('qt-services').value = q.service_details;
        document.getElementById('qt-amount').value = q.optional_amount;
        document.getElementById('qt-valid').value = q.validity_date;
        document.getElementById('qt-status').value = q.status;
        document.getElementById('qt-notes').value = q.notes;
      });
    });
    root.querySelectorAll('[data-del-quote]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!await askConfirm('Delete this quotation?')) return;
        await api(`/api/admin/quotations/${b.getAttribute('data-del-quote')}`, { method: 'DELETE' });
        await loadTabData('quotations');
        render();
        showToast('Quotation deleted.');
      });
    });
    root.querySelectorAll('[data-print-quote]').forEach((b) => {
      b.addEventListener('click', () => {
        const q = state.quotations.find((x) => x.id === Number(b.getAttribute('data-print-quote')));
        if (!q) return;
        const win = window.open('', '_blank', 'width=820,height=700');
        win.document.write(`
          <html><head><title>${esc(q.quote_number)}</title>
          <style>body{font-family:sans-serif;padding:36px;color:#263B4D;background:#F2F9FD;} .box{background:#fff;padding:28px;border-radius:16px;border:1px solid #8ECDF0;}</style>
          </head><body><div class="box">
          <h1>UniSpace Automation — Custom Quotation</h1>
          <p><strong>Quote #:</strong> ${esc(q.quote_number)} | <strong>Status:</strong> ${esc(q.status)} | <strong>Valid Until:</strong> ${esc(q.validity_date || '30 days')}</p>
          <p><strong>Prepared For:</strong> ${esc(q.customer_name)} (${esc(q.customer_email)} ${esc(q.customer_phone)})</p>
          <hr/><h3>Project Requirements</h3><p>${esc(q.project_requirements)}</p>
          <h3>Included Hardware &amp; Services</h3><p>${esc(q.service_details)}</p>
          ${q.optional_amount ? `<h3>Estimated Investment</h3><p><strong>${esc(q.optional_amount)}</strong></p>` : ''}
          ${q.notes ? `<h3>Notes</h3><p>${esc(q.notes)}</p>` : ''}
          <button onclick="window.print()">Print / Save PDF</button>
          </div></body></html>
        `);
        win.document.close();
      });
    });

    // APK Releases (Application Management)
    const dropzone = document.getElementById('apk-dropzone');
    const fileInput = document.getElementById('apk-file');
    const browseBtn = document.getElementById('apk-browse-btn');
    const setSelectedApk = (file) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.apk')) {
        showToast('Invalid file type. Only .apk files are allowed.');
        return;
      }
      state.pendingApkFile = file;
      const titleEl = document.getElementById('apk-drop-title');
      const metaEl = document.getElementById('apk-file-meta');
      const sizeInput = document.getElementById('apk-calc-size');
      if (titleEl) titleEl.textContent = file.name;
      if (metaEl) metaEl.textContent = `Selected • ${formatBytes(file.size)}`;
      if (sizeInput) sizeInput.value = `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`;
      dropzone?.classList.add('has-file');
    };
    browseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput?.click();
    });
    dropzone?.addEventListener('click', () => fileInput?.click());
    dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f) setSelectedApk(f);
    });
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (f) setSelectedApk(f);
    });

    document.getElementById('apk-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = state.pendingApkFile || fileInput?.files?.[0];
      if (!f) { showToast('Please select or drop an .apk file.'); return; }
      if (!f.name.toLowerCase().endsWith('.apk')) { showToast('Only .apk files are allowed.'); return; }
      const publishMode = root.querySelector('input[name="apk-publish-mode"]:checked')?.value || 'publish';
      const fd = new FormData();
      fd.append('app_name', document.getElementById('apk-app-name').value.trim());
      fd.append('release_title', document.getElementById('apk-title').value.trim());
      fd.append('version', document.getElementById('apk-version').value.trim());
      fd.append('version_code', document.getElementById('apk-version-code').value.trim());
      fd.append('description', document.getElementById('apk-desc').value.trim());
      fd.append('release_notes', document.getElementById('apk-notes').value.trim());
      fd.append('published', String(publishMode === 'publish'));
      fd.append('is_latest', String(document.getElementById('apk-latest').checked && publishMode === 'publish'));
      fd.append('apk', f);

      const progWrap = document.getElementById('apk-upload-progress');
      const progFill = document.getElementById('apk-progress-fill');
      const progPct = document.getElementById('apk-progress-pct');
      const statusEl = document.getElementById('apk-upload-status');
      const submitBtn = document.getElementById('apk-submit-btn');
      if (progWrap) progWrap.hidden = false;
      if (statusEl) statusEl.hidden = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        await uploadWithProgress('/api/admin/apks', fd, (pct) => {
          if (progFill) progFill.style.width = `${pct}%`;
          if (progPct) progPct.textContent = `${pct}%`;
        });
        state.pendingApkFile = null;
        await loadTabData('apks');
        render();
        showToast('APK release uploaded and saved!');
      } catch (err) {
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.style.color = '#b91c1c';
          statusEl.textContent = err.message;
        }
        showToast(err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    root.querySelectorAll('[data-toggle-apk-pub]').forEach((b) => {
      b.addEventListener('click', async () => {
        const a = state.apks.find((x) => x.id === Number(b.getAttribute('data-toggle-apk-pub')));
        await api(`/api/admin/apks/${a.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ published: !a.published, is_latest: !a.published ? true : false })
        });
        await loadTabData('apks');
        render();
        showToast(!a.published ? `Published v${a.version} to Client Portal!` : `Unpublished v${a.version}.`);
      });
    });

    root.querySelectorAll('[data-latest-apk]').forEach((b) => {
      b.addEventListener('click', async () => {
        await api(`/api/admin/apks/${b.getAttribute('data-latest-apk')}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_latest: true, published: true })
        });
        await loadTabData('apks');
        render();
        showToast('Updated latest published APK release.');
      });
    });

    root.querySelectorAll('[data-edit-apk]').forEach((b) => {
      b.addEventListener('click', () => {
        const a = state.apks.find((x) => x.id === Number(b.getAttribute('data-edit-apk')));
        state.editingApk = a ? { ...a } : null;
        render();
      });
    });

    document.getElementById('apk-edit-cancel')?.addEventListener('click', () => {
      state.editingApk = null;
      render();
    });

    document.getElementById('apk-edit-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.editingApk) return;
      try {
        await api(`/api/admin/apks/${state.editingApk.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_name: document.getElementById('edit-apk-app-name').value.trim(),
            release_title: document.getElementById('edit-apk-title').value.trim(),
            version: document.getElementById('edit-apk-version').value.trim(),
            version_code: Number(document.getElementById('edit-apk-code').value),
            description: document.getElementById('edit-apk-desc').value.trim(),
            release_notes: document.getElementById('edit-apk-notes').value.trim(),
            published: document.getElementById('edit-apk-pub').checked,
            is_latest: document.getElementById('edit-apk-latest').checked
          })
        });
        state.editingApk = null;
        await loadTabData('apks');
        render();
        showToast('Release details updated.');
      } catch (err) {
        showToast(err.message);
      }
    });

    let replaceTargetId = null;
    const replaceInput = document.getElementById('apk-replace-file');
    root.querySelectorAll('[data-replace-apk]').forEach((b) => {
      b.addEventListener('click', () => {
        replaceTargetId = Number(b.getAttribute('data-replace-apk'));
        if (replaceInput) {
          replaceInput.value = '';
          replaceInput.click();
        }
      });
    });
    replaceInput?.addEventListener('change', async () => {
      const f = replaceInput.files?.[0];
      if (!f || !replaceTargetId) return;
      if (!f.name.toLowerCase().endsWith('.apk')) {
        showToast('Only .apk files are allowed.');
        return;
      }
      const target = state.apks.find((x) => x.id === replaceTargetId);
      const ok = await askConfirm(`Replace the APK binary for v${target?.version || replaceTargetId} with "${f.name}"? The previous APK file will be overwritten.`);
      if (!ok) return;
      try {
        const fd = new FormData();
        fd.append('apk', f);
        await uploadWithProgress(`/api/admin/apks/${replaceTargetId}/replace`, fd);
        await loadTabData('apks');
        render();
        showToast('APK binary replaced successfully.');
      } catch (err) {
        showToast(err.message);
      }
    });

    root.querySelectorAll('[data-del-apk]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!await askConfirm('Delete this APK release file permanently?')) return;
        await api(`/api/admin/apks/${b.getAttribute('data-del-apk')}`, { method: 'DELETE' });
        await loadTabData('apks');
        render();
        showToast('APK release deleted.');
      });
    });

    // Support & Contact Settings
    document.getElementById('sup-search')?.addEventListener('change', async (e) => {
      state.supportSearch = e.target.value;
      await loadTabData('support');
      render();
    });
    document.getElementById('sup-filter')?.addEventListener('change', async (e) => {
      state.supportFilter = e.target.value;
      await loadTabData('support');
      render();
    });
    root.querySelectorAll('[data-save-sup]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.getAttribute('data-save-sup');
        const status = root.querySelector(`[data-sup-status="${id}"]`).value;
        const admin_notes = root.querySelector(`[data-sup-notes="${id}"]`).value;
        await api(`/api/admin/support/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, admin_notes })
        });
        await loadTabData('support');
        render();
        showToast('Support request updated.');
      });
    });
    root.querySelectorAll('[data-del-sup]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!await askConfirm('Delete this support request?')) return;
        await api(`/api/admin/support/${b.getAttribute('data-del-sup')}`, { method: 'DELETE' });
        await loadTabData('support');
        render();
        showToast('Support request deleted.');
      });
    });
    document.getElementById('contact-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const updates = {};
      new FormData(e.target).forEach((v, k) => { updates[k] = v; });
      await api('/api/admin/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates, publish: true })
      });
      showToast('Public contact info updated & published.');
    });

    // Client Accounts
    document.getElementById('cl-gen-id')?.addEventListener('click', () => {
      const yr = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      document.getElementById('cl-client-id').value = `CL-${yr}-${rand}`;
    });
    document.getElementById('cl-reset-form')?.addEventListener('click', () => {
      document.getElementById('client-admin-form')?.reset();
      document.getElementById('cl-id').value = '';
    });
    document.getElementById('client-admin-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('cl-id').value;
      const password = document.getElementById('cl-password').value;
      if (!id && !password) {
        showToast('Initial password is required when creating a client account.');
        return;
      }
      const payload = {
        client_id: document.getElementById('cl-client-id').value.trim(),
        full_name: document.getElementById('cl-name').value.trim(),
        email: document.getElementById('cl-email').value.trim(),
        phone: document.getElementById('cl-phone').value.trim(),
        location: document.getElementById('cl-location').value.trim(),
        installation_details: document.getElementById('cl-install').value.trim(),
        status: document.getElementById('cl-status').value
      };
      if (password) payload.password = password;
      try {
        await api(id ? `/api/admin/clients/${id}` : '/api/admin/clients', {
          method: id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        await loadTabData('clients');
        render();
        showToast(id ? 'Client account updated.' : 'Client account created.');
      } catch (err) {
        showToast(err.message);
      }
    });
    document.getElementById('cl-search')?.addEventListener('change', (e) => {
      state.clientSearch = e.target.value;
      render();
    });
    document.getElementById('cl-filter')?.addEventListener('change', (e) => {
      state.clientFilter = e.target.value;
      render();
    });
    root.querySelectorAll('[data-edit-client]').forEach((b) => {
      b.addEventListener('click', () => {
        const c = state.clients.find((x) => String(x.id) === b.getAttribute('data-edit-client'));
        if (!c) return;
        document.getElementById('cl-id').value = c.id;
        document.getElementById('cl-client-id').value = c.client_id;
        document.getElementById('cl-name').value = c.full_name;
        document.getElementById('cl-email').value = c.email;
        document.getElementById('cl-phone').value = c.phone || '';
        document.getElementById('cl-location').value = c.location || '';
        document.getElementById('cl-install').value = c.installation_details || '';
        document.getElementById('cl-status').value = c.status;
        document.getElementById('cl-password').value = '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    root.querySelectorAll('[data-status-client]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.getAttribute('data-status-client');
        const nextStatus = b.getAttribute('data-next-status');
        const c = state.clients.find((x) => String(x.id) === id);
        if (!c) return;
        try {
          await api(`/api/admin/clients/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              client_id: c.client_id,
              full_name: c.full_name,
              email: c.email,
              phone: c.phone || '',
              location: c.location || '',
              installation_details: c.installation_details || '',
              status: nextStatus
            })
          });
          await loadTabData('clients');
          render();
          showToast(`Client account marked ${nextStatus}.`);
        } catch (err) {
          showToast(err.message);
        }
      });
    });
    root.querySelectorAll('[data-del-client]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!await askConfirm('Delete this client account?')) return;
        await api(`/api/admin/clients/${b.getAttribute('data-del-client')}`, { method: 'DELETE' });
        await loadTabData('clients');
        render();
        showToast('Client account deleted.');
      });
    });
  }

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const surfaceSelector = '.btn-3d, .input-3d, .select-3d, .textarea-3d, .card-3d, .panel-3d';
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest?.(surfaceSelector);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  }

  checkAuthAndBoot();
})();
