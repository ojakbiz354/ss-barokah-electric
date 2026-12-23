(() => {
  'use strict';

  const STORAGE_KEY = 'ss_barokah_site_state_v2';
  const SESSION_KEY = 'ss_barokah_admin_session_v2';
  const DEFAULTS = window.SS_BAROKAH_CONFIG;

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
      title: 'KERJA SEBENAR',
      desc: 'Urus galeri foto projek rumah teres, premis dan gudang pada halaman utama.'
    },
    ulasan: {
      title: 'ULASAN GOOGLE',
      desc: 'Tambah atau padam testimoni pelanggan yang dipaparkan di bahagian Kata Pelanggan.'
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
  let selectedSwitchId = null;
  let activeAdminTab = 'dokumen';
  let docSubView = 'editor'; // 'editor' | 'history'
  let draft = state.documents.length ? clone(state.documents[0]) : createEmptyDraft('INVOICE');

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

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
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
      bank_name: b.bankName || 'Maybank',
      bank_account_no: b.bankAccountNo || '',
      bank_account_name: b.bankAccountName || b.companyName,
      terms: DEFAULTS.defaultTerms[type] || DEFAULTS.defaultTerms.INVOICE,
      signature_text: b.signatureText || 'Sulfan',
      manager_name: b.managerName || 'EN SULFAN'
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
    const taxPct = Number(doc.tax_pct) || 0;
    const taxVal = subtotal * (taxPct / 100);
    return { subtotal, taxPct, taxVal, grand: subtotal + taxVal };
  }

  /* ======================================================================
     PUBLIC LANDING PAGE RENDERING
     ====================================================================== */
  function renderBusinessInfo() {
    const b = state.business;
    document.getElementById('brand-top').textContent = b.brandTop;
    document.getElementById('brand-sub').textContent = b.brandSub;
    document.getElementById('top-phone-text').textContent = b.phoneDisplay;
    document.getElementById('top-phone-link').href = `tel:${b.phoneHref}`;
    document.getElementById('hero-area').textContent = b.areaHeadline;
    document.getElementById('hero-contact-name').textContent = b.contactName;
    document.getElementById('hero-proof-text').textContent = b.ratingText || '5.0 · 84 ulasan Google';
    document.getElementById('hero-wa-label').textContent = `WhatsApp ${b.contactName}`;
    document.getElementById('hours-heading').textContent = b.hoursLabel;
    document.getElementById('hours-detail').textContent = b.hoursDetail;

    const footerWa = document.getElementById('footer-wa-btn');
    footerWa.href = waLink(`Hi ${b.contactName}, saya nak buat temujanji atau minta sebut harga. Lokasi: `);
    document.getElementById('footer-wa-label').textContent = `WhatsApp ${b.phoneDisplay}`;

    const footerTel = document.getElementById('footer-tel-link');
    footerTel.href = `tel:${b.phoneHref}`;
    footerTel.textContent = b.phoneDisplay;

    document.getElementById('footer-copy').textContent = `${b.companyName} · ${b.areaSummary}`;
    document.getElementById('dock-wa-label').textContent = `WhatsApp ${b.contactName}`;
    document.getElementById('dock-call-btn').href = `tel:${b.phoneHref}`;
    document.getElementById('dock-call-btn').setAttribute('aria-label', `Telefon ${b.phoneDisplay}`);

    updateWhatsAppPreview();
  }

  function renderSwitches() {
    const grid = document.getElementById('switch-grid');
    grid.innerHTML = DEFAULTS.switches.map((sw) => {
      const checked = selectedSwitchId === sw.id;
      return `
        <button
          type="button"
          class="sw"
          id="sw-${esc(sw.id)}"
          role="radio"
          aria-checked="${checked ? 'true' : 'false'}"
          data-switch-id="${esc(sw.id)}"
        >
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
        selectedSwitchId = selectedSwitchId === id ? null : id;
        renderSwitches();
        updateWhatsAppPreview();
      });
    });
  }

  function updateWhatsAppPreview() {
    const preview = document.getElementById('wa-preview');
    const heroBtn = document.getElementById('hero-wa-btn');
    const dockBtn = document.getElementById('dock-wa-btn');
    const b = state.business;

    const active = DEFAULTS.switches.find((s) => s.id === selectedSwitchId);
    if (active) {
      const msg = active.waText.replace(/En Sulfan/g, b.contactName);
      preview.textContent = `“${msg}”`;
      preview.classList.add('active');
      const url = waLink(msg);
      heroBtn.href = url;
      dockBtn.href = url;
    } else {
      preview.textContent = 'Belum pilih? Tak apa, terus WhatsApp dan cerita masalahnya.';
      preview.classList.remove('active');
      const fallback = (b.defaultWaMessage || '').replace(/En Sulfan/g, b.contactName);
      const url = waLink(fallback);
      heroBtn.href = url;
      dockBtn.href = url;
    }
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
        selectedSwitchId = card.dataset.targetSwitch;
        renderSwitches();
        updateWhatsAppPreview();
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
        <footer class="rev-author">
          <strong>${esc(rev.author)}</strong> · ${esc(rev.location)}
        </footer>
      </blockquote>
    `).join('');
  }

  function renderCoverage() {
    document.getElementById('coverage-chips').innerHTML = DEFAULTS.coverageAreas.map((area, idx) => {
      const isLast = idx === DEFAULTS.coverageAreas.length - 1;
      return `<span class="chip${isLast ? ' muted' : ''}">${esc(area)}</span>`;
    }).join('');
  }

  /* ======================================================================
     LIGHTBOX & REVEAL
     ====================================================================== */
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
  function getAdminSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function openAdminView() {
    document.getElementById('public-site').classList.add('hidden');
    document.getElementById('admin-view').classList.add('active');
    if (window.location.hash !== '#admin') history.replaceState(null, '', '#admin');
    window.scrollTo(0, 0);
    syncAdminAuthUI();
  }

  function closeAdminView() {
    document.getElementById('admin-view').classList.remove('active');
    document.getElementById('public-site').classList.remove('hidden');
    if (window.location.hash === '#admin') history.replaceState(null, '', window.location.pathname);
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
      setAdminTab(activeAdminTab);
      hydrateDraftIntoForm();
      renderPresetChips();
      renderItemsEditor();
      renderA4Preview();
      renderDocHistory();
      populateProfileForm();
      renderAdminWorkList();
      renderAdminReviewList();
    } else {
      loginScreen.style.display = 'flex';
      workspace.classList.remove('active');
    }
  }

  function setAdminTab(tabId) {
    activeAdminTab = tabId;
    const meta = TAB_META[tabId] || TAB_META.dokumen;
    document.getElementById('admin-page-title').textContent = meta.title;
    document.getElementById('admin-page-desc').textContent = meta.desc;

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      const active = btn.dataset.adminTab === tabId;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
    });

    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${tabId}`);
    });
  }

  function setDocSubView(view) {
    docSubView = view;
    const isEditor = view === 'editor';
    document.getElementById('doc-editor-subview').style.display = isEditor ? 'grid' : 'none';
    document.getElementById('doc-history-subview').style.display = isEditor ? 'none' : 'block';
    document.getElementById('subview-editor-btn').classList.toggle('amber', isEditor);
    document.getElementById('subview-history-btn').classList.toggle('amber', !isEditor);
  }

  /* ---- Invoice & Quotation Editor ---- */
  function hydrateDraftIntoForm() {
    const isInv = draft.doc_type === 'INVOICE';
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

    document.getElementById('p-slogan').textContent = (b.companyName || '').toUpperCase();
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

    document.getElementById('p-due-label').textContent = isInv ? 'TOTAL DUE' : 'TOTAL AMOUNT';
    document.getElementById('p-striped-total').textContent = formatRM(totals.grand);
    document.getElementById('p-subtotal').textContent = formatRM(totals.subtotal);
    document.getElementById('p-tax-label').textContent = totals.taxPct > 0 ? `TAX (${totals.taxPct}%):` : 'TAX:';
    document.getElementById('p-tax-val').textContent = totals.taxPct > 0 ? formatRM(totals.taxVal) : '0';
    document.getElementById('p-grand-total').textContent = formatRM(totals.grand);

    document.getElementById('p-pay-acc').textContent = draft.bank_account_no || '-';
    document.getElementById('p-pay-owner').textContent = draft.bank_account_name || b.companyName;
    document.getElementById('p-pay-bank').textContent = draft.bank_name || '-';
    document.getElementById('p-terms-text').textContent = draft.terms || '-';
    document.getElementById('p-sign-script').textContent = draft.signature_text || 'Sulfan';
    document.getElementById('p-manager-name').textContent = draft.manager_name || 'EN SULFAN';

    document.getElementById('p-foot-email').textContent = b.email || 'ssbarokahelectric@gmail.com';
    document.getElementById('p-foot-phone').textContent = b.phoneDisplay;
    document.getElementById('p-foot-addr').textContent = `${b.address || 'Klang Valley'} · ssbarokahelectric`;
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
            <button type="button" class="btn-del-text" data-delete-doc="${esc(doc.id)}">Hapus</button>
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
        state.documents = state.documents.filter((d) => d.id !== btn.dataset.deleteDoc);
        saveState();
        renderDocHistory();
        showToast('Dokumen telah dipadam.');
      });
    });
  }

  function saveCurrentDoc() {
    if (!draft.client_name.trim()) {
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

    const msg = [
      `*${draft.doc_type} · ${b.companyName}*`,
      `No: ${draft.doc_no} | Tarikh: ${formatDateDots(draft.doc_date)}`,
      `Kepada: ${draft.client_name || 'Pelanggan'}`,
      '',
      ...lines,
      '',
      `*JUMLAH BESAR: ${formatRM(totals.grand)}*`,
      `Bayaran: ${draft.bank_name} · ${draft.bank_account_no} (${draft.bank_account_name})`,
      `Terima kasih · ${b.contactName} (${b.phoneDisplay})`
    ].join('\n');

    const url = draft.client_phone ? waLink(msg, draft.client_phone) : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /* ---- Profile, Portfolio & Reviews CRUD ---- */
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
    document.getElementById('prof-new-pass').value = '';
  }

  function renderAdminWorkList() {
    const list = document.getElementById('admin-work-list');
    list.innerHTML = state.portfolio.map((item, idx) => `
      <div class="crud-photo-card">
        <img src="${esc(item.image)}" alt="${esc(item.title)}">
        <div class="crud-photo-foot">
          <div>
            <div style="font-weight:700;font-size:14px;color:var(--navy-sidebar);">${esc(item.title)}</div>
            <div style="font-size:12px;color:var(--muted);">${esc(item.category)}</div>
          </div>
          <button type="button" class="btn-del-text" data-del-work="${idx}">Hapus</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-del-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.portfolio.splice(Number(btn.dataset.delWork), 1);
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        showToast('Foto kerja telah dipadam.');
      });
    });
  }

  function renderAdminReviewList() {
    const list = document.getElementById('admin-review-list');
    list.innerHTML = state.reviews.map((rev, idx) => `
      <div class="crud-rev-card">
        <div>
          <div style="color:var(--amber);font-size:13px;letter-spacing:0.08em;margin-bottom:4px;">★★★★★</div>
          <div style="font-weight:700;font-size:14.5px;color:var(--navy-sidebar);">${esc(rev.author)} · <span style="color:var(--muted);font-weight:500;">${esc(rev.location)}</span></div>
          <p style="margin:6px 0 0;font-size:13.5px;color:#475569;">“${esc(rev.text)}”</p>
        </div>
        <div style="text-align:right;">
          <button type="button" class="btn-del-text" data-del-rev="${idx}">Hapus</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-del-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reviews.splice(Number(btn.dataset.delRev), 1);
        saveState();
        renderReviews();
        renderAdminReviewList();
        showToast('Ulasan telah dipadam.');
      });
    });
  }

  function compressUploadedImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal baca fail'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak sah'));
        img.onload = () => {
          const maxW = 900;
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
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
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
    });

    document.getElementById('open-admin-btn').addEventListener('click', openAdminView);
    ['login-back-btn', 'sidebar-back-btn', 'header-back-btn', 'mob-back-btn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', closeAdminView);
    });

    document.getElementById('admin-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-email-input').value.trim().toLowerCase();
      const pass = document.getElementById('admin-pass-input').value.trim();
      const err = document.getElementById('admin-login-error');

      if (email === state.adminEmail.toLowerCase() && pass === state.adminPassword) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ email }));
        err.style.display = 'none';
        document.getElementById('admin-pass-input').value = '';
        syncAdminAuthUI();
        showToast('Berjaya log masuk Portal Admin.');
      } else {
        err.textContent = 'Email atau password tidak tepat. Cuba semula.';
        err.style.display = 'block';
      }
    });

    ['sidebar-logout-btn', 'mob-logout-btn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => {
        localStorage.removeItem(SESSION_KEY);
        syncAdminAuthUI();
        showToast('Anda telah keluar akaun.');
      });
    });

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setAdminTab(btn.dataset.adminTab));
    });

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
      showToast('Draf Invois baharu dicipta.');
    });

    document.getElementById('new-qt-btn').addEventListener('click', () => {
      draft = createEmptyDraft('QUOTATION');
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      setDocSubView('editor');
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

    // Toggle INVOICE / QUOTATION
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

    // Copy Client -> Site Location
    document.getElementById('copy-to-site-btn').addEventListener('click', () => {
      draft.site_address = draft.client_address;
      draft.site_phone = draft.client_phone;
      document.getElementById('f-site-addr').value = draft.site_address;
      document.getElementById('f-site-phone').value = draft.site_phone;
      renderA4Preview();
      showToast('Alamat & telefon disalin ke Lokasi Kerja.');
    });

    // Bind live form inputs -> draft
    const fieldMap = [
      ['f-doc-no', 'doc_no'],
      ['f-doc-date', 'doc_date'],
      ['f-client-name', 'client_name'],
      ['f-client-phone', 'client_phone'],
      ['f-client-addr', 'client_address'],
      ['f-site-title', 'site_title'],
      ['f-site-phone', 'site_phone'],
      ['f-site-addr', 'site_address'],
      ['f-tax', 'tax_pct'],
      ['f-bank-name', 'bank_name'],
      ['f-bank-no', 'bank_account_no'],
      ['f-bank-owner', 'bank_account_name'],
      ['f-terms', 'terms'],
      ['f-sign-text', 'signature_text'],
      ['f-manager-name', 'manager_name']
    ];
    fieldMap.forEach(([id, key]) => {
      const el = document.getElementById(id);
      const handler = () => {
        draft[key] = key === 'tax_pct' ? Number(el.value || 0) : el.value;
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

      const newPass = document.getElementById('prof-new-pass').value.trim();
      if (newPass) {
        state.adminPassword = newPass;
        document.getElementById('prof-new-pass').value = '';
      }

      draft.bank_name = b.bankName;
      draft.bank_account_no = b.bankAccountNo;
      draft.bank_account_name = b.bankAccountName;

      saveState();
      renderBusinessInfo();
      hydrateDraftIntoForm();
      renderA4Preview();
      showToast('Profil & tetapan berjaya disimpan.');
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
      renderAdminWorkList();
      renderAdminReviewList();
      showToast('Tetapan dikembalikan ke asal.');
    });

    // Add Portfolio Photo
    document.getElementById('work-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('work-title-in').value.trim();
      const category = document.getElementById('work-cat-in').value;
      const caption = document.getElementById('work-caption-in').value.trim();
      const urlInput = document.getElementById('work-url-in').value.trim();
      const fileInput = document.getElementById('work-file-in');

      let imageSrc = urlInput || 'images/kerja-db-board.jpg';
      if (fileInput.files && fileInput.files[0]) {
        try {
          imageSrc = await compressUploadedImage(fileInput.files[0]);
        } catch {
          showToast('Gagal memproses gambar. Sila cuba fail lain.');
          return;
        }
      }

      state.portfolio.unshift({
        id: `proj-${Date.now()}`,
        title,
        category,
        caption,
        image: imageSrc
      });
      saveState();
      renderPortfolio();
      renderAdminWorkList();
      e.target.reset();
      showToast('Foto kerja baharu ditambah.');
    });

    // Add Review
    document.getElementById('review-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.reviews.unshift({
        id: `rev-${Date.now()}`,
        author: document.getElementById('rev-author-in').value.trim(),
        location: document.getElementById('rev-loc-in').value.trim(),
        rating: 5,
        text: document.getElementById('rev-text-in').value.trim()
      });
      saveState();
      renderReviews();
      renderAdminReviewList();
      e.target.reset();
      showToast('Ulasan pelanggan ditambah.');
    });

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
