(function () {
  const mainEl = document.getElementById('app-main');
  const drawerEl = document.getElementById('mobile-drawer');
  const menuToggleBtn = document.getElementById('menu-toggle');
  const toastEl = document.getElementById('toast');

  let siteData = null;
  let clientPortalData = null;
  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 4200);
  }

  async function loadPublicSiteData() {
    try {
      const res = await fetch('/api/public/site', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && json.data) {
        siteData = json.data;
        const taglineEl = document.querySelector('.footer-bottom span:last-child');
        if (taglineEl && siteData.content?.footer_tagline) {
          taglineEl.textContent = siteData.content.footer_tagline;
        }
      }
    } catch (_) {
      siteData = null;
    }
  }

  function currentRouteFromHash() {
    const raw = (window.location.hash || '#/home').replace(/^#\/?/, '').trim();
    return window.SMART_HOME_PAGES[raw] ? raw : 'home';
  }

  function updateActiveNav(route) {
    document.querySelectorAll('[data-route]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-route') === route);
    });
  }

  function closeMobileDrawer() {
    drawerEl.classList.remove('is-open');
    menuToggleBtn.setAttribute('aria-expanded', 'false');
  }

  async function loadClientPortalData() {
    try {
      const res = await fetch('/api/client/portal', { cache: 'no-store' });
      const json = await res.json();
      clientPortalData = (res.ok && json.success) ? json.data : null;
    } catch (_) {
      clientPortalData = null;
    }
  }

  const ROUTE_TITLES = {
    home: 'UniSpace Automation | Smart Living, Simplified',
    services: 'UniSpace Automation | Services',
    features: 'UniSpace Automation | Smart Features',
    products: 'UniSpace Automation | Products & Solutions',
    'app-download': 'UniSpace Automation | Mobile App',
    'client-portal': 'UniSpace Automation | Client Portal',
    founder: 'UniSpace Automation | About the Founder',
    contact: 'UniSpace Automation | Support & Contact',
    privacy: 'UniSpace Automation | Privacy Policy',
    terms: 'UniSpace Automation | Terms & Conditions'
  };

  async function renderRoute() {
    if (!siteData) {
      await loadPublicSiteData();
    }
    const route = currentRouteFromHash();
    if (route === 'admin-login') {
      window.location.href = '/admin.html';
      return;
    }
    if (route === 'client-portal') {
      await loadClientPortalData();
    }
    document.title = ROUTE_TITLES[route] || 'UniSpace Automation | Smart Living, Simplified';
    const renderer = window.SMART_HOME_PAGES[route];
    mainEl.innerHTML = renderer(siteData, clientPortalData);
    updateActiveNav(route);
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });
    bindPageInteractions();
  }

  function bindPageInteractions() {
    mainEl.querySelectorAll('[data-apk-download-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const url = btn.getAttribute('data-download-url') || '/api/public/apk/latest/download';
        const filename = btn.getAttribute('data-download-filename') || 'UniSpaceAutomation.apk';
        const card = btn.closest('section, .panel-3d') || mainEl;
        const progWrap = card.querySelector('[data-apk-dl-progress]');
        const progFill = card.querySelector('[data-apk-dl-fill]');
        const progPct = card.querySelector('[data-apk-dl-pct]');
        const statusEl = card.querySelector('[data-apk-dl-status]');

        btn.disabled = true;
        if (statusEl) { statusEl.hidden = true; statusEl.style.color = ''; }
        if (progWrap) progWrap.hidden = false;
        if (progFill) progFill.style.width = '0%';
        if (progPct) progPct.textContent = '0%';

        try {
          const res = await fetch(url, { redirect: 'follow' });
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.error || `Download failed (${res.status})`);
          }
          const total = Number(res.headers.get('Content-Length') || 0);
          if (res.body && typeof res.body.getReader === 'function') {
            const reader = res.body.getReader();
            const chunks = [];
            let received = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              chunks.push(value);
              received += value.length;
              if (total > 0) {
                const pct = Math.min(100, Math.round((received / total) * 100));
                if (progFill) progFill.style.width = `${pct}%`;
                if (progPct) progPct.textContent = `${pct}%`;
              }
            }
            const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
          } else {
            window.location.assign(url);
          }
          if (progFill) progFill.style.width = '100%';
          if (progPct) progPct.textContent = '100%';
          if (statusEl) {
            statusEl.hidden = false;
            statusEl.style.color = '#166534';
            statusEl.textContent = `Downloaded ${filename} successfully.`;
          }
          showToast(`Downloading ${filename}`);
        } catch (err) {
          // If CORS blocks fetch() on cross-origin redirect, fall back to direct browser download
          if (err instanceof TypeError) {
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            if (progWrap) progWrap.hidden = true;
            showToast(`Starting download for ${filename}...`);
          } else {
            if (progWrap) progWrap.hidden = true;
            if (statusEl) {
              statusEl.hidden = false;
              statusEl.style.color = '#b91c1c';
              statusEl.textContent = err.message || 'Download failed. Please try again.';
            }
            showToast(err.message || 'Download failed.');
          }
        } finally {
          btn.disabled = false;
        }
      });
    });

    mainEl.querySelectorAll('[data-toast]').forEach((btn) => {
      btn.addEventListener('click', () => showToast(btn.getAttribute('data-toast')));
    });

    mainEl.querySelectorAll('[data-faq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = btn.getAttribute('data-faq');
        const body = mainEl.querySelector(`[data-faq-body="${idx}"]`);
        const isHidden = body.hasAttribute('hidden');
        if (isHidden) {
          body.removeAttribute('hidden');
          btn.setAttribute('aria-expanded', 'true');
        } else {
          body.setAttribute('hidden', '');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    });

    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
      contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          customer_name: document.getElementById('c-name').value.trim(),
          phone: document.getElementById('c-phone').value.trim(),
          email: document.getElementById('c-email').value.trim(),
          location: document.getElementById('c-location').value.trim(),
          property_type: document.getElementById('c-scope').value,
          rooms_count: Number(document.getElementById('c-rooms').value || 0),
          required_services: document.getElementById('c-services').value.trim(),
          requirements: document.getElementById('c-msg').value.trim(),
          message: document.getElementById('c-msg').value.trim()
        };
        try {
          const res = await fetch('/api/public/inquiries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (res.ok && json.success) {
            contactForm.reset();
            showToast(`Thank you, ${payload.customer_name}! Inquiry #${json.data.id} submitted.`);
          } else {
            showToast(json.error || 'Could not submit inquiry.');
          }
        } catch (_) {
          showToast('Unable to reach server.');
        }
      });
    }

    const supportForm = document.getElementById('support-form');
    if (supportForm) {
      supportForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          name: document.getElementById('s-name').value.trim(),
          email: document.getElementById('s-email').value.trim(),
          subject: document.getElementById('s-subject').value.trim(),
          message: document.getElementById('s-message').value.trim()
        };
        try {
          const res = await fetch('/api/public/support', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (res.ok && json.success) {
            supportForm.reset();
            showToast(`Support ticket #${json.data.id} received.`);
          } else {
            showToast(json.error || 'Could not send support message.');
          }
        } catch (_) {
          showToast('Unable to reach server.');
        }
      });
    }

    const clientForm = document.getElementById('client-portal-form');
    if (clientForm) {
      clientForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('cp-login-error');
        errBox.style.display = 'none';
        const payload = {
          client_id: document.getElementById('cp-client-id').value.trim(),
          email: document.getElementById('cp-email').value.trim(),
          password: document.getElementById('cp-pass').value
        };
        try {
          const res = await fetch('/api/client/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (res.ok && json.success) {
            showToast(`Welcome back, ${json.data.full_name}.`);
            await renderRoute();
          } else {
            errBox.textContent = json.error || 'Invalid Client ID, Email Address, or Password.';
            errBox.style.display = 'block';
          }
        } catch (_) {
          errBox.textContent = 'Unable to reach server.';
          errBox.style.display = 'block';
        }
      });
    }

    const loginView = document.getElementById('cp-login-view');
    const toggleForgot = document.getElementById('cp-toggle-forgot');
    const backToLogin = document.getElementById('cp-back-to-login');
    const forgotBox = document.getElementById('cp-forgot-box');

    function showForgotView() {
      if (!loginView || !forgotBox) return;
      loginView.setAttribute('hidden', '');
      loginView.style.display = 'none';
      forgotBox.removeAttribute('hidden');
      forgotBox.style.display = 'grid';
      const emailVal = document.getElementById('cp-email')?.value.trim();
      const fgEmail = document.getElementById('cp-fg-email');
      if (emailVal && fgEmail) fgEmail.value = emailVal;
    }

    function showLoginView() {
      if (!loginView || !forgotBox) return;
      forgotBox.setAttribute('hidden', '');
      forgotBox.style.display = 'none';
      loginView.removeAttribute('hidden');
      loginView.style.display = 'block';
    }

    mainEl.querySelectorAll('[data-cp-toggle-vis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-cp-toggle-vis'));
        if (!target) return;
        const isPwd = target.type === 'password';
        target.type = isPwd ? 'text' : 'password';
        btn.textContent = isPwd ? 'Hide' : 'Show';
      });
    });

    if (toggleForgot) {
      toggleForgot.addEventListener('click', (e) => {
        e.preventDefault();
        showForgotView();
      });
    }

    if (backToLogin) {
      backToLogin.addEventListener('click', () => {
        showLoginView();
      });
    }

    const forgotForm = document.getElementById('cp-forgot-form');
    const resetForm = document.getElementById('cp-reset-form');
    if (forgotForm) {
      forgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('cp-fg-error');
        if (errEl) errEl.hidden = true;
        const email = document.getElementById('cp-fg-email').value.trim();
        const recovery_code = document.getElementById('cp-fg-code').value.trim();
        try {
          const res = await fetch('/api/client/forgot-password/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, recovery_code })
          });
          const json = await res.json();
          if (res.ok && json.success) {
            document.getElementById('cp-rs-token').value = json.data.resetToken;
            forgotForm.style.display = 'none';
            if (resetForm) {
              resetForm.removeAttribute('hidden');
              resetForm.style.display = 'grid';
            }
            showToast('Recovery code verified. Create your new password below.');
          } else {
            const msg = json.error || 'Could not verify recovery code.';
            if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
            showToast(msg);
          }
        } catch (_) {
          showToast('Unable to reach server.');
        }
      });
    }

    const cpPassInput = document.getElementById('cp-rs-password');
    if (cpPassInput) {
      cpPassInput.addEventListener('input', () => {
        const pwd = cpPassInput.value;
        const score = [pwd.length >= 12, /[A-Z]/.test(pwd), /[a-z]/.test(pwd), /[0-9]/.test(pwd), /[^A-Za-z0-9]/.test(pwd)].filter(Boolean).length;
        const fill = document.getElementById('cp-strength-fill');
        const label = document.getElementById('cp-strength-label');
        const map = [
          { label: 'Too Weak', color: '#dc2626' },
          { label: 'Too Weak', color: '#dc2626' },
          { label: 'Fair', color: '#d97706' },
          { label: 'Fair', color: '#d97706' },
          { label: 'Good', color: '#0284c7' },
          { label: 'Strong', color: '#16a34a' }
        ];
        const st = map[score];
        if (fill) { fill.style.width = `${Math.round((score / 5) * 100)}%`; fill.style.background = st.color; }
        if (label) { label.textContent = st.label; label.style.color = st.color; }
      });
    }

    if (resetForm) {
      resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('cp-rs-error');
        if (errEl) errEl.hidden = true;
        const new_password = document.getElementById('cp-rs-password').value;
        const confirm_password = document.getElementById('cp-rs-confirm').value;
        const valid = new_password.length >= 12 && /[A-Z]/.test(new_password) && /[a-z]/.test(new_password) && /[0-9]/.test(new_password) && /[^A-Za-z0-9]/.test(new_password);
        if (!valid) {
          const msg = 'Password must be 12+ characters with uppercase, lowercase, number, and special character.';
          if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
          return;
        }
        if (new_password !== confirm_password) {
          const msg = 'Passwords do not match.';
          if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
          return;
        }
        try {
          const res = await fetch('/api/client/forgot-password/reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reset_token: document.getElementById('cp-rs-token').value.trim(),
              new_password,
              confirm_password
            })
          });
          const json = await res.json();
          if (res.ok && json.success) {
            resetForm.reset();
            forgotForm?.reset();
            forgotForm.style.display = 'grid';
            resetForm.style.display = 'none';
            showLoginView();
            showToast('Password reset successfully. You can now sign in with your new password.');
          } else {
            const msg = json.error || 'Could not reset password.';
            if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
            showToast(msg);
          }
        } catch (_) {
          showToast('Unable to reach server.');
        }
      });
    }

    const cpLogoutBtn = document.getElementById('cp-logout-btn');
    if (cpLogoutBtn) {
      cpLogoutBtn.addEventListener('click', async () => {
        await fetch('/api/client/logout', { method: 'POST' });
        clientPortalData = null;
        showToast('Signed out of Client Portal.');
        await renderRoute();
      });
    }

    const cpSupportForm = document.getElementById('cp-support-form');
    if (cpSupportForm) {
      cpSupportForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          subject: document.getElementById('cp-sup-subject').value.trim(),
          message: document.getElementById('cp-sup-message').value.trim()
        };
        try {
          const res = await fetch('/api/client/support', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (res.ok && json.success) {
            showToast(`Support ticket #${json.data.id} submitted.`);
            await renderRoute();
          } else {
            showToast(json.error || 'Could not submit support request.');
          }
        } catch (_) {
          showToast('Unable to reach server.');
        }
      });
    }
  }

  menuToggleBtn.addEventListener('click', () => {
    const isOpen = drawerEl.classList.toggle('is-open');
    menuToggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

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

  window.addEventListener('hashchange', renderRoute);
  renderRoute();
})();
