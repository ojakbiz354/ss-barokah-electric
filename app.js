(() => {
  'use strict';

  const STORAGE_KEY = 'ss_barokah_site_state_v1';
  const SESSION_KEY = 'ss_barokah_admin_session_v1';
  const DEFAULTS = window.SS_BAROKAH_CONFIG;

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  function loadState() {
    const base = {
      business: clone(DEFAULTS.business),
      portfolio: clone(DEFAULTS.portfolio),
      reviews: clone(DEFAULTS.reviews),
      adminPin: DEFAULTS.defaultAdminPin
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      return {
        business: { ...base.business, ...(saved.business || {}) },
        portfolio: Array.isArray(saved.portfolio) && saved.portfolio.length ? saved.portfolio : base.portfolio,
        reviews: Array.isArray(saved.reviews) && saved.reviews.length ? saved.reviews : base.reviews,
        adminPin: saved.adminPin || base.adminPin
      };
    } catch {
      return base;
    }
  }

  let state = loadState();
  let selectedSwitchId = null;

  // Quotation / Invoice state
  let docItems = [
    { desc: 'Troubleshoot Elektrik Trip & Pemeriksaan DB Box', qty: 1, price: 180 },
    { desc: 'Pasang Kipas Siling (ruang tamu)', qty: 2, price: 90 }
  ];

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

  function waLink(message) {
    const num = (state.business.whatsappNumber || '60125753177').replace(/[^0-9]/g, '');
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

  /* ======================================================================
     PUBLIC SITE RENDERING
     ====================================================================== */
  function renderBusinessInfo() {
    const b = state.business;
    document.getElementById('brand-top').textContent = b.brandTop;
    document.getElementById('brand-sub').textContent = b.brandSub;
    document.getElementById('top-phone-text').textContent = b.phoneDisplay;
    document.getElementById('top-phone-link').href = `tel:${b.phoneHref}`;
    document.getElementById('hero-area').textContent = b.areaHeadline;
    document.getElementById('hero-contact-name').textContent = b.contactName;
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
    document.getElementById('admin-company-sub').textContent = b.companyName.toUpperCase();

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
    const strip = document.getElementById('stats-strip');
    strip.innerHTML = `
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
        if (!item) return;
        openLightbox(item);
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
        if (board) {
          board.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });
  }

  function renderReviews() {
    const grid = document.getElementById('reviews-grid');
    grid.innerHTML = state.reviews.map((rev) => `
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
    const el = document.getElementById('coverage-chips');
    el.innerHTML = DEFAULTS.coverageAreas.map((area, idx) => {
      const isLast = idx === DEFAULTS.coverageAreas.length - 1;
      return `<span class="chip${isLast ? ' muted' : ''}">${esc(area)}</span>`;
    }).join('');
  }

  /* ======================================================================
     LIGHTBOX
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

  /* ======================================================================
     SCROLL REVEAL
     ====================================================================== */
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
  function isAdminAuthenticated() {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  }

  function openAdminView() {
    document.getElementById('public-site').classList.add('hidden');
    document.getElementById('admin-view').classList.add('active');
    if (window.location.hash !== '#admin') {
      history.replaceState(null, '', '#admin');
    }
    window.scrollTo(0, 0);
    syncAdminAuthUI();
  }

  function closeAdminView() {
    document.getElementById('admin-view').classList.remove('active');
    document.getElementById('public-site').classList.remove('hidden');
    if (window.location.hash === '#admin') {
      history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo(0, 0);
  }

  function syncAdminAuthUI() {
    const authed = isAdminAuthenticated();
    document.getElementById('admin-login-box').style.display = authed ? 'none' : 'block';
    document.getElementById('admin-dashboard').style.display = authed ? 'block' : 'none';
    document.getElementById('admin-logout-btn').style.display = authed ? 'inline-flex' : 'none';
    if (authed) {
      populateProfileForm();
      renderQuotePresets();
      renderDocItemsEditor();
      updatePrintPreview();
      renderAdminWorkList();
      renderAdminReviewList();
    }
  }

  function populateProfileForm() {
    const b = state.business;
    document.getElementById('cfg-company').value = b.companyName || '';
    document.getElementById('cfg-contact').value = b.contactName || '';
    document.getElementById('cfg-phone').value = b.phoneDisplay || '';
    document.getElementById('cfg-wa').value = b.whatsappNumber || '';
    document.getElementById('cfg-email').value = b.email || '';
    document.getElementById('cfg-hours').value = b.hoursDetail || '';
    document.getElementById('cfg-bank-name').value = b.bankName || '';
    document.getElementById('cfg-bank-no').value = b.bankAccountNo || '';
    document.getElementById('cfg-pin').value = '';
  }

  /* ---- Quotation & Invoice Generator ---- */
  function renderQuotePresets() {
    const el = document.getElementById('quote-presets');
    el.innerHTML = DEFAULTS.quotePresets.map((p, idx) => `
      <button type="button" class="preset-chip" data-preset-idx="${idx}">
        + ${esc(p.label)} (RM ${p.unitPrice})
      </button>
    `).join('');

    el.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = DEFAULTS.quotePresets[Number(btn.dataset.presetIdx)];
        if (!p) return;
        docItems.push({ desc: p.label, qty: 1, price: p.unitPrice });
        renderDocItemsEditor();
        updatePrintPreview();
      });
    });
  }

  function renderDocItemsEditor() {
    const tbody = document.getElementById('doc-items-body');
    tbody.innerHTML = docItems.map((item, idx) => {
      const lineTotal = (Number(item.qty) || 0) * (Number(item.price) || 0);
      return `
        <tr>
          <td><input type="text" value="${esc(item.desc)}" data-idx="${idx}" data-field="desc"></td>
          <td><input type="number" min="1" step="1" value="${esc(item.qty)}" data-idx="${idx}" data-field="qty"></td>
          <td><input type="number" min="0" step="1" value="${esc(item.price)}" data-idx="${idx}" data-field="price"></td>
          <td style="text-align:right;font-weight:700;">RM ${lineTotal.toFixed(2)}</td>
          <td><button type="button" class="btn btn-danger" style="padding:5px 9px;" data-del-item="${idx}" aria-label="Padam baris">&times;</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('input').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.dataset.idx);
        const field = input.dataset.field;
        docItems[idx][field] = field === 'desc' ? input.value : Number(input.value || 0);
        const rowTotalCell = input.closest('tr').children[3];
        const lt = (Number(docItems[idx].qty) || 0) * (Number(docItems[idx].price) || 0);
        rowTotalCell.textContent = `RM ${lt.toFixed(2)}`;
        updatePrintPreview();
      });
    });

    tbody.querySelectorAll('[data-del-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        docItems.splice(Number(btn.dataset.delItem), 1);
        renderDocItemsEditor();
        updatePrintPreview();
      });
    });
  }

  function formatRM(n) {
    return `RM ${Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function updatePrintPreview() {
    const b = state.business;
    const docType = document.getElementById('doc-type').value;
    const docNo = document.getElementById('doc-number').value || '-';
    const docDate = document.getElementById('doc-date').value || new Date().toISOString().slice(0, 10);
    const custName = document.getElementById('doc-customer').value || 'Pelanggan';
    const custPhone = document.getElementById('doc-customer-phone').value || '';
    const custAddr = document.getElementById('doc-customer-addr').value || '';
    const taxPct = Number(document.getElementById('doc-tax').value || 0);

    document.getElementById('p-company').textContent = (b.companyName || '').toUpperCase();
    document.getElementById('p-company-sub').textContent = b.areaSummary || '';
    document.getElementById('p-company-contact').textContent =
      `Tel/WhatsApp: ${b.phoneDisplay}${b.email ? ` · ${b.email}` : ''}`;

    document.getElementById('p-doc-type').textContent = docType;
    document.getElementById('p-doc-no').textContent = docNo;
    document.getElementById('p-doc-date').textContent = docDate;
    document.getElementById('p-cust-name').textContent = custName;
    document.getElementById('p-cust-phone').textContent = custPhone;
    document.getElementById('p-cust-addr').textContent = custAddr;

    const pBody = document.getElementById('p-items-body');
    let subtotal = 0;
    pBody.innerHTML = docItems.map((item, idx) => {
      const total = (Number(item.qty) || 0) * (Number(item.price) || 0);
      subtotal += total;
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${esc(item.desc)}</td>
          <td class="num">${esc(item.qty)}</td>
          <td class="num">${formatRM(item.price)}</td>
          <td class="num"><strong>${formatRM(total)}</strong></td>
        </tr>
      `;
    }).join('');

    const taxVal = subtotal * (taxPct / 100);
    const grand = subtotal + taxVal;

    document.getElementById('p-subtotal').textContent = formatRM(subtotal);
    const taxRow = document.getElementById('p-tax-row');
    if (taxPct > 0) {
      taxRow.style.display = 'flex';
      document.getElementById('p-tax-label').textContent = `Cukai / SST (${taxPct}%)`;
      document.getElementById('p-tax-val').textContent = formatRM(taxVal);
    } else {
      taxRow.style.display = 'none';
    }
    document.getElementById('p-grand-total').textContent = formatRM(grand);

    document.getElementById('p-bank-info').innerHTML = `
      <div><strong>${esc(b.bankName || 'Bank')}</strong> · ${esc(b.bankAccountNo || '-')}</div>
      <div>Akaun: ${esc(b.bankAccountName || b.companyName)}</div>
    `;
    document.getElementById('p-signature').textContent = b.contactName || 'En Sulfan';
    document.getElementById('p-sign-company').textContent = b.companyName || '';
  }

  function shareDocViaWhatsApp() {
    const b = state.business;
    const docType = document.getElementById('doc-type').value;
    const docNo = document.getElementById('doc-number').value;
    const custName = document.getElementById('doc-customer').value || 'Pelanggan';
    const custPhoneRaw = (document.getElementById('doc-customer-phone').value || '').replace(/[^0-9]/g, '');
    const taxPct = Number(document.getElementById('doc-tax').value || 0);

    let subtotal = 0;
    const lines = docItems.map((it, i) => {
      const t = (Number(it.qty) || 0) * (Number(it.price) || 0);
      subtotal += t;
      return `${i + 1}. ${it.desc} (${it.qty} × RM ${Number(it.price).toFixed(2)}) = RM ${t.toFixed(2)}`;
    });
    const grand = subtotal * (1 + taxPct / 100);

    const msg = [
      `*${docType} · ${b.companyName}*`,
      `No: ${docNo}`,
      `Kepada: ${custName}`,
      '',
      ...lines,
      '',
      `*JUMLAH BESAR: ${formatRM(grand)}*`,
      `Bayaran ke: ${b.bankName} (${b.bankAccountNo})`,
      `Terima kasih · ${b.contactName} (${b.phoneDisplay})`
    ].join('\n');

    let targetPhone = '';
    if (custPhoneRaw) {
      targetPhone = custPhoneRaw.startsWith('60') ? custPhoneRaw : (custPhoneRaw.startsWith('0') ? `6${custPhoneRaw}` : custPhoneRaw);
    }
    const url = targetPhone
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /* ---- Admin Portfolio & Reviews Lists ---- */
  function renderAdminWorkList() {
    const list = document.getElementById('admin-work-list');
    list.innerHTML = state.portfolio.map((item, idx) => `
      <div class="admin-list-item">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${esc(item.image)}" alt="${esc(item.title)}" class="admin-list-thumb">
          <div>
            <div style="font-weight:700;color:var(--navy);">${esc(item.title)}</div>
            <div style="font-size:12.5px;color:var(--muted);">${esc(item.category)}${item.caption ? ` · ${esc(item.caption)}` : ''}</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger" data-del-work="${idx}">Padam</button>
      </div>
    `).join('');

    list.querySelectorAll('[data-del-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.portfolio.splice(Number(btn.dataset.delWork), 1);
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        showToast('Item galeri dipadam.');
      });
    });
  }

  function renderAdminReviewList() {
    const list = document.getElementById('admin-review-list');
    list.innerHTML = state.reviews.map((rev, idx) => `
      <div class="admin-list-item">
        <div>
          <div style="font-weight:700;color:var(--navy);">${esc(rev.author)} · <span style="color:var(--muted);font-weight:500;">${esc(rev.location)}</span></div>
          <div style="font-size:13.5px;color:var(--muted);margin-top:3px;">“${esc(rev.text)}”</div>
        </div>
        <button type="button" class="btn btn-danger" data-del-rev="${idx}">Padam</button>
      </div>
    `).join('');

    list.querySelectorAll('[data-del-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reviews.splice(Number(btn.dataset.delRev), 1);
        saveState();
        renderReviews();
        renderAdminReviewList();
        showToast('Ulasan dipadam.');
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
     EVENT WIRING & BOOT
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
    document.getElementById('back-to-site-btn').addEventListener('click', closeAdminView);

    document.getElementById('admin-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const pin = document.getElementById('admin-pin-input').value.trim();
      const err = document.getElementById('admin-login-error');
      if (pin === state.adminPin) {
        sessionStorage.setItem(SESSION_KEY, '1');
        err.style.display = 'none';
        document.getElementById('admin-pin-input').value = '';
        syncAdminAuthUI();
        showToast('Berjaya log masuk Portal Admin.');
      } else {
        err.textContent = 'PIN admin tidak tepat. Cuba semula.';
        err.style.display = 'block';
      }
    });

    document.getElementById('admin-logout-btn').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      syncAdminAuthUI();
      showToast('Anda telah log keluar.');
    });

    // Admin Tabs
    document.querySelectorAll('.tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        document.getElementById(tab.dataset.tab).classList.add('active');
      });
    });

    // Quotation / Invoice listeners
    document.getElementById('doc-date').value = new Date().toISOString().slice(0, 10);
    ['doc-type', 'doc-number', 'doc-date', 'doc-customer', 'doc-customer-phone', 'doc-customer-addr', 'doc-tax'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updatePrintPreview);
      document.getElementById(id).addEventListener('change', updatePrintPreview);
    });

    document.getElementById('add-doc-item-btn').addEventListener('click', () => {
      docItems.push({ desc: 'Kerja elektrik / servis tambahan', qty: 1, price: 100 });
      renderDocItemsEditor();
      updatePrintPreview();
    });

    document.getElementById('print-doc-btn').addEventListener('click', () => window.print());
    document.getElementById('wa-doc-btn').addEventListener('click', shareDocViaWhatsApp);

    // Profile save
    document.getElementById('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const b = state.business;
      b.companyName = document.getElementById('cfg-company').value.trim();
      b.contactName = document.getElementById('cfg-contact').value.trim();
      b.phoneDisplay = document.getElementById('cfg-phone').value.trim();
      b.whatsappNumber = document.getElementById('cfg-wa').value.trim().replace(/[^0-9]/g, '');
      b.phoneHref = `+${b.whatsappNumber}`;
      b.email = document.getElementById('cfg-email').value.trim();
      b.hoursDetail = document.getElementById('cfg-hours').value.trim();
      b.bankName = document.getElementById('cfg-bank-name').value.trim();
      b.bankAccountNo = document.getElementById('cfg-bank-no').value.trim();
      const newPin = document.getElementById('cfg-pin').value.trim();
      if (newPin) {
        state.adminPin = newPin;
        document.getElementById('cfg-pin').value = '';
      }
      saveState();
      renderBusinessInfo();
      updatePrintPreview();
      showToast('Profil & tetapan berjaya disimpan.');
    });

    document.getElementById('reset-defaults-btn').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      state = loadState();
      renderAll();
      populateProfileForm();
      renderAdminWorkList();
      renderAdminReviewList();
      updatePrintPreview();
      showToast('Tetapan dikembalikan ke asal.');
    });

    // Add portfolio work
    document.getElementById('work-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('work-title-in').value.trim();
      const category = document.getElementById('work-cat-in').value;
      const caption = document.getElementById('work-caption-in').value.trim();
      const fileInput = document.getElementById('work-file-in');
      const urlInput = document.getElementById('work-url-in').value.trim();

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
      showToast('Kerja baharu ditambah ke galeri.');
    });

    // Add customer review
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
      showToast('Ulasan baharu ditambah.');
    });

    // Hash routing for #admin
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
    if (window.location.hash === '#admin') {
      openAdminView();
    }
  });
})();
