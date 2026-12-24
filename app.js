(() => {
  'use strict';

  const STORAGE_KEY = 'ss_barokah_site_state_v3';
  const SESSION_KEY = 'ss_barokah_admin_session_v3';
  const REMEMBER_KEY = 'ss_barokah_remember_pref_v1';
  const SB_COLLAPSE_KEY = 'ss_barokah_sb_collapsed_v1';
  const VIEW_TRACK_KEY = 'ss_barokah_view_logged_v1';
  const CLOUD_CFG_KEY = 'ss_barokah_cloud_cfg_v1';
  const BIN_RETENTION_DAYS = 30;
  const BIN_TTL_MS = BIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const DEFAULTS = window.SS_BAROKAH_CONFIG;
  const TAB_ORDER = ['dashboard', 'dokumen', 'profil', 'kerja', 'ulasan', 'tetapan'];

  const TAB_META = {
    dashboard: {
      title: 'DASHBOARD',
      desc: 'Pantau pelawat web, pertanyaan pelanggan, serta ringkasan Invois & Quotation mengikut bulan.'
    },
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
      title: 'TETAPAN, SYNC & BIN',
      desc: 'Tukar logo syarikat, maklumat pemilik, sync data antara peranti, serta pulihkan item dari Bin (30 hari).'
    }
  };

  const MONTHS_EN = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  const MONTHS_MS = [
    'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
    'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'
  ];
  const MONTHS_SHORT_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function currentMonthKey() {
    return todayISO().slice(0, 7);
  }

  function normalizeState(saved) {
    const base = {
      business: clone(DEFAULTS.business),
      portfolio: clone(DEFAULTS.portfolio),
      reviews: clone(DEFAULTS.reviews),
      documents: clone(DEFAULTS.seedDocuments),
      bin: [],
      analytics: { views: [], reaches: [] },
      adminEmail: DEFAULTS.defaultAdminEmail,
      adminPassword: DEFAULTS.defaultAdminPassword,
      updatedAt: 0
    };
    if (!saved || typeof saved !== 'object') return base;
    const savedAnalytics = saved.analytics && typeof saved.analytics === 'object' ? saved.analytics : {};
    const now = Date.now();
    const rawBin = Array.isArray(saved.bin) ? saved.bin : [];
    const freshBin = rawBin.filter((entry) => {
      const ts = new Date(entry && entry.deletedAt ? entry.deletedAt : 0).getTime();
      return ts > 0 && (now - ts) < BIN_TTL_MS;
    });
    return {
      business: { ...base.business, ...(saved.business || {}) },
      portfolio: Array.isArray(saved.portfolio) ? saved.portfolio : base.portfolio,
      reviews: Array.isArray(saved.reviews) ? saved.reviews : base.reviews,
      documents: Array.isArray(saved.documents) ? saved.documents : base.documents,
      bin: freshBin,
      analytics: {
        views: Array.isArray(savedAnalytics.views) ? savedAnalytics.views : [],
        reaches: Array.isArray(savedAnalytics.reaches) ? savedAnalytics.reaches : []
      },
      adminEmail: saved.adminEmail || base.adminEmail,
      adminPassword: saved.adminPassword || base.adminPassword,
      updatedAt: Number(saved.updatedAt) || 0
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeState(null);
      return normalizeState(JSON.parse(raw));
    } catch {
      return normalizeState(null);
    }
  }

  let state = loadState();
  let selectedSwitchIds = new Set();
  let activeAdminTab = 'dashboard';
  let docSubView = 'editor';
  let selectedMonth = currentMonthKey();
  let histTypeFilter = 'ALL';
  let tetapanSubTab = 'company';
  let binMonthFilter = 'all';
  let binTypeFilter = 'ALL';
  let draft = state.documents.length ? clone(state.documents[0]) : createEmptyDraft('INVOICE');
  let editWorkId = null;
  let editRevId = null;
  let pendingDeleteKey = null;
  let pendingEmptyBin = false;
  let cloudPushTimer = null;

  /* ======================================================================
     REALISTIC BEDROOM WALL LIGHT-SWITCH AUDIO (Web Audio API)
     ====================================================================== */
  let switchAudioCtx = null;
  function playSwitchSound(isOn) {
    try {
      if (navigator.vibrate) navigator.vibrate(isOn ? 14 : 9);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!switchAudioCtx) switchAudioCtx = new AudioCtx();
      if (switchAudioCtx.state === 'suspended') switchAudioCtx.resume();
      const ctx = switchAudioCtx;
      const now = ctx.currentTime;

      // 1. Crisp mechanical plastic rocker snap (filtered noise burst)
      const dur = isOn ? 0.014 : 0.017;
      const bufSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        const env = Math.pow(1 - i / bufSize, isOn ? 2.4 : 2.0);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isOn ? 2850 : 1900, now);
      bp.Q.setValueAtTime(1.8, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(isOn ? 0.55 : 0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);

      // 2. Hollow wall-box plastic body thump (distinct ON higher vs OFF deeper)
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isOn ? 380 : 260, now);
      osc.frequency.exponentialRampToValueAtTime(isOn ? 135 : 90, now + 0.024);
      oGain.gain.setValueAtTime(isOn ? 0.28 : 0.24, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.028);

      // 3. Subtle secondary spring-latch settle click (12ms later)
      const latchTime = now + 0.012;
      const latchOsc = ctx.createOscillator();
      const lGain = ctx.createGain();
      latchOsc.type = 'sine';
      latchOsc.frequency.setValueAtTime(isOn ? 4100 : 2700, latchTime);
      latchOsc.frequency.exponentialRampToValueAtTime(isOn ? 1500 : 1050, latchTime + 0.01);
      lGain.gain.setValueAtTime(isOn ? 0.14 : 0.1, latchTime);
      lGain.gain.exponentialRampToValueAtTime(0.001, latchTime + 0.012);
      latchOsc.connect(lGain);
      lGain.connect(ctx.destination);
      latchOsc.start(latchTime);
      latchOsc.stop(latchTime + 0.014);
    } catch {
      // Audio unavailable or blocked; fail silently
    }
  }

  /* ======================================================================
     FIREBASE REAL-TIME CLOUD SYNC (Auth + Firestore)
     ====================================================================== */
  let fbInitialized = false;
  let fbAdminSubscribed = false;

  function getFb() {
    return window.SS_FIREBASE && window.SS_FIREBASE.isEnabled() ? window.SS_FIREBASE : null;
  }

  function hasCloudSync() {
    return Boolean(getFb());
  }

  function updateCloudStatusBadge(label, ok) {
    const badge = document.getElementById('cloud-sync-badge');
    if (!badge) return;
    badge.className = `seq-pill ${ok ? 'ok' : 'warn'}`;
    badge.textContent = label;
  }

  function fbSafe(promise, errLabel) {
    if (!promise || typeof promise.catch !== 'function') return;
    promise.then(() => {
      if (getFb()?.getCurrentUser()) updateCloudStatusBadge('Firebase Cloud Aktif', true);
    }).catch((err) => {
      if (err && err.code === 'permission-denied') {
        updateCloudStatusBadge('Perlu Publish Rules', false);
        showToast('Sila publish Firestore Rules di Firebase Console.', 'warn');
      } else if (errLabel) {
        updateCloudStatusBadge('Ralat Sync Firebase', false);
      }
    });
  }

  function applyPulledCloudData(data) {
    if (!data || typeof data !== 'object') return;
    if (data.publicBusiness) {
      state.business = { ...state.business, ...data.publicBusiness };
    }
    if (data.billing) {
      state.business = {
        ...state.business,
        bankName: data.billing.bankName ?? state.business.bankName,
        bankAccountName: data.billing.bankAccountName ?? state.business.bankAccountName,
        bankAccountNo: data.billing.bankAccountNo ?? state.business.bankAccountNo
      };
    }
    if (Array.isArray(data.portfolio) && data.portfolio.length) state.portfolio = data.portfolio;
    if (Array.isArray(data.reviews) && data.reviews.length) state.reviews = data.reviews;
    if (Array.isArray(data.documents)) state.documents = data.documents;
    if (Array.isArray(data.bin)) state.bin = data.bin;
    purgeExpiredBinItems(true);
    saveState(true);
    refreshAllViews();
  }

  async function pushToCloud(manual = false) {
    const fb = getFb();
    if (!fb) {
      if (manual) showToast('Firebase tidak aktif pada sesi ini.', 'warn');
      return false;
    }
    if (!fb.getCurrentUser()) {
      if (manual) showToast('Sila log masuk dengan akaun Firebase Admin dahulu.', 'warn');
      return false;
    }
    try {
      await fb.pushFullState(state);
      updateCloudStatusBadge('Firebase Cloud Aktif', true);
      if (manual) showToast('Semua data berjaya diselaraskan ke Firebase.');
      return true;
    } catch (err) {
      const needRules = err && err.code === 'permission-denied';
      updateCloudStatusBadge(needRules ? 'Perlu Publish Rules' : 'Ralat Sync Firebase', false);
      if (manual) {
        showToast(
          needRules
            ? 'Akses disekat — sila publish Firestore Rules di Firebase Console.'
            : 'Gagal hantar ke Firebase. Semak sambungan internet.',
          'warn'
        );
      }
      return false;
    }
  }

  async function pullFromCloud(manual = false) {
    const fb = getFb();
    if (!fb) {
      updateCloudStatusBadge('Mod Offline', false);
      if (manual) showToast('Firebase tidak aktif.', 'warn');
      return false;
    }
    try {
      const data = await fb.pullFullState();
      applyPulledCloudData(data);
      updateCloudStatusBadge('Firebase Cloud Aktif', true);
      if (manual) showToast('Data terkini berjaya ditarik dari Firebase.');
      return true;
    } catch (err) {
      const needRules = err && err.code === 'permission-denied';
      updateCloudStatusBadge(needRules ? 'Perlu Publish Rules' : 'Ralat Sync Firebase', false);
      if (manual) {
        showToast(
          needRules
            ? 'Akses disekat — sila publish Firestore Rules di Firebase Console.'
            : 'Gagal tarik data dari Firebase.',
          'warn'
        );
      }
      return false;
    }
  }

  function startFirebaseAdminSync(fb) {
    if (!fb || !fb.getCurrentUser() || fbAdminSubscribed) return;
    fbAdminSubscribed = true;

    fb.seedIfEmpty(state).then((seeded) => {
      if (seeded) showToast('Data awal berjaya dimuat naik ke Firebase.');
    }).catch((err) => {
      if (err && err.code === 'permission-denied') {
        updateCloudStatusBadge('Perlu Publish Rules', false);
      }
    });

    fb.subscribeAdmin({
      onBilling: (billing) => {
        state.business = {
          ...state.business,
          bankName: billing.bankName ?? state.business.bankName,
          bankAccountName: billing.bankAccountName ?? state.business.bankAccountName,
          bankAccountNo: billing.bankAccountNo ?? state.business.bankAccountNo
        };
        saveState(true);
        populateProfileForm();
        renderA4Preview();
        updateCloudStatusBadge('Firebase Cloud Aktif', true);
      },
      onDocuments: (docs) => {
        state.documents = docs;
        saveState(true);
        syncMonthSelectors();
        renderDocHistory();
        renderDashboard();
        updateSequenceUI(false);
        updateCloudStatusBadge('Firebase Cloud Aktif', true);
      },
      onBin: (binRows) => {
        state.bin = binRows;
        purgeExpiredBinItems(false);
        saveState(true);
        renderBin();
        updateBinBadges();
      },
      onAnalytics: (analyticsData) => {
        state.analytics = analyticsData;
        saveState(true);
        renderDashboard();
      },
      onError: (_tag, err) => {
        if (err && err.code === 'permission-denied') {
          updateCloudStatusBadge('Perlu Publish Rules', false);
        }
      }
    });
  }

  function initFirebaseBridge() {
    const fb = getFb();
    if (!fb || fbInitialized) return;
    fbInitialized = true;

    const projLbl = document.getElementById('fb-project-id-lbl');
    if (projLbl && fb.getProjectId()) projLbl.textContent = fb.getProjectId();

    fb.subscribePublic({
      onConfig: (pubBiz) => {
        state.business = { ...state.business, ...pubBiz };
        saveState(true);
        renderBusinessInfo();
        renderA4Preview();
        if (getAdminSession()) {
          populateProfileForm();
          populateSettingsForm();
        }
        updateCloudStatusBadge('Firebase Cloud Aktif', true);
      },
      onPortfolio: (rows, isEmpty) => {
        if (!isEmpty) {
          state.portfolio = rows;
          saveState(true);
          renderPortfolio();
          if (getAdminSession()) renderAdminWorkList();
        }
        updateCloudStatusBadge('Firebase Cloud Aktif', true);
      },
      onReviews: (rows, isEmpty) => {
        if (!isEmpty) {
          state.reviews = rows;
          saveState(true);
          renderReviews();
          renderStats();
          if (getAdminSession()) renderAdminReviewList();
        }
        updateCloudStatusBadge('Firebase Cloud Aktif', true);
      },
      onError: (_tag, err) => {
        if (err && err.code === 'permission-denied') {
          updateCloudStatusBadge('Perlu Publish Rules', false);
        } else {
          updateCloudStatusBadge('Mod Offline', false);
        }
      }
    });

    fb.onAuth((user) => {
      if (user) {
        const pref = getRememberPref();
        const remember = pref.remember !== false;
        const payload = JSON.stringify({ email: user.email || state.adminEmail, remember, firebase: true });
        if (remember) {
          localStorage.setItem(SESSION_KEY, payload);
          sessionStorage.removeItem(SESSION_KEY);
        } else {
          sessionStorage.setItem(SESSION_KEY, payload);
          localStorage.removeItem(SESSION_KEY);
        }
        state.adminEmail = user.email || state.adminEmail;
        startFirebaseAdminSync(fb);
        if (window.location.hash === '#admin') syncAdminAuthUI();
      } else {
        fbAdminSubscribed = false;
        fb.unsubscribeAdmin();
        const cur = getAdminSession();
        if (cur && cur.firebase) {
          localStorage.removeItem(SESSION_KEY);
          sessionStorage.removeItem(SESSION_KEY);
          if (window.location.hash === '#admin') syncAdminAuthUI();
        }
      }
    });
  }

  function saveState(skipCloud = false) {
    if (!skipCloud) state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('Ruang simpanan penuh. Cuba gambar bersaiz kecil.', 'warn');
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

  function showToast(msg, variant = 'ok') {
    const el = document.getElementById('toast');
    const msgEl = document.getElementById('toast-msg');
    const fill = document.getElementById('toast-bar-fill');
    const iconWrap = el ? el.querySelector('.toast-check') : null;
    if (!el || !msgEl) return;
    msgEl.textContent = msg;
    el.classList.toggle('warn', variant === 'warn');
    if (iconWrap) {
      iconWrap.innerHTML = variant === 'warn'
        ? '<svg><use href="#i-alert"/></svg>'
        : '<svg><use href="#i-check"/></svg>';
    }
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
    }, variant === 'warn' ? 3800 : 2850);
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

  /* ======================================================================
     MONTH FILTER & ANALYTICS TRACKING
     ====================================================================== */
  function formatMonthLabel(ym, shortForm = false) {
    if (!ym || ym === 'all') return 'Semua Bulan';
    const [y, m] = String(ym).split('-').map(Number);
    if (!y || !m) return ym;
    return shortForm ? `${MONTHS_SHORT_MS[m - 1]} ${String(y).slice(2)}` : `${MONTHS_MS[m - 1]} ${y}`;
  }

  function getRecentMonths(count = 6) {
    const now = new Date();
    const out = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    return out;
  }

  function getAvailableMonths() {
    const set = new Set(getRecentMonths(6));
    set.add(currentMonthKey());
    state.documents.forEach((d) => { if (d.doc_date && d.doc_date.length >= 7) set.add(d.doc_date.slice(0, 7)); });
    (state.analytics.views || []).forEach((v) => { if (v.month) set.add(v.month); });
    (state.analytics.reaches || []).forEach((r) => { if (r.month) set.add(r.month); });
    state.portfolio.forEach((p) => { if (p.month) set.add(p.month); });
    state.reviews.forEach((r) => { if (r.month) set.add(r.month); });
    return Array.from(set).sort().reverse();
  }

  function matchesMonth(ym) {
    if (selectedMonth === 'all') return true;
    return (ym || currentMonthKey()) === selectedMonth;
  }

  function syncMonthSelectors() {
    const months = getAvailableMonths();
    const optsHtml = `<option value="all">Semua Bulan</option>` + months.map((m) => (
      `<option value="${esc(m)}">${esc(formatMonthLabel(m))}</option>`
    )).join('');

    document.querySelectorAll('[data-month-sync]').forEach((sel) => {
      sel.innerHTML = optsHtml;
      sel.value = selectedMonth;
    });

    const cur = currentMonthKey();
    document.querySelectorAll('[data-month-quick]').forEach((btn) => {
      const q = btn.dataset.monthQuick;
      btn.classList.toggle('active', (q === 'all' && selectedMonth === 'all') || (q === 'current' && selectedMonth === cur));
    });
  }

  function setSelectedMonth(monthKey) {
    selectedMonth = monthKey || 'all';
    syncMonthSelectors();
    renderDashboard();
    renderDocHistory();
    renderAdminWorkList();
    renderAdminReviewList();
  }

  function shiftSelectedMonth(delta) {
    const months = getAvailableMonths().slice().reverse(); // oldest -> newest
    if (!months.length) return;
    if (selectedMonth === 'all') {
      setSelectedMonth(currentMonthKey());
      return;
    }
    const idx = months.indexOf(selectedMonth);
    const nextIdx = Math.max(0, Math.min(months.length - 1, (idx === -1 ? months.length - 1 : idx) + delta));
    setSelectedMonth(months[nextIdx]);
  }

  function recordPageView() {
    if (window.location.hash === '#admin') return;
    if (sessionStorage.getItem(VIEW_TRACK_KEY)) return;
    sessionStorage.setItem(VIEW_TRACK_KEY, '1');
    const ev = { month: currentMonthKey(), ts: Date.now() };
    state.analytics.views.push(ev);
    saveState();
    const fb = getFb();
    if (fb) fb.logAnalyticsEvent({ type: 'view', month: ev.month, ts: ev.ts, channel: 'web', source: 'Landing Page' });
  }

  function recordCustomerReach(channel, source) {
    const ev = {
      month: currentMonthKey(),
      ts: Date.now(),
      channel: channel || 'whatsapp',
      source: source || 'Landing Page'
    };
    state.analytics.reaches.push(ev);
    saveState();
    const fb = getFb();
    if (fb) fb.logAnalyticsEvent({ type: 'reach', ...ev });
  }

  /* ======================================================================
     SEQUENTIAL INVOICE & QUOTATION NUMBER GUARD
     ====================================================================== */
  function parseDocSeq(docNo) {
    const m = String(docNo || '').trim().toUpperCase().match(/^([A-Z0-9-]+-)(\d+)$/);
    if (!m) return null;
    return { prefix: m[1], num: parseInt(m[2], 10), pad: Math.max(3, m[2].length) };
  }

  function formatSeqNo(prefix, num, pad = 3) {
    return `${prefix}${String(num).padStart(pad, '0')}`;
  }

  function getDocPrefix(type, docDate) {
    const year = (docDate && /^\d{4}/.test(docDate)) ? docDate.slice(0, 4) : String(new Date().getFullYear());
    return type === 'QUOTATION' ? `SSB-QT-${year}-` : `SSB-INV-${year}-`;
  }

  function analyzeSequence(type, candidateDocNo = '', excludeId = null, docDate = '') {
    const prefix = getDocPrefix(type, docDate);
    const sameTypeDocs = state.documents.filter((d) => d.doc_type === type && d.id !== excludeId);
    const seqMap = new Map();
    sameTypeDocs.forEach((d) => {
      const parsed = parseDocSeq(d.doc_no);
      if (parsed && parsed.prefix === prefix && parsed.num > 0) {
        seqMap.set(parsed.num, d.doc_no);
      }
    });
    const nums = Array.from(seqMap.keys()).sort((a, b) => a - b);
    const lastNum = nums.length ? nums[nums.length - 1] : 0;
    const lastDocNo = lastNum > 0 ? formatSeqNo(prefix, lastNum) : 'Tiada lagi';
    const nextNum = lastNum + 1;
    const nextDocNo = formatSeqNo(prefix, nextNum);

    const savedGaps = [];
    for (let k = 1; k < lastNum; k += 1) {
      if (!seqMap.has(k)) savedGaps.push(formatSeqNo(prefix, k));
    }

    const candClean = String(candidateDocNo || '').trim().toUpperCase();
    const isDuplicate = Boolean(candClean) && sameTypeDocs.some((d) => String(d.doc_no || '').trim().toUpperCase() === candClean);
    const parsedCand = parseDocSeq(candClean);
    const draftSkipped = [];
    if (parsedCand && parsedCand.prefix === prefix && parsedCand.num > nextNum) {
      for (let k = nextNum; k < parsedCand.num; k += 1) {
        draftSkipped.push(formatSeqNo(prefix, k, parsedCand.pad));
      }
    }

    return {
      type,
      prefix,
      lastNum,
      lastDocNo,
      nextNum,
      nextDocNo,
      savedGaps,
      draftSkipped,
      isDuplicate
    };
  }

  function nextDocNumber(type) {
    return analyzeSequence(type).nextDocNo;
  }

  function updateSequenceUI(notifyToast = false) {
    const hintEl = document.getElementById('doc-seq-hint');
    const alertEl = document.getElementById('doc-seq-alert');
    if (!hintEl || !alertEl) return;

    const seq = analyzeSequence(draft.doc_type, draft.doc_no, draft.id, draft.doc_date);
    const labelType = draft.doc_type === 'QUOTATION' ? 'Quotation' : 'Invois';
    hintEl.textContent = `No. ${labelType} terakhir: ${seq.lastDocNo} · Seterusnya: ${seq.nextDocNo}`;

    let msg = '';
    let toastMsg = '';

    if (seq.isDuplicate) {
      msg = `No. ${labelType} ${draft.doc_no} sudah digunakan.`;
      toastMsg = `No. ${labelType} ${draft.doc_no} bertindih.`;
    } else if (seq.draftSkipped.length) {
      msg = `No. ${labelType} terskip (${seq.draftSkipped.length}) · Sepatutnya ${seq.nextDocNo}`;
      toastMsg = `No. ${labelType} terskip · Sepatutnya ${seq.nextDocNo}`;
    } else if (seq.savedGaps.length) {
      msg = `${seq.savedGaps.length} no. ${labelType} terskip dalam rekod.`;
    }

    if (!msg) {
      alertEl.style.display = 'none';
      alertEl.innerHTML = '';
      return seq;
    }

    alertEl.style.display = 'flex';
    alertEl.innerHTML = `
      <div class="seq-alert-head">
        <svg aria-hidden="true"><use href="#i-alert"/></svg>
        <span>${esc(msg)}</span>
      </div>
      <div class="seq-alert-actions">
        <button type="button" class="seq-fix-btn" data-seq-apply="${esc(seq.nextDocNo)}">
          <svg class="ico-sm" aria-hidden="true"><use href="#i-rotate"/></svg>
          <span>Reset ke ${esc(seq.nextDocNo)}</span>
        </button>
      </div>
    `;

    alertEl.querySelectorAll('[data-seq-apply]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.doc_no = btn.dataset.seqApply;
        document.getElementById('f-doc-no').value = draft.doc_no;
        renderA4Preview();
        updateSequenceUI(false);
        showToast(`No. ${labelType} ditetapkan: ${draft.doc_no}`);
      });
    });

    if (notifyToast && toastMsg) showToast(toastMsg, 'warn');
    return seq;
  }

  function resetDraftSeqToLast() {
    const seq = analyzeSequence(draft.doc_type, '', draft.id, draft.doc_date);
    const labelType = draft.doc_type === 'QUOTATION' ? 'Quotation' : 'Invois';
    draft.doc_no = seq.nextDocNo;
    document.getElementById('f-doc-no').value = draft.doc_no;
    renderA4Preview();
    updateSequenceUI(false);
    showToast(`No. ${labelType} direset ke urutan terakhir (${seq.nextDocNo}).`);
  }

  function renumberDocsSequentially(type) {
    const prefix = getDocPrefix(type);
    const targetDocs = state.documents
      .filter((d) => d.doc_type === type && String(d.doc_no || '').toUpperCase().startsWith(prefix))
      .sort((a, b) => String(a.doc_date || '').localeCompare(String(b.doc_date || '')) || String(a.doc_no || '').localeCompare(String(b.doc_no || '')));
    const fb = getFb();
    targetDocs.forEach((doc, i) => {
      doc.doc_no = formatSeqNo(prefix, i + 1);
      if (draft.id && draft.id === doc.id) {
        draft.doc_no = doc.doc_no;
        document.getElementById('f-doc-no').value = draft.doc_no;
      }
      if (fb) fbSafe(fb.upsertDocument(doc), 'renumber');
    });
    saveState();
    renderDocHistory();
    renderDashboard();
    renderA4Preview();
    updateSequenceUI(false);
    showToast(`Urutan ${type === 'QUOTATION' ? 'Quotation' : 'Invois'} disusun semula tanpa no. terskip.`);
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

    const topPhoneText = document.getElementById('top-phone-text');
    const topPhoneLink = document.getElementById('top-phone-link');
    const topWaLink = document.getElementById('top-wa-link');
    if (topPhoneText) topPhoneText.textContent = b.phoneDisplay;
    if (topPhoneLink) topPhoneLink.href = `tel:${b.phoneHref}`;
    if (topWaLink) {
      topWaLink.href = waLink(b.defaultWaMessage);
      topWaLink.setAttribute('aria-label', `WhatsApp ${b.phoneDisplay}`);
    }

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
    const dockCall = document.getElementById('dock-call-btn');
    dockCall.href = `tel:${b.phoneHref}`;
    dockCall.setAttribute('aria-label', `Telefon ${b.phoneDisplay}`);
    const dockCallText = document.getElementById('dock-call-text');
    if (dockCallText) dockCallText.textContent = b.phoneDisplay;

    renderLogoSlots();
    updateWhatsAppTarget();
  }

  /* ======================================================================
     MULTI-SELECT MCB SWITCHBOARD (With Wall Light-Switch Click Audio)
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
        const turningOn = !selectedSwitchIds.has(id);
        if (turningOn) selectedSwitchIds.add(id);
        else selectedSwitchIds.delete(id);
        playSwitchSound(turningOn);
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
    const defaultCount = DEFAULTS.reviews.length;
    const delta = state.reviews.length - defaultCount;
    const baseTotal = 84;
    const totalReviews = Math.max(state.reviews.length, baseTotal + delta);

    const locDelta = (matchFn) => {
      const cur = state.reviews.filter((r) => matchFn(String(r.location || '').toLowerCase())).length;
      const def = DEFAULTS.reviews.filter((r) => matchFn(String(r.location || '').toLowerCase())).length;
      return cur - def;
    };
    const shahAlam = Math.max(0, 50 + locDelta((l) => l.includes('shah alam')));
    const klang = Math.max(0, 25 + locDelta((l) => l.includes('klang')));
    const others = Math.max(0, totalReviews - shahAlam - klang);

    const breakdown = [
      { count: String(shahAlam), label: 'ulasan · Shah Alam' },
      { count: String(klang), label: 'ulasan · Klang' },
      { count: String(others), label: 'ulasan · Puchong & KL' }
    ];

    document.getElementById('stats-strip').innerHTML = `
      <div class="stat-cell lead">
        <div class="stat-num">${esc(st.score)}</div>
        <div class="stat-label">${esc(`${totalReviews} ulasan di lokasi Google`)}</div>
      </div>
      ${breakdown.map((item) => `
        <div class="stat-cell">
          <div class="stat-num">${esc(item.count)}</div>
          <div class="stat-label">${esc(item.label)}</div>
        </div>
      `).join('')}
    `;

    const proofEl = document.getElementById('hero-proof-text');
    if (proofEl && (!state.business.ratingText || state.business.ratingText === DEFAULTS.business.ratingText)) {
      proofEl.textContent = `5.0 · ${totalReviews} ulasan Google`;
    }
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
        playSwitchSound(true);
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
  function encodeCred(val) {
    try { return btoa(unescape(encodeURIComponent(String(val || '')))); } catch { return ''; }
  }
  function decodeCred(val) {
    try { return decodeURIComponent(escape(atob(String(val || '')))); } catch { return ''; }
  }

  function getRememberPref() {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      return raw ? JSON.parse(raw) : { remember: true, email: '', pass: '' };
    } catch {
      return { remember: true, email: '', pass: '' };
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
    renderAll();
    window.scrollTo(0, 0);
  }

  function refreshAllViews() {
    renderAll();
    const session = getAdminSession();
    if (session && session.email) {
      syncMonthSelectors();
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      renderDashboard();
      renderDocHistory();
      populateProfileForm();
      populateSettingsForm();
      populateCloudForm();
      renderAdminWorkList();
      renderAdminReviewList();
      renderBin();
      updateBinBadges();
    }
  }

  function syncAdminAuthUI() {
    const session = getAdminSession();
    const loginScreen = document.getElementById('admin-login-screen');
    const workspace = document.getElementById('admin-workspace');

    if (session && session.email) {
      purgeExpiredBinItems();
      loginScreen.style.display = 'none';
      workspace.classList.add('active');
      document.getElementById('sidebar-admin-email').textContent = session.email;
      const collapsed = localStorage.getItem(SB_COLLAPSE_KEY) === '1';
      workspace.classList.toggle('sb-collapsed', collapsed);
      syncMonthSelectors();
      setAdminTab(activeAdminTab);
      setTetapanSubTab(tetapanSubTab);
      hydrateDraftIntoForm();
      renderPresetChips();
      renderItemsEditor();
      renderA4Preview();
      renderDashboard();
      renderDocHistory();
      populateProfileForm();
      populateSettingsForm();
      populateCloudForm();
      renderAdminWorkList();
      renderAdminReviewList();
      renderBin();
      updateBinBadges();
    } else {
      loginScreen.style.display = 'flex';
      workspace.classList.remove('active');
      const pref = getRememberPref();
      const chk = document.getElementById('admin-remember-chk');
      const emailIn = document.getElementById('admin-email-input');
      const passIn = document.getElementById('admin-pass-input');
      const rememberOn = pref.remember !== false;
      if (chk) chk.checked = rememberOn;
      if (emailIn) emailIn.value = rememberOn && pref.email ? pref.email : '';
      if (passIn) passIn.value = rememberOn && pref.pass ? decodeCred(pref.pass) : '';
    }
  }

  function setAdminTab(tabId) {
    const prevIdx = Math.max(0, TAB_ORDER.indexOf(activeAdminTab));
    const nextIdx = Math.max(0, TAB_ORDER.indexOf(tabId));
    const isMobile = window.innerWidth <= 767;
    const dirClass = isMobile
      ? (nextIdx < prevIdx ? 'slide-left' : 'slide-right')
      : (nextIdx < prevIdx ? 'slide-down' : 'slide-up');

    activeAdminTab = tabId;
    const meta = TAB_META[tabId] || TAB_META.dashboard;
    document.getElementById('admin-page-title').textContent = meta.title;
    document.getElementById('admin-page-desc').textContent = meta.desc;

    const mobNav = document.getElementById('admin-mobile-bnav');
    if (mobNav) mobNav.dataset.activeIdx = nextIdx <= 4 ? String(nextIdx) : '-1';

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      const active = btn.dataset.adminTab === tabId;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
    });

    document.querySelectorAll('.admin-panel').forEach((panel) => {
      const isTarget = panel.id === `panel-${tabId}`;
      panel.classList.remove('slide-left', 'slide-right', 'slide-up', 'slide-down');
      panel.classList.toggle('active', isTarget);
      if (isTarget) {
        void panel.offsetWidth;
        panel.classList.add(dirClass);
      }
    });

    if (tabId === 'dashboard') renderDashboard();
    if (tabId === 'tetapan') {
      purgeExpiredBinItems();
      renderBin();
      updateBinBadges();
      populateCloudForm();
    }
  }

  function renderDashboard() {
    const kpiViews = document.getElementById('kpi-views');
    if (!kpiViews) return;

    const views = (state.analytics.views || []).filter((v) => matchesMonth(v.month));
    const reaches = (state.analytics.reaches || []).filter((r) => matchesMonth(r.month));
    const docs = state.documents.filter((d) => matchesMonth((d.doc_date || '').slice(0, 7)));

    const waCount = reaches.filter((r) => r.channel !== 'call').length;
    const callCount = reaches.filter((r) => r.channel === 'call').length;

    const invDocs = docs.filter((d) => d.doc_type === 'INVOICE');
    const qtDocs = docs.filter((d) => d.doc_type === 'QUOTATION');
    const invTotal = invDocs.reduce((sum, d) => sum + calcDocTotals(d).grand, 0);
    const qtTotal = qtDocs.reduce((sum, d) => sum + calcDocTotals(d).grand, 0);
    const convRate = views.length ? Math.min(100, Math.round((reaches.length / views.length) * 100)) : 0;

    kpiViews.textContent = String(views.length);
    document.getElementById('kpi-views-sub').textContent = selectedMonth === 'all'
      ? 'Keseluruhan kunjungan laman web'
      : `Kunjungan · ${formatMonthLabel(selectedMonth)}`;
    document.getElementById('kpi-reaches').textContent = String(reaches.length);
    document.getElementById('kpi-reaches-sub').textContent = `${waCount} WhatsApp · ${callCount} Panggilan`;
    document.getElementById('kpi-inv-count').textContent = String(invDocs.length);
    document.getElementById('kpi-inv-total').textContent = `Nilai: ${formatRM(invTotal)}`;
    document.getElementById('kpi-qt-count').textContent = String(qtDocs.length);
    document.getElementById('kpi-qt-total').textContent = `Nilai: ${formatRM(qtTotal)}`;

    document.getElementById('dash-conv-rate').textContent = `${convRate}%`;
    document.getElementById('dash-sum-inv').textContent = formatRM(invTotal);
    document.getElementById('dash-sum-qt').textContent = formatRM(qtTotal);

    // Interactive 6-Month Bar Chart
    const recent6 = getRecentMonths(6);
    const chartStats = recent6.map((m) => {
      const mInv = state.documents.filter((d) => d.doc_type === 'INVOICE' && (d.doc_date || '').slice(0, 7) === m).length;
      const mQt = state.documents.filter((d) => d.doc_type === 'QUOTATION' && (d.doc_date || '').slice(0, 7) === m).length;
      const mReach = (state.analytics.reaches || []).filter((r) => r.month === m).length;
      return { m, mInv, mQt, mReach };
    });
    const maxVal = Math.max(1, ...chartStats.flatMap((c) => [c.mInv, c.mQt, c.mReach]));
    const chartEl = document.getElementById('dash-chart-bars');
    chartEl.innerHTML = chartStats.map((c) => {
      const hInv = Math.max(5, Math.round((c.mInv / maxVal) * 100));
      const hQt = Math.max(5, Math.round((c.mQt / maxVal) * 100));
      const hReach = Math.max(5, Math.round((c.mReach / maxVal) * 100));
      const active = selectedMonth === c.m ? ' active' : '';
      return `
        <button type="button" class="dc-col${active}" data-chart-month="${esc(c.m)}" title="${esc(formatMonthLabel(c.m))}: ${c.mInv} Invois, ${c.mQt} Quotation, ${c.mReach} Hubungi">
          <span class="dc-bars">
            <span class="dc-bar inv" style="height:${hInv}%;"></span>
            <span class="dc-bar qt" style="height:${hQt}%;"></span>
            <span class="dc-bar reach" style="height:${hReach}%;"></span>
          </span>
          <span class="dc-lbl">${esc(formatMonthLabel(c.m, true))}</span>
        </button>
      `;
    }).join('');

    chartEl.querySelectorAll('[data-chart-month]').forEach((btn) => {
      btn.addEventListener('click', () => setSelectedMonth(btn.dataset.chartMonth));
    });

    // Live Sequence Health Card (Invoice & Quotation)
    const invSeq = analyzeSequence('INVOICE');
    const qtSeq = analyzeSequence('QUOTATION');
    const hasAnyGap = invSeq.savedGaps.length > 0 || qtSeq.savedGaps.length > 0;
    const badge = document.getElementById('dash-seq-badge');
    badge.className = `seq-pill ${hasAnyGap ? 'warn' : 'ok'}`;
    badge.textContent = hasAnyGap ? 'Ada No. Terskip' : 'Berurutan';

    const seqBody = document.getElementById('dash-seq-body');
    seqBody.innerHTML = [
      { label: 'Invois', type: 'INVOICE', seq: invSeq },
      { label: 'Quotation', type: 'QUOTATION', seq: qtSeq }
    ].map(({ label, type, seq }) => {
      const gap = seq.savedGaps.length > 0;
      const gapTxt = gap
        ? `${seq.savedGaps.length} no. terskip · Seterusnya: ${seq.nextDocNo}`
        : `Terakhir: ${seq.lastDocNo} · Seterusnya: ${seq.nextDocNo}`;
      return `
        <div class="dseq-row${gap ? ' has-gap' : ''}">
          <div>
            <div class="dseq-title">${esc(label)}</div>
            <div class="dseq-sub">${esc(gapTxt)}</div>
          </div>
          ${gap
            ? `<button type="button" class="seq-fix-btn" data-dash-renumber="${esc(type)}">Susun Semula</button>`
            : `<button type="button" class="seq-reset-btn" data-dash-open-new="${esc(type)}">+ ${esc(seq.nextDocNo.split('-').pop())}</button>`}
        </div>
      `;
    }).join('');

    seqBody.querySelectorAll('[data-dash-renumber]').forEach((btn) => {
      btn.addEventListener('click', () => renumberDocsSequentially(btn.dataset.dashRenumber));
    });
    seqBody.querySelectorAll('[data-dash-open-new]').forEach((btn) => {
      btn.addEventListener('click', () => startNewDocFromAnywhere(btn.dataset.dashOpenNew));
    });

    // Recent Activity Feed
    const events = [
      ...docs.map((d) => ({
        ts: new Date(d.doc_date || todayISO()).getTime(),
        dot: d.doc_type === 'QUOTATION' ? 'qt' : 'inv',
        text: `${d.doc_no} · ${d.client_name || 'Tanpa Nama'}`,
        meta: formatRM(calcDocTotals(d).grand)
      })),
      ...reaches.map((r) => ({
        ts: r.ts || Date.now(),
        dot: r.channel === 'call' ? 'call' : 'wa',
        text: `Pelanggan klik ${r.channel === 'call' ? 'Panggilan' : 'WhatsApp'} (${r.source})`,
        meta: formatMonthLabel(r.month, true)
      }))
    ].sort((a, b) => b.ts - a.ts).slice(0, 4);

    const recentEl = document.getElementById('dash-recent-list');
    if (!events.length) {
      recentEl.innerHTML = `<div style="font-size:12.5px;color:var(--muted);text-align:center;padding:10px 0;">Tiada aktiviti direkodkan bagi ${esc(formatMonthLabel(selectedMonth))}.</div>`;
    } else {
      recentEl.innerHTML = events.map((ev) => `
        <div class="dr-item">
          <div class="dr-left">
            <span class="dr-dot ${esc(ev.dot)}"></span>
            <span class="dr-text">${esc(ev.text)}</span>
          </div>
          <span class="dr-meta">${esc(ev.meta)}</span>
        </div>
      `).join('');
    }
  }

  function startNewDocFromAnywhere(type) {
    draft = createEmptyDraft(type);
    hydrateDraftIntoForm();
    renderItemsEditor();
    renderA4Preview();
    setAdminTab('dokumen');
    setDocSubView('editor');
    setEditorStep(0);
    showToast(`Draf ${type === 'QUOTATION' ? 'Quotation' : 'Invois'} baharu dicipta (${draft.doc_no}).`);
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
    updateSequenceUI(false);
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

    // Compact Sequence Gap Banner in Riwayat Dokumen
    const banner = document.getElementById('hist-seq-banner');
    if (banner) {
      const invSeq = analyzeSequence('INVOICE');
      const qtSeq = analyzeSequence('QUOTATION');
      const gapParts = [];
      if (invSeq.savedGaps.length) gapParts.push(`${invSeq.savedGaps.length} no. Invois terskip`);
      if (qtSeq.savedGaps.length) gapParts.push(`${qtSeq.savedGaps.length} no. Quotation terskip`);
      if (gapParts.length) {
        banner.style.display = 'flex';
        banner.innerHTML = `
          <div class="seq-alert-head">
            <svg aria-hidden="true"><use href="#i-alert"/></svg>
            <span>${esc(gapParts.join(' · '))}</span>
          </div>
          <div class="seq-alert-actions">
            ${invSeq.savedGaps.length ? `<button type="button" class="seq-fix-btn" data-hist-renum="INVOICE">Susun Invois</button>` : ''}
            ${qtSeq.savedGaps.length ? `<button type="button" class="seq-fix-btn" data-hist-renum="QUOTATION">Susun Quotation</button>` : ''}
          </div>
        `;
        banner.querySelectorAll('[data-hist-renum]').forEach((btn) => {
          btn.addEventListener('click', () => renumberDocsSequentially(btn.dataset.histRenum));
        });
      } else {
        banner.style.display = 'none';
        banner.innerHTML = '';
      }
    }

    const filtered = state.documents.filter((doc) => {
      const monthOk = matchesMonth((doc.doc_date || '').slice(0, 7));
      const typeOk = histTypeFilter === 'ALL' || doc.doc_type === histTypeFilter;
      return monthOk && typeOk;
    });

    const filteredTotal = filtered.reduce((sum, d) => sum + calcDocTotals(d).grand, 0);
    const sumEl = document.getElementById('hist-month-summary');
    if (sumEl) sumEl.textContent = `${filtered.length} dokumen · ${formatRM(filteredTotal)}`;

    const list = document.getElementById('doc-history-list');
    if (!filtered.length) {
      list.innerHTML = `<div class="admin-card" style="text-align:center;color:var(--muted);">Tiada rekod dokumen bagi ${esc(formatMonthLabel(selectedMonth))}.</div>`;
      return;
    }

    list.innerHTML = filtered.map((doc) => {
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
        showToast('Quotation ditukar ke draf Invois baharu.');
      });
    });

    list.querySelectorAll('[data-delete-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deleteDoc;
        const delKey = `doc:${id}`;
        if (pendingDeleteKey !== delKey) {
          pendingDeleteKey = delKey;
          renderDocHistory();
          showToast('Klik sekali lagi untuk pindah ke Bin.');
          return;
        }
        pendingDeleteKey = null;
        const found = state.documents.find((d) => d.id === id);
        let binEntry = null;
        if (found) {
          binEntry = moveToBin(found.doc_type === 'QUOTATION' ? 'QUOTATION' : 'INVOICE', found);
        }
        state.documents = state.documents.filter((d) => d.id !== id);
        saveState();
        const fb = getFb();
        if (fb) {
          if (binEntry) fbSafe(fb.upsertBinItem(binEntry), 'bin');
          fbSafe(fb.deleteDocument(id), 'doc');
        }
        syncMonthSelectors();
        renderDocHistory();
        renderDashboard();
        renderBin();
        updateBinBadges();
        updateSequenceUI(false);
        showToast('Dokumen dipindahkan ke Bin (30 hari).');
      });
    });
  }

  function saveCurrentDoc() {
    if (!draft.client_name.trim()) {
      setCompactDocView('editor');
      setEditorStep(1);
      showToast('Masukkan Nama Pelanggan dahulu.', 'warn');
      document.getElementById('f-client-name').focus();
      return;
    }
    const seqBefore = analyzeSequence(draft.doc_type, draft.doc_no, draft.id, draft.doc_date);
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
    const fb = getFb();
    if (fb) fbSafe(fb.upsertDocument(copy), 'doc');
    syncMonthSelectors();
    renderDocHistory();
    renderDashboard();
    updateSequenceUI(false);

    if (seqBefore.draftSkipped.length) {
      showToast(`${copy.doc_no} disimpan (${seqBefore.draftSkipped.length} no. terskip).`, 'warn');
    } else if (seqBefore.isDuplicate) {
      showToast(`${copy.doc_no} disimpan (nombor bertindih).`, 'warn');
    } else {
      showToast(`${copy.doc_no} berjaya disimpan.`);
    }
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

  function populateCloudForm() {
    const fb = getFb();
    const projLbl = document.getElementById('fb-project-id-lbl');
    if (projLbl) {
      projLbl.textContent = (fb && fb.getProjectId()) || (DEFAULTS.firebase && DEFAULTS.firebase.projectId) || 'ss-barokah-electric';
    }
    if (fb && fb.getCurrentUser()) {
      updateCloudStatusBadge('Firebase Cloud Aktif', true);
    } else if (fb) {
      updateCloudStatusBadge('Firebase Sedia (Log Masuk)', false);
    } else {
      updateCloudStatusBadge('Mod Offline', false);
    }
  }

  /* ======================================================================
     RECYCLE BIN (Sub-Tab Tetapan · 30-Day Auto-Delete · Restore · Filters)
     ====================================================================== */
  function purgeExpiredBinItems(skipCloud = false) {
    if (!Array.isArray(state.bin)) state.bin = [];
    const now = Date.now();
    const expiredIds = [];
    state.bin = state.bin.filter((entry) => {
      const ts = new Date(entry && entry.deletedAt ? entry.deletedAt : 0).getTime();
      const alive = ts > 0 && (now - ts) < BIN_TTL_MS;
      if (!alive && entry && entry.binId) expiredIds.push(entry.binId);
      return alive;
    });
    if (expiredIds.length) {
      saveState(skipCloud);
      const fb = getFb();
      if (!skipCloud && fb) fbSafe(fb.emptyBinItems(expiredIds), 'bin');
    }
  }

  function getBinRemainingDays(deletedAt) {
    const elapsed = Math.max(0, Date.now() - new Date(deletedAt || Date.now()).getTime());
    return Math.max(1, Math.ceil((BIN_TTL_MS - elapsed) / (24 * 60 * 60 * 1000)));
  }

  function updateBinBadges() {
    const count = Array.isArray(state.bin) ? state.bin.length : 0;
    const subBadge = document.getElementById('bin-subtab-badge');
    if (subBadge) {
      subBadge.textContent = String(count);
      subBadge.classList.toggle('zero', count === 0);
    }
    ['sb-tetapan-badge', 'mob-tetapan-badge'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = count > 99 ? '99+' : String(count);
      el.style.display = count > 0 ? 'inline-flex' : 'none';
    });
  }

  function moveToBin(kind, item) {
    if (!Array.isArray(state.bin)) state.bin = [];
    let title = '';
    let subtitle = '';
    let month = currentMonthKey();
    let thumb = '';

    if (kind === 'INVOICE' || kind === 'QUOTATION') {
      title = `${item.doc_no || '-'} · ${item.client_name || 'Tanpa Nama'}`;
      subtitle = `${formatDateDots(item.doc_date)} · ${formatRM(calcDocTotals(item).grand)}`;
      month = (item.doc_date || '').slice(0, 7) || currentMonthKey();
    } else if (kind === 'WORK') {
      title = item.title || 'Foto Galeri';
      subtitle = item.category || 'Galeri Kerja Kami';
      month = item.month || currentMonthKey();
      thumb = item.image || '';
    } else if (kind === 'REVIEW') {
      title = `${item.author || 'Pelanggan'} · ${item.location || ''}`;
      subtitle = String(item.text || '').slice(0, 72) + (String(item.text || '').length > 72 ? '…' : '');
      month = item.month || currentMonthKey();
    }

    const entry = {
      binId: `bin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      deletedAt: new Date().toISOString(),
      month,
      title,
      subtitle,
      thumb,
      payload: clone(item)
    };
    state.bin.unshift(entry);
    return entry;
  }

  function setTetapanSubTab(subTab) {
    const next = subTab === 'bin' ? 'bin' : 'company';
    const dirClass = next === 'bin' ? 'slide-right' : 'slide-left';
    tetapanSubTab = next;
    const bar = document.getElementById('tetapan-subtabs');
    if (bar) bar.dataset.activeIdx = next === 'bin' ? '1' : '0';
    document.querySelectorAll('[data-tetapan-tab]').forEach((btn) => {
      const active = btn.dataset.tetapanTab === next;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const companyPane = document.getElementById('tetapan-pane-company');
    const binPane = document.getElementById('tetapan-pane-bin');
    [
      [companyPane, next === 'company'],
      [binPane, next === 'bin']
    ].forEach(([pane, active]) => {
      if (!pane) return;
      pane.classList.remove('slide-left', 'slide-right');
      pane.classList.toggle('active', active);
      if (active) {
        void pane.offsetWidth;
        pane.classList.add(dirClass);
      }
    });
    if (next === 'bin') {
      purgeExpiredBinItems();
      renderBin();
      updateBinBadges();
    }
  }

  function restoreFromBin(binId) {
    const idx = state.bin.findIndex((b) => b.binId === binId);
    if (idx < 0) return;
    const entry = state.bin[idx];
    state.bin.splice(idx, 1);

    const item = clone(entry.payload);
    const fb = getFb();
    if (entry.kind === 'INVOICE' || entry.kind === 'QUOTATION') {
      if (!state.documents.some((d) => d.id === item.id)) state.documents.unshift(item);
      if (fb) fbSafe(fb.upsertDocument(item), 'doc');
      syncMonthSelectors();
      renderDocHistory();
      renderDashboard();
      updateSequenceUI(false);
    } else if (entry.kind === 'WORK') {
      if (!state.portfolio.some((w) => w.id === item.id)) state.portfolio.unshift(item);
      if (fb) fbSafe(fb.upsertPortfolio(item, 0), 'portfolio');
      renderPortfolio();
      renderAdminWorkList();
    } else if (entry.kind === 'REVIEW') {
      if (!state.reviews.some((r) => r.id === item.id)) state.reviews.unshift(item);
      if (fb) fbSafe(fb.upsertReview(item, 0), 'review');
      renderReviews();
      renderStats();
      renderAdminReviewList();
    }

    if (fb) fbSafe(fb.deleteBinItem(binId), 'bin');
    saveState();
    renderBin();
    updateBinBadges();
    showToast('Item berjaya dipulihkan dari Bin.');
  }

  function renderBin() {
    const list = document.getElementById('bin-list');
    const sel = document.getElementById('bin-month-select');
    const emptyAllBtn = document.getElementById('bin-empty-all-btn');
    if (!list) return;

    purgeExpiredBinItems();
    updateBinBadges();

    if (emptyAllBtn) {
      emptyAllBtn.style.display = state.bin.length ? 'inline-flex' : 'none';
      emptyAllBtn.textContent = pendingEmptyBin ? 'Pasti Kosongkan?' : 'Kosongkan Bin';
    }

    if (sel) {
      const mSet = new Set(getRecentMonths(6));
      state.bin.forEach((b) => {
        if (b.month) mSet.add(b.month);
        if (b.deletedAt) mSet.add(b.deletedAt.slice(0, 7));
      });
      const months = Array.from(mSet).sort().reverse();
      sel.innerHTML = `<option value="all">Semua Bulan</option>` + months.map((m) => (
        `<option value="${esc(m)}">${esc(formatMonthLabel(m))}</option>`
      )).join('');
      sel.value = binMonthFilter;
    }

    const filtered = state.bin.filter((entry) => {
      const m = entry.month || (entry.deletedAt || '').slice(0, 7);
      const monthOk = binMonthFilter === 'all' || m === binMonthFilter;
      const typeOk = binTypeFilter === 'ALL'
        || (binTypeFilter === 'OTHER' ? (entry.kind === 'WORK' || entry.kind === 'REVIEW') : entry.kind === binTypeFilter);
      return monthOk && typeOk;
    });

    if (!filtered.length) {
      list.innerHTML = `<div class="admin-card" style="text-align:center;color:var(--muted);padding:26px 16px;">${state.bin.length ? 'Tiada item dalam Bin bagi tapisan ini.' : 'Bin kosong. Tiada item yang dipadam.'}</div>`;
      return;
    }

    const kindMeta = {
      INVOICE: { cls: 'inv', label: 'INVOIS' },
      QUOTATION: { cls: 'qt', label: 'QUOTATION' },
      WORK: { cls: 'work', label: 'GALERI' },
      REVIEW: { cls: 'rev', label: 'ULASAN' }
    };

    list.innerHTML = filtered.map((entry) => {
      const meta = kindMeta[entry.kind] || { cls: 'inv', label: entry.kind };
      const daysLeft = getBinRemainingDays(entry.deletedAt);
      const permKey = `binperm:${entry.binId}`;
      return `
        <div class="bin-card">
          <div class="bin-main">
            ${entry.thumb ? `<img class="bin-thumb" src="${esc(entry.thumb)}" alt="${esc(entry.title)}">` : ''}
            <div class="bin-meta">
              <div class="bin-badges">
                <span class="doc-badge ${meta.cls}">${meta.label}</span>
                <span class="bin-days-pill">Baki ${daysLeft} hari</span>
              </div>
              <div class="bin-title">${esc(entry.title)}</div>
              <div class="bin-sub">${esc(entry.subtitle)} · Dipadam ${esc(formatDateDots(String(entry.deletedAt || '').slice(0, 10)))}</div>
            </div>
          </div>
          <div class="bin-actions">
            <button type="button" class="pill-btn green bin-restore-btn" data-bin-restore="${esc(entry.binId)}">
              <svg class="ico-sm" aria-hidden="true"><use href="#i-restore"/></svg><span>Pulihkan</span>
            </button>
            <button type="button" class="btn-del-text" data-bin-perm="${esc(entry.binId)}">${pendingDeleteKey === permKey ? 'Pasti Kekal?' : 'Padam Kekal'}</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-bin-restore]').forEach((btn) => {
      btn.addEventListener('click', () => restoreFromBin(btn.dataset.binRestore));
    });

    list.querySelectorAll('[data-bin-perm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = btn.dataset.binPerm;
        const permKey = `binperm:${bid}`;
        if (pendingDeleteKey !== permKey) {
          pendingDeleteKey = permKey;
          renderBin();
          showToast('Klik sekali lagi untuk padam kekal.');
          return;
        }
        pendingDeleteKey = null;
        state.bin = state.bin.filter((b) => b.binId !== bid);
        saveState();
        const fb = getFb();
        if (fb) fbSafe(fb.deleteBinItem(bid), 'bin');
        renderBin();
        updateBinBadges();
        showToast('Item dipadam secara kekal.');
      });
    });
  }

  function showWorkPreview(src, titleText, hintText) {
    const wrap = document.getElementById('work-preview-wrap');
    const img = document.getElementById('work-preview-img');
    const tEl = document.getElementById('work-preview-title');
    const hEl = document.getElementById('work-preview-hint');
    if (!wrap || !img) return;
    if (!src) {
      wrap.style.display = 'none';
      img.src = '';
      return;
    }
    img.src = src;
    if (tEl && titleText) tEl.textContent = titleText;
    if (hEl && hintText) hEl.textContent = hintText;
    wrap.style.display = 'flex';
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
        document.getElementById('work-file-in').value = '';
        document.getElementById('work-file-lbl').textContent = 'Tukar Gambar (Pilihan)';
        document.getElementById('work-title-in').value = w.title;
        document.getElementById('work-cat-in').value = w.category;
        document.getElementById('work-caption-in').value = w.caption || '';
        document.getElementById('work-url-in').value = w.image.startsWith('data:') ? '' : w.image;
        document.getElementById('work-form-title').textContent = 'Edit Foto Galeri Kerja Kami';
        document.getElementById('work-submit-btn').textContent = 'Simpan Edit';
        document.getElementById('work-cancel-btn').style.display = 'inline-flex';
        showWorkPreview(w.image, `Sedang Edit: ${w.title}`, 'Muat naik gambar baharu atau simpan terus untuk kekalkan gambar ini.');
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
          showToast('Klik sekali lagi untuk pindah ke Bin.');
          return;
        }
        pendingDeleteKey = null;
        const found = state.portfolio.find((x) => x.id === id);
        let binEntry = null;
        if (found) binEntry = moveToBin('WORK', found);
        state.portfolio = state.portfolio.filter((x) => x.id !== id);
        saveState();
        const fb = getFb();
        if (fb) {
          if (binEntry) fbSafe(fb.upsertBinItem(binEntry), 'bin');
          fbSafe(fb.deletePortfolio(id), 'portfolio');
        }
        renderPortfolio();
        renderAdminWorkList();
        renderBin();
        updateBinBadges();
        showToast('Foto dipindahkan ke Bin (30 hari).');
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
          showToast('Klik sekali lagi untuk pindah ke Bin.');
          return;
        }
        pendingDeleteKey = null;
        const found = state.reviews.find((x) => x.id === id);
        let binEntry = null;
        if (found) binEntry = moveToBin('REVIEW', found);
        state.reviews = state.reviews.filter((x) => x.id !== id);
        saveState();
        const fb = getFb();
        if (fb) {
          if (binEntry) fbSafe(fb.upsertBinItem(binEntry), 'bin');
          fbSafe(fb.deleteReview(id), 'review');
        }
        renderReviews();
        renderStats();
        renderAdminReviewList();
        renderBin();
        updateBinBadges();
        showToast('Ulasan dipindahkan ke Bin (30 hari).');
      });
    });
  }

  function compressUploadedImage(file, maxW = 800, preservePng = false) {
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
          const ctx = canvas.getContext('2d');
          if (!preservePng) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(preservePng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.76));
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
    const topAdminBtn = document.getElementById('top-admin-btn');
    if (topAdminBtn) topAdminBtn.addEventListener('click', openAdminView);
    document.getElementById('login-back-btn').addEventListener('click', closeAdminView);

    // Sidebar Toggle: Right button collapses when open | Logo button expands when collapsed
    const setSidebarOpenState = (open) => {
      const ws = document.getElementById('admin-workspace');
      if (window.innerWidth >= 768 && window.innerWidth <= 1023) {
        ws.classList.toggle('sb-expanded-mid', open);
      } else {
        ws.classList.toggle('sb-collapsed', !open);
        localStorage.setItem(SB_COLLAPSE_KEY, open ? '0' : '1');
      }
    };
    document.getElementById('btn-toggle-sb').addEventListener('click', () => setSidebarOpenState(false));
    document.getElementById('btn-toggle-sb-logo').addEventListener('click', () => setSidebarOpenState(true));

    // Compact Editor / Pratinjau A4 Switcher (Half-Screen PC <= 960px & Mobile)
    document.querySelectorAll('[data-compact-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setCompactDocView(btn.dataset.compactTarget);
      });
    });

    // Show/Hide Password (SVG Eye Icon)
    const togglePwBtn = document.getElementById('toggle-pw-btn');
    togglePwBtn.addEventListener('click', () => {
      const inp = document.getElementById('admin-pass-input');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      togglePwBtn.innerHTML = show
        ? '<svg aria-hidden="true"><use href="#i-eye-off"/></svg>'
        : '<svg aria-hidden="true"><use href="#i-eye"/></svg>';
      togglePwBtn.setAttribute('aria-label', show ? 'Sembunyi kata laluan' : 'Tunjuk kata laluan');
      togglePwBtn.title = show ? 'Sembunyi kata laluan' : 'Tunjuk kata laluan';
    });

    // Clear remembered credentials immediately if user unticks "Ingat saya"
    const rememberChk = document.getElementById('admin-remember-chk');
    if (rememberChk) {
      rememberChk.addEventListener('change', () => {
        if (!rememberChk.checked) {
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: false, email: '', pass: '' }));
        }
      });
    }

    document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-email-input').value.trim().toLowerCase();
      const pass = document.getElementById('admin-pass-input').value.trim();
      const remember = Boolean(document.getElementById('admin-remember-chk')?.checked);
      const err = document.getElementById('admin-login-error');
      const submitBtn = e.target.querySelector('button[type="submit"]');

      const finishLocalSession = (isFb, toastMsg) => {
        const payload = JSON.stringify({ email, remember, firebase: isFb });
        if (remember) {
          localStorage.setItem(SESSION_KEY, payload);
          sessionStorage.removeItem(SESSION_KEY);
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: true, email, pass: encodeCred(pass) }));
        } else {
          sessionStorage.setItem(SESSION_KEY, payload);
          localStorage.removeItem(SESSION_KEY);
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ remember: false, email: '', pass: '' }));
        }
        state.adminEmail = email;
        err.style.display = 'none';
        document.getElementById('admin-pass-input').type = 'password';
        togglePwBtn.innerHTML = '<svg aria-hidden="true"><use href="#i-eye"/></svg>';
        syncAdminAuthUI();
        showToast(toastMsg);
      };

      const fb = getFb();
      if (fb) {
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Mengesahkan...'; }
        try {
          await fb.signIn(email, pass, remember);
          finishLocalSession(true, remember ? 'Log masuk Firebase berjaya (Ingat saya aktif).' : 'Log masuk Firebase berjaya.');
          startFirebaseAdminSync(fb);
          return;
        } catch (fbErr) {
          const code = fbErr && fbErr.code ? fbErr.code : '';
          if (code === 'auth/network-request-failed' && email === state.adminEmail.toLowerCase() && pass === state.adminPassword) {
            finishLocalSession(false, 'Log masuk Mod Offline (tiada internet Firebase).');
            return;
          }
          if (code === 'auth/too-many-requests') {
            err.textContent = 'Terlalu banyak cubaan log masuk. Sila cuba sebentar lagi.';
          } else if (code === 'auth/network-request-failed') {
            err.textContent = 'Tiada sambungan internet ke Firebase. Semak rangkaian anda.';
          } else {
            err.textContent = 'Email atau kata laluan Firebase tidak tepat. Pastikan akaun didaftarkan di Firebase Authentication.';
          }
          err.style.display = 'block';
          return;
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Masuk ke Portal Admin'; }
        }
      }

      if (email === state.adminEmail.toLowerCase() && pass === state.adminPassword) {
        finishLocalSession(false, remember ? 'Berjaya log masuk (Ingat saya aktif).' : 'Berjaya log masuk untuk sesi ini.');
      } else {
        err.textContent = 'Email atau password tidak tepat. Cuba semula.';
        err.style.display = 'block';
      }
    });

    ['sidebar-logout-btn', 'mob-logout-btn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', async () => {
        const fb = getFb();
        if (fb) {
          try { await fb.signOut(); } catch { /* ignore */ }
        }
        fbAdminSubscribed = false;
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

    // Shared Month Filter Controls (Dashboard, Riwayat, Galeri & Ulasan)
    document.querySelectorAll('[data-month-sync]').forEach((sel) => {
      sel.addEventListener('change', () => setSelectedMonth(sel.value));
    });
    document.querySelectorAll('[data-month-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setSelectedMonth(btn.dataset.monthQuick === 'all' ? 'all' : currentMonthKey());
      });
    });
    const prevM = document.getElementById('dash-month-prev');
    const nextM = document.getElementById('dash-month-next');
    if (prevM) prevM.addEventListener('click', () => shiftSelectedMonth(-1));
    if (nextM) nextM.addEventListener('click', () => shiftSelectedMonth(1));

    // Riwayat Dokumen Type Filter
    document.querySelectorAll('[data-hist-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        histTypeFilter = btn.dataset.histType || 'ALL';
        document.querySelectorAll('[data-hist-type]').forEach((b) => b.classList.toggle('active', b === btn));
        renderDocHistory();
      });
    });

    // Dashboard Quick Create Buttons
    const dashNewInv = document.getElementById('dash-new-inv');
    const dashNewQt = document.getElementById('dash-new-qt');
    if (dashNewInv) dashNewInv.addEventListener('click', () => startNewDocFromAnywhere('INVOICE'));
    if (dashNewQt) dashNewQt.addEventListener('click', () => startNewDocFromAnywhere('QUOTATION'));

    // Landing Page Customer Reach Tracking (WhatsApp & Call CTAs)
    const reachTargets = [
      ['hero-wa-btn', 'whatsapp', 'Panel Suis Hero'],
      ['top-wa-link', 'whatsapp', 'Ikon Atas'],
      ['top-phone-link', 'call', 'Telefon Atas'],
      ['footer-wa-btn', 'whatsapp', 'Waktu Operasi'],
      ['footer-tel-link', 'call', 'Telefon Bawah'],
      ['dock-wa-btn', 'whatsapp', 'Dock Mobile'],
      ['dock-call-btn', 'call', 'Telefon Dock']
    ];
    reachTargets.forEach(([id, channel, source]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => recordCustomerReach(channel, source));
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
      setEditorStep(0);
      showToast(`Draf Invois baharu dicipta (${draft.doc_no}).`);
    });

    document.getElementById('new-qt-btn').addEventListener('click', () => {
      draft = createEmptyDraft('QUOTATION');
      hydrateDraftIntoForm();
      renderItemsEditor();
      renderA4Preview();
      setDocSubView('editor');
      setEditorStep(0);
      showToast(`Draf Quotation baharu dicipta (${draft.doc_no}).`);
    });

    const resetSeqBtn = document.getElementById('reset-seq-btn');
    if (resetSeqBtn) resetSeqBtn.addEventListener('click', resetDraftSeqToLast);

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
        if (!draft.id) {
          draft.doc_no = nextDocNumber(nextType);
        } else if (nextType === 'QUOTATION' && draft.doc_no.startsWith('SSB-INV')) {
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
      const handler = (ev) => {
        draft[key] = ['tax_pct', 'discount_rm', 'deposit_rm'].includes(key) ? Number(el.value || 0) : el.value;
        renderA4Preview();
        if (key === 'doc_no') {
          updateSequenceUI(ev.type === 'change');
        } else if (key === 'doc_date') {
          updateSequenceUI(false);
        }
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
      const fb = getFb();
      if (fb) fbSafe(fb.saveBusiness(b), 'business');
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
        const fb = getFb();
        if (fb) fbSafe(fb.saveBusiness(state.business), 'business');
        renderLogoSlots();
        showToast('Ikon syarikat ditukar!');
      });
    });

    document.getElementById('set-logo-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        state.business.logoCustom = await compressUploadedImage(file, 320, true);
        saveState();
        const fb = getFb();
        if (fb) fbSafe(fb.saveBusiness(state.business), 'business');
        renderLogoSlots();
        showToast('Logo syarikat baharu berjaya dimuat naik!');
      } catch {
        showToast('Gagal memproses fail logo. Cuba fail PNG/JPG lain.', 'warn');
      }
    });

    document.getElementById('btn-reset-logo').addEventListener('click', () => {
      state.business.logoCustom = '';
      state.business.logoIcon = 'bulb';
      saveState();
      const fb = getFb();
      if (fb) fbSafe(fb.saveBusiness(state.business), 'business');
      renderLogoSlots();
      showToast('Logo dikembalikan ke ikon asal.');
    });

    // Tetapan Sub-Tabs (Syarikat & Sync | Bin)
    document.querySelectorAll('[data-tetapan-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setTetapanSubTab(btn.dataset.tetapanTab));
    });

    // Bin Month & Type Filters + Kosongkan Bin
    const binMonthSel = document.getElementById('bin-month-select');
    if (binMonthSel) {
      binMonthSel.addEventListener('change', () => {
        binMonthFilter = binMonthSel.value || 'all';
        renderBin();
      });
    }
    document.querySelectorAll('[data-bin-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        binTypeFilter = btn.dataset.binType || 'ALL';
        document.querySelectorAll('[data-bin-type]').forEach((b) => b.classList.toggle('active', b === btn));
        renderBin();
      });
    });
    const binEmptyBtn = document.getElementById('bin-empty-all-btn');
    if (binEmptyBtn) {
      binEmptyBtn.addEventListener('click', () => {
        if (!state.bin.length) return;
        if (!pendingEmptyBin) {
          pendingEmptyBin = true;
          renderBin();
          showToast('Klik sekali lagi untuk kosongkan semua Bin.');
          return;
        }
        pendingEmptyBin = false;
        const binIds = state.bin.map((b) => b.binId).filter(Boolean);
        state.bin = [];
        saveState();
        const fb = getFb();
        if (fb && binIds.length) fbSafe(fb.emptyBinItems(binIds), 'bin');
        renderBin();
        updateBinBadges();
        showToast('Semua item dalam Bin telah dipadam kekal.');
      });
    }

    // Firebase Cloud Sync Controls & Manual Backup Export/Import
    const pushBtn = document.getElementById('sync-push-btn');
    if (pushBtn) pushBtn.addEventListener('click', () => pushToCloud(true));
    const pullBtn = document.getElementById('sync-pull-btn');
    if (pullBtn) pullBtn.addEventListener('click', () => pullFromCloud(true));

    const exportBtn = document.getElementById('sync-export-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `ss-barokah-backup-${todayISO()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        showToast('Fail backup JSON dimuat turun.');
      });
    }
    const importIn = document.getElementById('sync-import-file');
    if (importIn) {
      importIn.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            state = normalizeState(parsed);
            draft = state.documents.length ? clone(state.documents[0]) : createEmptyDraft('INVOICE');
            saveState();
            refreshAllViews();
            const fb = getFb();
            if (fb && fb.getCurrentUser()) await pushToCloud(false);
            showToast('Data backup berjaya diimport & diselaraskan!');
          } catch {
            showToast('Fail backup JSON tidak sah.', 'warn');
          }
          importIn.value = '';
        };
        reader.readAsText(f);
      });
    }

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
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
      const newPass = document.getElementById('st-admin-pass').value.trim();
      const fb = getFb();
      if (newMail && !(fb && fb.getCurrentUser())) {
        state.adminEmail = newMail;
        const cur = getAdminSession();
        if (localStorage.getItem(SESSION_KEY)) {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ ...(cur || {}), email: newMail }));
        } else {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...(cur || {}), email: newMail }));
        }
        document.getElementById('sidebar-admin-email').textContent = newMail;
      }
      if (newPass) {
        if (fb && fb.getCurrentUser()) {
          try {
            await fb.changePassword(newPass);
            state.adminPassword = newPass;
            document.getElementById('st-admin-pass').value = '';
          } catch (pwErr) {
            const msg = pwErr && pwErr.code === 'auth/requires-recent-login'
              ? 'Sila log keluar & log masuk semula sebelum tukar password.'
              : 'Password Firebase minimum 6 aksara.';
            showToast(msg, 'warn');
          }
        } else {
          state.adminPassword = newPass;
          document.getElementById('st-admin-pass').value = '';
        }
      }
      const pref = getRememberPref();
      if (pref.remember) {
        localStorage.setItem(REMEMBER_KEY, JSON.stringify({
          remember: true,
          email: state.adminEmail,
          pass: encodeCred(state.adminPassword)
        }));
      }

      draft.signature_text = b.signatureText;
      draft.manager_name = b.managerName;
      draft.bank_account_name = b.companyName;

      saveState();
      if (fb) fbSafe(fb.saveBusiness(b), 'business');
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
      refreshAllViews();
      const fb = getFb();
      if (fb && fb.getCurrentUser()) fbSafe(fb.saveBusiness(state.business), 'business');
      showToast('Tetapan dikembalikan ke asal.');
    });

    // Galeri Kerja Kami (BM Upload + Edit + Live Preview)
    document.getElementById('work-file-in').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      document.getElementById('work-file-lbl').textContent = f ? `Dipilih: ${f.name}` : (editWorkId ? 'Tukar Gambar (Pilihan)' : 'Pilih Gambar dari Peranti');
      if (f) {
        try {
          const preview = await compressUploadedImage(f, 800, false);
          showWorkPreview(preview, `Gambar Baharu: ${f.name}`, 'Gambar ini akan disimpan apabila anda klik simpan.');
        } catch {
          showToast('Format gambar tidak sah.', 'warn');
        }
      }
    });
    document.getElementById('work-url-in').addEventListener('input', (e) => {
      const url = e.target.value.trim();
      if (url && !document.getElementById('work-file-in').files.length) {
        showWorkPreview(url, 'Pratinjau URL Gambar', 'Pastikan pautan gambar boleh diakses secara awam.');
      }
    });

    function resetWorkForm() {
      editWorkId = null;
      document.getElementById('work-form').reset();
      document.getElementById('work-file-in').value = '';
      document.getElementById('work-file-lbl').textContent = 'Pilih Gambar dari Peranti';
      document.getElementById('work-form-title').textContent = 'Tambah Foto Galeri Kerja Kami';
      document.getElementById('work-submit-btn').innerHTML = '<svg class="ico-btn" aria-hidden="true"><use href="#i-plus"/></svg><span>Tambah Foto</span>';
      document.getElementById('work-cancel-btn').style.display = 'none';
      showWorkPreview('');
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
        try { uploaded = await compressUploadedImage(fileInput.files[0], 800, false); }
        catch { showToast('Gagal memproses gambar.', 'warn'); return; }
      }

      const fb = getFb();
      if (editWorkId) {
        const idx = state.portfolio.findIndex((x) => x.id === editWorkId);
        const w = idx >= 0 ? state.portfolio[idx] : null;
        if (w) {
          w.title = title;
          w.category = category;
          w.caption = caption;
          if (uploaded) w.image = uploaded;
          else if (urlInput) w.image = urlInput;
          if (fb) fbSafe(fb.upsertPortfolio(w, idx), 'portfolio');
        }
        saveState();
        renderPortfolio();
        renderAdminWorkList();
        resetWorkForm();
        showToast('Foto galeri dikemas kini.');
      } else {
        const created = {
          id: `proj-${Date.now()}`,
          title,
          category,
          month: currentMonthKey(),
          caption,
          image: uploaded || urlInput || 'images/kerja-db-board.jpg',
          order: 0
        };
        state.portfolio.unshift(created);
        saveState();
        if (fb) fbSafe(fb.upsertPortfolio(created, 0), 'portfolio');
        syncMonthSelectors();
        renderPortfolio();
        renderAdminWorkList();
        resetWorkForm();
        showToast('Foto kerja baharu ditambah.');
      }
    });

    // Ulasan Google (Edit + Add + Sync Rating Stats)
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
      const fb = getFb();

      if (editRevId) {
        const idx = state.reviews.findIndex((x) => x.id === editRevId);
        const r = idx >= 0 ? state.reviews[idx] : null;
        if (r) {
          r.author = author;
          r.location = location;
          r.text = text;
          if (fb) fbSafe(fb.upsertReview(r, idx), 'review');
        }
        saveState();
        renderReviews();
        renderStats();
        renderAdminReviewList();
        resetRevForm();
        showToast('Ulasan pelanggan dikemas kini.');
      } else {
        const created = { id: `rev-${Date.now()}`, author, location, month: currentMonthKey(), rating: 5, text, order: 0 };
        state.reviews.unshift(created);
        saveState();
        if (fb) fbSafe(fb.upsertReview(created, 0), 'review');
        syncMonthSelectors();
        renderReviews();
        renderStats();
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

    // Instant Cross-Tab Sync on Same Device
    window.addEventListener('storage', (ev) => {
      if (ev.key === STORAGE_KEY && ev.newValue) {
        try {
          state = normalizeState(JSON.parse(ev.newValue));
          refreshAllViews();
        } catch { /* ignore */ }
      }
    });

    window.addEventListener('ss-firebase-ready', () => {
      initFirebaseBridge();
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
    purgeExpiredBinItems(true);
    renderAll();
    bindEvents();
    initReveal();
    recordPageView();
    updateBinBadges();
    initFirebaseBridge();
    if (window.location.hash === '#admin') openAdminView();
  });
})();
