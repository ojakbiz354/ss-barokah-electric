import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  updatePassword
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

const cfg = window.SS_BAROKAH_CONFIG && window.SS_BAROKAH_CONFIG.firebase;

const PUBLIC_BUSINESS_KEYS = [
  'brandTop', 'brandSub', 'companyName', 'contactName',
  'phoneDisplay', 'phoneHref', 'whatsappNumber', 'email',
  'ratingText', 'areaHeadline', 'areaSummary', 'heroSubtitle',
  'hoursLabel', 'hoursDetail', 'defaultWaMessage', 'ssmNo',
  'managerRole', 'signatureText', 'managerName', 'address',
  'logoIcon', 'logoCustom'
];

function sanitizePublicBusiness(b) {
  const out = {};
  PUBLIC_BUSINESS_KEYS.forEach((k) => {
    out[k] = typeof b[k] === 'string' ? b[k] : String(b[k] ?? '');
  });
  out.updatedAt = Date.now();
  return out;
}

function sanitizeBilling(b) {
  return {
    bankName: String(b.bankName ?? ''),
    bankAccountName: String(b.bankAccountName ?? ''),
    bankAccountNo: String(b.bankAccountNo ?? ''),
    updatedAt: Date.now()
  };
}

function sanitizePortfolioItem(item, order = 0) {
  return {
    id: String(item.id || `proj-${Date.now()}`),
    title: String(item.title || '').slice(0, 160),
    category: String(item.category || 'Electrical Works').slice(0, 80),
    month: String(item.month || new Date().toISOString().slice(0, 7)).slice(0, 7),
    image: String(item.image || ''),
    caption: String(item.caption || '').slice(0, 400),
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : order,
    updatedAt: Date.now()
  };
}

function sanitizeReviewItem(item, order = 0) {
  const rating = Math.max(1, Math.min(5, Math.round(Number(item.rating) || 5)));
  return {
    id: String(item.id || `rev-${Date.now()}`),
    author: String(item.author || '').slice(0, 120),
    location: String(item.location || '').slice(0, 120),
    month: String(item.month || new Date().toISOString().slice(0, 7)).slice(0, 7),
    rating,
    text: String(item.text || '').slice(0, 1200),
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : order,
    updatedAt: Date.now()
  };
}

