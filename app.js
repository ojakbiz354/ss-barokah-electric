(() => {
  'use strict';

  const STORAGE_KEY = 'ss_barokah_site_state_v3';
  const SESSION_KEY = 'ss_barokah_admin_session_v3';
  const REMEMBER_KEY = 'ss_barokah_remember_pref_v1';
  const SB_COLLAPSE_KEY = 'ss_barokah_sb_collapsed_v1';
  const DEFAULTS = window.SS_BAROKAH_CONFIG;
  const TAB_ORDER = ['dokumen', 'profil', 'kerja', 'ulasan', 'tetapan'];

  const TAB_META = {
    dokumen: {
      title: 'INVOIS & QUOTATION',
      desc: 'Bina, simpan, cetak PDF & hantar Invois atau Sebut Harga ke WhatsApp pelanggan.'
    },
    profil: {
      title: 'PROFIL & WHATSAPP',
      desc: 'Kemas kini nombor telefon, WhatsApp, maklumat bank invois dan waktu operasi.'
    },
    kerja: {
      title: 'GALERI KERJA KAMI',
      desc: 'Urus galeri foto projek elektrik, aircond dan renovation pada halaman utama.'
    },
    ulasan: {
      title: 'ULASAN GOOGLE',
      desc: 'Tambah, edit atau padam testimoni pelanggan yang dipaparkan di bahagian Kata Pelanggan.'
    },
    tetapan: {
      title: 'TETAPAN SYARIKAT & OWNER',
      desc: 'Tukar ikon atau muat naik logo syarikat, nama syarikat, no. SSM dan maklumat pemilik.'
    }
  };

  const MONTHS_EN = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  function loadState() {
    const base = {
      business: clone(DEFAULTS.business),
      portfolio: clone(DEFAULTS.portfolio),
      reviews: clone(DEFAULTS.reviews),
      documents: clone(DEFAULTS.seedDocuments),
      adminEmail: DEFAULTS.defaultAdminEmail,
      adminPassword: DEFAULTS.defaultAdminPassword
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      return {
        business: { ...base.business, ...(saved.business || {}) },
        portfolio: Array.isArray(saved.portfolio) && saved.portfolio.length ? saved.portfolio : base.portfolio,
        reviews: Array.isArray(saved.reviews) && saved.reviews.length ? saved.reviews : base.reviews,
        documents: Array.isArray(saved.documents) ? saved.documents : base.documents,
        adminEmail: saved.adminEmail || base.adminEmail,
        adminPassword: saved.adminPassword || base.adminPassword
      };
    } catch {
      return base;
    }
  }

  let state = loadState();
  let selectedSwitchIds = new Set();
  let activeAdminTab = 'dokumen';
  let docSubView = 'editor';
  let draft = state.documents.length ? clone(state.documents[0]) : createEmptyDraft('INVOICE');
  let editWorkId = null;
  let editRevId = null;
  let pendingDeleteKey = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('Amaran: Ruang simpanan pelayar penuh. Cuba guna gambar bersaiz lebih kecil.');
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function waLink(message, customPhone) {
    const raw = (customPhone || state.business.whatsappNumber || '60125753177').replace(/[^0-9]/g, '');
    const num = raw.startsWith('60') ? raw : (raw.startsWith('0') ? `6${raw}` : raw);
    return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
  }

  let currentStep = 0;
  let lastTotalText = '';

  function showToast(msg) {
    const el = document.getElementById('toast');
    const msgEl = document.getElementById('toast-msg');
    const fill = document.getElementById('toast-bar-fill');
    if (!el || !msgEl) return;
    msgEl.textContent = msg;
    el.classList.remove('show');
    if (fill) {
      fill.classList.remove('running');
      void fill.offsetWidth;
    }
    requestAnimationFrame(() => {
      el.classList.add('show');
      if (fill) fill.classList.add('running');
    });
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      el.classList.remove('show');
      if (fill) fill.classList.remove('running');
    }, 2850);
  }

  function setEditorStep(idx) {
    const nextIdx = Math.max(0, Math.min(3, Number(idx) || 0));
    const dirClass = nextIdx < currentStep ? 'slide-left' : 'slide-right';
    currentStep = nextIdx;
    const tabBar = document.getElementById('stepper-tabs');
    if (tabBar) tabBar.dataset.activeStep = String(currentStep);
    document.querySelectorAll('.step-tab').forEach((btn) => {
      const active = Number(btn.dataset.step) === currentStep;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.step-pane').forEach((pane, i) => {
      const isTarget = i === currentStep;
      pane.classList.remove('slide-left', 'slide-right');
      pane.classList.toggle('active', isTarget);
      if (isTarget) {
        void pane.offsetWidth;
        pane.classList.add(dirClass);
      }
    });
    const ind = document.getElementById('step-indicator');
    if (ind) ind.textContent = `Langkah ${currentStep + 1} / 4`;
    const prev = document.getElementById('step-prev-btn');
    const next = document.getElementById('step-next-btn');
    if (prev) {
      prev.disabled = currentStep === 0;
      prev.style.opacity = currentStep === 0 ? '0.45' : '1';
    }
    if (next) {
      next.innerHTML = currentStep === 3
        ? '<svg class="ico-btn" aria-hidden="true"><use href="#i-check"/></svg><span>Simpan</span>'
        : '<span>Seterusnya</span><svg class="ico-btn" aria-hidden="true"><use href="#i-arrow-right"/></svg>';
      next.classList.toggle('green', currentStep === 3);
      next.classList.toggle('navy', currentStep !== 3);
    }
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function nextDocNumber(type) {
    const year = new Date().getFullYear();
    const prefix = type === 'QUOTATION' ? `SSB-QT-${year}-` : `SSB-INV-${year}-`;
    const matching = state.documents.filter((d) => String(d.doc_no || '').startsWith(prefix));
    const maxNum = matching.reduce((acc, d) => {
      const n = parseInt(String(d.doc_no).split('-').pop(), 10);
      return Number.isFinite(n) ? Math.max(acc, n) : acc;
    }, 0);
    return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
  }

  function createEmptyDraft(type = 'INVOICE') {
    const b = state.business;
    return {
      id: null,
      doc_type: type,
      doc_no: nextDocNumber(type),
      doc_date: todayISO(),
      client_name: '',
      client_phone: '',
      client_address: '',
      site_title: 'LOKASI KERJA',
      site_phone: '',
      site_address: '',
      items: [{ desc: '', price: 0, qty: 1 }],
      tax_pct: 0,
      discount_rm: 0,
      deposit_rm: 0,
      bank_name: b.bankName || 'Maybank',
      bank_account_no: b.bankAccountNo || '',
      bank_account_name: b.bankAccountName || b.companyName,
      terms: DEFAULTS.defaultTerms[type] || DEFAULTS.defaultTerms.INVOICE,
      signature_text: b.signatureText || 'SS Barokah',
      manager_name: b.managerName || 'SS BAROKAH ELECTRIC'
    };
  }

  function formatDateDots(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '-';
    const [y, m, d] = iso.split('-');
    return `${d}.${m}.${y}`;
  }

  function formatDateLong(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '-';
    const [y, m, d] = iso.split('-');
    return `${d} ${MONTHS_EN[Number(m) - 1] || m} ${y}`;
  }

  function formatRM(n) {
    return `RM ${Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function calcDocTotals(doc) {
    const subtotal = (doc.items || []).reduce(
      (sum, it) => sum + (Number(it.price) || 0) * (Number(it.qty) || 0),
      0
    );
    const disc = Math.min(subtotal, Math.max(0, Number(doc.discount_rm) || 0));
    const afterDisc = subtotal - disc;
    const taxPct = Number(doc.tax_pct) || 0;
    const taxVal = afterDisc * (taxPct / 100);
    const grand = afterDisc + taxVal;
    const dep = Math.min(grand, Math.max(0, Number(doc.deposit_rm) || 0));
    return { subtotal, disc, taxPct, taxVal, grand, dep, balance: grand - dep };
  }

  /* ======================================================================
     LOGO & BUSINESS IDENTITY SYNC
     ====================================================================== */
  function renderLogoSlots() {
    const b = state.business;
    const iconKey = b.logoIcon || 'bulb';
    document.querySelectorAll('[data-logo-target]').forEach((slot) => {
      if (b.logoCustom) {
        slot.innerHTML = `<img src="${b.logoCustom}" alt="${esc(b.companyName)}">`;
      } else {
        const target = slot.dataset.logoTarget;
        const size = target === 'settings' ? 32 : (target === 'mob' ? 18 : 24);
        slot.innerHTML = `<svg width="${size}" height="${size}"><use href="#i-${esc(iconKey)}"/></svg>`;
      }
    });
    document.querySelectorAll('.icon-choice').forEach((btn) => {
      btn.classList.toggle('active', !b.logoCustom && btn.dataset.iconKey === iconKey);
    });
  }

  function renderBusinessInfo() {
    const b = state.business;
    const fullBrand = `${b.brandTop} ${b.brandSub}`.trim();

    document.getElementById('brand-top').textContent = b.brandTop;
    document.getElementById('brand-sub').textContent = b.brandSub;
    document.getElementById('sb-brand-top').textContent = b.brandTop;
    document.getElementById('login-brand-sub').textContent = fullBrand;
    document.getElementById('mob-brand-sub').textContent = fullBrand;
    document.getElementById('login-foot-company').textContent = `${b.companyName} · Sistem Pengurusan & Invois`;

    document.getElementById('top-phone-text').textContent = b.phoneDisplay;
    document.getElementById('top-phone-link').href = `tel:${b.phoneHref}`;
    document.getElementById('top-wa-link').href = waLink(b.defaultWaMessage);
    document.getElementById('top-wa-link').setAttribute('aria-label', `WhatsApp ${b.phoneDisplay}`);

    document.getElementById('hero-area').textContent = b.areaHeadline;
    document.getElementById('hero-lead').textContent = b.heroSubtitle;
    document.getElementById('hero-proof-text').textContent = b.ratingText || '5.0 · 84 ulasan Google';
    document.getElementById('hours-heading').textContent = b.hoursLabel;
    document.getElementById('hours-detail').textContent = b.hoursDetail;

    const footerWa = document.getElementById('footer-wa-btn');
    footerWa.href = waLink(`Hi ${b.contactName}, saya nak buat temujanji atau minta sebut harga. Lokasi: `);
    document.getElementById('footer-wa-label').textContent = `WhatsApp ${b.phoneDisplay}`;

    const footerTel = document.getElementById('footer-tel-link');
    footerTel.href = `tel:${b.phoneHref}`;
    footerTel.textContent = b.phoneDisplay;

    document.getElementById('footer-copy').textContent = `${b.companyName} · ${b.areaSummary}`;
    document.getElementById('dock-call-btn').href = `tel:${b.phoneHref}`;
    document.getElementById('dock-call-btn').setAttribute('aria-label', `Telefon ${b.phoneDisplay}`);

    renderLogoSlots();
    updateWhatsAppTarget();
  }

  /* ======================================================================
     MULTI-SELECT MCB SWITCHBOARD
     ====================================================================== */
  function renderSwitches() {
    const grid = document.getElementById('switch-grid');
    grid.innerHTML = DEFAULTS.switches.map((sw) => {
      const active = selectedSwitchIds.has(sw.id);
      if (sw.wide) {
        return `
          <button type="button" class="sw sw-wide" id="sw-${esc(sw.id)}" aria-pressed="${active ? 'true' : 'false'}" data-switch-id="${esc(sw.id)}">
            <span class="sw-wide-left">
              <span class="sw-led" aria-hidden="true"></span>
              <span class="sw-wide-copy">
                <span class="sw-name">${esc(sw.title)}</span>
                <span class="sw-sub">${esc(sw.subtitle)}</span>
              </span>
            </span>
            <span class="sw-housing" aria-hidden="true"><span class="sw-lever"></span></span>
          </button>
        `;
      }
      return `
        <button type="button" class="sw" id="sw-${esc(sw.id)}" aria-pressed="${active ? 'true' : 'false'}" data-switch-id="${esc(sw.id)}">
          <span class="sw-top" aria-hidden="true">
            <span class="sw-led"></span>
            <span class="sw-housing"><span class="sw-lever"></span></span>
          </span>
          <span class="sw-name">${esc(sw.title)}</span>
          <span class="sw-sub">${esc(sw.subtitle)}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.sw').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.switchId;
        if (selectedSwitchIds.has(id)) selectedSwitchIds.delete(id);
        else selectedSwitchIds.add(id);
        renderSwitches();
        updateWhatsAppTarget();
      });
    });
  }

  function updateWhatsAppTarget() {
    const b = state.business;
    const chosen = DEFAULTS.switches.filter((s) => selectedSwitchIds.has(s.id)).map((s) => s.label);
    const msg = chosen.length
      ? `Hi ${b.contactName}, saya memerlukan bantuan untuk: ${chosen.join(', ')}. Lokasi: `
      : (b.defaultWaMessage || `Hi ${b.contactName}, saya memerlukan bantuan perkhidmatan elektrik. Lokasi: `);
    const url = waLink(msg);
    document.getElementById('hero-wa-btn').href = url;
    document.getElementById('dock-wa-btn').href = url;
  }

  function renderStats() {
    const st = DEFAULTS.ratingStats;
    document.getElementById('stats-strip').innerHTML = `
      <div class="stat-cell lead">
        <div class="stat-num">${esc(st.score)}</div>
        <div class="stat-label">${esc(st.totalText)}</div>
      </div>
      ${st.breakdown.map((item) => `
        <div class="stat-cell">
          <div class="stat-num">${esc(item.count)}</div>
          <div class="stat-label">${esc(item.label)}</div>
        </div>
      `).join('')}
    `;
  }

  function renderPortfolio() {
    const grid = document.getElementById('portfolio-grid');
    grid.innerHTML = state.portfolio.map((item, idx) => `
      <button type="button" class="work-card" data-work-idx="${idx}" aria-label="Lihat gambar ${esc(item.title)}">
        <img src="${esc(item.image)}" alt="${esc(item.title)} — ${esc(item.category)}" loading="lazy">
        <span class="work-overlay">
          <span class="work-cat">${esc(item.category)}</span>
          <span class="work-title">${esc(item.title)}</span>
        </span>
      </button>
    `).join('');

    grid.querySelectorAll('.work-card').forEach((card) => {
      card.addEventListener('click', () => {
        const item = state.portfolio[Number(card.dataset.workIdx)];
        if (item) openLightbox(item);
      });
    });
  }

  function renderServices() {
    const grid = document.getElementById('services-grid');
    grid.innerHTML = DEFAULTS.services.map((svc) => `
      <button type="button" class="svc-card" data-target-switch="${esc(svc.switchId)}">
        <span class="svc-top">
          <span class="svc-num">${esc(svc.num)}</span>
          <span class="svc-tag">${esc(svc.tag)}</span>
        </span>
        <h3 class="svc-title">${esc(svc.title)}</h3>
        <p class="svc-desc">${esc(svc.desc)}</p>
        <span class="svc-cta">Petik suis &amp; WhatsApp →</span>
      </button>
    `).join('');

    grid.querySelectorAll('.svc-card').forEach((card) => {
      card.addEventListener('click', () => {
        selectedSwitchIds.add(card.dataset.targetSwitch);
        renderSwitches();
        updateWhatsAppTarget();
        const board = document.getElementById('switch-board');
        if (board) board.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  function renderReviews() {
    document.getElementById('reviews-grid').innerHTML = state.reviews.map((rev) => `
      <blockquote class="rev-card">
        <div>
          <div class="rev-stars" aria-label="${esc(rev.rating || 5)} daripada 5 bintang">${'★'.repeat(rev.rating || 5)}</div>
          <p class="rev-text">“${esc(rev.text)}”</p>
        </div>
        <div class="rev-author">
          <strong>${esc(rev.author)}</strong> · ${esc(rev.location)}
        </div>
      </blockquote>
    `).join('');
  }

  function renderCoverage() {
    document.getElementById('coverage-chips').innerHTML = DEFAULTS.coverageAreas.map((area, idx) => {
      const isLast = idx === DEFAULTS.coverageAreas.length - 1;
      return `<span class="chip${isLast ? ' muted' : ''}">${esc(area)}</span>`;
    }).join('');
  }

  function openLightbox(item) {
    document.getElementById('lightbox-img').src = item.image;
    document.getElementById('lightbox-img').alt = item.title;
    document.getElementById('lightbox-cat').textContent = item.category;
    document.getElementById('lightbox-title').textContent = item.title;
    document.getElementById('lightbox-caption').textContent = item.caption || '';
    document.getElementById('lightbox-modal').classList.add('open');
  }

  function closeLightbox() {
    document.getElementById('lightbox-modal').classList.remove('open');
  }

  function initReveal() {
    const els = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  }

  /* ======================================================================
     PORTAL ADMIN (#admin)
     ====================================================================== */
  function getRememberPref() {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      return raw ? JSON.parse(raw) : { remember: true, email: '' };
    } catch {
      return { remember: true, email: '' };
    }
  }

  function getAdminSession() {
    try {
      const persistent = localStorage.getItem(SESSION_KEY);
      if (persistent) return JSON.parse(persistent);
      const temp = sessionStorage.getItem(SESSION_KEY);
      return temp ? JSON.parse(temp) : null;
    } catch {
      return null;
    }
  }

  function openAdminView() {
    document.getElementById('public-site').classList.add('hidden');
    document.getElementById('admin-view').classList.add('active');
    if (window.location.hash !== '#admin') history.replaceState(null, '', '#admin');
    document.title = `Portal Admin — ${state.business.brandTop} ${state.business.brandSub}`;
    window.scrollTo(0, 0);
    syncAdminAuthUI();
  }

  function closeAdminView() {
    document.getElementById('admin-view').classList.remove('active');
    document.getElementById('public-site').classList.remove('hidden');
    if (window.location.hash === '#admin') history.replaceState(null, '', window.location.pathname);
    document.title = `${state.business.companyName} · ${state.business.areaSummary}`;
    window.scrollTo(0, 0);
  }

  function syncAdminAuthUI() {
    const session = getAdminSession();
    const loginScreen = document.getElementById('admin-login-screen');
    const workspace = document.getElementById('admin-workspace');

    if (session && session.email) {
      loginScreen.style.display = 'none';
      workspace.classList.add('active');
      document.getElementById('sidebar-admin-email').textContent = session.email;
      const collapsed = localStorage.getItem(SB_COLLAPSE_KEY) === '1';
      workspace.classList.toggle('sb-collapsed', collapsed);
      document.getElementById('btn-toggle-sb').title = collapsed ? 'Besarkan Sidebar' : 'Kecilkan Sidebar';
      setAdminTab(activeAdminTab);
      hydrateDraftIntoForm();
      renderPresetChips();
      renderItemsEditor();
      renderA4Preview();
      renderDocHistory();
      populateProfileForm();
      populateSettingsForm();
      renderAdminWorkList();
      renderAdminReviewList();
    } else {
      loginScreen.style.display = 'flex';
      workspace.classList.remove('active');
      const pref = getRememberPref();
      const chk = document.getElementById('admin-remember-chk');
      if (chk) chk.checked = pref.remember !== false;
      document.getElementById('admin-email-input').value = pref.remember && pref.email ? pref.email : state.adminEmail;
    }
  }

  function setAdminTab(tabId) {
    const prevIdx = Math.max(0, TAB_ORDER.indexOf(activeAdminTab));
    const nextIdx = Math.max(0, TAB_ORDER.indexOf(tabId));
    const dirClass = nextIdx < prevIdx ? 'slide-left' : 'slide-right';
    activeAdminTab = tabId;
    const meta = TAB_META[tabId] || TAB_META.dokumen;
    document.getElementById('admin-page-title').textContent = meta.title;
    document.getElementById('admin-page-desc').textContent = meta.desc;

    const mobNav = document.getElementById('admin-mobile-bnav');
    if (mobNav) mobNav.dataset.activeIdx = String(nextIdx);

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      const active = btn.dataset.adminTab === tabId;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
    });

    document.querySelectorAll('.admin-panel').forEach((panel) => {
      const isTarget = panel.id === `panel-${tabId}`;
      panel.classList.remove('slide-left', 'slide-right');
      panel.classList.toggle('active', isTarget);
      if (isTarget) {
        void panel.offsetWidth;
        panel.classList.add(dirClass);
      }
    });
  }

  function setCompactDocView(target) {
    const grid = document.getElementById('doc-editor-subview');
    if (grid) grid.dataset.compactView = target;
    const sw = document.getElementById('compact-doc-switch');
    if (sw) sw.dataset.activeIdx = target === 'preview' ? '1' : '0';
    document.querySelectorAll('[data-compact-target]').forEach((b) => {
      const active = b.dataset.compactTarget === target;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
  }

  function setDocSubView(view) {
    docSubView = view;
    const isEditor = view === 'editor';
    document.getElementById('doc-editor-subview').style.display = isEditor ? '' : 'none';
    document.getElementById('doc-history-subview').style.display = isEditor ? 'none' : 'block';
    document.getElementById('editor-actions-bar').style.display = isEditor ? '' : 'none';
    const compactBar = document.getElementById('compact-doc-switch');
    if (compactBar) compactBar.style.display = isEditor ? '' : 'none';
    document.getElementById('subview-editor-btn').classList.toggle('amber', isEditor);
    document.getElementById('subview-history-btn').classList.toggle('amber', !isEditor);
  }

  function hydrateDraftIntoForm() {
    const isInv = draft.doc_type === 'INVOICE';
    const segWrap = document.getElementById('doc-seg-toggle');
    if (segWrap) segWrap.dataset.activeIdx = isInv ? '0' : '1';
    document.getElementById('seg-inv-btn').classList.toggle('active', isInv);
    document.getElementById('seg-qt-btn').classList.toggle('active', !isInv);
    document.getElementById('f-doc-no').value = draft.doc_no || '';
    document.getElementById('f-doc-date').value = draft.doc_date || todayISO();
    document.getElementById('f-client-name').value = draft.client_name || '';
    document.getElementById('f-client-phone').value = draft.client_phone || '';
    document.getElementById('f-client-addr').value = draft.client_address || '';
    document.getElementById('f-site-title').value = draft.site_title || '';
    document.getElementById('f-site-phone').value = draft.site_phone || '';
    document.getElementById('f-site-addr').value = draft.site_address || '';
    document.getElementById('f-tax').value = draft.tax_pct ?? 0;
    document.getElementById('f-disc').value = draft.discount_rm ?? 0;
    document.getElementById('f-dep').value = draft.deposit_rm ?? 0;
    document.getElementById('f-bank-name').value = draft.bank_name || '';
    document.getElementById('f-bank-no').value = draft.bank_account_no || '';
    document.getElementById('f-bank-owner').value = draft.bank_account_name || '';
    document.getElementById('f-terms').value = draft.terms || '';
    document.getElementById('f-sign-text').value = draft.signature_text || '';
    document.getElementById('f-manager-name').value = draft.manager_name || '';
  }

  function renderPresetChips() {
    const el = document.getElementById('preset-chips');
    el.innerHTML = DEFAULTS.quotePresets.map((p, idx) => `
      <button type="button" class="preset-chip" data-preset="${idx}">+ ${esc(p.short)}</button>
    `).join('');

    el.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = DEFAULTS.quotePresets[Number(btn.dataset.preset)];
        if (!p) return;
        if (draft.items.length === 1 && !draft.items[0].desc && !draft.items[0].price) {
          draft.items[0] = { desc: p.desc, price: p.price, qty: 1 };
        } else {
          draft.items.push({ desc: p.desc, price: p.price, qty: 1 });
        }
        renderItemsEditor();
        renderA4Preview();
      });
    });
  }

  function renderItemsEditor() {
    const list = document.getElementById('items-editor-list');
    list.innerHTML = draft.items.map((it, idx) => `
      <div class="item-editor-card">
        <div class="item-editor-top">
          <span class="item-editor-badge">Item #${idx + 1}</span>
          <button type="button" class="btn-del-text" data-del-row="${idx}">Hapus</button>
        </div>
        <div class="field-grid-2">
          <div class="f-group full">
            <input type="text" class="f-input" placeholder="Keterangan kerja / bahan" value="${esc(it.desc)}" data-row="${idx}" data-key="desc">
          </div>
          <div class="f-group">
            <label>Harga Seunit (RM)</label>
            <input type="number" class="f-input" min="0" step="0.01" value="${esc(it.price)}" data-row="${idx}" data-key="price">
          </div>
          <div class="f-group">
            <label>Kuantiti</label>
            <input type="number" class="f-input" min="1" step="1" value="${esc(it.qty)}" data-row="${idx}" data-key="qty">
          </div>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-row]').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.dataset.row);
        const key = input.dataset.key;
        draft.items[idx][key] = key === 'desc' ? input.value : Number(input.value || 0);
        renderA4Preview();
      });
    });

    list.querySelectorAll('[data-del-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.items.splice(Number(btn.dataset.delRow), 1);
        if (!draft.items.length) draft.items.push({ desc: '', price: 0, qty: 1 });
        renderItemsEditor();
        renderA4Preview();
      });
    });
  }

  function renderA4Preview() {
    const b = state.business;
    const isInv = draft.doc_type === 'INVOICE';
    const totals = calcDocTotals(draft);

    document.getElementById('p-brand-name').textContent = `${b.brandTop} ${b.brandSub}`.trim();
    document.getElementById('p-slogan').textContent = (b.companyName || '').toUpperCase();
    document.getElementById('p-ssm').textContent = b.ssmNo ? `No. Pendaftaran: ${b.ssmNo}` : '';
    document.getElementById('p-doc-type').textContent = isInv ? 'INVOICE' : 'QUOTATION';
    document.getElementById('p-date-dot').textContent = `DATE. ${formatDateDots(draft.doc_date)}`;
    document.getElementById('p-to-label').textContent = isInv ? 'INVOICE TO' : 'QUOTATION TO';
    document.getElementById('p-client-name').textContent = draft.client_name || '-';
    document.getElementById('p-client-addr').textContent = draft.client_address || '-';
    document.getElementById('p-client-phone').textContent = draft.client_phone || '';

    document.getElementById('p-site-title').textContent = draft.site_title || 'LOKASI KERJA';
    document.getElementById('p-site-addr').textContent = draft.site_address || draft.client_address || '-';
    document.getElementById('p-site-phone').textContent = draft.site_phone || draft.client_phone || '';

    document.getElementById('p-meta-date').textContent = `DATE: ${formatDateLong(draft.doc_date)}`;
    document.getElementById('p-meta-no').textContent = `${isInv ? 'INVOICE NO' : 'QUOTATION NO'}: ${draft.doc_no || '-'}`;

    const tbody = document.getElementById('p-items-tbody');
    const validItems = draft.items.filter((it) => it.desc || Number(it.price) > 0);
    if (!validItems.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:18px;">Belum ada item kerja.</td></tr>';
    } else {
      tbody.innerHTML = validItems.map((it, idx) => {
        const lineTotal = (Number(it.price) || 0) * (Number(it.qty) || 0);
        return `
          <tr>
            <td>${idx + 1}.</td>
            <td>${esc(it.desc || '-')}</td>
            <td class="r">${formatRM(it.price)}</td>
            <td class="c">${esc(it.qty)}</td>
            <td class="r"><strong>${formatRM(lineTotal)}</strong></td>
          </tr>
        `;
      }).join('');
    }

    const countBadge = document.getElementById('step-item-count');
    if (countBadge) countBadge.textContent = validItems.length;

    document.getElementById('p-due-label').textContent = totals.dep > 0 ? 'BALANCE DUE' : (isInv ? 'TOTAL DUE' : 'TOTAL AMOUNT');
    const newTotalText = formatRM(totals.dep > 0 ? totals.balance : totals.grand);
    const totalBox = document.getElementById('p-striped-total');
    totalBox.textContent = newTotalText;
    if (lastTotalText && lastTotalText !== newTotalText) {
      totalBox.classList.remove('pulse');
      void totalBox.offsetWidth;
      totalBox.classList.add('pulse');
    }
    lastTotalText = newTotalText;
    document.getElementById('p-subtotal').textContent = formatRM(totals.subtotal);
    document.getElementById('p-disc-row').style.display = totals.disc > 0 ? 'flex' : 'none';
    document.getElementById('p-disc-val').textContent = `- ${formatRM(totals.disc)}`;
    document.getElementById('p-tax-label').textContent = totals.taxPct > 0 ? `TAX (${totals.taxPct}%):` : 'TAX:';
    document.getElementById('p-tax-val').textContent = formatRM(totals.taxVal);
    document.getElementById('p-grand-total').textContent = formatRM(totals.grand);
    document.getElementById('p-dep-row').style.display = totals.dep > 0 ? 'flex' : 'none';
    document.getElementById('p-dep-val').textContent = `- ${formatRM(totals.dep)}`;
    document.getElementById('p-bal-row').style.display = totals.dep > 0 ? 'flex' : 'none';
    document.getElementById('p-bal-val').textContent = formatRM(totals.balance);

    document.getElementById('p-pay-acc').textContent = draft.bank_account_no || '-';
    document.getElementById('p-pay-owner').textContent = draft.bank_account_name || b.companyName;
    document.getElementById('p-pay-bank').textContent = draft.bank_name || '-';
    document.getElementById('p-terms-text').textContent = draft.terms || '-';
    document.getElementById('p-role-lbl').textContent = b.managerRole || 'PENGURUSAN';
    document.getElementById('p-sign-script').textContent = draft.signature_text || b.signatureText || 'SS Barokah';
    document.getElementById('p-manager-name').textContent = draft.manager_name || b.managerName || 'SS BAROKAH ELECTRIC';

    document.getElementById('p-foot-email').textContent = b.email || 'ssbarokahelectric@gmail.com';
    document.getElementById('p-foot-phone').textContent = b.phoneDisplay;
    document.getElementById('p-foot-addr').textContent = b.address || 'Klang Valley, Selangor & Kuala Lumpur';
    document.getElementById('p-foot-contact').textContent = `Tel / WhatsApp: ${b.phoneDisplay}`;
  }

  function renderDocHistory() {
    document.getElementById('history-count').textContent = state.documents.length;
    const list = document.getElementById('doc-history-list');
    if (!state.documents.length) {
      list.innerHTML = '<div class="admin-card" style="text-align:center;color:var(--muted);">Belum ada Invois atau Quotation tersimpan.</div>';
      return;
    }

    list.innerHTML = state.documents.map((doc) => {
      const totals = calcDocTotals(doc);
      const isQt = doc.doc_type === 'QUOTATION';
      const delKey = `doc:${doc.id}`;
      return `
        <div class="history-card">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <span class="doc-badge ${isQt ? 'qt' : 'inv'}">${esc(doc.doc_type)}</span>
              <strong style="color:var(--navy-sidebar);font-size:15px;">${esc(doc.doc_no)}</strong>
              <span style="font-size:13px;color:var(--muted);">${esc(formatDateDots(doc.doc_date))}</span>
            </div>
            <div style="font-weight:700;font-size:15px;">${esc(doc.client_name || 'Tanpa Nama')}</div>
            <div style="font-size:13px;color:var(--muted);">${esc(doc.client_phone || '-')} · <strong style="color:var(--navy-sidebar);">${formatRM(totals.grand)}</strong></div>
          </div>
          <div class="history-actions">
            <button type="button" class="pill-btn" data-edit-doc="${esc(doc.id)}">Buka / Edit</button>
            ${isQt ? `<button type="button" class="pill-btn amber" data-convert-doc="${esc(doc.id)}">Jadikan Invois</button>` : ''}
            <button type="button" class="btn-del-text" data-delete-doc="${esc(doc.id)}">${pendingDeleteKey === delKey ? 'Pasti Padam?' : 'Hapus'}</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-edit-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.documents.find((d) => d.id === btn.dataset.editDoc);
        if (!found) return;
        draft = clone(found);
        hydrateDraftIntoForm();
        renderItemsEditor();
        renderA4Preview();
        setDocSubView('editor');
      });
    });

    list.querySelectorAll('[data-convert-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.documents.find((d) => d.id === btn.dataset.convertDoc);
        if (!found) return;
        draft = {
          ...clone(found),
          id: null,
          doc_type: 'INVOICE',
          doc_no: nextDocNumber('INVOICE'),
          doc_date: todayISO(),
          terms: DEFAULTS.defaultTerms.INVOICE
        };
        hydrateDraftIntoForm();
        renderItemsEditor();
        renderA4Preview();
        setDocSubView('editor');
        showToast('Quotation ditukar kepada draf Invois baharu. Klik Simpan untuk rekodkan.');
      });
    });

    list.querySelectorAll('[data-delete-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deleteDoc;
        const delKey = `doc:${id}`;
        if (pendingDeleteKey !== delKey) {
          pendingDeleteKey = delKey;
          renderDocHistory();
          showToast('Klik sekali lagi untuk sahkan padam dokumen.');
          return;
        }
        pendingDeleteKey = null;
        state.documents = state.documents.filter((d) => d.id !== id);
        saveState();
        renderDocHistory();
        showToast('Dokumen telah dipadam.');
      });
    });
  }

  function saveCurrentDoc() {
    if (!draft.client_name.trim()) {
      setCompactDocView('editor');
      setEditorStep(1);
      showToast('Sila masukkan Nama Pelanggan terlebih dahulu.');
      document.getElementById('f-client-name').focus();
      return;
    }
    const copy = clone(draft);
    if (!copy.id) {
      copy.id = `doc-${Date.now()}`;
      draft.id = copy.id;
      state.documents.unshift(copy);
    } else {
      const idx = state.documents.findIndex((d) => d.id === copy.id);
      if (idx >= 0) state.documents[idx] = copy;
      else state.documents.unshift(copy);
    }
    saveState();
    renderDocHistory();
    showToast(`${copy.doc_type} ${copy.doc_no} berjaya disimpan.`);
  }

  function shareDocWhatsApp() {
    const b = state.business;
    const totals = calcDocTotals(draft);
    const lines = draft.items
      .filter((it) => it.desc || Number(it.price) > 0)
      .map((it, i) => `${i + 1}. ${it.desc} (${it.qty} × ${formatRM(it.price)}) = ${formatRM(it.price * it.qty)}`);

    const summary = [
      `*${draft.doc_type} · ${b.companyName}*`,
      `No: ${draft.doc_no} | Tarikh: ${formatDateDots(draft.doc_date)}`,
      `Kepada: ${draft.client_name || 'Pelanggan'}`,
      '',
      ...lines,
      '',
      totals.disc > 0 ? `Diskaun: - ${formatRM(totals.disc)}` : null,
      `*JUMLAH BESAR: ${formatRM(totals.grand)}*`,
      totals.dep > 0 ? `Deposit Dibayar: ${formatRM(totals.dep)}\n*BAKI PERLU DIBAYAR: ${formatRM(totals.balance)}*` : null,
      draft.bank_account_no ? `Bayaran: ${draft.bank_name} · ${draft.bank_account_no} (${draft.bank_account_name})` : null,
      `Terima kasih · ${b.contactName} (${b.phoneDisplay})`
    ].filter(Boolean).join('\n');

    const url = draft.client_phone ? waLink(summary, draft.client_phone) : `https://wa.me/?text=${encodeURIComponent(summary)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function populateProfileForm() {
    const b = state.business;
    document.getElementById('prof-phone').value = b.phoneDisplay || '';
    document.getElementById('prof-wa').value = b.whatsappNumber || '';
    document.getElementById('prof-email').value = b.email || '';
    document.getElementById('prof-bank-name').value = b.bankName || '';
    document.getElementById('prof-bank-no').value = b.bankAccountNo || '';
    document.getElementById('prof-bank-owner').value = b.bankAccountName || b.companyName;
    document.getElementById('prof-rating').value = b.ratingText || '';
    document.getElementById('prof-hours').value = b.hoursDetail || '';
  }

  function populateSettingsForm() {
    const b = state.business;
    document.getElementById('st-brand-top').value = b.brandTop || '';
    document.getElementById('st-brand-sub').value = b.brandSub || '';
    document.getElementById('st-company').value = b.companyName || '';
    document.getElementById('st-ssm').value = b.ssmNo || '';
    document.getElementById('st-owner').value = b.contactName || '';
    document.getElementById('st-mgr').value = b.managerName || '';
    document.getElementById('st-role').value = b.managerRole || 'PENGURUSAN';
    document.getElementById('st-sign').value = b.signatureText || '';
    document.getElementById('st-area').value = b.areaHeadline || '';
    document.getElementById('st-hero-sub').value = b.heroSubtitle || '';
    document.getElementById('st-addr').value = b.address || '';
    document.getElementById('st-admin-mail').value = state.adminEmail || '';
    document.getElementById('st-admin-pass').value = '';
  }

  function renderAdminWorkList() {
    const list = document.getElementById('admin-work-list');
    list.innerHTML = state.portfolio.map((item) => {
      const delKey = `work:${item.id}`;
      return `
        <div class="crud-photo-card">
          <img src="${esc(item.image)}" alt="${esc(item.title)}">
          <div class="crud-photo-foot">
            <div>
              <div style="font-weight:700;font-size:14px;color:var(--navy-sidebar);">${esc(item.title)}</div>
              <div style="font-size:12px;color:var(--muted);">${esc(item.category)}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-edit-text" data-edit-work="${esc(item.id)}">Edit</button>
              <button type="button" class="btn-del-text" data-del-work="${esc(item.id)}">${pendingDeleteKey === delKey ? 'Pasti?' : 'Hapus'}</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-edit-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = state.portfolio.find((x) => x.id === btn.dataset.editWork);
        if (!w) return;
        editWorkId = w.id;
        document.getElementById('work-title-in').value = w.title;
        document.getElementById('work-cat-in').value = w.category;
        document.getElementById('work-caption-in').value = w.caption || '';
        document.getElementById('work-url-in').value = w.image.startsWith('data:') ? '' : w.image;
        document.getElementById('work-form-title').textContent = 'Edit Foto Galeri Kerja Kami';
        document.getElementById('work-submit-btn').textContent = 'Simpan Edit';
        document.getElementById('work-cancel-btn').style.display = 'inline-flex';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    list.querySelectorAll('[data-del-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delWork;
        const delKey = `work:${id}`;
        if (pendingDeleteKey !== delKey) {
          pendingDeleteKey = delKey;
          renderAdminWorkList();
          showToast('Klik sekali lagi untuk sahkan padam foto.');
          return;
        }
        pendingDeleteKey = null;
        state.portfolio = state.portfolio.filter((x) => x.id !== id);
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        showToast('Foto kerja telah dipadam.');
      });
    });
  }

  function renderAdminReviewList() {
    const list = document.getElementById('admin-review-list');
    list.innerHTML = state.reviews.map((rev) => {
      const delKey = `rev:${rev.id}`;
      return `
        <div class="crud-rev-card">
          <div>
            <div style="color:var(--amber);font-size:13px;letter-spacing:0.08em;margin-bottom:4px;">★★★★★</div>
            <div style="font-weight:700;font-size:14.5px;color:var(--navy-sidebar);">${esc(rev.author)} · <span style="color:var(--muted);font-weight:500;">${esc(rev.location)}</span></div>
            <p style="margin:6px 0 0;font-size:13.5px;color:#475569;">“${esc(rev.text)}”</p>
          </div>
          <div style="text-align:right;">
            <button type="button" class="btn-edit-text" data-edit-rev="${esc(rev.id)}">Edit</button>
            <button type="button" class="btn-del-text" data-del-rev="${esc(rev.id)}">${pendingDeleteKey === delKey ? 'Pasti?' : 'Hapus'}</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-edit-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.reviews.find((x) => x.id === btn.dataset.editRev);
        if (!r) return;
        editRevId = r.id;
        document.getElementById('rev-author-in').value = r.author;
        document.getElementById('rev-loc-in').value = r.location;
        document.getElementById('rev-text-in').value = r.text;
        document.getElementById('rev-form-title').textContent = 'Edit Ulasan Pelanggan';
        document.getElementById('rev-submit-btn').textContent = 'Simpan Edit';
        document.getElementById('rev-cancel-btn').style.display = 'inline-flex';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    list.querySelectorAll('[data-del-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delRev;
        const delKey = `rev:${id}`;
        if (pendingDeleteKey !== delKey) {
          pendingDeleteKey = delKey;
          renderAdminReviewList();
          showToast('Klik sekali lagi untuk sahkan padam ulasan.');
          return;
        }
        pendingDeleteKey = null;
        state.reviews = state.reviews.filter((x) => x.id !== id);
        saveState();
        renderReviews();
        renderAdminReviewList();
        showToast('Ulasan telah dipadam.');
      });
    });
  }

  function compressUploadedImage(file, maxW = 900) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal baca fail'));
      reader.onload = () => {
        if (file.type === 'image/svg+xml') { resolve(reader.result); return; }
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak sah'));
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ======================================================================
     EVENT WIRING
     ====================================================================== */
  function bindEvents() {
    document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
    document.getElementById('lightbox-modal').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox-modal') closeLightbox();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });

    document.getElementById('open-admin-btn').addEventListener('click', openAdminView);
    document.getElementById('login-back-btn').addEventListener('click', closeAdminView);

    // Collapsible Sidebar Toggle (Hidden Behind Logo — works on both Full PC & Minimized PC 768-1023px)
    document.getElementById('btn-toggle-sb').addEventListener('click', () => {
      const ws = document.getElementById('admin-workspace');
      if (window.innerWidth >= 768 && window.innerWidth <= 1023) {
        const expanded = ws.classList.toggle('sb-expanded-mid');
        document.getElementById('btn-toggle-sb').title = expanded ? 'Kecilkan Sidebar' : 'Besarkan Sidebar';
      } else {
        const collapsed = ws.classList.toggle('sb-collapsed');
        localStorage.setItem(SB_COLLAPSE_KEY, collapsed ? '1' : '0');
        document.getElementById('btn-toggle-sb').title = collapsed ? 'Besarkan Sidebar' : 'Kecilkan Sidebar';
      }
    });

    // Compact Editor / Pratinjau A4 Switcher (Half-Screen PC <= 960px & Mobile)
    document.querySelectorAll('[data-compact-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setCompactDocView(btn.dataset.compactTarget);
      });
    });

    // Show/Hide Password
    document.getElementById('toggle-pw-btn').addEventListener('click', () => {
      const inp = document.getElementById('admin-pass-input');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      document.getElementById('toggle-pw-btn').textContent = show ? 'Tutup' : 'Lihat';
    });

    document.getElementById('admin-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-email-input').value.trim().toLowerCase();
      const pass = document.getElementById('admin-pass-input').value.trim();
      const remember = Boolean(document.getElementById('admin-remember-chk')?.checked);
      const err = document.getElementById('admin-login-error');

      if (email === state.adminEmail.toLowerCase() && pass === state.adminPassword) {
        const payload = JSON.stringify({ email, remember });
        if (remember) {
          localStorage.setItem(SESSION_KEY, payload);
          sessionStorage.removeItem(SESSION_KEY);
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: true, email }));
        } else {
          sessionStorage.setItem(SESSION_KEY, payload);
          localStorage.removeItem(SESSION_KEY);
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: false, email: '' }));
        }
        err.style.display = 'none';
        document.getElementById('admin-pass-input').value = '';
        syncAdminAuthUI();
        showToast(remember ? 'Berjaya log masuk (Ingat saya aktif).' : 'Berjaya log masuk untuk sesi ini.');
      } else {
        err.textContent = 'Email atau password tidak tepat. Cuba semula.';
        err.style.display = 'block';
      }
    });

    ['sidebar-logout-btn', 'mob-logout-btn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        syncAdminAuthUI();
        showToast('Anda telah keluar akaun.');
      });
    });

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setAdminTab(btn.dataset.adminTab));
    });

    // Setup D Stepper Tabs & Prev/Next
    document.querySelectorAll('.step-tab').forEach((btn) => {
      btn.addEventListener('click', () => setEditorStep(Number(btn.dataset.step)));
    });
    document.getElementById('step-prev-btn').addEventListener('click', () => {
      if (currentStep > 0) setEditorStep(currentStep - 1);
    });
    document.getElementById('step-next-btn').addEventListener('click', () => {
      if (currentStep < 3) setEditorStep(currentStep + 1);
      else saveCurrentDoc();
    });
    setEditorStep(0);

    // Document Sub-views & Actions
    document.getElementById('subview-editor-btn').addEventListener('click', () => setDocSubView('editor'));
    document.getElementById('subview-history-btn').addEventListener('click', () => {
      renderDocHistory();
      setDocSubView('history');
    });

    document.getElementById('new-inv-btn').addEventListener('click', () => {
      draft = createEmptyDraft('INVOICE');
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      setDocSubView('editor');
      setEditorStep(0);
      showToast('Draf Invois baharu dicipta.');
    });

    document.getElementById('new-qt-btn').addEventListener('click', () => {
      draft = createEmptyDraft('QUOTATION');
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      setDocSubView('editor');
      setEditorStep(0);
      showToast('Draf Quotation baharu dicipta.');
    });

    document.getElementById('save-doc-btn').addEventListener('click', saveCurrentDoc);
    document.getElementById('wa-doc-btn').addEventListener('click', shareDocWhatsApp);
    document.getElementById('print-doc-btn').addEventListener('click', () => {
      if (docSubView !== 'editor') {
        setDocSubView('editor');
        setTimeout(() => window.print(), 120);
      } else {
        window.print();
      }
    });

    document.querySelectorAll('[data-doctype]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextType = btn.dataset.doctype;
        if (draft.doc_type === nextType) return;
        draft.doc_type = nextType;
        if (nextType === 'QUOTATION' && draft.doc_no.startsWith('SSB-INV')) {
          draft.doc_no = draft.doc_no.replace('SSB-INV', 'SSB-QT');
        } else if (nextType === 'INVOICE' && draft.doc_no.startsWith('SSB-QT')) {
          draft.doc_no = draft.doc_no.replace('SSB-QT', 'SSB-INV');
        }
        if (draft.terms === DEFAULTS.defaultTerms.INVOICE || draft.terms === DEFAULTS.defaultTerms.QUOTATION) {
          draft.terms = DEFAULTS.defaultTerms[nextType];
        }
        hydrateDraftIntoForm();
        renderA4Preview();
      });
    });

    document.getElementById('copy-to-site-btn').addEventListener('click', () => {
      draft.site_address = draft.client_address;
      draft.site_phone = draft.client_phone;
      document.getElementById('f-site-addr').value = draft.site_address;
      document.getElementById('f-site-phone').value = draft.site_phone;
      renderA4Preview();
      showToast('Alamat & telefon disalin ke Lokasi Kerja.');
    });

    const fieldMap = [
      ['f-doc-no', 'doc_no'], ['f-doc-date', 'doc_date'], ['f-client-name', 'client_name'],
      ['f-client-phone', 'client_phone'], ['f-client-addr', 'client_address'], ['f-site-title', 'site_title'],
      ['f-site-phone', 'site_phone'], ['f-site-addr', 'site_address'], ['f-tax', 'tax_pct'],
      ['f-disc', 'discount_rm'], ['f-dep', 'deposit_rm'], ['f-bank-name', 'bank_name'],
      ['f-bank-no', 'bank_account_no'], ['f-bank-owner', 'bank_account_name'],
      ['f-terms', 'terms'], ['f-sign-text', 'signature_text'], ['f-manager-name', 'manager_name']
    ];
    fieldMap.forEach(([id, key]) => {
      const el = document.getElementById(id);
      const handler = () => {
        draft[key] = ['tax_pct', 'discount_rm', 'deposit_rm'].includes(key) ? Number(el.value || 0) : el.value;
        renderA4Preview();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    document.getElementById('add-item-btn').addEventListener('click', () => {
      draft.items.push({ desc: '', price: 0, qty: 1 });
      renderItemsEditor();
      renderA4Preview();
    });

    // Save Profile
    document.getElementById('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const b = state.business;
      b.phoneDisplay = document.getElementById('prof-phone').value.trim();
      b.whatsappNumber = document.getElementById('prof-wa').value.trim().replace(/[^0-9]/g, '');
      b.phoneHref = `+${b.whatsappNumber}`;
      b.email = document.getElementById('prof-email').value.trim();
      b.bankName = document.getElementById('prof-bank-name').value.trim();
      b.bankAccountNo = document.getElementById('prof-bank-no').value.trim();
      b.bankAccountName = document.getElementById('prof-bank-owner').value.trim();
      b.ratingText = document.getElementById('prof-rating').value.trim();
      b.hoursDetail = document.getElementById('prof-hours').value.trim();

      draft.bank_name = b.bankName;
      draft.bank_account_no = b.bankAccountNo;
      draft.bank_account_name = b.bankAccountName;

      saveState();
      renderBusinessInfo();
      hydrateDraftIntoForm();
      renderA4Preview();
      showToast('Profil & tetapan WhatsApp berjaya disimpan.');
    });

    // Tetapan Syarikat & Logo
    document.querySelectorAll('.icon-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.business.logoCustom = '';
        state.business.logoIcon = btn.dataset.iconKey;
        saveState();
        renderLogoSlots();
        showToast('Ikon syarikat ditukar!');
      });
    });

    document.getElementById('set-logo-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        state.business.logoCustom = await compressUploadedImage(file, 320);
        saveState();
        renderLogoSlots();
        showToast('Logo syarikat baharu berjaya dimuat naik!');
      } catch {
        showToast('Gagal memproses fail logo. Cuba fail PNG/JPG lain.');
      }
    });

    document.getElementById('btn-reset-logo').addEventListener('click', () => {
      state.business.logoCustom = '';
      state.business.logoIcon = 'bulb';
      saveState();
      renderLogoSlots();
      showToast('Logo dikembalikan ke ikon asal.');
    });

    document.getElementById('settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const b = state.business;
      b.brandTop = document.getElementById('st-brand-top').value.trim().toUpperCase();
      b.brandSub = document.getElementById('st-brand-sub').value.trim().toUpperCase();
      b.companyName = document.getElementById('st-company').value.trim();
      b.ssmNo = document.getElementById('st-ssm').value.trim();
      b.contactName = document.getElementById('st-owner').value.trim();
      b.managerName = document.getElementById('st-mgr').value.trim().toUpperCase();
      b.managerRole = document.getElementById('st-role').value.trim().toUpperCase() || 'PENGURUSAN';
      b.signatureText = document.getElementById('st-sign').value.trim();
      b.areaHeadline = document.getElementById('st-area').value.trim().toUpperCase();
      b.heroSubtitle = document.getElementById('st-hero-sub').value.trim();
      b.address = document.getElementById('st-addr').value.trim();
      b.bankAccountName = b.companyName;

      const newMail = document.getElementById('st-admin-mail').value.trim();
      if (newMail) {
        state.adminEmail = newMail;
        const cur = getAdminSession();
        if (localStorage.getItem(SESSION_KEY)) {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ ...(cur || {}), email: newMail }));
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: true, email: newMail }));
        } else {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...(cur || {}), email: newMail }));
        }
        document.getElementById('sidebar-admin-email').textContent = newMail;
      }
      const newPass = document.getElementById('st-admin-pass').value.trim();
      if (newPass) {
        state.adminPassword = newPass;
        document.getElementById('st-admin-pass').value = '';
      }

      draft.signature_text = b.signatureText;
      draft.manager_name = b.managerName;
      draft.bank_account_name = b.companyName;

      saveState();
      renderBusinessInfo();
      hydrateDraftIntoForm();
      renderA4Preview();
      populateProfileForm();
      showToast('Semua tetapan syarikat & owner berjaya disimpan!');
    });

    document.getElementById('reset-defaults-btn').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      state = loadState();
      draft = state.documents.length ? clone(state.documents[0]) : createEmptyDraft('INVOICE');
      renderAll();
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      renderDocHistory();
      populateProfileForm();
      populateSettingsForm();
      renderAdminWorkList();
      renderAdminReviewList();
      showToast('Tetapan dikembalikan ke asal.');
    });

    // Galeri Kerja Kami (BM Upload + Edit)
    document.getElementById('work-file-in').addEventListener('change', (e) => {
      const f = e.target.files[0];
      document.getElementById('work-file-lbl').textContent = f ? `Dipilih: ${f.name}` : 'Pilih Gambar dari Peranti';
    });

    function resetWorkForm() {
      editWorkId = null;
      document.getElementById('work-form').reset();
      document.getElementById('work-file-lbl').textContent = 'Pilih Gambar dari Peranti';
      document.getElementById('work-form-title').textContent = 'Tambah Foto Galeri Kerja Kami';
      document.getElementById('work-submit-btn').innerHTML = '<svg class="ico-btn" aria-hidden="true"><use href="#i-plus"/></svg><span>Tambah Foto</span>';
      document.getElementById('work-cancel-btn').style.display = 'none';
    }
    document.getElementById('work-cancel-btn').addEventListener('click', resetWorkForm);

    document.getElementById('work-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('work-title-in').value.trim();
      const category = document.getElementById('work-cat-in').value;
      const caption = document.getElementById('work-caption-in').value.trim();
      const urlInput = document.getElementById('work-url-in').value.trim();
      const fileInput = document.getElementById('work-file-in');

      let uploaded = '';
      if (fileInput.files && fileInput.files[0]) {
        try { uploaded = await compressUploadedImage(fileInput.files[0], 900); }
        catch { showToast('Gagal memproses gambar.'); return; }
      }

      if (editWorkId) {
        const w = state.portfolio.find((x) => x.id === editWorkId);
        if (w) {
          w.title = title;
          w.category = category;
          w.caption = caption;
          if (uploaded) w.image = uploaded;
          else if (urlInput) w.image = urlInput;
        }
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        resetWorkForm();
        showToast('Foto galeri dikemas kini.');
      } else {
        state.portfolio.unshift({
          id: `proj-${Date.now()}`,
          title,
          category,
          caption,
          image: uploaded || urlInput || 'images/kerja-db-board.jpg'
        });
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        resetWorkForm();
        showToast('Foto kerja baharu ditambah.');
      }
    });

    // Ulasan Google (Edit + Add)
    function resetRevForm() {
      editRevId = null;
      document.getElementById('review-form').reset();
      document.getElementById('rev-form-title').textContent = 'Tambah Ulasan Pelanggan';
      document.getElementById('rev-submit-btn').innerHTML = '<svg class="ico-btn" aria-hidden="true"><use href="#i-plus"/></svg><span>Tambah Ulasan</span>';
      document.getElementById('rev-cancel-btn').style.display = 'none';
    }
    document.getElementById('rev-cancel-btn').addEventListener('click', resetRevForm);

    document.getElementById('review-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const author = document.getElementById('rev-author-in').value.trim();
      const location = document.getElementById('rev-loc-in').value.trim();
      const text = document.getElementById('rev-text-in').value.trim();

      if (editRevId) {
        const r = state.reviews.find((x) => x.id === editRevId);
        if (r) { r.author = author; r.location = location; r.text = text; }
        saveState();
        renderReviews();
        renderAdminReviewList();
        resetRevForm();
        showToast('Ulasan pelanggan dikemas kini.');
      } else {
        state.reviews.unshift({ id: `rev-${Date.now()}`, author, location, rating: 5, text });
        saveState();
        renderReviews();
        renderAdminReviewList();
        resetRevForm();
        showToast('Ulasan pelanggan ditambah.');
      }
    });

    // Scroll-to-Top Button
    const scrollTopBtn = document.getElementById('scroll-top-btn');
    if (scrollTopBtn) {
      const toggleScrollTop = () => {
        scrollTopBtn.classList.toggle('visible', window.scrollY > 280);
      };
      window.addEventListener('scroll', toggleScrollTop, { passive: true });
      toggleScrollTop();
      scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    window.addEventListener('hashchange', () => {
      if (window.location.hash === '#admin') openAdminView();
      else closeAdminView();
    });
  }

  function renderAll() {
    renderBusinessInfo();
    renderSwitches();
    renderStats();
    renderPortfolio();
    renderServices();
    renderReviews();
    renderCoverage();
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    bindEvents();
    initReveal();
    if (window.location.hash === '#admin') openAdminView();
  });
})();
