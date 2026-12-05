window.SMART_HOME_PAGES = (function () {
  const ICONS = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    building: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1"/></svg>',
    layers: '<svg viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V6l-8-3Z"/></svg>',
    smartphone: '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>',
    toggle: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="6"/><circle cx="16" cy="12" r="3"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4m0 10v4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8M3 12h4m10 0h4M4.9 19.1l2.8-2.8m8.6-8.6 2.8-2.8"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4"/></svg>'
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function iconBox(name) {
    return `<div class="icon-glass" aria-hidden="true">${ICONS[name] || ICONS.layers}</div>`;
  }

  function voiceAssistantSectionHtml(site) {
    const c = site?.content || {};
    const va = window.SMART_HOME_DATA.voiceAssistant;
    const title = c.voice_assistant_title || va.title;
    const subtitle = c.voice_assistant_subtitle || va.subtitle;
    const cta = c.voice_assistant_cta || 'Request Voice Assistant';
    const imgHtml = c.voice_assistant_image_url
      ? `<img src="${esc(c.voice_assistant_image_url)}" alt="Optional Personal Smart Voice Assistant Device" style="width:100%;max-height:240px;object-fit:cover;border-radius:18px;" />`
      : `<div class="product-placeholder">
           ${iconBox('mic')}
           <strong>Optional Voice Assistant Device</strong>
           <span class="card-text" style="font-size:0.86rem;">Editable Product Visual Placeholder — Upload your physical voice assistant photo in the Admin Portal.</span>
         </div>`;

    return `
      <section class="section-block" aria-labelledby="voice-heading">
        <div class="panel-3d card-pad">
          <div class="hero-grid" style="align-items:start;">
            <div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <span class="eyebrow-3d">${esc(va.badge)}</span>
                <span class="badge-3d">Hindi &amp; English</span>
              </div>
              <h2 id="voice-heading" class="section-title" style="margin-top:14px;">${esc(title)}</h2>
              <p class="card-text" style="font-weight:600;color:var(--deep-ocean);margin-top:4px;">${esc(subtitle)}</p>
              <p class="card-text" style="margin-top:10px;">${esc(va.summary)}</p>

              <ul class="bullet-list" style="margin-top:14px;">
                ${va.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}
              </ul>

              <div class="cta-row" style="margin-top:20px;">
                <a class="btn-3d btn-3d-primary" href="#/contact" data-route="contact">${esc(cta)}</a>
                <a class="btn-3d btn-3d-secondary" href="#/features" data-route="features">Explore Voice Commands</a>
              </div>
            </div>

            <div style="display:grid;gap:14px;">
              ${imgHtml}
              <div class="grid-2">
                <div class="card-3d" style="padding:14px;">
                  <span class="badge-3d">Hindi Commands</span>
                  <ul class="bullet-list" style="margin-top:10px;font-size:0.88rem;">
                    ${va.hindiCommands.map((cmd) => `<li>“${esc(cmd)}”</li>`).join('')}
                  </ul>
                </div>
                <div class="card-3d" style="padding:14px;">
                  <span class="badge-3d">English Commands</span>
                  <ul class="bullet-list" style="margin-top:10px;font-size:0.88rem;">
                    ${va.englishCommands.map((cmd) => `<li>“${esc(cmd)}”</li>`).join('')}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function scheduledRoutinesSectionHtml(site) {
    const c = site?.content || {};
    const sr = window.SMART_HOME_DATA.scheduledRoutines;
    const sc = sr.scenario;
    return `
      <section class="section-block" aria-labelledby="schedule-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Smart Reminders &amp; Scheduled Routines</span>
          <h2 id="schedule-heading" class="section-title">${esc(c.schedule_section_title || sr.title)}</h2>
          <p class="section-desc">${esc(sr.subtitle)}</p>
        </div>

        <div class="grid-2" style="align-items:start;">
          <article class="panel-3d card-pad" style="display:grid;gap:14px;">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;">
              <span class="badge-3d">Example Scenario: ${esc(sc.date)}</span>
              <span class="badge-3d">Wake-up: ${esc(sc.wakeTime)}</span>
            </div>
            <h3 class="card-title">${esc(sc.event)}</h3>
            <ul class="bullet-list">
              ${sc.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}
            </ul>
            <div class="dialogue-box">
              <strong>With Your Permission (Confirmation Mode):</strong><br>
              “${esc(sc.promptConfirm)}”
            </div>
            <div class="dialogue-box">
              <strong>When Explicitly Set to Automatic:</strong><br>
              “${esc(sc.promptAuto)}”
            </div>
            <p class="card-text" style="font-size:0.84rem;color:var(--text-muted);">
              You always choose whether each appliance action requires your confirmation or runs automatically as configured.
            </p>
          </article>

          <div style="display:grid;gap:14px;">
            <article class="card-3d card-pad">
              <span class="badge-3d">Example: Morning Routine</span>
              <div style="display:grid;gap:8px;margin-top:12px;">
                ${sr.morningSequence.map((step, idx) => `
                  <div class="timeline-step">
                    <span class="step-num">${idx + 1}</span>
                    <span class="card-text" style="color:var(--text-primary);">${esc(step)}</span>
                  </div>
                `).join('')}
              </div>
            </article>

            <article class="card-3d card-pad">
              <span class="badge-3d">Scheduled Reminder Capabilities</span>
              <ul class="bullet-list" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-top:12px;">
                ${sr.features.map((f) => `<li>${esc(f)}</li>`).join('')}
              </ul>
            </article>
          </div>
        </div>
      </section>
    `;
  }

  function roomComfortAndKitchenHtml() {
    const rc = window.SMART_HOME_DATA.roomComfort;
    const ke = window.SMART_HOME_DATA.kitchenEnvironment;
    return `
      <section class="section-block" aria-labelledby="comfort-heading">
        <div class="grid-2" style="align-items:stretch;">
          <article class="card-3d card-pad">
            <span class="eyebrow-3d">Smart Room Comfort</span>
            <h2 id="comfort-heading" class="section-title" style="margin-top:12px;font-size:1.6rem;">${esc(rc.title)}</h2>
            <p class="card-text" style="margin-top:6px;">${esc(rc.subtitle)}</p>
            <ul class="bullet-list" style="margin-top:14px;">
              ${rc.items.map((item) => `<li>${esc(item)}</li>`).join('')}
            </ul>
          </article>

          <article class="card-3d card-pad">
            <span class="eyebrow-3d">Smart Kitchen Environment</span>
            <h2 class="section-title" style="margin-top:12px;font-size:1.6rem;">${esc(ke.title)}</h2>
            <p class="card-text" style="margin-top:6px;">${esc(ke.subtitle)}</p>
            <div class="dialogue-box" style="margin-top:14px;">
              <strong>Comfort Example:</strong> “${esc(ke.example)}”
            </div>
            <ul class="bullet-list" style="margin-top:14px;">
              ${ke.items.map((item) => `<li>${esc(item)}</li>`).join('')}
            </ul>
            <p class="card-text" style="margin-top:auto;padding-top:12px;font-size:0.84rem;color:var(--text-muted);">
              Availability depends on the selected sensors, compatible appliances, and your installation configuration.
            </p>
          </article>
        </div>
      </section>
    `;
  }

  function facilitiesSectionHtml() {
    return `
      <section class="section-block" aria-labelledby="facilities-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Smart Home Facilities</span>
          <h2 id="facilities-heading" class="section-title">Designed Around Everyday Comfort &amp; Convenience</h2>
          <p class="section-desc">
            Enjoy effortless control at home or away—through our dedicated Android application, voice commands, smart sensors, and customized wall switches.
          </p>
        </div>
        <div class="grid-3">
          ${window.SMART_HOME_DATA.facilities.map((f) => `
            <article class="card-3d card-3d-interactive card-pad">
              ${iconBox(f.icon)}
              <h3 class="card-title" style="margin-top:16px;">${esc(f.title)}</h3>
              <p class="card-text">${esc(f.desc)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function lifestyleModesSectionHtml() {
    return `
      <section class="section-block" aria-labelledby="modes-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Lifestyle Automation Modes</span>
          <h2 id="modes-heading" class="section-title">Smart Lifestyle Modes — Your Home, Your Way</h2>
          <p class="section-desc">
            Activate multiple coordinated home settings with a single mode inside the mobile app or a simple voice command.
            All actions below are configurable examples tailored to your selected installation.
          </p>
        </div>
        <div class="grid-3">
          ${window.SMART_HOME_DATA.lifestyleModes.map((m) => `
            <article class="card-3d card-3d-interactive card-pad mode-card ${m.tone === 'cinema' ? 'mode-cinema' : ''}">
              <span class="badge-3d">${esc(m.name)}</span>
              <p class="card-text" style="margin-top:6px;">${esc(m.desc)}</p>
              <ul class="bullet-list" style="margin-bottom:14px;">
                ${m.actions.map((a) => `<li>${esc(a)}</li>`).join('')}
              </ul>
              <div style="margin-top:auto;">
                <span class="voice-chip">Voice: “${esc(m.voice)}”</span>
              </div>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function howModesWorkSectionHtml() {
    return `
      <section class="section-block" aria-labelledby="how-modes-heading">
        <div class="section-header">
          <span class="eyebrow-3d">How Personalized Automation Works</span>
          <h2 id="how-modes-heading" class="section-title">Three Simple Steps to Effortless Living</h2>
        </div>
        <div class="grid-3">
          ${window.SMART_HOME_DATA.modeSteps.map((st, idx) => `
            <article class="panel-3d card-pad">
              ${iconBox(['smartphone', 'spark', 'home'][idx])}
              <span class="badge-3d" style="margin-top:14px;">${esc(st.step)}</span>
              <h3 class="card-title" style="margin-top:12px;">${esc(st.title)}</h3>
              <p class="card-text">${esc(st.desc)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function mobileAppBannerHtml() {
    return `
      <section class="section-block">
        <div class="panel-3d card-pad">
          <div class="hero-grid">
            <div>
              <span class="eyebrow-3d">Dedicated Android Application</span>
              <h2 class="section-title" style="margin-top:12px;">Convenient Everyday Management in Your Pocket</h2>
              <p class="card-text" style="margin-top:8px;">
                Every customer receives access to our dedicated Android application for managing supported appliances, remote access where supported,
                personalized lifestyle modes, schedules, routines, and configured sensor-based automation.
              </p>
              <div class="cta-row" style="margin-top:18px;">
                <a class="btn-3d btn-3d-primary" href="#/app-download" data-route="app-download">Explore Android App</a>
              </div>
            </div>
            <div class="card-3d card-pad">
              <ul class="bullet-list" style="margin-top:0;">
                <li>Mobile appliance control</li>
                <li>Remote access where supported</li>
                <li>Personalized automation modes</li>
                <li>Scheduling and routines where supported</li>
                <li>Configured sensor-based automation</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function optionalServicesHtml(site) {
    const c = site?.content || {};
    return `
      <section class="section-block" aria-labelledby="optional-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Optional Services &amp; Customization</span>
          <h2 id="optional-heading" class="section-title">Every Home Is Different</h2>
          <p class="section-desc">
            Choose the facilities that match your lifestyle, and our team will help you plan a suitable customized solution.
          </p>
        </div>
        <div class="grid-2">
          ${window.SMART_HOME_DATA.optionalServices.map((o) => `
            <article class="card-3d card-pad">
              <span class="badge-3d">${esc(o.badge)}</span>
              <h3 class="card-title" style="margin-top:12px;">${esc(o.title)}</h3>
              <p class="card-text">${esc(o.desc)}</p>
            </article>
          `).join('')}
        </div>
        <div class="panel-3d card-pad" style="margin-top:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;">
          <p class="card-text" style="font-weight:600;color:var(--text-primary);max-width:60ch;">
            ${esc(c.closing_tagline || 'More than home automation — a home that understands your language, remembers your schedule, and adapts to your lifestyle.')}
          </p>
          <a class="btn-3d btn-3d-primary" href="#/contact" data-route="contact">Request a Customized Consultation</a>
        </div>
      </section>
    `;
  }

  function roomWiseSectionHtml() {
    return `
      <section class="section-block" aria-labelledby="rooms-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Room-Wise Automation</span>
          <h2 id="rooms-heading" class="section-title">Tailored Experiences for Every Space</h2>
          <p class="section-desc">Each room can have its own lighting mood, sensor convenience, and customized lifestyle routine.</p>
        </div>
        <div class="grid-2">
          ${window.SMART_HOME_DATA.rooms.map((r) => `
            <article class="card-3d card-3d-interactive card-pad">
              <div class="room-visual">
                <span class="room-visual-label">${esc(r.name)}</span>
              </div>
              <h3 class="card-title">${esc(r.name)}</h3>
              <p class="card-text">${esc(r.desc)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function propertySolutionsSectionHtml() {
    return `
      <section class="section-block" aria-labelledby="property-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Solutions by Property</span>
          <h2 id="property-heading" class="section-title">Smart Home Solutions for Every Customer</h2>
          <p class="section-desc">Customized according to your property size, lifestyle, and installation preferences.</p>
        </div>
        <div class="grid-3">
          ${window.SMART_HOME_DATA.propertyTypes.map((p, idx) => `
            <article class="card-3d card-3d-interactive card-pad">
              ${iconBox(idx >= 4 ? 'building' : 'home')}
              <h3 class="card-title" style="margin-top:14px;">${esc(p.name)}</h3>
              <p class="card-text">${esc(p.desc)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function pricingSectionHtml() {
    const cards = window.SMART_HOME_DATA.pricingTiers.map((tier) => `
      <article class="card-3d card-3d-interactive card-pad ${tier.highlighted ? 'card-3d-featured' : ''}">
        <span class="badge-3d">Custom Quote</span>
        <h3 class="card-title" style="margin-top:14px;">${tier.tier}</h3>
        <p class="card-text">${tier.subtitle}</p>
        <p class="card-text" style="margin-top:12px;color:var(--deep-ocean);font-weight:600;">
          Pricing depends on customer requirements &amp; project complexity
        </p>
        <ul class="bullet-list" style="margin-bottom:22px;">
          ${tier.points.map((pt) => `<li>${pt}</li>`).join('')}
        </ul>
        <div style="margin-top:auto;">
          <a class="btn-3d ${tier.highlighted ? 'btn-3d-primary' : 'btn-3d-secondary'}" style="width:100%;" href="#/contact" data-route="contact">
            Request a Customized Consultation
          </a>
        </div>
      </article>
    `).join('');

    return `
      <section class="section-block" aria-labelledby="pricing-heading">
        <div class="section-header">
          <span class="eyebrow-3d">Custom Project Pricing</span>
          <h2 id="pricing-heading" class="section-title">Bespoke Systems, Quoted to Your Exact Needs</h2>
          <p class="section-desc">
            We do not publish fixed pricing numbers. Final project pricing depends on your property size,
            chosen rooms, optional add-ons, and installation complexity.
          </p>
        </div>
        <div class="grid-3">${cards}</div>
      </section>
    `;
  }

  function home(site) {
    const c = site?.content || {};
    const apk = site?.latestApk;
    const banner = c.hero_banner_url
      ? `<img src="${esc(c.hero_banner_url)}" alt="UniSpace Automation Smart Living" style="width:100%;max-height:220px;object-fit:cover;border-radius:18px;margin-bottom:16px;" />`
      : '';

    return `
      <section class="hero-grid">
        <div>
          <h1 class="hero-brand-heading" aria-label="UniSpace Automation">
            <span class="hero-brand-main">Uni<span class="hero-brand-accent">Space</span></span>
            <span class="hero-brand-sub">Automation</span>
          </h1>
          <p class="hero-tagline">${esc(c.brand_tagline || 'Intelligent Living. Simplified.')}</p>
          <p class="hero-subtitle">
            ${esc(c.hero_subtitle || 'Effortless smart living tailored to your everyday routine — a home that understands your language, remembers your schedule, and adapts to your lifestyle.')}
          </p>
          <div class="cta-row">
            <a class="btn-3d btn-3d-primary" href="#/contact" data-route="contact">Request a Customized Consultation</a>
            <a class="btn-3d btn-3d-secondary" href="#/features" data-route="features">Explore Lifestyle Modes</a>
          </div>
          <div class="cta-row" style="margin-top:12px;">
            ${apk ? `
              <button
                type="button"
                class="btn-3d btn-3d-primary"
                data-apk-download-btn
                data-download-url="/api/public/apk/latest/download"
                data-download-filename="UniSpaceAutomation-v${esc(apk.version)}.apk"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 10v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"></path>
                  <path d="M8 6l1.5 2M16 6l-1.5 2"></path>
                  <path d="M12 4v8"></path>
                  <polyline points="9 9 12 12 15 9"></polyline>
                </svg>
                <span>Download Android APK</span>
              </button>
            ` : `
              <p class="card-text" style="margin:0;font-weight:600;">Android application is currently unavailable.</p>
            `}
          </div>
          ${apk ? `<div data-apk-dl-status class="card-text" hidden style="margin-top:8px;font-size:0.86rem;font-weight:600;"></div>` : ''}
        </div>

        <aside class="panel-3d card-pad" aria-label="Smart Living Highlights">
          ${banner}
          <span class="badge-3d">Everyday Experience</span>
          <h2 class="card-title" style="margin-top:14px;">Your Home, Effortlessly Coordinated</h2>
          <div class="arch-stack" style="margin-top:14px;">
            <div class="arch-tier">
              <div class="arch-tier-kicker">Optional Voice Assistant</div>
              <div class="arch-tier-title">Hindi &amp; English Commands</div>
              <div class="arch-tier-desc">Speak naturally to control configured lights, fans, reminders, and modes.</div>
            </div>
            <div class="arch-tier">
              <div class="arch-tier-kicker">Smart Schedule</div>
              <div class="arch-tier-title">Reminders &amp; Morning Routines</div>
              <div class="arch-tier-desc">Prepare your home around meetings, travel plans, and daily wake-up times.</div>
            </div>
            <div class="arch-tier">
              <div class="arch-tier-kicker">Lifestyle Modes</div>
              <div class="arch-tier-title">Night, Cinema, Gaming &amp; Guest</div>
              <div class="arch-tier-desc">Coordinated lighting and comfort tailored to every moment in your home.</div>
            </div>
          </div>
        </aside>
      </section>

      ${voiceAssistantSectionHtml(site)}
      ${scheduledRoutinesSectionHtml(site)}
      ${roomComfortAndKitchenHtml()}
      ${lifestyleModesSectionHtml()}
      ${howModesWorkSectionHtml()}
      ${mobileAppBannerHtml()}
      ${optionalServicesHtml(site)}
      ${pricingSectionHtml()}
    `;
  }

  function services(site) {
    const iconNames = ['home', 'building', 'layers', 'sliders'];
    const liveServices = site?.services || [];
    const list = liveServices.length
      ? liveServices.map((s) => ({
          badge: s.category,
          title: s.title,
          desc: s.description,
          image_url: s.image_url
        }))
      : window.SMART_HOME_DATA.services;

    return `
      <section class="section-header">
        <span class="eyebrow-3d">Services</span>
        <h1 class="section-title">Personalized Smart Home &amp; Commercial Services</h1>
        <p class="section-desc">From room-by-room planning and customized switch panels to lifestyle mode setup and mobile app onboarding.</p>
      </section>
      <div class="grid-2">
        ${list.map((s, idx) => `
          <article class="card-3d card-3d-interactive card-pad">
            ${s.image_url ? `<img src="${esc(s.image_url)}" alt="${esc(s.title)}" style="width:100%;height:180px;object-fit:cover;border-radius:16px;margin-bottom:14px;" />` : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              ${iconBox(iconNames[idx % iconNames.length])}
              <span class="badge-3d">${esc(s.badge)}</span>
            </div>
            <h2 class="card-title" style="margin-top:16px;">${esc(s.title)}</h2>
            <p class="card-text">${esc(s.desc)}</p>
          </article>
        `).join('')}
      </div>
      ${optionalServicesHtml(site)}
      ${propertySolutionsSectionHtml()}
      ${pricingSectionHtml()}
    `;
  }

  function features(site) {
    return `
      <section class="section-header">
        <span class="eyebrow-3d">Smart Features &amp; Experiences</span>
        <h1 class="section-title">Smart Facilities, Voice Assistant &amp; Lifestyle Modes</h1>
        <p class="section-desc">Explore how mobile control, optional Hindi/English voice interaction, scheduled routines, and comfort automation elevate everyday living.</p>
      </section>
      ${facilitiesSectionHtml()}
      ${voiceAssistantSectionHtml(site)}
      ${scheduledRoutinesSectionHtml(site)}
      ${roomComfortAndKitchenHtml()}
      ${lifestyleModesSectionHtml()}
      ${howModesWorkSectionHtml()}
    `;
  }

  function products(site) {
    const liveProjects = site?.projects || [];
    const projectsBlock = liveProjects.length
      ? `
        <section class="section-block">
          <div class="section-header">
            <span class="eyebrow-3d">Published Projects</span>
            <h2 class="section-title">Recent Client Deployments</h2>
          </div>
          <div class="grid-3">
            ${liveProjects.map((pr) => `
              <article class="card-3d card-3d-interactive card-pad">
                ${pr.photo_url ? `<img src="${esc(pr.photo_url)}" alt="${esc(pr.title)}" style="width:100%;height:180px;object-fit:cover;border-radius:16px;margin-bottom:14px;" />` : ''}
                <span class="badge-3d">${esc(pr.category)}</span>
                <h3 class="card-title" style="margin-top:12px;">${esc(pr.title)}</h3>
                <p class="card-text">${esc(pr.description)}</p>
              </article>
            `).join('')}
          </div>
        </section>
      `
      : '';

    return `
      <section class="section-header">
        <span class="eyebrow-3d">Solutions &amp; Spaces</span>
        <h1 class="section-title">Room-Wise Solutions for Every Property</h1>
        <p class="section-desc">Every installation is tailored to your rooms, wall switches, and daily comfort routines.</p>
      </section>
      ${roomWiseSectionHtml()}
      ${propertySolutionsSectionHtml()}
      ${projectsBlock}
      ${optionalServicesHtml(site)}
      ${pricingSectionHtml()}
    `;
  }

  function formatApkSize(bytes) {
    const n = Number(bytes || 0);
    if (!n) return '';
    if (n >= 1048576) return `${(n / 1048576).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(n / 1024))} KB`;
  }

  function renderDownloadApplicationCard(apk) {
    if (!apk) {
      return `
        <div class="panel-3d card-pad" style="display:grid;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <span class="eyebrow-3d">Download Application</span>
            <span class="badge-3d">Android APK</span>
          </div>
          <h2 class="card-title" style="margin:4px 0 0;">UniSpace Automation Mobile App</h2>
          <p class="card-text" style="margin:0;font-weight:600;">Application is currently unavailable. Please check back later.</p>
        </div>
      `;
    }
    const sizeText = formatApkSize(apk.file_size);
    const dateText = apk.uploaded_at ? String(apk.uploaded_at).slice(0, 10) : '';
    const appName = apk.app_name || 'UniSpace Automation';
    const filename = `UniSpaceAutomation-v${apk.version}.apk`;
    return `
      <div class="panel-3d card-pad" style="display:grid;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;">
            <span class="brand-mark" style="width:52px;height:52px;font-size:1.15rem;border-radius:16px;">UA</span>
            <div>
              <span class="eyebrow-3d">Download Application</span>
              <h2 class="card-title" style="margin:6px 0 2px;">${esc(appName)}</h2>
              ${apk.release_title ? `<div class="card-text" style="font-size:0.86rem;margin:0;">${esc(apk.release_title)}</div>` : ''}
            </div>
          </div>
          <span class="badge-3d">Latest v${esc(apk.version)}</span>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <span class="badge-3d">Version v${esc(apk.version)}</span>
          <span class="badge-3d">Code ${esc(apk.version_code || 1)}</span>
          ${sizeText ? `<span class="badge-3d">Size: ${esc(sizeText)}</span>` : ''}
          ${dateText ? `<span class="badge-3d">Released: ${esc(dateText)}</span>` : ''}
        </div>

        ${apk.release_notes || apk.description ? `
          <div style="padding:12px 14px;border-radius:14px;background:rgba(255,255,255,0.42);border:1px solid rgba(57,127,168,0.16);">
            <strong style="font-size:0.86rem;">What's New</strong>
            <p class="card-text" style="margin:6px 0 0;font-size:0.88rem;white-space:pre-line;">${esc(apk.release_notes || apk.description)}</p>
          </div>
        ` : ''}

        <div data-apk-dl-progress hidden style="display:grid;gap:6px;">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
            <span>Downloading ${esc(filename)}...</span>
            <strong data-apk-dl-pct>0%</strong>
          </div>
          <div style="height:8px;border-radius:999px;background:rgba(57,127,168,0.16);overflow:hidden;">
            <div data-apk-dl-fill style="height:100%;width:0%;border-radius:999px;background:var(--btn-gradient-primary);transition:width 0.15s ease;"></div>
          </div>
        </div>
        <div data-apk-dl-status class="card-text" hidden style="margin:0;font-size:0.86rem;font-weight:600;"></div>

        <div class="cta-row">
          <button
            type="button"
            class="btn-3d btn-3d-primary"
            data-apk-download-btn
            data-download-url="/api/public/apk/latest/download"
            data-download-filename="${esc(filename)}"
          >Download Application (v${esc(apk.version)})</button>
        </div>
      </div>
    `;
  }

  function appDownload(site) {
    const apk = site?.latestApk;
    const sizeText = formatApkSize(apk?.file_size);
    const dateText = apk?.uploaded_at ? String(apk.uploaded_at).slice(0, 10) : '';
    const appName = apk?.app_name || 'UniSpace Automation';
    const filename = apk ? `UniSpaceAutomation-v${apk.version}.apk` : '';
    const downloadCta = apk
      ? `<button type="button" class="btn-3d btn-3d-primary" data-apk-download-btn data-download-url="/api/public/apk/latest/download" data-download-filename="${esc(filename)}">Download Application (v${esc(apk.version)})</button>`
      : '';

    return `
      <section class="hero-grid">
        <div>
          <span class="eyebrow-3d">${esc(appName)} Companion App</span>
          <h1 class="hero-title" style="font-size:clamp(1.85rem,3.8vw,2.9rem);">All Your Smart Home Controls in One Simple App.</h1>
          <p class="hero-subtitle">
            ${apk && apk.description ? esc(apk.description) : 'Manage supported lights, fans, appliances, scheduled reminders, and personalized lifestyle modes from anywhere using our dedicated Android application.'}
          </p>
          ${apk ? `
            <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
              <span class="badge-3d">Version v${esc(apk.version)}</span>
              <span class="badge-3d">Code ${esc(apk.version_code || 1)}</span>
              ${sizeText ? `<span class="badge-3d">Size: ${esc(sizeText)}</span>` : ''}
              ${dateText ? `<span class="badge-3d">Released: ${esc(dateText)}</span>` : ''}
            </div>
            ${apk.release_notes ? `<p class="card-text" style="margin-bottom:18px;"><strong>What's New:</strong> ${esc(apk.release_notes)}</p>` : ''}
            <div data-apk-dl-progress hidden style="display:grid;gap:6px;margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
                <span>Downloading ${esc(filename)}...</span>
                <strong data-apk-dl-pct>0%</strong>
              </div>
              <div style="height:8px;border-radius:999px;background:rgba(57,127,168,0.16);overflow:hidden;">
                <div data-apk-dl-fill style="height:100%;width:0%;border-radius:999px;background:var(--btn-gradient-primary);transition:width 0.15s ease;"></div>
              </div>
            </div>
            <div data-apk-dl-status class="card-text" hidden style="margin-bottom:14px;font-size:0.86rem;font-weight:600;"></div>
          ` : `
            <p class="card-text" style="margin-bottom:18px;font-weight:600;">Application is currently unavailable. Please check back later.</p>
          `}
          <div class="cta-row">
            ${downloadCta}
            <a class="btn-3d btn-3d-secondary" href="#/client-portal" data-route="client-portal">Open Client Portal</a>
          </div>
        </div>
        <div class="panel-3d card-pad">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            ${iconBox('smartphone')}
            <span class="badge-3d">${apk ? `v${esc(apk.version)}` : 'Android App'}</span>
          </div>
          <h2 class="card-title" style="margin-top:16px;">Inside the Mobile App</h2>
          <ul class="bullet-list">
            <li>Mobile appliance control for supported lights, fans, and appliances</li>
            <li>Remote access where supported when away from home</li>
            <li>One-tap activation for Night, Cinema, Gaming, Guest &amp; Away modes</li>
            <li>Scheduling, reminders, and configured sensor-based automation</li>
          </ul>
        </div>
      </section>
    `;
  }

  function clientPortal(_site, clientData) {
    if (clientData?.account) {
      const a = clientData.account;
      const inquiries = clientData.inquiries || [];
      const quotations = clientData.quotations || [];
      const supportRequests = clientData.supportRequests || [];
      const apk = clientData.latestApk;

      return `
        <section style="display:grid;gap:22px;">
          <div class="panel-3d card-pad" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
            <div>
              <span class="eyebrow-3d">Client Workspace • ${esc(a.client_id)}</span>
              <h1 class="section-title" style="margin-top:12px;margin-bottom:6px;">Welcome, ${esc(a.full_name)}</h1>
              <p class="card-text" style="margin:0;">
                ${esc(a.email)}${a.phone ? ` • ${esc(a.phone)}` : ''}${a.location ? ` • ${esc(a.location)}` : ''} • Status: <strong>${esc(a.status)}</strong>
              </p>
            </div>
            <button type="button" id="cp-logout-btn" class="btn-3d btn-3d-secondary">Sign Out</button>
          </div>

          <div class="grid-2" style="align-items:start;">
            <div class="card-3d card-pad" style="display:grid;gap:12px;">
              <span class="badge-3d">Installation Overview</span>
              <h2 class="card-title">Your Smart Home Profile</h2>
              <p class="card-text">${esc(a.installation_details || 'Your customized room and lifestyle setup details will appear here once finalized by our engineering team.')}</p>
            </div>
            ${renderDownloadApplicationCard(apk)}
          </div>

            <div class="panel-3d card-pad" style="display:grid;gap:12px;">
              <span class="badge-3d">Priority Support</span>
              <h2 class="card-title">Submit a Client Support Request</h2>
              <form id="cp-support-form" style="display:grid;gap:10px;">
                <input id="cp-sup-subject" class="input-3d" required placeholder="Subject (e.g. Mode adjustment, Room addition)" />
                <textarea id="cp-sup-message" class="textarea-3d" style="min-height:86px;" required placeholder="Describe how our team can assist you..."></textarea>
                <button type="submit" class="btn-3d btn-3d-primary">Send Support Request</button>
              </form>
            </div>
          </div>

          <div class="grid-3" style="align-items:start;">
            <div class="card-3d card-pad" style="display:grid;gap:10px;">
              <h2 class="card-title">Your Inquiries (${inquiries.length})</h2>
              ${inquiries.length === 0 ? '<p class="card-text">No inquiries linked to your email yet.</p>' : inquiries.map((inq) => `
                <div style="padding:10px;border-radius:12px;background:#0E131B;border:1px solid #243345;">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                    <strong>#${inq.id} • ${esc(inq.property_type || 'Consultation')}</strong>
                    <span class="badge-3d">${esc(inq.status)}</span>
                  </div>
                  <p class="card-text" style="font-size:0.84rem;margin:6px 0 0;">${esc(inq.requirements || inq.message || '')}</p>
                </div>
              `).join('')}
            </div>

            <div class="card-3d card-pad" style="display:grid;gap:10px;">
              <h2 class="card-title">Your Quotations (${quotations.length})</h2>
              ${quotations.length === 0 ? '<p class="card-text">No quotations issued yet.</p>' : quotations.map((q) => `
                <div style="padding:10px;border-radius:12px;background:#0E131B;border:1px solid #243345;">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                    <strong>${esc(q.quote_number)}</strong>
                    <span class="badge-3d">${esc(q.status)}</span>
                  </div>
                  <p class="card-text" style="font-size:0.84rem;margin:6px 0 0;">${esc(q.service_details)}</p>
                  ${q.total_amount ? `<div style="font-size:0.82rem;margin-top:4px;font-weight:600;">${esc(q.total_amount)}</div>` : ''}
                </div>
              `).join('')}
            </div>

            <div class="card-3d card-pad" style="display:grid;gap:10px;">
              <h2 class="card-title">Support Tickets (${supportRequests.length})</h2>
              ${supportRequests.length === 0 ? '<p class="card-text">No support requests submitted yet.</p>' : supportRequests.map((sr) => `
                <div style="padding:10px;border-radius:12px;background:#0E131B;border:1px solid #243345;">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                    <strong>${esc(sr.subject)}</strong>
                    <span class="badge-3d">${esc(sr.status)}</span>
                  </div>
                  <p class="card-text" style="font-size:0.84rem;margin:6px 0 0;">${esc(sr.message)}</p>
                </div>
              `).join('')}
            </div>
          </div>
        </section>
      `;
    }

    return `
      <section class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad">
          <span class="eyebrow-3d">Client Portal</span>

          <div id="cp-login-view">
            <h1 class="section-title" style="margin-top:14px;">Sign In to Your Client Workspace</h1>
            <p class="card-text" style="margin-bottom:20px;">
              Enter the Unique Client ID, registered Email Address, and Password provided by UniSpace Automation.
            </p>
            <form id="client-portal-form" style="display:grid;gap:14px;">
              <div class="form-field">
                <label class="form-label" for="cp-client-id">Unique Client ID</label>
                <input id="cp-client-id" class="input-3d" type="text" required placeholder="e.g. CL-2026-1042" autocomplete="username" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cp-email">Email Address</label>
                <input id="cp-email" class="input-3d" type="email" required placeholder="client@example.com" autocomplete="email" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cp-pass">Password</label>
                <input id="cp-pass" class="input-3d" type="password" required placeholder="Enter your password" autocomplete="current-password" />
              </div>
              <div style="display:flex;justify-content:flex-end;margin-top:-4px;">
                <a href="#/client-portal" id="cp-toggle-forgot" style="color:var(--electric-blue-bright,#38BDF8);font-weight:600;font-size:0.9rem;text-decoration:underline;cursor:pointer;">Forgot Password?</a>
              </div>
              <div id="cp-login-error" role="alert" style="display:none;color:#FFD6DE;background:rgba(194,24,58,0.22);border:1px solid #C2183A;border-radius:10px;padding:10px 12px;font-size:0.86rem;"></div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:4px;">
                <button type="submit" class="btn-3d btn-3d-primary">Login</button>
              </div>
            </form>
          </div>

          <div id="cp-forgot-box" hidden style="display:none;gap:14px;margin-top:14px;">
            <h1 class="section-title" style="margin:0;">Reset Your Password</h1>
            <p class="card-text" style="margin:0;">
              Enter your registered Email Address and Secure Recovery Code to verify your account and set a new password.
            </p>
            <form id="cp-forgot-form" style="display:grid;gap:10px;">
              <div class="form-field">
                <label class="form-label" for="cp-fg-email">Registered Email Address</label>
                <input id="cp-fg-email" class="input-3d" type="email" required placeholder="client@example.com" autocomplete="email" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cp-fg-code">Secure Recovery Code</label>
                <div style="display:flex;gap:8px;">
                  <input id="cp-fg-code" class="input-3d" type="password" required placeholder="Enter Recovery Code" autocomplete="off" />
                  <button type="button" class="btn-3d btn-3d-secondary" data-cp-toggle-vis="cp-fg-code" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                </div>
              </div>
              <div id="cp-fg-error" class="card-text" hidden style="color:#b91c1c;font-size:0.85rem;font-weight:600;margin:0;"></div>
              <button type="submit" class="btn-3d btn-3d-primary">Verify Recovery Code</button>
            </form>

            <form id="cp-reset-form" hidden style="display:none;gap:10px;padding-top:12px;border-top:1px solid rgba(57,127,168,0.18);">
              <input id="cp-rs-token" type="hidden" />
              <div class="form-field">
                <label class="form-label" for="cp-rs-password">New Password</label>
                <div style="display:flex;gap:8px;">
                  <input id="cp-rs-password" class="input-3d" type="password" minlength="12" required placeholder="Minimum 12 characters" autocomplete="new-password" />
                  <button type="button" class="btn-3d btn-3d-secondary" data-cp-toggle-vis="cp-rs-password" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="cp-rs-confirm">Confirm New Password</label>
                <div style="display:flex;gap:8px;">
                  <input id="cp-rs-confirm" class="input-3d" type="password" minlength="12" required placeholder="Re-enter new password" autocomplete="new-password" />
                  <button type="button" class="btn-3d btn-3d-secondary" data-cp-toggle-vis="cp-rs-confirm" style="min-width:74px;padding:8px 12px;font-size:0.82rem;">Show</button>
                </div>
              </div>
              <div style="display:grid;gap:6px;">
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
                  <span>Password Strength</span>
                  <strong id="cp-strength-label">Too Weak</strong>
                </div>
                <div style="height:8px;border-radius:999px;background:rgba(57,127,168,0.16);overflow:hidden;">
                  <div id="cp-strength-fill" style="height:100%;width:0%;border-radius:999px;transition:width 0.2s ease;"></div>
                </div>
                <div class="card-text" style="font-size:0.78rem;margin:2px 0 0;">12+ chars • Uppercase • Lowercase • Number • Special character</div>
              </div>
              <div id="cp-rs-error" class="card-text" hidden style="color:#b91c1c;font-size:0.85rem;font-weight:600;margin:0;"></div>
              <button type="submit" class="btn-3d btn-3d-primary">Reset Password</button>
            </form>
            <div>
              <button type="button" id="cp-back-to-login" class="btn-3d btn-3d-secondary">Back to Login</button>
            </div>
          </div>
        </div>

        <div class="card-3d card-pad">
          <span class="badge-3d">Workspace Features</span>
          <h2 class="card-title" style="margin-top:14px;">Portal Capabilities</h2>
          <ul class="bullet-list">
            <li>View your customized installation overview and account status</li>
            <li>Track your project inquiries and custom quotations</li>
            <li>Download the latest companion Android application release</li>
            <li>Submit and monitor priority support requests with our team</li>
          </ul>
          <p class="card-text" style="margin-top:16px;font-size:0.86rem;">
            Client accounts and Unique Client IDs are issued directly by our administrator after consultation or onboarding.
          </p>
        </div>
      </section>
    `;
  }

  function adminLogin() {
    return `
      <section style="max-width:520px;margin:16px auto 0;">
        <div class="panel-3d card-pad card-3d-featured">
          <span class="eyebrow-3d">Restricted Access</span>
          <h1 class="section-title" style="margin-top:14px;">UniSpace Automation Admin Portal</h1>
          <p class="card-text" style="margin-bottom:20px;">
            Manage website content, services, projects, customer inquiries, custom quotations, APK releases, and support requests.
          </p>
          <a class="btn-3d btn-3d-primary" style="width:100%;" href="/admin.html">Open Secure Admin Portal</a>
        </div>
      </section>
    `;
  }

  function founder(site) {
    const c = site?.content || {};
    return `
      <section class="panel-3d card-pad">
        <span class="eyebrow-3d">About the Founder</span>
        <h1 class="section-title" style="margin-top:14px;">${esc(c.founder_title || 'Built Around Everyday Comfort & Dependability')}</h1>
        <p class="card-text" style="margin-top:12px;max-width:72ch;">
          ${esc(c.founder_bio || 'UniSpace Automation was created to make smart living effortless for every household—combining mobile app convenience, voice-activated lifestyle modes, and familiar physical wall switches that always feel natural to use.')}
        </p>
        <div class="grid-2" style="margin-top:20px;">
          <div class="card-3d card-pad">
            <span class="badge-3d">Mission</span>
            <p class="card-text" style="margin-top:10px;">${esc(c.mission || '')}</p>
          </div>
          <div class="card-3d card-pad">
            <span class="badge-3d">Vision</span>
            <p class="card-text" style="margin-top:10px;">${esc(c.vision || '')}</p>
          </div>
        </div>
      </section>
    `;
  }

  function contact(site) {
    const c = site?.content || {};
    let faqList = window.SMART_HOME_DATA.faqs;
    try {
      if (c.faqs_json) faqList = JSON.parse(c.faqs_json);
    } catch (_) {}

    const faqs = faqList.map((item, idx) => `
      <div class="card-3d card-pad">
        <button type="button" class="faq-trigger" data-faq="${idx}" aria-expanded="false"
          style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;background:none;border:none;color:var(--text-primary);font:inherit;font-weight:600;text-align:left;cursor:pointer;">
          <span>${esc(item.q)}</span>
          <span aria-hidden="true" style="color:var(--deep-ocean);font-size:1.1rem;">+</span>
        </button>
        <p class="card-text faq-body" data-faq-body="${idx}" hidden style="margin-top:10px;">${esc(item.a)}</p>
      </div>
    `).join('');

    return `
      <section class="grid-2" style="align-items:start;">
        <div class="panel-3d card-pad">
          <span class="eyebrow-3d">Project Inquiry</span>
          <h1 class="section-title" style="margin-top:14px;">Request a Customized Consultation</h1>
          <p class="card-text" style="margin-bottom:20px;">
            Tell us about your property and lifestyle preferences. Pricing is prepared individually based on your requirements and project complexity.
          </p>
          <form id="contact-form" style="display:grid;gap:14px;">
            <div class="grid-2">
              <div class="form-field">
                <label class="form-label" for="c-name">Full Name</label>
                <input id="c-name" class="input-3d" type="text" required placeholder="Your full name" />
              </div>
              <div class="form-field">
                <label class="form-label" for="c-phone">Phone Number</label>
                <input id="c-phone" class="input-3d" type="tel" required placeholder="+91 98..." />
              </div>
            </div>
            <div class="grid-2">
              <div class="form-field">
                <label class="form-label" for="c-email">Email Address</label>
                <input id="c-email" class="input-3d" type="email" required placeholder="you@example.com" />
              </div>
              <div class="form-field">
                <label class="form-label" for="c-location">City / Location</label>
                <input id="c-location" class="input-3d" type="text" required placeholder="City & neighborhood" />
              </div>
            </div>
            <div class="grid-2">
              <div class="form-field">
                <label class="form-label" for="c-scope">Property Type</label>
                <select id="c-scope" class="select-3d">
                  <option value="Apartment">Apartment</option>
                  <option value="Private Home">Private Home</option>
                  <option value="Independent House">Independent House</option>
                  <option value="Villa">Villa</option>
                  <option value="Office">Office</option>
                  <option value="Commercial Space">Commercial Space</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="c-rooms">Number of Rooms</label>
                <input id="c-rooms" class="input-3d" type="number" min="1" max="100" value="3" />
              </div>
            </div>
            <div class="form-field">
              <label class="form-label" for="c-services">Preferred Modes &amp; Optional Add-ons</label>
              <input id="c-services" class="input-3d" type="text" placeholder="e.g. Cinema Mode, Night Mode, Optional Voice Assistant, Kitchen Comfort..." />
            </div>
            <div class="form-field">
              <label class="form-label" for="c-msg">Project Requirements &amp; Message</label>
              <textarea id="c-msg" class="textarea-3d" required placeholder="Tell us about your rooms and the smart home experience you would like..."></textarea>
            </div>
            <button type="submit" class="btn-3d btn-3d-primary">Submit Consultation Inquiry</button>
          </form>
        </div>

        <div style="display:grid;gap:16px;">
          <div class="card-3d card-pad">
            <span class="badge-3d">Direct Contact</span>
            <h2 class="card-title" style="margin-top:12px;">Reach UniSpace Automation Support</h2>
            <p class="card-text">Email: ${esc(c.contact_email || 'support@aetherishome.com')}</p>
            <p class="card-text">Phone: ${esc(c.contact_phone || '')}</p>
            <p class="card-text">Location: ${esc(c.contact_address || '')}</p>
            <form id="support-form" style="display:grid;gap:10px;margin-top:14px;">
              <input id="s-name" class="input-3d" type="text" required placeholder="Your Name" />
              <input id="s-email" class="input-3d" type="email" required placeholder="Your Email" />
              <input id="s-subject" class="input-3d" type="text" required placeholder="Support Subject" />
              <textarea id="s-message" class="textarea-3d" style="min-height:84px;" required placeholder="How can our support team help?"></textarea>
              <button type="submit" class="btn-3d btn-3d-secondary">Send Support Message</button>
            </form>
          </div>
          ${faqs}
        </div>
      </section>
    `;
  }

  function privacy() {
    return `
      <article class="panel-3d card-pad">
        <span class="eyebrow-3d">Legal</span>
        <h1 class="section-title" style="margin-top:14px;">Privacy Policy</h1>
        <p class="card-text" style="margin-top:10px;">Last updated: December 2026</p>
        <h2 class="card-title" style="margin-top:22px;">1. Information We Collect</h2>
        <p class="card-text">We collect only the contact details and inquiry preferences you share so our team can prepare tailored smart home consultations and support.</p>
        <h2 class="card-title" style="margin-top:18px;">2. Private &amp; Respectful Handling</h2>
        <p class="card-text">Your home preferences, inquiry details, and support messages are handled privately and never sold to third parties.</p>
        <h2 class="card-title" style="margin-top:18px;">3. Data Retention &amp; Control</h2>
        <p class="card-text">You may request export or deletion of your inquiry and account records at any time through Support &amp; Contact.</p>
      </article>
    `;
  }

  function terms() {
    return `
      <article class="panel-3d card-pad">
        <span class="eyebrow-3d">Legal</span>
        <h1 class="section-title" style="margin-top:14px;">Terms &amp; Conditions</h1>
        <p class="card-text" style="margin-top:10px;">Last updated: December 2026</p>
        <h2 class="card-title" style="margin-top:22px;">1. Custom Project Proposals</h2>
        <p class="card-text">All smart home automation deployments are quoted individually based on customer requirements, property size, and project complexity.</p>
        <h2 class="card-title" style="margin-top:18px;">2. Installation &amp; Safety</h2>
        <p class="card-text">All installations are carried out following applicable electrical safety practices and site verification.</p>
        <h2 class="card-title" style="margin-top:18px;">3. Service &amp; Support</h2>
        <p class="card-text">Customized wall switches remain accessible for everyday operation alongside our mobile application and optional voice assistant features.</p>
      </article>
    `;
  }

  return {
    home,
    services,
    features,
    products,
    'app-download': appDownload,
    'client-portal': clientPortal,
    'admin-login': adminLogin,
    founder,
    contact,
    privacy,
    terms
  };
})();