function sanitizeDocumentItem(d) {
  const items = Array.isArray(d.items)
    ? d.items.slice(0, 100).map((it) => ({
      desc: String(it && it.desc ? it.desc : '').slice(0, 300),
      price: Number(it && it.price ? it.price : 0) || 0,
      qty: Number(it && it.qty ? it.qty : 1) || 1
    }))
    : [];
  return {
    id: String(d.id || `doc-${Date.now()}`),
    doc_type: d.doc_type === 'QUOTATION' ? 'QUOTATION' : 'INVOICE',
    doc_no: String(d.doc_no || '').slice(0, 60),
    doc_date: String(d.doc_date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    client_name: String(d.client_name || '').slice(0, 160),
    client_phone: String(d.client_phone || '').slice(0, 60),
    client_address: String(d.client_address || '').slice(0, 500),
    site_title: String(d.site_title || '').slice(0, 160),
    site_phone: String(d.site_phone || '').slice(0, 60),
    site_address: String(d.site_address || '').slice(0, 500),
    items,
    tax_pct: Number(d.tax_pct) || 0,
    discount_rm: Number(d.discount_rm) || 0,
    deposit_rm: Number(d.deposit_rm) || 0,
    bank_name: String(d.bank_name || '').slice(0, 120),
    bank_account_no: String(d.bank_account_no || '').slice(0, 80),
    bank_account_name: String(d.bank_account_name || '').slice(0, 160),
    terms: String(d.terms || '').slice(0, 2000),
    signature_text: String(d.signature_text || '').slice(0, 120),
    manager_name: String(d.manager_name || '').slice(0, 120),
    updatedAt: Date.now()
  };
}

function sanitizeBinEntry(entry) {
  const allowedKinds = ['INVOICE', 'QUOTATION', 'WORK', 'REVIEW'];
  const kind = allowedKinds.includes(entry.kind) ? entry.kind : 'INVOICE';
  return {
    binId: String(entry.binId || `bin-${Date.now()}`),
    kind,
    deletedAt: String(entry.deletedAt || new Date().toISOString()),
    month: String(entry.month || new Date().toISOString().slice(0, 7)).slice(0, 7),
    title: String(entry.title || '').slice(0, 200),
    subtitle: String(entry.subtitle || '').slice(0, 260),
    thumb: String(entry.thumb || ''),
    payload: entry.payload && typeof entry.payload === 'object' ? entry.payload : {},
    updatedAt: Date.now()
  };
}

let app = null;
let auth = null;
let db = null;
let publicUnsubs = [];
let adminUnsubs = [];

if (cfg && cfg.apiKey && cfg.projectId) {
  app = initializeApp(cfg);
  auth = getAuth(app);
  db = getFirestore(app);
}

function clearUnsubs(list) {
  list.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  list.length = 0;
}

const api = {
  isEnabled: () => Boolean(app && auth && db),
  getProjectId: () => (cfg && cfg.projectId) || '',
  getCurrentUser: () => (auth ? auth.currentUser : null),

  onAuth(callback) {
    if (!auth) return () => {};
    return onAuthStateChanged(auth, callback);
  },

  async signIn(email, password, remember = true) {
    if (!auth) throw new Error('Firebase Auth tidak aktif.');
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  },

  async signOut() {
    clearUnsubs(adminUnsubs);
    if (!auth) return;
    await fbSignOut(auth);
  },

  async changePassword(newPassword) {
    if (!auth || !auth.currentUser) throw new Error('Tiada sesi Firebase aktif.');
    await updatePassword(auth.currentUser, newPassword);
  },

  subscribePublic({ onConfig, onPortfolio, onReviews, onError }) {
    clearUnsubs(publicUnsubs);
    if (!db) return;

    publicUnsubs.push(
      onSnapshot(
        doc(db, 'site_public', 'config'),
        (snap) => {
          if (snap.exists() && onConfig) onConfig(snap.data());
        },
        (err) => { if (onError) onError('public_config', err); }
      )
    );

    publicUnsubs.push(
      onSnapshot(
        collection(db, 'portfolio'),
        (snap) => {
          if (!onPortfolio) return;
          if (snap.empty) { onPortfolio([], true); return; }
          const rows = snap.docs
            .map((d) => ({ ...d.data(), id: d.id }))
            .sort((a, b) => (Number(a.order ?? 9999) - Number(b.order ?? 9999)) || (Number(b.updatedAt || 0) - Number(a.updatedAt || 0)));
          onPortfolio(rows, false);
        },
        (err) => { if (onError) onError('portfolio', err); }
      )
    );

    publicUnsubs.push(
      onSnapshot(
        collection(db, 'reviews'),
        (snap) => {
          if (!onReviews) return;
          if (snap.empty) { onReviews([], true); return; }
          const rows = snap.docs
            .map((d) => ({ ...d.data(), id: d.id }))
            .sort((a, b) => (Number(a.order ?? 9999) - Number(b.order ?? 9999)) || (Number(b.updatedAt || 0) - Number(a.updatedAt || 0)));
          onReviews(rows, false);
        },
        (err) => { if (onError) onError('reviews', err); }
      )
    );
  },

  subscribeAdmin({ onBilling, onDocuments, onBin, onAnalytics, onError }) {
    clearUnsubs(adminUnsubs);
    if (!db || !auth || !auth.currentUser) return;

    adminUnsubs.push(
      onSnapshot(
        doc(db, 'site_private', 'billing'),
        (snap) => {
          if (snap.exists() && onBilling) onBilling(snap.data());
        },
        (err) => { if (onError) onError('billing', err); }
      )
    );

    adminUnsubs.push(
      onSnapshot(
        collection(db, 'documents'),
        (snap) => {
          if (!onDocuments) return;
          const rows = snap.docs
            .map((d) => ({ ...d.data(), id: d.id }))
            .sort((a, b) => (Number(b.updatedAt || 0) - Number(a.updatedAt || 0)));
          onDocuments(rows, snap.empty);
        },
        (err) => { if (onError) onError('documents', err); }
      )
    );

    adminUnsubs.push(
      onSnapshot(
        collection(db, 'bin'),
        (snap) => {
          if (!onBin) return;
          const rows = snap.docs
            .map((d) => ({ ...d.data(), binId: d.id }))
            .sort((a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime());
          onBin(rows);
        },
        (err) => { if (onError) onError('bin', err); }
      )
    );

    adminUnsubs.push(
      onSnapshot(
        collection(db, 'analytics_events'),
        (snap) => {
          if (!onAnalytics) return;
          const views = [];
          const reaches = [];
          snap.docs.forEach((d) => {
            const ev = d.data();
            if (!ev || !ev.month) return;
            if (ev.type === 'view') {
              views.push({ month: ev.month, ts: Number(ev.ts) || Date.now() });
            } else if (ev.type === 'reach') {
              reaches.push({
                month: ev.month,
                ts: Number(ev.ts) || Date.now(),
                channel: ev.channel || 'whatsapp',
                source: ev.source || 'Landing Page'
              });
            }
          });
          onAnalytics({ views, reaches });
        },
        (err) => { if (onError) onError('analytics', err); }
      )
    );
  },

  unsubscribeAdmin() {
    clearUnsubs(adminUnsubs);
  },

  async saveBusiness(businessObj) {
    if (!db || !auth?.currentUser) return false;
    const batch = writeBatch(db);
    batch.set(doc(db, 'site_public', 'config'), sanitizePublicBusiness(businessObj));
    batch.set(doc(db, 'site_private', 'billing'), sanitizeBilling(businessObj));
    await batch.commit();
    return true;
  },

  async upsertPortfolio(item, order = 0) {
    if (!db || !auth?.currentUser) return false;
    const clean = sanitizePortfolioItem(item, order);
    await setDoc(doc(db, 'portfolio', clean.id), clean);
    return true;
  },

  async deletePortfolio(id) {
    if (!db || !auth?.currentUser || !id) return false;
    await deleteDoc(doc(db, 'portfolio', String(id)));
    return true;
  },

  async upsertReview(item, order = 0) {
    if (!db || !auth?.currentUser) return false;
    const clean = sanitizeReviewItem(item, order);
    await setDoc(doc(db, 'reviews', clean.id), clean);
    return true;
  },

  async deleteReview(id) {
    if (!db || !auth?.currentUser || !id) return false;
    await deleteDoc(doc(db, 'reviews', String(id)));
    return true;
  },

  async upsertDocument(docObj) {
    if (!db || !auth?.currentUser) return false;
    const clean = sanitizeDocumentItem(docObj);
    await setDoc(doc(db, 'documents', clean.id), clean);
    return true;
  },

  async deleteDocument(id) {
    if (!db || !auth?.currentUser || !id) return false;
    await deleteDoc(doc(db, 'documents', String(id)));
    return true;
  },

  async upsertBinItem(entry) {
    if (!db || !auth?.currentUser) return false;
    const clean = sanitizeBinEntry(entry);
    await setDoc(doc(db, 'bin', clean.binId), clean);
    return true;
  },

  async deleteBinItem(binId) {
    if (!db || !auth?.currentUser || !binId) return false;
    await deleteDoc(doc(db, 'bin', String(binId)));
    return true;
  },

  async emptyBinItems(binIds) {
    if (!db || !auth?.currentUser || !Array.isArray(binIds) || !binIds.length) return false;
    const batch = writeBatch(db);
    binIds.forEach((id) => batch.delete(doc(db, 'bin', String(id))));
    await batch.commit();
    return true;
  },

  async logAnalyticsEvent({ type, month, ts, channel, source }) {
    if (!db) return false;
    try {
      await addDoc(collection(db, 'analytics_events'), {
        type: type === 'reach' ? 'reach' : 'view',
        month: String(month || new Date().toISOString().slice(0, 7)).slice(0, 7),
        ts: Math.round(Number(ts) || Date.now()),
        channel: ['web', 'whatsapp', 'call'].includes(channel) ? channel : 'web',
        source: String(source || 'Landing Page').slice(0, 80)
      });
      return true;
    } catch {
      return false;
    }
  },

  async seedIfEmpty(localState) {
    if (!db || !auth?.currentUser) return false;
    const cfgSnap = await getDoc(doc(db, 'site_public', 'config'));
    if (cfgSnap.exists()) return false;
    await api.pushFullState(localState);
    return true;
  },

  async pushFullState(localState) {
    if (!db || !auth?.currentUser) throw new Error('Sila log masuk sebagai Admin Firebase dahulu.');
    const batch = writeBatch(db);
    batch.set(doc(db, 'site_public', 'config'), sanitizePublicBusiness(localState.business || {}));
    batch.set(doc(db, 'site_private', 'billing'), sanitizeBilling(localState.business || {}));
    (localState.portfolio || []).forEach((item, idx) => {
      const clean = sanitizePortfolioItem(item, idx);
      batch.set(doc(db, 'portfolio', clean.id), clean);
    });
    (localState.reviews || []).forEach((item, idx) => {
      const clean = sanitizeReviewItem(item, idx);
      batch.set(doc(db, 'reviews', clean.id), clean);
    });
    (localState.documents || []).forEach((d) => {
      const clean = sanitizeDocumentItem(d);
      batch.set(doc(db, 'documents', clean.id), clean);
    });
    (localState.bin || []).forEach((b) => {
      const clean = sanitizeBinEntry(b);
      batch.set(doc(db, 'bin', clean.binId), clean);
    });
    await batch.commit();
    return true;
  },

  async pullFullState() {
    if (!db) throw new Error('Firebase tidak aktif.');
    const result = {};
    const pubSnap = await getDoc(doc(db, 'site_public', 'config'));
    if (pubSnap.exists()) result.publicBusiness = pubSnap.data();

    const portSnap = await getDocs(collection(db, 'portfolio'));
    if (!portSnap.empty) {
      result.portfolio = portSnap.docs
        .map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) => (Number(a.order ?? 9999) - Number(b.order ?? 9999)));
    }

    const revSnap = await getDocs(collection(db, 'reviews'));
    if (!revSnap.empty) {
      result.reviews = revSnap.docs
        .map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) => (Number(a.order ?? 9999) - Number(b.order ?? 9999)));
    }

    if (auth && auth.currentUser) {
      const billSnap = await getDoc(doc(db, 'site_private', 'billing'));
      if (billSnap.exists()) result.billing = billSnap.data();

      const docsSnap = await getDocs(collection(db, 'documents'));
      result.documents = docsSnap.docs
        .map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));

      const binSnap = await getDocs(collection(db, 'bin'));
      result.bin = binSnap.docs
        .map((d) => ({ ...d.data(), binId: d.id }))
        .sort((a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime());
    }
    return result;
  }
};

window.SS_FIREBASE = api;
window.dispatchEvent(new CustomEvent('ss-firebase-ready', { detail: api }));
