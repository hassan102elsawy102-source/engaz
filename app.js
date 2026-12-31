/* ==========================================================================
   إنجاز — Engaz
   app.js (1/6) — constants, helpers, storage layer, ledger engine
   Plain JavaScript. No framework, no build step.
   ========================================================================== */

'use strict';

/* ------------------------------- constants ------------------------------- */

const APP = {
  name: 'إنجاز',
  nameEn: 'Engaz',
  version: '1.21.1',
  currency: 'ج.م',
  dbName: 'engaz-db',
  dbStore: 'kv',
  dbKey: 'state',
  schema: 1
};

/* رسالة الافتتاح: نصّها بيتحفظ في الإعدادات (فبيتنقل مع النسخة الاحتياطية)،
   وبيتعدّل من أيقونة «المشرف» بكلمة سر. البصمة تحت هي SHA-256 لكلمة السر
   بعد trim وتصغير الحروف — الكلمة نفسها مش مكتوبة في الكود ولا بتتعرض في الواجهة. */
const DEFAULT_NOTICE = 'أهلاً بيك يا صاحبي.\nخلّص مهمة واحدة النهاردة، والباقي هييجي لوحده.';
const SUPERVISOR_HASH = 'bf3533061a190fca9652e19fc0ebbbf35585c6b6fbbaa8a1c44e23044a926b14';

/* النص نفسه بقى محفوظ على السيرفر (جدول notice)، والجهاز بيحتفظ بآخر نسخة
   وصلته تحت المفتاح ده عشان الكارت يظهر حتى لو الشبكة وقعت. */
const NOTICE_CACHE_KEY = 'engaz-notice';
const NOTICE_TIMEOUT_MS = 6000;

/* إشعارات الويب: المفتاح العام بس هو اللي في الكود، والخاص محفوظ على السيرفر. */
const VAPID_PUBLIC_KEY = 'BLFRJtXiC4MAj8-5ewF1DMWBaHGnl3sGolYAQKe1kNTe6Za-LbIxV5KuhfE_l9R0RjaxxGae3MqaHZJLO3iLT4c';
const PUSH_LOCAL_KEY = 'engaz-push';
const PUSH_ICON = './icons/icon-192-v3.png';
const NOTICE_INTERVALS = [
  { v: 30, name: 'كل نص ساعة' },
  { v: 60, name: 'كل ساعة' },
  { v: 120, name: 'كل ساعتين' },
  { v: 180, name: 'كل ٣ ساعات' },
  { v: 360, name: 'كل ٦ ساعات' },
  { v: 720, name: 'كل ١٢ ساعة' },
  { v: 1440, name: 'مرة في اليوم' },
  { v: 0, name: 'مقفول' }
];

/* الفيدباك بيروح على الإيميل ده من تطبيق الإيميل اللي على جهاز المستخدم —
   مفيش سيرفر بيستقبل حاجة، ومفيش بيانات بتطلع من الجهاز غير لما هو يبعت. */
const FEEDBACK_EMAIL = 'hassan102elsawy@gmail.com';

const CATEGORIES = [
  { id: 'study',  name: 'دراسة',       emoji: '📚', tone: 'blue'   },
  { id: 'work',   name: 'شغل',          emoji: '💼', tone: 'violet' },
  { id: 'health', name: 'صحة ورياضة',  emoji: '🏃', tone: 'green'  },
  { id: 'home',   name: 'بيت',          emoji: '🏠', tone: 'amber'  },
  { id: 'skill',  name: 'تعلّم مهارة',  emoji: '🧠', tone: 'red'    },
  { id: 'other',  name: 'أخرى',         emoji: '✨', tone: 'blue'   }
];

const PRIORITIES = [
  { id: 'low',    name: 'منخفضة', color: '#3f6589', weight: 1 },
  { id: 'medium', name: 'متوسطة', color: '#a97516', weight: 2 },
  { id: 'high',   name: 'عالية',  color: '#b0452f', weight: 3 }
];

const PRODUCT_CATEGORIES = [
  { id: 'fun',     name: 'ترفيه',     emoji: '🎬' },
  { id: 'food',    name: 'أكل',        emoji: '🍔' },
  { id: 'games',   name: 'ألعاب',     emoji: '🎮' },
  { id: 'outing',  name: 'خروج',      emoji: '🌳' },
  { id: 'shopping',name: 'شراء',      emoji: '🛍️' },
  { id: 'personal',name: 'شخصي',      emoji: '🎁' }
];

const TASK_STATUS = {
  active:   { id: 'active',   name: 'قيد التنفيذ',        tone: 'blue'  },
  pending:  { id: 'pending',  name: 'بانتظار الاعتماد',   tone: 'amber' },
  approved: { id: 'approved', name: 'معتمدة',             tone: 'green' },
  overdue:  { id: 'overdue',  name: 'متأخرة',             tone: 'red'   }
};

const LEVEL_TITLES = ['مبتدئ', 'مثابر', 'منظّم', 'محترف', 'قائد', 'أسطورة'];

const LEDGER_TYPES = {
  task_reward:      { name: 'مكافأة مهمة',        dir: 'in',  icon: 'i-check'  },
  pomo_reward:      { name: 'مكافأة بومودورو',    dir: 'in',  icon: 'i-clock'  },
  purchase:         { name: 'شراء مكافأة',        dir: 'out', icon: 'i-store'  },
  savings_allocate: { name: 'تخصيص للادخار',      dir: 'out', icon: 'i-target' },
  savings_release:  { name: 'استرجاع من الادخار', dir: 'in',  icon: 'i-wallet' },
  transfer_in:      { name: 'فلوس وصلت',          dir: 'in',  icon: 'i-send'   },
  transfer_out:     { name: 'تحويل فلوس',          dir: 'out', icon: 'i-send'   },
  reversal:         { name: 'قيد عكسي',           dir: 'neutral', icon: 'i-back' },
  adjustment:       { name: 'تسوية',              dir: 'neutral', icon: 'i-cog' }
};

/* ------------------------- أذكار / dhikr (verified) ---------------------
   Every string below was copied from a source that was actually fetched on
   2026-12-25 — none of it is written from memory:
     - Qur'an: the Uthmani edition served by api.alquran.cloud (ayah endpoints).
     - adhkar: hisnmuslim.com (حصن المسلم) and the Arabic matn on sunnah.com,
       with the hadith each one comes from named in `src`.
   Each item is shown in full, with its citation, and never shortened.
   Do not reword, re-vocalise or edit these strings without re-fetching. */

const DHIKR = [
  { kind: "quran", text: "وَأَن لَّيْسَ لِلْإِنسَٰنِ إِلَّا مَا سَعَىٰ", src: "سورة النجم · الآية ٣٩" },
  { kind: "quran", text: "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا", src: "سورة الشرح · الآية ٦" },
  { kind: "quran", text: "فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ", src: "سورة البقرة · الآية ١٥٢" },
  { kind: "dhikr", text: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ، وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ", src: "الصلاة الإبراهيمية · صحيح البخاري ٣٣٧٠" },
  { kind: "dhikr", text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ", src: "صحيح مسلم ٢٧٢٦" },
  { kind: "dhikr", text: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ", src: "صحيح البخاري ٦٣٠٧" },
  { kind: "dhikr", text: "بِسْمِ اللَّهِ الَّذِي لاَ يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلاَ فِي السّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ", src: "حصن المسلم · أذكار الصباح والمساء" },
  { kind: "dhikr", text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً", src: "حصن المسلم · أذكار الصباح والمساء" },
];

/* --------------------------------- utils --------------------------------- */

const $  = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function newId(prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function pad2(n) { return String(n).padStart(2, '0'); }

/** local date key: YYYY-MM-DD */
function dayKey(d) {
  const dt = d ? new Date(d) : new Date();
  return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
}

function startOfDay(d) {
  const dt = d ? new Date(d) : new Date();
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function addDays(d, n) {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt;
}

/** Monday-based start of week */
function startOfWeek(d) {
  const dt = startOfDay(d);
  const dow = (dt.getDay() + 6) % 7;
  return addDays(dt, -dow);
}

const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_DAYS   = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const AR_DAYS_SHORT = ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];

function fmtDate(iso, withTime) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  let out = d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
  if (withTime) out += ' · ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  return out;
}

function fmtRelative(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'الآن';
  if (min < 60) return 'من ' + min + ' دقيقة';
  const hr = Math.floor(min / 60);
  if (hr < 24) return 'من ' + hr + ' ساعة';
  const day = Math.floor(hr / 24);
  if (day === 1) return 'امبارح';
  if (day < 30) return 'من ' + day + ' يوم';
  return fmtDate(iso);
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = startOfDay(dateStr).getTime();
  const today = startOfDay().getTime();
  return Math.round((target - today) / 86400000);
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

function uidNum() { return Math.floor(Math.random() * 1e9); }

/* --------------------------------- money --------------------------------- */
/* All money is stored as integer piasters (1 ج.م = 100 قرش) to avoid float drift. */

const CENTS = 100;

/* -------------------------------- pomodoro ------------------------------
   He picks the session length himself, from 5 to 120 minutes. The pay is the
   hour rate of 20 ج.م spread over that length, kept in piasters like every
   other amount in the app: 25 min = 8.33, 60 min = 20, 120 min = 40. */

/* kept outside blankState so migrate() can always restore the default list,
   even after Object.assign(base, saved) has replaced the nested settings object */
const DEFAULT_WIDGETS = ['pomo', 'tasks', 'balance', 'streak'];

const POMO = {
  minMinutes: 5,
  maxMinutes: 120,
  stepMinutes: 5,
  defaultMinutes: 25,
  ratePerHour: 20 * CENTS,
  xp: 8,               /* xp for a 25-minute session; longer ones scale */
  presets: [5, 15, 25, 45, 60, 120]
};

/* ------------------------------ end-of-session voice ---------------------
   No voice ships inside the app. The only thing that plays when a Pomo session
   runs out is a file he picked from his own device: a voice note or a track,
   read once into IndexedDB (EngazStorage.setBlob), kept on this device only and
   never uploaded. With no file saved, the end of a session stays silent. */

const VOICE = {
  storeKey: 'voice-file',              /* the chosen device file, in IndexedDB */
  maxBytes: 25 * 1024 * 1024
};

/** 1.2 م.ب — a size he can read at a glance */
function fmtFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return n + ' بايت';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' ك.ب';
  return (n / (1024 * 1024)).toFixed(1) + ' م.ب';
}

/** what one session of this length pays, in piasters (20 ج.م per hour) */
function pomoPayFor(minutes) {
  const m = clamp(Math.round(Number(minutes) || 0), 0, POMO.maxMinutes);
  return Math.round((m * POMO.ratePerHour) / 60);
}

function toCents(value) {
  const n = Number(String(value).replace(/[^\d.\-]/g, ''));
  if (!isFinite(n)) return NaN;
  return Math.round(n * CENTS);
}

function fromCents(c) { return (c || 0) / CENTS; }

function fmtMoney(cents, opts) {
  const o = opts || {};
  const v = fromCents(cents);
  const neg = v < 0;
  const abs = Math.abs(v);
  let s = abs.toLocaleString('en-US', { minimumFractionDigits: abs % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  if (o.sign) s = (neg ? '−' : '+') + s;
  if (o.currency === false) return s;
  return s + ' ' + APP.currency;
}

function moneyHtml(cents, opts) {
  const cls = 'money' + (opts && opts.cls ? ' ' + opts.cls : '');
  return '<span class="' + cls + '">' + esc(fmtMoney(cents, { sign: opts && opts.sign })) + '</span>';
}

/* ------------------------------- storage -------------------------------- */
/*
   Everything he does lives on this device only, so losing it means losing all
   of it. That is why the state is written to two independent places every
   time, and why neither of them can ever be replaced by an empty or an older
   copy:

     · localStorage  — 'engaz-db:state'   written first, synchronously, so a
                                          swipe-close right after an action
                                          can never lose that action
     · IndexedDB     — engaz-db / kv / 'state'

   Each one also keeps a rotating backup slot ('engaz-db:state:backup' and
   'state-backup'), refreshed at most every ten minutes from the copy that was
   there before the current one.

   Every snapshot carries `rev` (one more on each save) and `savedAt`, so boot
   can pick the newest copy, heal whichever store is missing or broken, and
   say out loud when it recovered. Reading is tolerant: a raw state object, an
   { app, state } wrapper and a double-encoded JSON string all parse.

   A stored value that is not an Engaz state is ignored instead of being read
   as "no data", and a blank snapshot can never overwrite a real one unless the
   reset button asked for it.

   The adapter interface is kept so a sync layer can still be dropped in:
     const adapter = { load(), save(state), clear() }
     EngazStorage.setAdapter(myAdapter)
*/

const STORE = {
  idbPrimary: 'state',
  idbBackup: 'state-backup',
  /* a copy that is only ever written when a save would shrink the data, and
     never rotated away: it is the last line of defence against a bad build */
  idbSafety: 'state-safety',
  lsPrimary: APP.dbName + ':state',          /* the key every version has used */
  lsBackup: APP.dbName + ':state:backup',
  lsSafety: APP.dbName + ':state:safety',
  /* keys an older build may have left behind: read, then migrated forward */
  legacy: ['engaz-state', 'engaz_state', 'engaz:state', 'engazState', 'engaz-state-v1'],
  backupEveryMs: 10 * 60 * 1000,
  mirrorMaxBytes: 3.5 * 1024 * 1024
};

function lsGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function lsSet(key, text) {
  try { localStorage.setItem(key, text); return true; }
  catch (err) { console.warn('[Engaz] localStorage write failed', err); return false; }
}
function lsDel(key) {
  try { localStorage.removeItem(key); } catch (e) {}
}

function looksLikeState(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v) &&
    Array.isArray(v.tasks) && Array.isArray(v.ledger) &&
    !!v.wallet && typeof v.wallet === 'object';
}

/** does this snapshot hold anything worth protecting? */
/* how much of his own work a snapshot holds. The six store items that every
   fresh install seeds are NOT his work, so they must not count as content -
   otherwise a blank state looks "full" and the overwrite guard lets it through. */
function contentScore(v) {
  if (!looksLikeState(v)) return 0;
  const own = (Array.isArray(v.products) ? v.products : []).filter(function (p) { return p && !p.seeded; });
  const ownPurchases = (Array.isArray(v.purchases) ? v.purchases : []).filter(function (p) { return p && !p.seeded; });
  return (v.tasks.length * 10) + (v.ledger.length * 5) +
    (own.length * 3) + ownPurchases.length +
    ((Array.isArray(v.goals) ? v.goals : []).length) +
    (Number(v.wallet.balance) ? 5 : 0) +
    (Number((v.stats || {}).xp) ? 3 : 0) +
    (((v.profile || {}).name) ? 2 : 0);
}

function stateHasContent(v) {
  return contentScore(v) > 0;
}

/** a stored value in any shape we have ever written -> a state object or null */
function parseStored(raw) {
  let v = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch (e) { return null; }
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return null; } }
  }
  if (!v || typeof v !== 'object') return null;
  if (!Array.isArray(v.tasks) && v.state && typeof v.state === 'object') v = v.state;
  return looksLikeState(v) ? v : null;
}

function snapshotRev(v) { return (v && Number(v.rev)) || 0; }
function snapshotTime(v) {
  const t = v && v.savedAt ? Date.parse(v.savedAt) : 0;
  return isFinite(t) ? t : 0;
}

const EngazStorage = (function () {
  let adapter = null;
  let idbBroken = false;      /* after one real IndexedDB failure, lean on localStorage */
  let lastBackupAt = 0;

  const idb = {
    open() {
      return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) return reject(new Error('no-indexeddb'));
        const req = indexedDB.open(APP.dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(APP.dbStore)) db.createObjectStore(APP.dbStore);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('idb-open-failed'));
      });
    },
    async get(key) {
      const db = await idb.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(APP.dbStore, 'readonly');
        const req = tx.objectStore(APP.dbStore).get(key);
        req.onsuccess = () => resolve(req.result == null ? null : req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async set(key, value) {
      const db = await idb.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(APP.dbStore, 'readwrite');
        tx.objectStore(APP.dbStore).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    },
    async del(key) {
      const db = await idb.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(APP.dbStore, 'readwrite');
        tx.objectStore(APP.dbStore).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }
  };

  const defaultAdapter = {
    kind: 'idb+ls',

    /** every copy on the device, newest first; null when there is none at all */
    async load() {
      const copies = [];
      if (!idbBroken) {
        const keys = [STORE.idbPrimary, STORE.idbBackup, STORE.idbSafety];
        for (let i = 0; i < keys.length; i++) {
          try {
            const v = parseStored(await idb.get(keys[i]));
            if (v) copies.push({ where: 'idb', key: keys[i], value: v });
          } catch (err) {
            console.warn('[Engaz] IndexedDB read failed (' + keys[i] + '), using the localStorage copy', err);
            idbBroken = true;
            break;
          }
        }
      }
      [STORE.lsPrimary, STORE.lsBackup, STORE.lsSafety].concat(STORE.legacy).forEach(function (key) {
        const v = parseStored(lsGet(key));
        if (v) copies.push({ where: 'ls', key: key, value: v });
      });

      if (!copies.length) return { state: null, recovered: false, source: null, copies: 0 };

      copies.sort(function (a, b) {
        return (snapshotRev(b.value) - snapshotRev(a.value)) || (snapshotTime(b.value) - snapshotTime(a.value));
      });
      const best = copies[0];
      const fromPrimary = best.key === STORE.idbPrimary || best.key === STORE.lsPrimary;
      if (copies.length > 1) lastBackupAt = snapshotTime(copies[1].value) || lastBackupAt;
      return {
        state: best.value,
        source: best.where + ':' + best.key,
        recovered: !fromPrimary,
        copies: copies.length
      };
    },

    /** the synchronous half: the snapshot is on disk before this returns */
    mirror(snapshot, opts) {
      opts = opts || {};
      const text = JSON.stringify(snapshot);
      if (text.length > STORE.mirrorMaxBytes) {
        console.warn('[Engaz] state is too big for the localStorage mirror; IndexedDB only');
        return false;
      }
      const previous = parseStored(lsGet(STORE.lsPrimary));
      if (!opts.force && stateHasContent(previous) && !stateHasContent(snapshot)) {
        console.warn('[Engaz] refused: an empty state cannot replace saved data');
        return false;
      }
      defaultAdapter.maybeBackup(previous);
      return lsSet(STORE.lsPrimary, text);
    },

    /** keep yesterday's copy around: refreshed at most every ten minutes */
    maybeBackup(previous) {
      if (!previous || !stateHasContent(previous)) return;
      const now = Date.now();
      if (now - lastBackupAt < STORE.backupEveryMs) return;
      lastBackupAt = now;
      const text = JSON.stringify(previous);
      if (text.length <= STORE.mirrorMaxBytes) lsSet(STORE.lsBackup, text);
      if (!idbBroken) idb.set(STORE.idbBackup, previous).catch(function () {});
    },

    /* keep the richest copy we have ever seen, before it can be replaced */
    keepSafety(previous) {
      try {
        const existing = parseStored(lsGet(STORE.lsSafety));
        if (existing && contentScore(existing) >= contentScore(previous)) return;
        const text = JSON.stringify(previous);
        if (text.length <= STORE.mirrorMaxBytes) lsSet(STORE.lsSafety, text);
        if (!idbBroken) idb.set(STORE.idbSafety, previous).catch(function () {});
      } catch (e) {}
    },

    saveIdb(snapshot) {
      if (idbBroken) return Promise.resolve(false);
      return idb.set(STORE.idbPrimary, snapshot)
        .then(function () { return true; })
        .catch(function (err) {
          console.warn('[Engaz] IndexedDB write failed, the localStorage copy still has it', err);
          idbBroken = true;
          return false;
        });
    },

    async save(snapshot, opts) {
      opts = opts || {};
      const current = parseStored(lsGet(STORE.lsPrimary)) || parseStored(lsGet(STORE.lsBackup));
      if (!opts.force) {
        if (stateHasContent(current) && !stateHasContent(snapshot)) {
          console.warn('[Engaz] refused: an empty state cannot replace saved data');
          return false;
        }
      }
      /* anything that would leave him with less than he had gets a safety copy
         first, including a forced save (reset, import, restore) */
      if (current && contentScore(snapshot) < contentScore(current)) {
        defaultAdapter.keepSafety(current);
      }
      defaultAdapter.mirror(snapshot, opts);
      await defaultAdapter.saveIdb(snapshot);
      return true;
    },

    /* every copy still on the device, for the restore screen */
    async list() {
      const out = [];
      if (!idbBroken) {
        const keys = [STORE.idbPrimary, STORE.idbBackup, STORE.idbSafety];
        for (let i = 0; i < keys.length; i++) {
          try {
            const v = parseStored(await idb.get(keys[i]));
            if (v) out.push({ where: 'idb', key: keys[i], value: v });
          } catch (e) {}
        }
      }
      [STORE.lsPrimary, STORE.lsBackup, STORE.lsSafety].concat(STORE.legacy).forEach(function (key) {
        const v = parseStored(lsGet(key));
        if (v) out.push({ where: 'ls', key: key, value: v });
      });
      out.sort(function (a, b) {
        return (contentScore(b.value) - contentScore(a.value)) || (snapshotRev(b.value) - snapshotRev(a.value));
      });
      return out;
    },

    async clear() {
      try { await idb.del(STORE.idbPrimary); } catch (e) {}
      try { await idb.del(STORE.idbBackup); } catch (e) {}
      /* the safety copy is deliberately kept: an accidental «ابدأ من جديد»
         must stay recoverable from the settings screen */
      lsDel(STORE.lsPrimary);
      lsDel(STORE.lsBackup);
      STORE.legacy.forEach(lsDel);
      lastBackupAt = 0;
    }
  };

  adapter = defaultAdapter;

  return {
    get kind() { return adapter.kind || 'idb+ls'; },
    setAdapter(next) {
      if (!next || typeof next.load !== 'function' || typeof next.save !== 'function') {
        throw new Error('adapter must implement load() and save()');
      }
      adapter = next;
    },
    load() { return adapter.load(); },
    list() { return adapter.list ? adapter.list() : Promise.resolve([]); },
    keepSafety(state) { return adapter.keepSafety ? adapter.keepSafety(state) : false; },
    save(state, opts) { return adapter.save ? adapter.save(state, opts) : Promise.resolve(false); },
    mirror(state, opts) { return adapter.mirror ? adapter.mirror(state, opts) : false; },
    saveIdb(state) { return adapter.saveIdb ? adapter.saveIdb(state) : Promise.resolve(false); },
    clear() { return adapter.clear ? adapter.clear() : Promise.resolve(); },
    /* binary files (his own voice clip, his own photo) never go through the
       JSON snapshot: they sit under their own keys, so saving stays small */
    getBlob(key) { return idb.get(key); },
    setBlob(key, blob) { return idb.set(key, blob); },
    delBlob(key) { return idb.del(key); }
  };
})();

/* --------------------------------- theme -------------------------------- */

/* The choice lives in two places on purpose: the saved state (so it travels
   with a backup) and localStorage (so the inline script in index.html can paint
   the right one before the app has even loaded). */
const THEME_KEY = 'engaz-theme';

function themeNow() {
  return document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'light';
}

function applyTheme(theme, opts) {
  const night = theme === 'night';
  document.documentElement.setAttribute('data-theme', night ? 'night' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', night ? '#1a120d' : '#f7eee0');
  const btn = document.getElementById('btnTheme');
  if (btn) {
    btn.setAttribute('aria-pressed', night ? 'true' : 'false');
    btn.setAttribute('aria-label', night ? 'الوضع النهاري' : 'الوضع الليلي');
    btn.setAttribute('title', night ? 'الوضع النهاري' : 'الوضع الليلي');
  }
  if (!opts || opts.store !== false) {
    try { localStorage.setItem(THEME_KEY, night ? 'night' : 'light'); } catch (e) {}
  }
}

/* --------------------------------- state -------------------------------- */

let state = null;         // the single source of truth, in memory
let booted = false;

function blankState() {
  return {
    schema: APP.schema,
    createdAt: new Date().toISOString(),
    rev: 0,                       /* grows by one on every save */
    savedAt: null,                /* when this snapshot was written */
    profile: { name: '' },
    wallet: { balance: 0, totalEarned: 0, totalSpent: 0, totalSaved: 0 },
    stats: { xp: 0, streak: 0, bestStreak: 0, lastApprovalDay: null },
    tasks: [],
    ledger: [],
    products: [],
    purchases: [],
    goals: [],
    notifications: [],
    achievements: [],
    feedback: [],                   /* كل فيدباك كتبه على الجهاز ده */
    claims: {},
    settings: {
      autoSavePercent: 0,
      autoSaveGoalId: null,
      installDismissed: false,
      welcomed: false,
      seeded: false,
      theme: 'cream',
      sound: true,
      voice: true,                  /* his own end-of-session clip */
      customVoice: null,            /* { name, size, type, addedAt } — the file itself is in IndexedDB */
      focusPhotoSource: 'builtin',  /* 'builtin' = his photos, 'custom' = his own photo from the device */
      lastPhotoId: null,            /* so the same photo never shows twice in a row */
      customPhoto: null,            /* { name, size, type, addedAt } — the file itself is in IndexedDB */
      widgets: DEFAULT_WIDGETS.slice(),
      pomoMinutes: POMO.defaultMinutes,
      notice: DEFAULT_NOTICE,       /* كارت رسالة الافتتاح — بيتغيّر من المشرف */
      push: { task: true, pomo: true, daily: true, notice: true, dailyHour: 20, taskHour: 9 },
      feedbackPrompted: false,      /* رسالة «اكتب فيدباك» ظهرت أول مرة في الإعدادات */
      joinNotified: false           /* اتبعت إشعار «حد جديد انضم» لصاحب التطبيق */
    },
    pomo: { status: 'idle', endsAt: null, remainingMs: 0, sessionId: null,
            minutes: null, totalMs: null, rewardCents: null, lastDoneAt: null },
    counters: { ledger: 0, task: 0 }
  };
}

/** fill in anything a older/partial saved state is missing */
function migrate(saved) {
  const base = blankState();
  if (!saved || typeof saved !== 'object') return base;
  const merged = Object.assign(base, saved);
  merged.rev = Number(saved.rev) || 0;
  merged.savedAt = typeof saved.savedAt === 'string' ? saved.savedAt : null;
  merged.wallet = Object.assign(base.wallet, saved.wallet || {});
  /* the name is the user's own now: never fill it in for them, and never
     overwrite a name that is already saved on this device. */
  merged.profile = Object.assign({ name: '' }, saved.profile || {});
  if (typeof merged.profile.name !== 'string') merged.profile.name = '';
  merged.stats = Object.assign(base.stats, saved.stats || {});
  merged.settings = Object.assign(base.settings, saved.settings || {});
  if (!Array.isArray(merged.settings.widgets)) merged.settings.widgets = DEFAULT_WIDGETS.slice();
  if (typeof merged.settings.sound !== 'boolean') merged.settings.sound = true;
  if (!merged.settings.push || typeof merged.settings.push !== 'object') merged.settings.push = {};
  ['task', 'pomo', 'daily', 'notice'].forEach(function (k) {
    if (typeof merged.settings.push[k] !== 'boolean') merged.settings.push[k] = true;
  });
  if (!(Number(merged.settings.push.dailyHour) >= 0 && Number(merged.settings.push.dailyHour) <= 23)) {
    merged.settings.push.dailyHour = 20;
  }
  if (!(Number(merged.settings.push.taskHour) >= 0 && Number(merged.settings.push.taskHour) <= 23)) {
    merged.settings.push.taskHour = 9;
  }
  if (typeof merged.settings.voice !== 'boolean') merged.settings.voice = true;
  /* حدود التحويل: بالقرش، والافتراضي من ١ لـ ١٠٠٠ جنيه */
  if (!(Number(merged.settings.transferMin) >= 100)) merged.settings.transferMin = 100;
  if (!(Number(merged.settings.transferMax) >= Number(merged.settings.transferMin))) merged.settings.transferMax = 100000;
  if (!merged.settings.customVoice || typeof merged.settings.customVoice !== 'object') merged.settings.customVoice = null;
  /* the bundled clips are gone: an old state's voiceSource and lastVoiceId are
     dropped, and a file he already saved plays whenever the switch is on */
  delete merged.settings.voiceSource;
  delete merged.settings.lastVoiceId;
  /* the focus screen's photo: his own file, or one of the bundled photos */
  if (typeof merged.settings.lastPhotoId !== 'string') merged.settings.lastPhotoId = null;
  if (!merged.settings.customPhoto || typeof merged.settings.customPhoto !== 'object') merged.settings.customPhoto = null;
  merged.settings.focusPhotoSource = (merged.settings.focusPhotoSource === 'custom' && merged.settings.customPhoto) ? 'custom' : 'builtin';
  /* the chosen session length lives in settings, so the tab and the widget
     always agree on it and it survives a reload */
  /* رسالة الافتتاح: نص عادي دايماً، ولو النسخة القديمة مفيهاش الحقل نبدأ بالافتراضي */
  if (typeof merged.settings.notice !== 'string') merged.settings.notice = DEFAULT_NOTICE;
  if (typeof merged.settings.feedbackPrompted !== 'boolean') merged.settings.feedbackPrompted = false;
  /* اللي عنده بيانات محفوظة أصلاً مش «حد جديد»: عمره ما يبعت إشعار انضمام */
  if (typeof merged.settings.joinNotified !== 'boolean') merged.settings.joinNotified = !!merged.settings.welcomed;
  const pm = Math.round(Number(merged.settings.pomoMinutes));
  merged.settings.pomoMinutes = isFinite(pm) ? clamp(pm, POMO.minMinutes, POMO.maxMinutes) : POMO.defaultMinutes;
  merged.pomo = Object.assign({ status: 'idle', endsAt: null, remainingMs: 0, sessionId: null,
    minutes: null, totalMs: null, rewardCents: null, lastDoneAt: null }, saved.pomo || {});
  merged.counters = Object.assign(base.counters, saved.counters || {});
  ['tasks', 'ledger', 'products', 'purchases', 'goals', 'notifications', 'achievements', 'feedback'].forEach((k) => {
    if (!Array.isArray(merged[k])) merged[k] = [];
  });
  if (!merged.claims || typeof merged.claims !== 'object') merged.claims = {};
  return merged;
}

/** self-heal: balance must always equal the sum of the ledger */
function reconcileWallet() {
  const sum = state.ledger.reduce((acc, e) => acc + e.amount, 0);
  if (state.wallet.balance !== sum) {
    console.warn('[Engaz] wallet/ledger mismatch, repairing:', state.wallet.balance, '->', sum);
    state.wallet.balance = sum;
  }
  if (state.wallet.balance < 0) {
    console.warn('[Engaz] negative balance detected, clamping to 0');
    state.wallet.balance = 0;
  }
}

/* -------------------------------- persist ------------------------------- */

let saveTimer = null;
let saveChain = Promise.resolve();
let revCounter = 0;

/** every snapshot is stamped, so boot can tell which copy on the device is newest */
function stampSnapshot() {
  revCounter = Math.max(revCounter, snapshotRev(state)) + 1;
  const snapshot = JSON.parse(JSON.stringify(state));
  snapshot.rev = revCounter;
  snapshot.savedAt = new Date().toISOString();
  state.rev = snapshot.rev;
  state.savedAt = snapshot.savedAt;
  return snapshot;
}

/*
   Two writes per change, on purpose:
     · localStorage, right here and synchronously — so the thing he just did is
       already on disk even if he swipes the app away in the next second;
     · IndexedDB, right after — the roomier copy that survives a localStorage
       wipe.
   Nothing is debounced any more: the old 120 ms timer could swallow the last
   action of a session, which is exactly the "it forgot what I just did" case.
*/
function persist() {
  if (!booted) return saveChain;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const snapshot = stampSnapshot();
  try {
    EngazStorage.mirror(snapshot);
  } catch (err) {
    console.warn('[Engaz] localStorage mirror failed', err);
  }
  saveChain = saveChain.then(() => EngazStorage.saveIdb(snapshot)).catch((err) => {
    console.error('[Engaz] save failed', err);
    toast('مش قادر أحفظ البيانات. جرّب تقفل التطبيق وتفتحه تاني.', 'error');
  });
  schedulePushSync();   /* يحدّث مواعيد الإشعارات بعد أي تغيير، بتأخير صغير */
  scheduleWalletSync();  /* يبعت أي حركة فلوس جديدة للسيرفر، بتأخير صغير */
  return saveChain;
}

/** the last chance to write, on close / hide / tab switch */
function flushPendingSave() {
  if (!booted || !state) return;
  const snapshot = stampSnapshot();
  try { EngazStorage.mirror(snapshot); } catch (e) {}
  EngazStorage.saveIdb(snapshot);
}

window.addEventListener('pagehide', flushPendingSave);
window.addEventListener('beforeunload', flushPendingSave);
document.addEventListener('visibilitychange', function () {
  if (document.hidden) flushPendingSave();
});

/* another tab of إنجاز saved something newer: take its copy instead of
   overwriting it with this tab's older snapshot */
window.addEventListener('storage', function (ev) {
  if (!ev || ev.key !== STORE.lsPrimary || !ev.newValue || !booted) return;
  const incoming = parseStored(ev.newValue);
  if (!incoming || snapshotRev(incoming) <= snapshotRev(state)) return;
  state = migrate(incoming);
  revCounter = snapshotRev(incoming);
  render();
  toast('حدّثت البيانات من نافذة تانية', 'info');
});

/* ask the browser to keep this origin's storage instead of evicting it when
   the device runs low on space */
let storagePersisted = null;
function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(function (granted) {
        storagePersisted = !!granted;
      }).catch(function () {});
    }
  } catch (e) { /* not supported: the two copies still stand */ }
}

/**
 * Run a mutation atomically: snapshot -> mutate -> persist; roll back on throw.
 */
function commit(label, fn) {
  const backup = JSON.stringify(state);
  try {
    const result = fn();
    reconcileWallet();
    persist();
    return result;
  } catch (err) {
    console.error('[Engaz] commit failed (' + label + ')', err);
    state = JSON.parse(backup);
    throw err;
  }
}

/* ------------------------------ ledger engine --------------------------- */

function nextLedgerId() {
  state.counters.ledger = (state.counters.ledger || 0) + 1;
  return 'TX-' + String(state.counters.ledger).padStart(5, '0');
}

/**
 * Append an immutable ledger row. Amount is in piasters; negative = money out.
 * Throws if the operation would make the balance negative.
 */
function postLedger(opts) {
  const amount = Math.round(opts.amount);
  if (!amount) throw new Error('المبلغ لازم يكون أكبر من صفر');
  const before = state.wallet.balance;
  const after = before + amount;
  if (after < 0) {
    throw new Error('الرصيد مش كفاية. المتاح ' + fmtMoney(before));
  }
  const entry = {
    id: nextLedgerId(),
    type: opts.type,
    amount: amount,
    balanceBefore: before,
    balanceAfter: after,
    ts: new Date().toISOString(),
    refType: opts.refType || null,
    refId: opts.refId || null,
    description: opts.description || (LEDGER_TYPES[opts.type] ? LEDGER_TYPES[opts.type].name : 'عملية'),
    reversalOf: opts.reversalOf || null,
    /* حركة جاية من السيرفر (تحويل أو مزامنة): مش بتتبعت للسيرفر تاني */
    server: !!opts.server
  };
  state.ledger.unshift(entry);
  state.wallet.balance = after;
  if (opts.type === 'task_reward' || opts.type === 'pomo_reward' || opts.type === 'savings_release') {
    if (opts.type === 'task_reward' || opts.type === 'pomo_reward') state.wallet.totalEarned += amount;
  }
  if (opts.type === 'purchase') state.wallet.totalSpent += Math.abs(amount);
  return entry;
}

/** reversing entry for a previous transaction (corrections never edit old rows) */
function reverseLedger(entryId, reason) {
  const original = state.ledger.find((e) => e.id === entryId);
  if (!original) throw new Error('القيد مش موجود');
  if (state.ledger.some((e) => e.reversalOf === entryId)) {
    throw new Error('القيد ده اتعكس قبل كده');
  }
  return postLedger({
    type: 'reversal',
    amount: -original.amount,
    refType: original.refType,
    refId: original.refId,
    reversalOf: entryId,
    description: 'قيد عكسي لـ ' + original.id + (reason ? ' — ' + reason : '')
  });
}
/* ==========================================================================
   app.js (2/6) — levels, achievements, notifications, tasks, store, savings
   ========================================================================== */

/* -------------------------------- levels -------------------------------- */

/** XP needed to go from level n to n+1 */
function xpStep(n) { return 90 + (n - 1) * 55; }

function levelInfo(xp) {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpStep(level) && level < 99) {
    remaining -= xpStep(level);
    level += 1;
  }
  const need = xpStep(level);
  return {
    level: level,
    title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2))],
    into: remaining,
    need: need,
    pct: clamp(Math.round((remaining / need) * 100), 0, 100)
  };
}

function addXp(amount, reason) {
  if (!amount) return;
  const before = levelInfo(state.stats.xp).level;
  state.stats.xp += amount;
  const after = levelInfo(state.stats.xp).level;
  if (after > before) {
    notify('level', 'مستوى جديد: ' + after + ' 🎉',
      'وصلت للمستوى ' + after + ' — ' + levelInfo(state.stats.xp).title + '. كمّل كده!');
    toast('مبروك! وصلت للمستوى ' + after, 'success');
    Sound.play('level');
  }
  checkAchievements();
}

/* ----------------------------- achievements ----------------------------- */

const ACHIEVEMENTS = [
  { id: 'first_task',   icon: '🌱', name: 'البداية',        desc: 'اعتمد أول مهمة',
    test: (s) => s.tasks.filter((t) => t.status === 'approved').length >= 1 },
  { id: 'ten_tasks',    icon: '🔥', name: 'ماكينة إنجاز',   desc: 'اعتمد 10 مهام',
    test: (s) => s.tasks.filter((t) => t.status === 'approved').length >= 10 },
  { id: 'fifty_tasks',  icon: '🏆', name: 'أسطورة الإنتاجية', desc: 'اعتمد 50 مهمة',
    test: (s) => s.tasks.filter((t) => t.status === 'approved').length >= 50 },
  { id: 'earn_100',     icon: '💰', name: 'أول 100',         desc: 'اكسب 100 ج.م',
    test: (s) => s.wallet.totalEarned >= 100 * CENTS },
  { id: 'earn_500',     icon: '💎', name: 'خمسة مية',        desc: 'اكسب 500 ج.م',
    test: (s) => s.wallet.totalEarned >= 500 * CENTS },
  { id: 'first_buy',    icon: '🛍️', name: 'أول مكافأة',      desc: 'اشتري أول مكافأة من المتجر',
    test: (s) => s.purchases.length >= 1 },
  { id: 'first_save',   icon: '🎯', name: 'أول ادخار',       desc: 'خصّص مبلغ لأول هدف ادخار',
    test: (s) => s.goals.some((g) => g.saved > 0) },
  { id: 'goal_done',    icon: '🥇', name: 'هدف متحقق',       desc: 'خلّص هدف ادخار كامل',
    test: (s) => s.goals.some((g) => g.target > 0 && g.saved >= g.target) },
  { id: 'streak_3',     icon: '⚡', name: '3 أيام ورا بعض',   desc: 'سلسلة 3 أيام إنجاز',
    test: (s) => s.stats.streak >= 3 || s.stats.bestStreak >= 3 },
  { id: 'streak_7',     icon: '🌪️', name: 'أسبوع كامل',      desc: 'سلسلة 7 أيام إنجاز',
    test: (s) => s.stats.streak >= 7 || s.stats.bestStreak >= 7 },
  { id: 'level_5',      icon: '⭐', name: 'نجم صاعد',        desc: 'اوصل للمستوى 5',
    test: (s) => levelInfo(s.stats.xp).level >= 5 },
  { id: 'no_overdue',   icon: '🛡️', name: 'ملتزم',           desc: '5 مهام معتمدة بدون ولا مهمة متأخرة',
    test: (s) => s.tasks.filter((t) => t.status === 'approved').length >= 5 &&
                 !s.tasks.some((t) => isOverdue(t)) }
];

function unlockedIds() { return new Set(state.achievements.map((a) => a.id)); }

function checkAchievements() {
  const have = unlockedIds();
  let newly = [];
  ACHIEVEMENTS.forEach((def) => {
    if (have.has(def.id)) return;
    let ok = false;
    try { ok = !!def.test(state); } catch (e) { ok = false; }
    if (ok) {
      state.achievements.push({ id: def.id, ts: new Date().toISOString() });
      newly.push(def);
    }
  });
  if (newly.length) {
    state.stats.xp += newly.length * 25;
    newly.forEach((def) => {
      notify('achievement', 'إنجاز جديد: ' + def.name + ' ' + def.icon, def.desc);
    });
    toast('إنجاز جديد: ' + newly[0].name + (newly.length > 1 ? ' (+' + (newly.length - 1) + ')' : ''), 'success');
  }
  return newly;
}

/* ----------------------------- notifications ---------------------------- */

function notify(type, title, body) {
  state.notifications.unshift({
    id: newId('ntf'),
    type: type,
    title: title,
    body: body || '',
    ts: new Date().toISOString(),
    read: false
  });
  if (state.notifications.length > 120) state.notifications.length = 120;
  renderNotifBadge();
}

function unreadCount() { return state.notifications.filter((n) => !n.read).length; }

function renderNotifBadge() {
  const badge = $('#notifBadge');
  if (!badge) return;
  const n = unreadCount();
  badge.hidden = n === 0;
  badge.textContent = n > 99 ? '99+' : String(n);
}

/* --------------------------------- tasks -------------------------------- */

function isOverdue(task) {
  if (!task || task.status === 'approved' || !task.due) return false;
  const d = daysUntil(task.due);
  return d !== null && d < 0;
}

function effectiveStatus(task) {
  if (task.status === 'approved') return TASK_STATUS.approved;
  if (task.status === 'pending') return TASK_STATUS.pending;
  if (isOverdue(task)) return TASK_STATUS.overdue;
  return TASK_STATUS.active;
}

function validateTask(input) {
  const errors = {};
  const title = String(input.title || '').trim();
  if (title.length < 2) errors.title = 'اكتب اسم المهمة (حرفين على الأقل)';
  if (title.length > 90) errors.title = 'الاسم طويل جدًا (90 حرف كحد أقصى)';
  const cents = toCents(input.value);
  if (!isFinite(cents) || cents <= 0) errors.value = 'اكتب قيمة أكبر من صفر';
  else if (cents > 100000 * CENTS) errors.value = 'القيمة كبيرة جدًا';
  if (input.due) {
    const d = new Date(input.due);
    if (isNaN(d)) errors.due = 'التاريخ مش صحيح';
  }
  if (input.desc && String(input.desc).length > 400) errors.desc = 'الوصف طويل جدًا';
  return { errors: errors, ok: Object.keys(errors).length === 0, title: title, cents: cents };
}

function createTask(input) {
  const v = validateTask(input);
  if (!v.ok) throw new ValidationError(v.errors);
  const task = {
    id: newId('tsk'),
    title: v.title,
    desc: String(input.desc || '').trim(),
    value: v.cents,
    due: input.due || '',
    priority: PRIORITIES.some((p) => p.id === input.priority) ? input.priority : 'medium',
    category: CATEGORIES.some((c) => c.id === input.category) ? input.category : 'other',
    status: 'active',
    createdAt: new Date().toISOString(),
    completedAt: null,
    approvedAt: null,
    rewardLedgerId: null
  };
  state.tasks.unshift(task);
  return task;
}

function updateTask(id, input) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) throw new Error('المهمة مش موجودة');
  if (task.status === 'approved') throw new Error('المهمة معتمدة ومقفولة. اعمل قيد عكسي لو محتاج تصحح.');
  const v = validateTask(input);
  if (!v.ok) throw new ValidationError(v.errors);
  task.title = v.title;
  task.desc = String(input.desc || '').trim();
  task.value = v.cents;
  task.due = input.due || '';
  task.priority = input.priority || task.priority;
  task.category = input.category || task.category;
  return task;
}

function deleteTask(id) {
  const i = state.tasks.findIndex((t) => t.id === id);
  if (i < 0) throw new Error('المهمة مش موجودة');
  const t = state.tasks[i];
  state.tasks.splice(i, 1);
  return t;
}

function completeTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error('المهمة مش موجودة');
  if (t.status !== 'active') throw new Error('المهمة مش قيد التنفيذ');
  t.status = 'pending';
  t.completedAt = new Date().toISOString();
  return t;
}

function reopenTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error('المهمة مش موجودة');
  if (t.status === 'approved') throw new Error('المهمة معتمدة ومقفولة');
  t.status = 'active';
  t.completedAt = null;
  return t;
}

/**
 * Approve a task: credits the reward exactly once.
 * Guarded by status + rewardLedgerId + an existing ledger row check.
 */
function approveTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error('المهمة مش موجودة');
  if (t.status === 'approved' || t.rewardLedgerId) {
    throw new Error('المكافأة اتصرفت قبل كده للمهمة دي');
  }
  if (t.status !== 'pending') throw new Error('لازم تخلّص المهمة الأول قبل الاعتماد');
  const already = state.ledger.some((e) => e.type === 'task_reward' && e.refId === t.id && !e.reversalOf);
  if (already) throw new Error('فيه قيد مكافأة للمهمة دي بالفعل');

  const entry = postLedger({
    type: 'task_reward',
    amount: t.value,
    refType: 'task',
    refId: t.id,
    description: 'مكافأة مهمة: ' + t.title
  });
  t.status = 'approved';
  t.approvedAt = entry.ts;
  t.rewardLedgerId = entry.id;

  /* streak */
  const today = dayKey();
  if (state.stats.lastApprovalDay !== today) {
    const y = dayKey(addDays(new Date(), -1));
    state.stats.streak = state.stats.lastApprovalDay === y ? state.stats.streak + 1 : 1;
    state.stats.lastApprovalDay = today;
    state.stats.bestStreak = Math.max(state.stats.bestStreak, state.stats.streak);
  }

  /* xp */
  const prio = PRIORITIES.find((p) => p.id === t.priority) || PRIORITIES[1];
  const xp = 10 + Math.round(fromCents(t.value) / 10) + prio.weight * 3;
  addXp(xp, 'task');

  notify('reward', 'اتعتمدت مكافأة: ' + fmtMoney(t.value),
    'المهمة «' + t.title + '» اتعمدت واتضافت للرصيد. +' + xp + ' XP');

  /* auto-savings split */
  let saved = 0;
  const pct = state.settings.autoSavePercent;
  if (pct > 0) {
    const goal = activeAutoSaveGoal();
    if (goal) {
      const part = Math.floor((t.value * pct) / 100);
      if (part > 0) { allocateToGoal(goal.id, part, true); saved = part; }
    }
  }
  checkAchievements();
  return { entry: entry, xp: xp, saved: saved };
}

/* ------------------------------ savings goals --------------------------- */

function activeAutoSaveGoal() {
  const id = state.settings.autoSaveGoalId;
  let g = id ? state.goals.find((x) => x.id === id) : null;
  if (!g) g = state.goals.find((x) => x.saved < x.target) || null;
  return g;
}

function validateGoal(input) {
  const errors = {};
  const name = String(input.name || '').trim();
  if (name.length < 2) errors.name = 'اكتب اسم الهدف';
  const cents = toCents(input.target);
  if (!isFinite(cents) || cents <= 0) errors.target = 'اكتب مبلغ مستهدف أكبر من صفر';
  return { errors: errors, ok: Object.keys(errors).length === 0, name: name, cents: cents };
}

function createGoal(input) {
  const v = validateGoal(input);
  if (!v.ok) throw new ValidationError(v.errors);
  const goal = {
    id: newId('gol'),
    name: v.name,
    target: v.cents,
    saved: 0,
    emoji: input.emoji || '🎯',
    image: input.image || '',
    note: String(input.note || '').trim(),
    createdAt: new Date().toISOString(),
    achievedAt: null
  };
  state.goals.unshift(goal);
  return goal;
}

function updateGoal(id, input) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) throw new Error('الهدف مش موجود');
  const v = validateGoal(input);
  if (!v.ok) throw new ValidationError(v.errors);
  if (v.cents < g.saved) throw new Error('المبلغ المستهدف أقل من اللي ادخرته بالفعل');
  g.name = v.name;
  g.target = v.cents;
  g.emoji = input.emoji || g.emoji;
  g.image = input.image || '';
  g.note = String(input.note || '').trim();
  return g;
}

function deleteGoal(id) {
  const i = state.goals.findIndex((x) => x.id === id);
  if (i < 0) throw new Error('الهدف مش موجود');
  const g = state.goals[i];
  if (g.saved > 0) {
    postLedger({
      type: 'savings_release',
      amount: g.saved,
      refType: 'goal',
      refId: g.id,
      description: 'استرجاع مدخرات هدف محذوف: ' + g.name
    });
    state.wallet.totalSaved = Math.max(0, state.wallet.totalSaved - g.saved);
  }
  state.goals.splice(i, 1);
  if (state.settings.autoSaveGoalId === id) state.settings.autoSaveGoalId = null;
  return g;
}

function allocateToGoal(goalId, amountCents, silent) {
  const g = state.goals.find((x) => x.id === goalId);
  if (!g) throw new Error('الهدف مش موجود');
  const amount = Math.round(amountCents);
  if (!isFinite(amount) || amount <= 0) throw new Error('اكتب مبلغ أكبر من صفر');
  if (amount > state.wallet.balance) {
    throw new Error('الرصيد المتاح ' + fmtMoney(state.wallet.balance) + ' — مش كفاية');
  }
  const wasUnder = g.saved < g.target;
  postLedger({
    type: 'savings_allocate',
    amount: -amount,
    refType: 'goal',
    refId: g.id,
    description: 'تخصيص لهدف: ' + g.name
  });
  g.saved += amount;
  state.wallet.totalSaved += amount;
  if (wasUnder && g.saved >= g.target && !g.achievedAt) {
    g.achievedAt = new Date().toISOString();
    notify('goal', 'هدف اتحقق: ' + g.name + ' 🎉', 'وصّلت للمبلغ المطلوب ' + fmtMoney(g.target));
    if (!silent) toast('مبروك! خلّصت هدف «' + g.name + '»', 'success');
    addXp(20, 'goal');
  }
  checkAchievements();
  return g;
}

function releaseFromGoal(goalId, amountCents) {
  const g = state.goals.find((x) => x.id === goalId);
  if (!g) throw new Error('الهدف مش موجود');
  const amount = Math.round(amountCents);
  if (!isFinite(amount) || amount <= 0) throw new Error('اكتب مبلغ أكبر من صفر');
  if (amount > g.saved) throw new Error('المدخر في الهدف ' + fmtMoney(g.saved) + ' بس');
  postLedger({
    type: 'savings_release',
    amount: amount,
    refType: 'goal',
    refId: g.id,
    description: 'استرجاع من هدف: ' + g.name
  });
  g.saved -= amount;
  state.wallet.totalSaved = Math.max(0, state.wallet.totalSaved - amount);
  if (g.achievedAt && g.saved < g.target) g.achievedAt = null;
  return g;
}

/* -------------------------------- products ------------------------------ */

function validateProduct(input) {
  const errors = {};
  const name = String(input.name || '').trim();
  if (name.length < 2) errors.name = 'اكتب اسم المنتج';
  const cents = toCents(input.price);
  if (!isFinite(cents) || cents <= 0) errors.price = 'اكتب سعر أكبر من صفر';
  if (input.image && !/^(https?:\/\/|data:image\/)/i.test(String(input.image).trim())) {
    errors.image = 'لينك الصورة لازم يبدأ بـ http أو https';
  }
  return { errors: errors, ok: Object.keys(errors).length === 0, name: name, cents: cents };
}

function createProduct(input) {
  const v = validateProduct(input);
  if (!v.ok) throw new ValidationError(v.errors);
  const p = {
    id: newId('prd'),
    name: v.name,
    desc: String(input.desc || '').trim(),
    price: v.cents,
    category: PRODUCT_CATEGORIES.some((c) => c.id === input.category) ? input.category : 'personal',
    image: String(input.image || '').trim(),
    emoji: input.emoji || '🎁',
    available: input.available !== false,
    createdAt: new Date().toISOString()
  };
  state.products.unshift(p);
  return p;
}

function updateProduct(id, input) {
  const p = state.products.find((x) => x.id === id);
  if (!p) throw new Error('المنتج مش موجود');
  const v = validateProduct(input);
  if (!v.ok) throw new ValidationError(v.errors);
  p.name = v.name;
  p.desc = String(input.desc || '').trim();
  p.price = v.cents;
  p.category = input.category || p.category;
  p.image = String(input.image || '').trim();
  p.emoji = input.emoji || p.emoji;
  if (typeof input.available === 'boolean') p.available = input.available;
  return p;
}

function deleteProduct(id) {
  const i = state.products.findIndex((x) => x.id === id);
  if (i < 0) throw new Error('المنتج مش موجود');
  const p = state.products[i];
  state.products.splice(i, 1);
  return p;
}

/** Buy a reward: deducts once, records the purchase, never allows a negative balance. */
function purchaseProduct(productId) {
  const p = state.products.find((x) => x.id === productId);
  if (!p) throw new Error('المنتج مش موجود');
  if (!p.available) throw new Error('المنتج ده غير متاح حاليًا');
  if (p.price > state.wallet.balance) {
    throw new Error('الرصيد مش كفاية. سعره ' + fmtMoney(p.price) + ' والمتاح ' + fmtMoney(state.wallet.balance));
  }
  const entry = postLedger({
    type: 'purchase',
    amount: -p.price,
    refType: 'product',
    refId: p.id,
    description: 'شراء: ' + p.name
  });
  const purchase = {
    id: newId('buy'),
    productId: p.id,
    name: p.name,
    price: p.price,
    emoji: p.emoji,
    ts: entry.ts,
    ledgerId: entry.id
  };
  state.purchases.unshift(purchase);
  notify('purchase', 'اشتريت مكافأة: ' + p.name, 'اتخصم ' + fmtMoney(p.price) + ' من رصيدك');
  checkAchievements();
  return purchase;
}

/* ------------------------- external transfer requests ------------------- */
/*
   There is no payment provider connected. The app therefore only records a
   *request* (a manual/demo log) and keeps it strictly separate from the internal
   balance: nothing is deducted, nothing is claimed as transferred.
*/

function requestExternalTransfer(amountCents, destination) {
  const amount = Math.round(amountCents);
  if (!isFinite(amount) || amount <= 0) throw new Error('اكتب مبلغ أكبر من صفر');
  if (amount > state.wallet.balance) throw new Error('المبلغ أكبر من الرصيد المتاح');
  if (!destination || String(destination).trim().length < 3) throw new Error('اكتب وجهة التحويل');
  const req = {
    id: newId('trf'),
    amount: amount,
    destination: String(destination).trim(),
    status: 'logged',
    ts: new Date().toISOString()
  };
  if (!Array.isArray(state.transfers)) state.transfers = [];
  state.transfers.unshift(req);
  notify('transfer', 'طلب تحويل اتسجل (بدون تنفيذ)',
    'المبلغ ' + fmtMoney(amount) + ' — لسه مفيش مزود دفع مربوط، فمحصلش تحويل حقيقي.');
  return req;
}

class ValidationError extends Error {
  constructor(errors) {
    super('validation');
    this.name = 'ValidationError';
    this.errors = errors || {};
  }
}
/* ==========================================================================
   app.js (3/6) — UI primitives (toast, modal, forms), router, home screen
   ========================================================================== */

/* --------------------------------- sound -------------------------------- */
/*
   Every UI sound is synthesised with the Web Audio API. Nothing is downloaded,
   nothing is cached, no audio files sit in the bundle, and the cues work offline.
   A cue never blocks the UI: the AudioContext is opened once on the first
   gesture and each note is scheduled on the audio clock, not on the main thread.
   The mute switch in الإعدادات (state.settings.sound) is respected everywhere.
*/

const Sound = (function () {
  let ctx = null;
  let master = null;
  let lastTap = 0;

  function enabled() {
    return !!(state && state.settings && state.settings.sound !== false);
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(function () {});
  }

  /* one short voice: oscillator plus a soft gain envelope */
  function voice(freq, at, dur, type, peak, glideTo) {
    const c = ctx;
    if (!c) return;
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak == null ? 0.16 : peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  const CUES = {
    /* soft click for buttons and navigation */
    tap: function () { voice(1180, 0, 0.055, 'triangle', 0.05, 900); },
    /* check / done: two rising notes when a task is finished */
    done: function () { voice(784, 0, 0.14, 'sine', 0.16); voice(1175, 0.09, 0.22, 'sine', 0.14); },
    /* approved reward: a small three-note lift */
    reward: function () { voice(659, 0, 0.12, 'sine', 0.15); voice(988, 0.08, 0.16, 'sine', 0.14); voice(1319, 0.17, 0.3, 'sine', 0.13); },
    /* purchase: the coin "ching" */
    coin: function () { voice(1568, 0, 0.09, 'square', 0.06); voice(2093, 0.07, 0.16, 'square', 0.055); voice(2637, 0.15, 0.26, 'sine', 0.09); },
    /* level up */
    level: function () { [523, 659, 784, 1047].forEach(function (f, i) { voice(f, i * 0.09, 0.3, 'sine', 0.13); }); },
    /* error */
    error: function () { voice(320, 0, 0.14, 'sawtooth', 0.07, 220); voice(190, 0.12, 0.22, 'sawtooth', 0.06, 140); },
    /* pomodoro finished */
    pomo: function () { [880, 1109, 1319, 1760].forEach(function (f, i) { voice(f, i * 0.14, 0.5, 'sine', 0.12); }); }
  };

  return {
    unlock: unlock,
    enabled: enabled,
    play: function (name) {
      if (!enabled()) return;
      const cue = CUES[name];
      if (!cue) return;
      if (name === 'tap') {
        const now = Date.now();
        if (now - lastTap < 55) return;
        lastTap = now;
      }
      const c = ensure();
      if (!c) return;
      if (c.state === 'suspended') c.resume().catch(function () {});
      try { cue(); } catch (e) { /* a sound must never break an action */ }
    }
  };
})();

/* browsers only allow audio after a gesture: open the context on the first one */
['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
  window.addEventListener(evt, function () { Sound.unlock(); }, { once: true, passive: true });
});

/* -------------------------- the voice at the end of a session -------------
   Its own switch, separate from the UI cues above: he can mute the taps and
   keep the voice, or the other way round (state.settings.voice).

   The app bundles no clips at all. His own file — a voice note or a track from
   the device — is read once into IndexedDB (EngazStorage.setBlob), kept on this
   device only, never uploaded, and played through one reused <audio> element so
   nothing stacks up. With no file saved, nothing plays.
*/

const Voice = (function () {
  let audio = null;
  let customUrl = null;      /* object URL for his file, built once */
  let loading = null;        /* the in-flight read, so it is never read twice */
  let timer = null;

  function el() {
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
    }
    return audio;
  }

  function settings() { return (state && state.settings) || {}; }
  function enabled() { return settings().voice !== false; }
  function hasCustom() { return !!settings().customVoice; }

  function dropCustom() {
    if (customUrl) { try { URL.revokeObjectURL(customUrl); } catch (e) {} }
    customUrl = null;
  }

  /** read his file once, so the end of a session plays it with no delay */
  function warm() {
    if (!hasCustom()) { dropCustom(); return Promise.resolve(null); }
    if (customUrl) return Promise.resolve(customUrl);
    if (loading) return loading;
    loading = EngazStorage.getBlob(VOICE.storeKey).then(function (blob) {
      loading = null;
      if (!blob) return null;
      dropCustom();
      customUrl = URL.createObjectURL(blob);
      return customUrl;
    }).catch(function (err) {
      loading = null;
      console.warn('[Engaz] the chosen voice file could not be read', err);
      return null;
    });
    return loading;
  }

  function playSrc(src) {
    const a = el();
    try { a.pause(); a.currentTime = 0; } catch (e) {}
    a.src = src;
    const p = a.play();
    if (p && p.catch) p.catch(function (err) { console.warn('[Engaz] the voice clip did not start', err); });
  }

  function playCustom() {
    if (customUrl) { playSrc(customUrl); return; }
    warm().then(function (url) {
      if (url) playSrc(url);
      /* the file is gone from the device: nothing to play */
    });
  }

  /** what a finished session plays: his file, or nothing at all */
  function playSessionEnd(delayMs) {
    if (!enabled() || !hasCustom()) return null;
    if (timer) { clearTimeout(timer); timer = null; }
    const start = function () {
      timer = null;
      if (!enabled() || !hasCustom()) return;
      playCustom();
    };
    if (delayMs > 0) timer = setTimeout(start, delayMs);
    else start();
    return 'custom';
  }

  function stop() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (audio) { try { audio.pause(); } catch (e) {} }
  }

  return {
    warm: warm, stop: stop,
    playSessionEnd: playSessionEnd, playCustom: playCustom,
    enabled: enabled, hasCustom: hasCustom, dropCustom: dropCustom
  };
})();

/** his own file, from the device: checked, stored locally, then made the one that plays */
async function saveCustomVoice(file) {
  if (!file) return;
  const looksAudio = (file.type && file.type.indexOf('audio/') === 0) ||
    /\.(mp3|m4a|aac|wav|ogg|oga|opus|webm|flac|amr|3gp|mp4|caf|aiff?)$/i.test(file.name || '');
  if (!looksAudio) { toast('الملف ده مش ملف صوت', 'error'); return; }
  if (file.size > VOICE.maxBytes) { toast('الملف كبير — اختار ملف أقل من ٢٥ ميجا', 'error'); return; }
  try {
    await EngazStorage.setBlob(VOICE.storeKey, file);
  } catch (err) {
    console.error('[Engaz] could not store the chosen voice file', err);
    toast('مش قادر أحفظ الملف على الجهاز', 'error');
    return;
  }
  commit('voice-file', function () {
    state.settings.customVoice = {
      name: String(file.name || 'صوت من الجهاز').slice(0, 80),
      size: file.size || 0,
      type: file.type || '',
      addedAt: new Date().toISOString()
    };
    state.settings.voice = true;   /* picking a file means he wants to hear it */
  });
  Voice.dropCustom();
  Voice.warm();
  toast('اتحفظ ملفك على الجهاز — هيشتغل آخر كل جلسة', 'success');
  render();
}

/* ------------------------ the photos behind the focus screen --------------
   His own photos, one per opening of the full-screen focus view. They are
   plain jpgs in assets/photos (1280px on the long edge, about 1.2 MB for all of
   them) and are cached with the app shell, so they open offline. One is picked
   at random and never the same one twice in a row — unless he has picked a
   photo from his own device, which shows instead.
*/

const PHOTOS = {
  list: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map(function (n) {
    return { id: 'ph' + n, src: 'assets/photos/photo-' + n + '.jpg' };
  }),
  storeKey: 'focus-photo',             /* his own photo, in IndexedDB */
  maxBytes: 25 * 1024 * 1024
};

const Photos = (function () {
  let customUrl = null;      /* object URL for his photo, built once */
  let loading = null;        /* the in-flight read, so it is never read twice */

  function settings() { return (state && state.settings) || {}; }
  function hasCustom() { return !!settings().customPhoto; }
  function usingCustom() { return hasCustom() && settings().focusPhotoSource === 'custom'; }

  function dropCustom() {
    if (customUrl) { try { URL.revokeObjectURL(customUrl); } catch (e) {} }
    customUrl = null;
  }

  /** read his photo once, so opening the focus screen has no delay */
  function warm() {
    if (!hasCustom()) { dropCustom(); return Promise.resolve(null); }
    if (customUrl) return Promise.resolve(customUrl);
    if (loading) return loading;
    loading = EngazStorage.getBlob(PHOTOS.storeKey).then(function (blob) {
      loading = null;
      if (!blob) return null;
      dropCustom();
      customUrl = URL.createObjectURL(blob);
      return customUrl;
    }).catch(function (err) {
      loading = null;
      console.warn('[Engaz] the chosen photo could not be read', err);
      return null;
    });
    return loading;
  }

  /** one of the photos at random, never the same one twice in a row */
  function pick() {
    const last = settings().lastPhotoId;
    const pool = PHOTOS.list.filter(function (p) { return p.id !== last; });
    const list = pool.length ? pool : PHOTOS.list;
    return list[Math.floor(Math.random() * list.length)];
  }

  function builtin() {
    const photo = pick();
    try { commit('focus-photo', function () { state.settings.lastPhotoId = photo.id; }); } catch (e) {}
    return { kind: 'builtin', id: photo.id, url: photo.src };
  }

  /** the photo this opening of the focus screen shows: { kind, url } */
  function choose() {
    if (!usingCustom()) return Promise.resolve(builtin());
    return warm().then(function (url) {
      if (url) return { kind: 'custom', url: url };
      return builtin();   /* the file is gone: his photos still work */
    });
  }

  return { choose: choose, warm: warm, pick: pick, dropCustom: dropCustom,
    hasCustom: hasCustom, usingCustom: usingCustom };
})();

/** one hidden file input for the focus photo, shared by every button */
function photoInput() {
  let el = document.getElementById('focusPhotoInput');
  if (!el) {
    el = document.createElement('input');
    el.type = 'file';
    el.id = 'focusPhotoInput';
    el.accept = 'image/*';
    el.hidden = true;
    document.body.appendChild(el);
  }
  return el;
}

/** his own photo, from the device: checked, stored locally, then shown in the focus view */
async function saveCustomFocusPhoto(file) {
  if (!file) return;
  const looksImage = (file.type && file.type.indexOf('image/') === 0) ||
    /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name || '');
  if (!looksImage) { toast('الملف ده مش صورة', 'error'); return; }
  if (file.size > PHOTOS.maxBytes) { toast('الصورة كبيرة — اختار صورة أقل من ٢٥ ميجا', 'error'); return; }
  /* a file the browser cannot decode (a heic from a phone, say) would leave a
     black screen, so it is checked before it is saved */
  const testUrl = URL.createObjectURL(file);
  const decodes = await new Promise(function (resolve) {
    const img = new Image();
    img.onload = function () { resolve(img.naturalWidth > 0); };
    img.onerror = function () { resolve(false); };
    img.src = testUrl;
  });
  URL.revokeObjectURL(testUrl);
  if (!decodes) { toast('الصورة دي مش قابلة للعرض — جرّب صورة تانية', 'error'); return; }
  try {
    await EngazStorage.setBlob(PHOTOS.storeKey, file);
  } catch (err) {
    console.error('[Engaz] could not store the chosen photo', err);
    toast('مش قادر أحفظ الصورة على الجهاز', 'error');
    return;
  }
  commit('focus-photo-file', function () {
    state.settings.customPhoto = {
      name: String(file.name || 'صورة من الجهاز').slice(0, 80),
      size: file.size || 0,
      type: file.type || '',
      addedAt: new Date().toISOString()
    };
    state.settings.focusPhotoSource = 'custom';
  });
  Photos.dropCustom();
  Photos.warm();
  toast('صورتك اتحفظت على الجهاز — هتظهر في شاشة التركيز', 'success');
  render();
  Focus.refresh();
}

/* --------------------------------- toast -------------------------------- */

const TOAST_ICONS = { success: 'i-check', error: 'i-x', info: 'i-bell' };

function toast(message, kind) {
  const wrap = $('#toastWrap');
  if (!wrap) return;
  const type = kind || 'info';
  if (type === 'error') Sound.play('error');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = '<span class="ti"><svg class="ico"><use href="#' + (TOAST_ICONS[type] || 'i-bell') + '"/></svg></span>' +
    '<span>' + esc(message) + '</span>';
  wrap.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 240);
  }, type === 'error' ? 4200 : 3000);
}

/* --------------------------------- modal -------------------------------- */

let modalOnClose = null;

function openModal(opts) {
  const root = $('#modalRoot');
  $('#modalTitle').textContent = opts.title || '';
  $('#modalBody').innerHTML = opts.body || '';
  const foot = $('#modalFoot');
  foot.innerHTML = opts.footer || '';
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  modalOnClose = opts.onClose || null;
  if (typeof opts.onMount === 'function') opts.onMount($('#modalBody'), foot);
  const first = $('#modalBody input, #modalBody select, #modalBody textarea');
  if (first && !opts.noFocus && window.innerWidth > 640) setTimeout(() => first.focus(), 60);
}

function closeModal() {
  const root = $('#modalRoot');
  if (root.hidden) return;
  root.hidden = true;
  document.body.style.overflow = '';
  $('#modalBody').innerHTML = '';
  $('#modalFoot').innerHTML = '';
  const cb = modalOnClose;
  modalOnClose = null;
  if (typeof cb === 'function') cb();
}

function confirmDialog(opts) {
  return new Promise((resolve) => {
    let confirmed = false;
    openModal({
      title: opts.title || 'متأكد؟',
      body: '<p class="sm dim" style="line-height:1.8">' + esc(opts.message || '') + '</p>' +
        (opts.note ? '<div class="note ' + (opts.noteKind || 'warn') + '" style="margin-top:12px">' + esc(opts.note) + '</div>' : ''),
      footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button>' +
        '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" id="confirmYes">' + esc(opts.confirmText || 'تأكيد') + '</button>',
      onMount: function () {
        $('#confirmYes').addEventListener('click', function () {
          confirmed = true;
          closeModal();
          resolve(true);
        });
      },
      onClose: function () { if (!confirmed) resolve(false); }
    });
  });
}

/* ----------------------------- focus screen ------------------------------
   A photo of his fills the screen edge to edge (cover, no letterboxing, and it
   runs under the notch) with the countdown in the middle of it over a soft dark
   scrim, plus the session controls and a close button. It is a layer over the
   app, not a route: the Pomo screen underneath keeps working, the same 250ms
   tick drives both clocks, a session that runs out pays exactly once, and
   rotating the device only re-flows the layer.
*/

const Focus = (function () {
  let root = null;        /* the overlay, while it is open */
  let controlsKey = '';   /* the buttons are rebuilt only when they change */
  let done = null;        /* { minutes, reward } right after a session ends */

  function isOpen() { return !!root; }

  function clockText() { return done ? '00:00' : pomoClock(pomoDisplayMs()); }

  function subText() {
    const p = state.pomo;
    if (done) return 'خلصت الجلسة · ' + fmtMoney(done.reward) + ' في الرصيد';
    if (p.status === 'running') return 'ركّز في اللي قدامك';
    if (p.status === 'paused') return 'وقفت مؤقتًا · ' + pomoSessionMinutes() + ' دقيقة';
    return pomoLength() + ' دقيقة · مكافأتها ' + fmtMoney(pomoPayFor(pomoLength()));
  }

  function controlsHtml() {
    const p = state.pomo;
    if (p.status === 'running') {
      return '<button class="btn btn-primary" data-act="pomo-pause"><svg class="ico"><use href="#i-clock"/></svg> إيقاف مؤقت</button>' +
        '<button class="btn btn-ghost" data-act="pomo-reset">إلغاء</button>';
    }
    if (p.status === 'paused') {
      return '<button class="btn btn-primary" data-act="pomo-start"><svg class="ico"><use href="#i-timer"/></svg> كمّل الجلسة</button>' +
        '<button class="btn btn-ghost" data-act="pomo-reset">إلغاء</button>';
    }
    return '<button class="btn btn-primary" data-act="pomo-start"><svg class="ico"><use href="#i-timer"/></svg> ابدأ جلسة ' +
      pomoLength() + ' دقيقة</button>';
  }

  function linksHtml() {
    return '<button class="focus-link" data-act="focus-shuffle"><svg class="ico"><use href="#i-photo"/></svg> صورة تانية</button>' +
      '<button class="focus-link" data-act="pick-focus-photo"><svg class="ico"><use href="#i-plus"/></svg> صورة من جهازك</button>' +
      (Photos.usingCustom()
        ? '<button class="focus-link" data-act="focus-use-builtin">رجّع صورك</button>'
        : '') +
      (Photos.hasCustom()
        ? '<button class="focus-link" data-act="focus-remove-custom">امسح صورتك</button>'
        : '');
  }

  function markup() {
    return '' +
      '<div class="focus-photo" id="focusPhoto"></div>' +
      '<div class="focus-scrim"></div>' +
      '<div class="focus-top">' +
        '<button class="focus-btn" data-act="focus-close" aria-label="إغلاق شاشة التركيز"><svg class="ico"><use href="#i-x"/></svg></button>' +
      '</div>' +
      '<div class="focus-center">' +
        '<div class="focus-clock" id="focusClock" dir="ltr">' + clockText() + '</div>' +
        '<div class="focus-sub" id="focusSub">' + esc(subText()) + '</div>' +
      '</div>' +
      '<div class="focus-bottom">' +
        '<div class="focus-controls" id="focusControls">' + controlsHtml() + '</div>' +
        '<div class="focus-links" id="focusLinks">' + linksHtml() + '</div>' +
      '</div>' +
      '<div class="focus-progress"><i id="focusBar"></i></div>';
  }

  /** put the chosen photo on the layer, faded in once it has actually loaded */
  function paint() {
    Photos.choose().then(function (next) {
      if (!root) return;
      const layer = $('#focusPhoto');
      if (!layer) return;
      layer.classList.remove('on');
      const img = new Image();
      img.onload = function () {
        const live = $('#focusPhoto');
        if (!root || !live) return;
        live.style.backgroundImage = 'url("' + next.url + '")';
        requestAnimationFrame(function () { live.classList.add('on'); });
      };
      img.onerror = function () {
        console.warn('[Engaz] the focus photo did not load', next.url);
      };
      img.src = next.url;
      sync(true);
    });
  }

  function open() {
    if (root) return;
    const stale = $('#focusView');
    if (stale) stale.remove();
    root = document.createElement('div');
    root.className = 'focus-view';
    root.id = 'focusView';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'شاشة التركيز');
    root.innerHTML = markup();
    document.body.appendChild(root);
    document.documentElement.classList.add('focus-open');
    done = null;
    controlsKey = '';
    paint();
    sync(true);
  }

  function close() {
    if (!root) return;
    const el = root;
    root = null;
    done = null;
    document.documentElement.classList.remove('focus-open');
    el.classList.add('out');
    setTimeout(function () { el.remove(); }, 220);
  }

  /** another photo from his own set */
  function shuffle() {
    if (!root) return;
    done = null;
    paint();
  }

  /** re-read the photo after he picks, changes or removes one */
  function refresh() {
    if (!root) return;
    done = null;
    paint();
  }

  /** a session that ran out, while the focus screen is up */
  function celebrate(minutes, reward) {
    if (!root) return;
    done = { minutes: minutes, reward: reward };
    sync(true);
  }

  function sync(force) {
    if (!root) return;
    /* a new session clears the payoff line of the one that just ended */
    if (done && state.pomo.status !== 'idle') done = null;
    const clock = $('#focusClock');
    if (clock) clock.textContent = clockText();
    const sub = $('#focusSub');
    if (sub) sub.textContent = subText();
    const bar = $('#focusBar');
    if (bar) bar.style.width = ((done ? 1 : pomoProgress(pomoDisplayMs())) * 100).toFixed(1) + '%';
    const key = [state.pomo.status, pomoLength(), done ? 'done' : '',
      Photos.usingCustom() ? 'custom' : (Photos.hasCustom() ? 'file' : 'builtin')].join('|');
    if (force || key !== controlsKey) {
      controlsKey = key;
      const box = $('#focusControls');
      if (box) box.innerHTML = controlsHtml();
      const links = $('#focusLinks');
      if (links) links.innerHTML = linksHtml();
    }
  }

  return { open: open, close: close, shuffle: shuffle, refresh: refresh,
    celebrate: celebrate, sync: sync, isOpen: isOpen };
})();

/* ------------------------------- form utils ----------------------------- */

function readForm(root) {
  const out = {};
  $$('[name]', root).forEach((el) => {
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else out[el.name] = el.value;
  });
  return out;
}

function showFieldErrors(root, errors) {
  $$('.field .err', root).forEach((e) => (e.textContent = ''));
  $$('.input, .select, .textarea', root).forEach((e) => e.classList.remove('invalid'));
  Object.keys(errors || {}).forEach((key) => {
    const err = $('[data-err="' + key + '"]', root);
    if (err) err.textContent = errors[key];
    const input = $('[name="' + key + '"]', root);
    if (input) input.classList.add('invalid');
  });
  const first = Object.keys(errors || {})[0];
  if (first) {
    const input = $('[name="' + first + '"]', root);
    if (input) input.focus();
  }
}

function handleError(err) {
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors)[0];
    toast(first || 'راجع البيانات', 'error');
  } else {
    toast((err && err.message) || 'حصل خطأ', 'error');
  }
}

/* ------------------------------ small pieces ---------------------------- */

function categoryOf(id) { return CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1]; }
function priorityOf(id) { return PRIORITIES.find((p) => p.id === id) || PRIORITIES[1]; }
function productCategoryOf(id) { return PRODUCT_CATEGORIES.find((c) => c.id === id) || PRODUCT_CATEGORIES[PRODUCT_CATEGORIES.length - 1]; }

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'سهران يا';
  if (h < 12) return 'صباح الخير';
  if (h < 17) return 'نهارك سعيد';
  if (h < 21) return 'مساء الخير';
  return 'مساء الخير';
}

function todayApproved() {
  const t = dayKey();
  return state.tasks.filter((x) => x.status === 'approved' && x.approvedAt && dayKey(x.approvedAt) === t);
}

function todayEarnings() {
  const t = dayKey();
  return state.ledger.filter((e) => (e.type === 'task_reward' || e.type === 'pomo_reward') && dayKey(e.ts) === t)
    .reduce((a, e) => a + e.amount, 0);
}

function weekEarnings() {
  const start = startOfWeek().getTime();
  return state.ledger.filter((e) => (e.type === 'task_reward' || e.type === 'pomo_reward') && new Date(e.ts).getTime() >= start)
    .reduce((a, e) => a + e.amount, 0);
}

function monthEarnings() {
  const now = new Date();
  return state.ledger.filter((e) => {
    if (e.type !== 'task_reward' && e.type !== 'pomo_reward') return false;
    const d = new Date(e.ts);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((a, e) => a + e.amount, 0);
}

function statusChip(task) {
  const st = effectiveStatus(task);
  return '<span class="chip ' + st.tone + '">' + esc(st.name) + '</span>';
}

function dueChip(task) {
  if (!task.due) return '';
  const d = daysUntil(task.due);
  let tone = 'outline';
  let label = fmtDate(task.due);
  if (task.status === 'approved') return '<span class="chip outline"><svg class="ico"><use href="#i-check"/></svg>' + esc(label) + '</span>';
  if (d < 0) { tone = 'red'; label = 'متأخرة ' + Math.abs(d) + ' يوم'; }
  else if (d === 0) { tone = 'amber'; label = 'النهاردة'; }
  else if (d === 1) { tone = 'amber'; label = 'بكرة'; }
  else if (d <= 3) { tone = 'blue'; label = 'بعد ' + d + ' أيام'; }
  return '<span class="chip ' + tone + '"><svg class="ico"><use href="#i-clock"/></svg>' + esc(label) + '</span>';
}

function taskRow(task) {
  const cat = categoryOf(task.category);
  const prio = priorityOf(task.priority);
  const st = effectiveStatus(task);
  const isDone = task.status === 'approved';
  const carried = isCarriedTask(task);
  let actions = '';
  if (task.status === 'active') {
    actions += '<button class="mini-btn ok" data-act="complete-task" data-id="' + task.id + '" title="خلصتها" aria-label="تحديد كمكتملة"><svg class="ico"><use href="#i-check"/></svg></button>';
  }
  if (task.status === 'pending') {
    actions += '<button class="mini-btn warn" data-act="approve-task" data-id="' + task.id + '" title="اعتماد المكافأة" aria-label="اعتماد"><svg class="ico"><use href="#i-check"/></svg></button>';
    actions += '<button class="mini-btn" data-act="reopen-task" data-id="' + task.id + '" title="رجّعها" aria-label="إرجاع"><svg class="ico"><use href="#i-back"/></svg></button>';
  }
  actions += '<button class="mini-btn" data-act="edit-task" data-id="' + task.id + '" title="تعديل" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button>';
  return '' +
    '<article class="task ' + (isDone ? 'done ' : '') + (st.id === 'overdue' ? 'overdue ' : '') + (carried ? 'carried' : '') + '">' +
      '<div class="task-main">' +
        '<div class="task-title"><span class="prio" style="background:' + prio.color + '" title="أولوية ' + esc(prio.name) + '"></span>' + esc(task.title) + '</div>' +
        (task.desc ? '<div class="task-desc">' + esc(task.desc) + '</div>' : '') +
        '<div class="task-meta">' +
          (carried ? carriedChip(task) : '') + statusChip(task) + dueChip(task) +
          '<span class="chip outline">' + cat.emoji + ' ' + esc(cat.name) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="task-side">' +
        '<div class="task-amount">' + esc(fmtMoney(task.value, { currency: false })) + '<span class="cur"> ' + APP.currency + '</span></div>' +
        '<div class="task-actions">' + actions + '</div>' +
      '</div>' +
    '</article>';
}

function ledgerRow(e) {
  const meta = LEDGER_TYPES[e.type] || { name: 'عملية', dir: 'neutral', icon: 'i-wallet' };
  const dir = e.amount > 0 ? 'in' : (e.amount < 0 ? 'out' : 'neutral');
  const isReversed = state.ledger.some(function (x) { return x.reversalOf === e.id; });
  const canReverse = !isReversed && ['task_reward', 'pomo_reward', 'purchase', 'savings_allocate', 'savings_release'].indexOf(e.type) >= 0;
  return '' +
    '<div class="ledger-row">' +
      '<div class="ledger-ico ' + dir + '"><svg class="ico"><use href="#' + meta.icon + '"/></svg></div>' +
      '<div class="ledger-main">' +
        '<strong class="ellipsis">' + esc(e.description) + '</strong>' +
        '<span>' + esc(fmtDate(e.ts, true)) + ' · ' + esc(e.id) + '</span>' +
      '</div>' +
      '<div class="ledger-amt">' +
        '<b class="' + (e.amount > 0 ? 'pos' : 'neg') + '">' + esc(fmtMoney(e.amount, { sign: true })) + '</b>' +
        '<span>' + (isReversed ? 'معكوس' : esc(fmtMoney(e.balanceAfter))) + '</span>' +
        (canReverse ? '<button class="mini-btn" data-act="reverse-entry" data-id="' + e.id + '" title="قيد عكسي" aria-label="قيد عكسي" style="width:26px;height:26px;margin-top:4px"><svg class="ico" style="width:13px;height:13px"><use href="#i-back"/></svg></button>' : '') +
      '</div>' +
    '</div>';
}

/* --------------------------------- router ------------------------------- */

const ROUTES = ['home', 'tasks', 'pomo', 'store', 'wallet', 'more', 'stats', 'calendar', 'achievements', 'wishlist', 'notifications', 'settings', 'ledger', 'admin'];
const TAB_OF = { home: 'home', tasks: 'tasks', pomo: 'pomo', store: 'store', wallet: 'wallet', more: 'more',
  stats: 'more', calendar: 'more', achievements: 'more', wishlist: 'more', notifications: 'more',
  settings: 'more', ledger: 'wallet', admin: 'more' };

let currentRoute = 'home';
let currentParam = null;

function parseHash() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const parts = raw.split('/');
  const route = ROUTES.indexOf(parts[0]) >= 0 ? parts[0] : 'home';
  return { route: route, param: parts[1] || null };
}

function navigate(route, param) {
  location.hash = '#/' + route + (param ? '/' + param : '');
}

function render() {
  const parsed = parseHash();
  const previousRoute = currentRoute;
  currentRoute = parsed.route;
  currentParam = parsed.param;
  const view = $('#view');
  const scrollY = window.scrollY;
  view.dataset.route = currentRoute;   /* the wide-screen layout keys off the screen */
  view.innerHTML = SCREENS[currentRoute] ? SCREENS[currentRoute](currentParam) : SCREENS.home();
  view.classList.remove('screen');
  void view.offsetWidth;
  $$('.nav-item').forEach((a) => {
    a.classList.toggle('active', a.dataset.tab === TAB_OF[currentRoute]);
  });
  renderNotifBadge();
  window.scrollTo(0, Math.min(scrollY, 4));
  Focus.sync();   /* a re-render must not leave the full-screen timer stale */
  if (typeof afterRender === 'function') afterRender(currentRoute);
  /* the «اكتب فيدباك» message is a once-only one: it stays on the settings
     screen until he closes it, and leaving settings counts as having seen it */
  if (previousRoute === 'settings' && currentRoute !== 'settings') markFeedbackPromptSeen();
}

function afterRender(route) {
  if (route === 'stats') drawCharts();
  if (route === 'admin') adminLoad();
  if (route === 'pomo' || route === 'home') pomoTick();
  if (route === 'home') mountDhikr();
  else if (dhikrTimer) { clearInterval(dhikrTimer); dhikrTimer = null; }
}

/* ------------------------------- home screen ---------------------------- */

function homeScreen() {
  const lvl = levelInfo(state.stats.xp);
  const active = state.tasks.filter((t) => t.status === 'active');
  const pending = state.tasks.filter((t) => t.status === 'pending');
  const approved = state.tasks.filter((t) => t.status === 'approved');
  const overdue = state.tasks.filter(isOverdue);
  const todayDone = todayApproved();
  const todayMoney = todayEarnings();
  const dueSoon = state.tasks
    .filter((t) => t.status !== 'approved' && t.due && daysUntil(t.due) !== null && daysUntil(t.due) <= 2)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 3);
  const recent = state.ledger.slice(0, 4);
  const dayTarget = 3;
  const dayPct = clamp(Math.round((todayDone.length / dayTarget) * 100), 0, 100);

  return '' +
  '<section class="screen">' +

    /* hero */
    '<div class="hero">' +
      '<div class="hero-top">' +
        '<div class="hero-greet">' +
          '<span class="hi">' + esc(greeting()) + ' 👋</span>' +
          '<span class="name">' + esc(state.profile.name || 'يا صاحبي') + '</span>' +
          '<span class="sub">' + esc(AR_DAYS[new Date().getDay()]) + ' · ' + new Date().getDate() + ' ' + AR_MONTHS[new Date().getMonth()] + '</span>' +
        '</div>' +
        '<div class="level-pill"><span class="dot"></span>مستوى ' + lvl.level + ' · ' + esc(lvl.title) + '</div>' +
      '</div>' +
      '<div class="balance-block">' +
        '<div class="balance-label"><svg class="ico ico-sm"><use href="#i-wallet"/></svg> الرصيد المتاح</div>' +
        '<div class="balance-value">' + esc(fmtMoney(state.wallet.balance, { currency: false })) + ' <span class="cur">' + APP.currency + '</span></div>' +
        '<div class="balance-meta">' +
          '<div><span>إجمالي المكتسب</span><b style="color:#cfe8d2">' + esc(fmtMoney(state.wallet.totalEarned)) + '</b></div>' +
          '<div><span>إجمالي المشتريات</span><b style="color:#f6cabd">' + esc(fmtMoney(state.wallet.totalSpent)) + '</b></div>' +
          '<div><span>مدخر</span><b style="color:#f4dca8">' + esc(fmtMoney(state.wallet.totalSaved)) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="hero-xp">' +
        '<div class="xp-head"><span dir="ltr">' + lvl.into + ' / ' + lvl.need + ' XP</span><span>للمستوى ' + (lvl.level + 1) + '</span></div>' +
        '<div class="progress"><i style="width:' + lvl.pct + '%"></i></div>' +
      '</div>' +
      '<div class="hero-actions">' +
        '<button class="btn btn-primary" data-act="add-task"><svg class="ico"><use href="#i-plus"/></svg> مهمة جديدة</button>' +
        '<button class="btn btn-ghost" data-act="goto" data-id="store"><svg class="ico"><use href="#i-store"/></svg> المتجر</button>' +
      '</div>' +
    '</div>' +

    /* widgets */
    widgetsSection() +

    /* dhikr / Qur'an card */
    dhikrCardHTML() +

    /* tiles */
    '<div class="tiles">' +
      '<div class="tile"><div class="tile-ico green"><svg class="ico"><use href="#i-check"/></svg></div><b>' + approved.length + '</b><span>مهام مكتملة</span></div>' +
      '<div class="tile"><div class="tile-ico blue"><svg class="ico"><use href="#i-tasks"/></svg></div><b>' + (active.length + pending.length) + '</b><span>مهام متبقية</span></div>' +
      '<div class="tile"><div class="tile-ico amber"><svg class="ico"><use href="#i-flame"/></svg></div><b>' + state.stats.streak + '</b><span>يوم متتالي</span></div>' +
      '<div class="tile"><div class="tile-ico"><svg class="ico"><use href="#i-trend"/></svg></div><b>' + esc(fmtMoney(todayMoney, { currency: false })) + '</b><span>مكسب النهاردة</span></div>' +
    '</div>' +

    /* today summary */
    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> ملخص النهاردة</h3>' +
        '<span class="chip ' + (dayPct >= 100 ? 'green' : 'outline') + '">' + todayDone.length + ' / ' + dayTarget + ' مهام</span></div>' +
      '<div class="progress ' + (dayPct >= 100 ? 'green' : '') + '"><i style="width:' + dayPct + '%"></i></div>' +
      '<div class="row between" style="margin-top:10px">' +
        '<span class="tiny muted">' + (dayPct >= 100 ? 'هدف النهاردة اتحقق 🎉' : 'فاضل ' + Math.max(0, dayTarget - todayDone.length) + ' مهام لهدف النهاردة') + '</span>' +
        (overdue.length ? '<span class="chip red">' + overdue.length + ' متأخرة</span>' : '<span class="chip green">مفيش تأخير</span>') +
      '</div>' +
      (pending.length ? '<div class="note warn" style="margin-top:10px">عندك ' + pending.length + ' مهمة مستنية اعتماد. <button class="link-btn" data-act="goto" data-id="tasks" style="padding:0">روح للمهام</button></div>' : '') +
    '</div>' +

    /* due soon */
    (dueSoon.length ?
      '<div class="card">' +
        '<div class="card-head"><h3><svg class="ico"><use href="#i-clock"/></svg> مستعجل</h3>' +
        '<button class="link-btn" data-act="goto" data-id="calendar">التقويم<svg class="ico"><use href="#i-back"/></svg></button></div>' +
        '<div class="list">' + dueSoon.map(taskRow).join('') + '</div>' +
      '</div>' : '') +

    /* recent ledger */
    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-wallet"/></svg> أحدث العمليات</h3>' +
        '<button class="link-btn" data-act="goto" data-id="ledger">الكل<svg class="ico"><use href="#i-back"/></svg></button></div>' +
      (recent.length ? '<div class="ledger">' + recent.map(ledgerRow).join('') + '</div>'
        : '<div class="empty"><svg class="ico"><use href="#i-wallet"/></svg><strong>لسه مفيش عمليات</strong><p>أول ما تعتمد مهمة، المكافأة هتظهر هنا.</p></div>') +
    '</div>' +

  '</section>';
}

/* -------------------------------- widgets ------------------------------- */
/*
   In-app widget cards: small glanceable panels on the home screen, in the app
   palette. They live inside إنجاز — they are not Android home-screen widgets and
   nothing in the UI claims they are.
*/

const WIDGETS = [
  { id: 'pomo',    name: 'بومو',          icon: 'i-timer',  sub: 'مؤقت تركيز بمكافأة' },
  { id: 'tasks',   name: 'مهام النهاردة', icon: 'i-tasks',  sub: 'اللي خلص واللي فاضل' },
  { id: 'balance', name: 'الرصيد',        icon: 'i-wallet', sub: 'رصيدك ومكسب النهاردة' },
  { id: 'streak',  name: 'السلسلة',       icon: 'i-flame',  sub: 'أيام متتالية' }
];

function widgetEnabled(id) { return (state.settings.widgets || []).indexOf(id) >= 0; }

function widgetCard(id) {
  if (id === 'pomo') {
    const ms = pomoDisplayMs();
    const running = state.pomo.status === 'running';
    const minutes = pomoSessionMinutes();
    const pay = state.pomo.rewardCents || pomoPayFor(minutes);
    return '' +
      '<div class="widget widget-pomo" data-act="goto" data-id="pomo" role="button" tabindex="0">' +
        '<div class="w-head"><span class="w-ico"><svg class="ico"><use href="#i-timer"/></svg></span>' +
          '<span class="w-name">Pomo</span>' +
          '<span class="chip ' + (running ? 'green' : 'outline') + ' w-chip">' + pomoStatusName() + '</span></div>' +
        '<div class="w-clock" id="pomoWidgetClock" dir="ltr">' + pomoClock(ms) + '</div>' +
        '<div class="w-sub">' + minutes + ' دقيقة = ' + esc(fmtMoney(pay)) + '</div>' +
        '<button class="widget-btn" data-act="pomo-toggle">' + (running ? 'إيقاف مؤقت' : (state.pomo.status === 'paused' ? 'كمّل' : 'ابدأ')) + '</button>' +
      '</div>';
  }
  if (id === 'tasks') {
    const list = state.tasks.filter(isTodayListTask);
    const done = list.filter(function (t) { return t.status === 'approved'; }).length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    return '' +
      '<div class="widget" data-act="goto" data-id="tasks" role="button" tabindex="0">' +
        '<div class="w-head"><span class="w-ico"><svg class="ico"><use href="#i-tasks"/></svg></span>' +
          '<span class="w-name">مهام النهاردة</span></div>' +
        '<div class="w-big">' + done + '<span class="w-of"> / ' + list.length + '</span></div>' +
        '<div class="progress w-progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="w-sub">' + (list.length ? 'فاضل ' + Math.max(0, list.length - done) + ' مهمة' : 'اكتب أول مهمة للنهاردة') + '</div>' +
      '</div>';
  }
  if (id === 'balance') {
    return '' +
      '<div class="widget" data-act="goto" data-id="wallet" role="button" tabindex="0">' +
        '<div class="w-head"><span class="w-ico"><svg class="ico"><use href="#i-wallet"/></svg></span>' +
          '<span class="w-name">الرصيد</span></div>' +
        '<div class="w-big">' + esc(fmtMoney(state.wallet.balance, { currency: false })) + '<span class="w-of"> ' + APP.currency + '</span></div>' +
        '<div class="w-sub">مكسب النهاردة ' + esc(fmtMoney(todayEarnings())) + '</div>' +
      '</div>';
  }
  if (id === 'streak') {
    return '' +
      '<div class="widget" data-act="goto" data-id="stats" role="button" tabindex="0">' +
        '<div class="w-head"><span class="w-ico"><svg class="ico"><use href="#i-flame"/></svg></span>' +
          '<span class="w-name">السلسلة</span></div>' +
        '<div class="w-big">' + state.stats.streak + '<span class="w-of"> يوم</span></div>' +
        '<div class="w-sub">أطول سلسلة ' + state.stats.bestStreak + ' يوم</div>' +
      '</div>';
  }
  return '';
}

function widgetsSection() {
  const on = WIDGETS.filter(function (w) { return widgetEnabled(w.id); });
  return '' +
    '<div class="widgets-block">' +
      '<div class="widgets-head">' +
        '<h3><svg class="ico"><use href="#i-spark"/></svg> الودجات</h3>' +
        '<button class="link-btn" data-act="widgets">' + (on.length ? 'تعديل' : 'ضيف ودجت') + '<svg class="ico"><use href="#i-back"/></svg></button>' +
      '</div>' +
      (on.length
        ? '<div class="widgets">' + on.map(function (w) { return widgetCard(w.id); }).join('') + '</div>'
        : '<div class="card tight"><p class="tiny muted" style="margin:0">مفيش ودجات ظاهرة. دوس «ضيف ودجت» واختار اللي تحبه.</p></div>') +
    '</div>';
}

function widgetToggleRows() {
  return WIDGETS.map(function (w) {
    const on = widgetEnabled(w.id);
    return '<button class="switch-row" data-act="toggle-widget" data-id="' + w.id + '">' +
      '<span class="mi-ico"><svg class="ico"><use href="#' + w.icon + '"/></svg></span>' +
      '<span class="switch-txt"><b>' + esc(w.name) + '</b><span>' + esc(w.sub) + '</span></span>' +
      '<span class="switch ' + (on ? 'on' : '') + '" aria-hidden="true"><i></i></span>' +
    '</button>';
  }).join('');
}


/* ------------------------- dhikr card (home) ---------------------------- */

/* Advance the opening selection once per app load; later renders keep the
   same in-memory index, while the existing timer can rotate it quietly. */
const DHIKR_OPEN_KEY = APP.dbName + ':dhikr-open-index';
function firstDhikrForOpen() {
  try {
    const previous = localStorage.getItem(DHIKR_OPEN_KEY);
    const previousIndex = previous === null ? -1 : Number(previous);
    const next = Number.isInteger(previousIndex) && previousIndex >= 0 && previousIndex < DHIKR.length
      ? (previousIndex + 1) % DHIKR.length
      : 0;
    localStorage.setItem(DHIKR_OPEN_KEY, String(next));
    return next;
  } catch (e) {
    return (new Date().getDate() + Math.floor(new Date().getHours() / 6)) % DHIKR.length;
  }
}
let dhikrIndex = firstDhikrForOpen();
let dhikrTimer = null;

function dhikrOrnament() {
  return '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">' +
    '<path d="M50 3 62.5 26.5 88 21 78.5 45.5 97 62 73 69.5 74.5 95 50 82.5 25.5 95 27 69.5 3 62 21.5 45.5 12 21 37.5 26.5Z"/>' +
    '<circle cx="50" cy="50" r="17"/>' +
  '</svg>';
}

function dhikrInnerHTML() {
  const idx = dhikrIndex % DHIKR.length;
  const item = DHIKR[idx];
  const dots = DHIKR.map(function (_, i) {
    return '<button class="dhikr-dot' + (i === idx ? ' on' : '') + '" data-dhikr="' + i + '" aria-label="ذكر ' + (i + 1) + '"></button>';
  }).join('');
  return '' +
    '<div class="dhikr-top">' +
      '<span class="dhikr-label"><svg class="ico"><use href="#i-spark"/></svg>' + (item.kind === 'quran' ? 'آية اليوم' : 'ذكر اليوم') + '</span>' +
      '<span class="dhikr-count">' + (idx + 1) + ' / ' + DHIKR.length + '</span>' +
    '</div>' +
    '<div class="dhikr-body">' +
      '<p class="dhikr-text">' + esc(item.text) + '</p>' +
      '<cite class="dhikr-src">' + esc(item.src) + '</cite>' +
    '</div>' +
    '<div class="dhikr-dots">' + dots + '</div>';
}

function dhikrCardHTML() {
  return '' +
    '<section class="dhikr" id="dhikrCard" aria-label="آية وذكر">' +
      '<div class="dhikr-orn" aria-hidden="true">' + dhikrOrnament() + '</div>' +
      '<div class="dhikr-inner" id="dhikrInner">' + dhikrInnerHTML() + '</div>' +
    '</section>';
}

function swapDhikr() {
  const inner = $('#dhikrInner');
  if (!inner) return;
  inner.classList.add('fade');
  setTimeout(function () {
    const el = $('#dhikrInner');
    if (!el) return;
    el.innerHTML = dhikrInnerHTML();
    el.classList.remove('fade');
  }, 260);
}

function mountDhikr() {
  if (dhikrTimer) { clearInterval(dhikrTimer); dhikrTimer = null; }
  const card = $('#dhikrCard');
  if (!card) return;
  card.addEventListener('click', function (ev) {
    const dot = ev.target.closest('[data-dhikr]');
    if (!dot) return;
    dhikrIndex = Number(dot.dataset.dhikr) || 0;
    swapDhikr();
  });
  /* a quiet rotation, never a notification: only while the home screen is up
     and the app is in the foreground */
  dhikrTimer = setInterval(function () {
    if (document.hidden || currentRoute !== 'home' || !$('#dhikrCard')) return;
    dhikrIndex = (dhikrIndex + 1) % DHIKR.length;
    swapDhikr();
  }, 45000);
}

/* --------------------------- quick add / fab wiring --------------------- */

document.addEventListener('click', function (ev) {
  if (ev.target.closest('.nav-item, .menu-item, .btn, .mini-btn, .link-btn, .buy-btn, .widget-btn, [data-act]')) Sound.play('tap');
  const closer = ev.target.closest('[data-close-modal]');
  if (closer) { ev.preventDefault(); closeModal(); return; }
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id || null;
  if (HANDLERS[act]) {
    ev.preventDefault();
    HANDLERS[act](id, el, ev);
  }
});

/* the Pomo length slider: live while the thumb moves, saved once he lets go */
document.addEventListener('input', function (ev) {
  if (!ev.target || ev.target.id !== 'pomoRange') return;
  pomoLengthPreview(Number(ev.target.value));
});
/* his own voice file, picked from the device */
document.addEventListener('change', function (ev) {
  if (!ev.target || ev.target.id !== 'voiceFileInput') return;
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (file) saveCustomVoice(file);
});
/* his own photo, picked from the device, for the full-screen focus view */
document.addEventListener('change', function (ev) {
  if (!ev.target || ev.target.id !== 'focusPhotoInput') return;
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (file) saveCustomFocusPhoto(file);
});
/* Esc closes the focus view (a dialog over it closes first) */
document.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Escape' || !Focus.isOpen()) return;
  const modal = $('#modalRoot');
  if (modal && !modal.hidden) return;
  Focus.close();
});
document.addEventListener('change', function (ev) {
  const el = ev.target;
  if (!el || !el.getAttribute || !el.getAttribute('data-time')) return;
  const id = el.getAttribute('data-time');
  const hEl = document.getElementById(id + '-h');
  const pEl = document.getElementById(id + '-p');
  if (!hEl || !pEl) return;
  let h = Number(hEl.value) % 12;
  if (pEl.value === 'pm') h += 12;
  HANDLERS['push-time'](id, h);
});
document.addEventListener('change', function (ev) {
  if (!ev.target || ev.target.id !== 'pomoRange') return;
  const next = clamp(Math.round(Number(ev.target.value)), POMO.minMinutes, POMO.maxMinutes);
  try {
    commit('pomo-length', function () { state.settings.pomoMinutes = next; });
    render();
  } catch (err) { handleError(err); }
});
/* ==========================================================================
   app.js (4/6) — action handlers, task form, tasks screen
   ========================================================================== */

const HANDLERS = {};

let taskFilter = 'all';
let storeFilter = 'all';
let storeManage = false;
let ledgerFilter = 'all';
let calCursor = new Date();
let calSelected = dayKey();

HANDLERS.goto = function (id) {
  if (id) navigate(id);
};

/* ------------------------------ task form ------------------------------- */

function taskFormModal(task) {
  const isEdit = !!task;
  const t = task || { title: '', desc: '', value: '', due: dayKey(), priority: 'medium', category: 'other' };
  const body = '' +
    '<form id="taskForm" novalidate>' +
      '<div class="field"><label for="t-title">اسم المهمة</label>' +
        '<input class="input" id="t-title" name="title" maxlength="90" placeholder="مثال: أخلّص فصل الرياضيات" value="' + esc(t.title) + '">' +
        '<span class="err" data-err="title"></span></div>' +
      '<div class="field"><label for="t-desc">وصف (اختياري)</label>' +
        '<textarea class="textarea" id="t-desc" name="desc" maxlength="400" placeholder="تفاصيل صغيرة تساعدك">' + esc(t.desc || '') + '</textarea>' +
        '<span class="err" data-err="desc"></span></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="t-value">القيمة (' + APP.currency + ')</label>' +
          '<input class="input" id="t-value" name="value" type="number" inputmode="decimal" step="0.5" min="0.5" placeholder="10" value="' + (t.value ? fromCents(t.value) : '') + '">' +
          '<span class="err" data-err="value"></span></div>' +
        '<div class="field"><label for="t-due">الموعد النهائي</label>' +
          '<input class="input" id="t-due" name="due" type="date" value="' + esc(t.due || '') + '">' +
          '<span class="err" data-err="due"></span></div>' +
      '</div>' +
      '<div class="field"><label for="t-prio">الأولوية</label>' +
        '<select class="select" id="t-prio" name="priority">' +
          PRIORITIES.map((p) => '<option value="' + p.id + '"' + (t.priority === p.id ? ' selected' : '') + '>' + p.name + '</option>').join('') +
        '</select></div>' +
      '<div class="field"><label for="t-cat">التصنيف</label>' +
        '<select class="select" id="t-cat" name="category">' +
          CATEGORIES.map((c) => '<option value="' + c.id + '"' + (t.category === c.id ? ' selected' : '') + '>' + c.emoji + ' ' + c.name + '</option>').join('') +
        '</select></div>' +
      (isEdit ? '' : '<div class="note">المكافأة بتتحسب مرة واحدة بس، ولما تعتمد المهمة.</div>') +
    '</form>';

  const footer = '' +
    '<button class="btn btn-ghost" data-close-modal>إلغاء</button>' +
    '<button class="btn btn-primary" id="taskSave">' + (isEdit ? 'حفظ التعديلات' : 'إضافة المهمة') + '</button>' +
    (isEdit ? '<button class="btn btn-danger" data-act="delete-task" data-id="' + task.id + '" title="حذف"><svg class="ico"><use href="#i-trash"/></svg></button>' : '');

  openModal({
    title: isEdit ? 'تعديل المهمة' : 'مهمة جديدة',
    body: body,
    footer: footer,
    onMount: function (root, foot) {
      const submit = function () {
        const form = $('#taskForm', root);
        const data = readForm(form);
        try {
          commit('save-task', function () {
            if (isEdit) updateTask(task.id, data);
            else createTask(data);
          });
          closeModal();
          toast(isEdit ? 'اتعدّلت المهمة' : 'اتضافت المهمة: ' + data.title, 'success');
          render();
        } catch (err) {
          if (err.name === 'ValidationError') showFieldErrors(form, err.errors);
          handleError(err);
        }
      };
      $('#taskSave', foot).addEventListener('click', submit);
      $('#taskForm', root).addEventListener('submit', function (e) { e.preventDefault(); submit(); });
      $('#taskForm', root).addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); submit(); }
      });
    }
  });
}

HANDLERS['add-task'] = function () { taskFormModal(null); };
HANDLERS['edit-task'] = function (id) {
  const t = state.tasks.find((x) => x.id === id);
  if (t) taskFormModal(t);
};
HANDLERS['delete-task'] = function (id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  confirmDialog({
    title: 'حذف المهمة؟',
    message: 'هتحذف «' + t.title + '» نهائيًا.',
    note: t.status === 'approved' ? 'المهمة دي معتمدة — المكافأة اللي اتضافت للرصيد هتفضل في السجل المالي.' : '',
    danger: true,
    confirmText: 'احذف'
  }).then(function (ok) {
    if (!ok) return;
    try {
      commit('delete-task', function () { deleteTask(id); });
      closeModal();
      toast('اتحذفت المهمة', 'info');
      render();
    } catch (err) { handleError(err); }
  });
};
HANDLERS['complete-task'] = function (id) {
  try {
    commit('complete', function () { completeTask(id); });
    const t = state.tasks.find((x) => x.id === id);
    Sound.play('done');
    toast('خلصتها! «' + t.title + '» مستنية الاعتماد', 'success');
    render();
  } catch (err) { handleError(err); }
};
HANDLERS['reopen-task'] = function (id) {
  try {
    commit('reopen', function () { reopenTask(id); });
    toast('رجعت قيد التنفيذ', 'info');
    render();
  } catch (err) { handleError(err); }
};
HANDLERS['approve-task'] = function (id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  openModal({
    title: 'اعتماد المكافأة',
    body: '' +
      '<div class="sum"><span>المهمة</span><b>' + esc(t.title) + '</b></div>' +
      '<div class="sum"><span>المكافأة</span><b class="pos">+' + esc(fmtMoney(t.value)) + '</b></div>' +
      '<div class="sum"><span>الرصيد الحالي</span><b>' + esc(fmtMoney(state.wallet.balance)) + '</b></div>' +
      '<div class="sum"><span>الرصيد بعد الاعتماد</span><b class="pos">' + esc(fmtMoney(state.wallet.balance + t.value)) + '</b></div>' +
      '<div class="note" style="margin-top:12px">الاعتماد بيصرف المكافأة مرة واحدة بس. مفيش اعتماد تاني لنفس المهمة.</div>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="doApprove">اعتمد واصرف</button>',
    onMount: function (root, foot) {
      $('#doApprove', foot).addEventListener('click', function () {
        try {
          let res;
          commit('approve', function () { res = approveTask(id); });
          closeModal();
          Sound.play('reward');
          toast('اتضاف ' + fmtMoney(res.entry.amount) + ' للرصيد', 'success');
          render();
        } catch (err) {
          closeModal();
          handleError(err);
          render();
        }
      });
    }
  });
};
HANDLERS['filter-tasks'] = function (id) { taskFilter = id || 'all'; render(); };

/* ------------------------------ day boundary ---------------------------- */
/*
   The tasks screen is a daily list:
     · what was written today — everything, open or finished;
     · anything from an earlier day that is still open, carried up with a
       «متأجل» badge so it is obvious it came from a previous day;
     · what was finished today stays visible today, then drops into the log.
   Everything finished on an earlier day lives in the سجل card below the list.
   `todayKey` is the day the screen is on. watchDayBoundary() moves it when the
   clock passes midnight, so the app rolls over by itself, without a reload.
*/

let todayKey = dayKey();
let historyOpen = false;
let dayWatchTimer = null;

/** the day a task was finished (approved), or null while it is still open */
function taskDoneDay(t) {
  if (!t || t.status !== 'approved') return null;
  return dayKey(t.approvedAt || t.completedAt || t.createdAt);
}

/** the day a task was written */
function writtenDay(t) { return dayKey(t.createdAt); }

/** an open task from an earlier day, carried up into today's list */
function isCarriedTask(t) {
  return writtenDay(t) !== todayKey && t.status !== 'approved';
}

/** belongs in today's list: written today, still open, or finished today */
function isTodayListTask(t) {
  if (writtenDay(t) === todayKey) return true;
  if (t.status !== 'approved') return true;
  return taskDoneDay(t) === todayKey;
}

/** finished on an earlier day: belongs in the log, not in today's list */
function isHistoryTask(t) {
  return t.status === 'approved' && taskDoneDay(t) !== todayKey;
}

function checkDayBoundary() {
  const k = dayKey();
  if (k === todayKey) return false;
  todayKey = k;
  historyOpen = false;
  if (currentRoute === 'tasks' || currentRoute === 'home') render();
  return true;
}

function watchDayBoundary() {
  if (dayWatchTimer) clearInterval(dayWatchTimer);
  dayWatchTimer = setInterval(checkDayBoundary, 30 * 1000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) checkDayBoundary();
  });
  window.addEventListener('focus', checkDayBoundary);
}

function carriedChip(task) {
  const days = Math.max(1, Math.round((startOfDay().getTime() - startOfDay(task.createdAt).getTime()) / 86400000));
  const from = days === 1 ? 'من إمبارح' : 'من ' + fmtDate(task.createdAt);
  return '<span class="chip carried" title="مهمة من يوم فات ولسه ماخلصتش">' +
    '<svg class="ico"><use href="#i-clock"/></svg>متأجل · ' + esc(from) + '</span>';
}

function historyRow(t) {
  const cat = categoryOf(t.category);
  const when = new Date(t.approvedAt || t.completedAt || t.createdAt);
  const time = pad2(when.getHours()) + ':' + pad2(when.getMinutes());
  return '' +
    '<div class="ledger-row hist-row">' +
      '<div class="ledger-ico neutral hist-ico">' + cat.emoji + '</div>' +
      '<div class="ledger-main">' +
        '<strong class="ellipsis">' + esc(t.title) + '</strong>' +
        '<span>' + esc(cat.name) + ' · ' + time + '</span>' +
      '</div>' +
      '<div class="ledger-amt">' +
        '<b>' + esc(fmtMoney(t.value, { currency: false })) + '</b>' +
        '<span>' + APP.currency + '</span>' +
      '</div>' +
    '</div>';
}

function historySection(history) {
  if (!history.length) return '';
  const groups = {};
  history.forEach(function (t) {
    const k = taskDoneDay(t);
    (groups[k] = groups[k] || []).push(t);
  });
  const days = Object.keys(groups).sort().reverse();
  const shown = historyOpen ? days.slice(0, 60) : days.slice(0, 3);

  const dayBlock = function (k) {
    const items = groups[k].slice().sort(function (a, b) {
      return new Date(b.approvedAt || b.completedAt || b.createdAt) - new Date(a.approvedAt || a.completedAt || a.createdAt);
    });
    const d = new Date(k + 'T12:00:00');
    const sum = items.reduce(function (a, t) { return a + t.value; }, 0);
    return '' +
      '<div class="hist-day">' +
        '<div class="hist-day-head">' +
          '<span>' + esc(AR_DAYS[d.getDay()]) + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + '</span>' +
          '<span class="tiny muted">' + items.length + ' مهمة · ' + esc(fmtMoney(sum)) + '</span>' +
        '</div>' +
        items.map(historyRow).join('') +
      '</div>';
  };

  let toggle = '';
  if (historyOpen && days.length > 3) {
    toggle = '<button class="btn btn-ghost btn-sm btn-block" data-act="toggle-history" style="margin-top:10px">اطوي السجل</button>';
  } else if (!historyOpen && days.length > 3) {
    toggle = '<button class="btn btn-ghost btn-sm btn-block" data-act="toggle-history" style="margin-top:10px">اعرض السجل كله (' + days.length + ' يوم)</button>';
  }

  return '' +
    '<div class="card" id="historyCard">' +
      '<div class="card-head">' +
        '<h3><svg class="ico"><use href="#i-clock"/></svg> السجل</h3>' +
        '<span class="chip outline">' + history.length + ' مهمة</span>' +
      '</div>' +
      '<p class="tiny muted" style="margin:-6px 0 4px">كل مهمة خلصتها في يوم فات بتتحفظ هنا.</p>' +
      shown.map(dayBlock).join('') +
      toggle +
    '</div>';
}

HANDLERS['toggle-history'] = function () {
  historyOpen = !historyOpen;
  render();
  const card = $('#historyCard');
  if (card) window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 70);
};

/* -------------------------------- pomodoro ------------------------------ */
/*
   25 minutes pays 10 ج.م, the hour is 20 ج.م, so the rate is 20 per hour.
   The session ends on a wall-clock deadline (not on a tick counter), so a
   backgrounded tab that throttles timers still finishes on time. Only a session
   that runs to the end pays: reset, pause-forever or closing the app pays nothing.
*/

function pomoRemaining() {
  const p = state.pomo || {};
  if (p.status === 'running' && p.endsAt) return Math.max(0, new Date(p.endsAt).getTime() - Date.now());
  return Math.max(0, p.remainingMs || 0);
}

/** the length he picked, clamped to what the app offers */
function pomoLength() {
  const m = Math.round(Number(state.settings.pomoMinutes));
  return isFinite(m) ? clamp(m, POMO.minMinutes, POMO.maxMinutes) : POMO.defaultMinutes;
}

/** the length the dial is about: a live session keeps its own, an idle one follows the picker */
function pomoSessionMinutes() {
  const p = state.pomo || {};
  if (p.minutes) return p.minutes;
  return pomoLength();
}

function pomoSessionTotalMs() {
  const p = state.pomo || {};
  return p.totalMs > 0 ? p.totalMs : pomoSessionMinutes() * 60000;
}

/* what the dial shows: a fresh session reads the chosen length, not 00:00 */
function pomoDisplayMs() {
  const ms = pomoRemaining();
  if (ms > 0) return ms;
  return state.pomo.status === 'idle' ? pomoLength() * 60000 : 0;
}

function pomoClock(ms) {
  const total = Math.ceil(ms / 1000);
  return pad2(Math.floor(total / 60)) + ':' + pad2(total % 60);
}

function pomoProgress(ms) {
  return clamp(1 - ms / pomoSessionTotalMs(), 0, 1);
}

function pomoTodaySessions() {
  const k = dayKey();
  return state.ledger.filter(function (e) {
    return e.type === 'pomo_reward' && !e.reversalOf && dayKey(e.ts) === k;
  }).length;
}

function pomoTodayEarned() {
  const k = dayKey();
  return state.ledger.filter(function (e) {
    return e.type === 'pomo_reward' && dayKey(e.ts) === k;
  }).reduce(function (a, e) { return a + e.amount; }, 0);
}

function pomoStatusName() {
  const st = state.pomo.status;
  if (st === 'running') return 'شغال';
  if (st === 'paused') return 'موقّف مؤقتًا';
  return 'جاهز';
}

function pomoStart() {
  commit('pomo-start', function () {
    const p = state.pomo;
    if (p.status === 'running') return;
    /* resuming keeps the paused session's own length and pay; a fresh session
       takes the length picked right now and locks it in */
    if (!(p.remainingMs > 0)) {
      p.minutes = pomoLength();
      p.totalMs = p.minutes * 60000;
      p.rewardCents = pomoPayFor(p.minutes);
      p.remainingMs = p.totalMs;
    }
    if (!p.minutes) { p.minutes = pomoLength(); p.rewardCents = pomoPayFor(p.minutes); }
    if (!(p.totalMs > 0)) p.totalMs = p.remainingMs;
    const remaining = p.remainingMs;
    p.status = 'running';
    p.remainingMs = remaining;
    p.endsAt = new Date(Date.now() + remaining).toISOString();
    if (!p.sessionId) p.sessionId = newId('pomo');
  });
}

function pomoPause() {
  commit('pomo-pause', function () {
    const p = state.pomo;
    if (p.status !== 'running') return;
    p.remainingMs = pomoRemaining();
    p.status = 'paused';
    p.endsAt = null;
  });
}

/* resetting or abandoning a session never pays anything */
function pomoReset() {
  commit('pomo-reset', function () {
    state.pomo = { status: 'idle', endsAt: null, remainingMs: 0, sessionId: null,
      minutes: null, totalMs: null, rewardCents: null, lastDoneAt: state.pomo.lastDoneAt || null };
  });
}

/** a session that ran to the end: pays once per session, never twice */
function pomoFinish() {
  const p = state.pomo;
  if (p.status !== 'running') return; /* nothing to pay for an idle session */
  const sid = p.sessionId || newId('pomo');
  const minutes = p.minutes || pomoLength();
  const reward = p.rewardCents || pomoPayFor(minutes);
  let paid = 0;
  commit('pomo-finish', function () {
    const already = state.ledger.some(function (e) { return e.type === 'pomo_reward' && e.refId === sid; });
    if (!already) {
      postLedger({
        type: 'pomo_reward',
        amount: reward,
        refType: 'pomo',
        refId: sid,
        description: 'بومودورو ' + minutes + ' دقيقة'
      });
      paid = reward;
    }
    addXp(Math.max(1, Math.round((POMO.xp * minutes) / POMO.defaultMinutes)), 'pomo');
    p.status = 'idle';
    p.endsAt = null;
    p.remainingMs = 0;
    p.sessionId = null;
    p.minutes = null;
    p.totalMs = null;
    p.rewardCents = null;
    p.lastDoneAt = new Date().toISOString();
    notify('reward', 'خلصت جلسة بومودورو 🍅',
      minutes + ' دقيقة تركيز = ' + fmtMoney(reward) + ' اتحطوا في رصيدك.');
  });
  pushLocalNotify('خلصت جلسة بومودورو 🍅', minutes + ' دقيقة = ' + fmtMoney(reward) + ' في رصيدك.', 'pomo');
  if (paid) {
    Sound.play('pomo');
    toast('خلصت ' + minutes + ' دقيقة تركيز! +' + fmtMoney(paid) + ' في الرصيد', 'success');
    /* the chime rings first, then his own clip, so the two do not talk over each other */
    Voice.playSessionEnd(700);
    Focus.celebrate(minutes, paid);   /* the full-screen timer shows the payoff too */
  }
  if (currentRoute === 'pomo' || currentRoute === 'home') render();
}

/* 250ms is enough for a seconds clock and cheap enough to leave running */
function pomoTick() {
  const p = state.pomo;
  if (!p) return;
  if (p.status === 'running' && pomoRemaining() <= 0) { pomoFinish(); return; }
  const ms = pomoDisplayMs();
  const clock = $('#pomoClock');
  if (clock) clock.textContent = pomoClock(ms);
  const bar = $('#pomoRingBar');
  if (bar) {
    const r = Number(bar.getAttribute('r')) || 76;
    const c = 2 * Math.PI * r;
    const prog = pomoProgress(ms);
    bar.setAttribute('stroke-dashoffset', (c * (1 - prog)).toFixed(1));
    bar.style.opacity = prog > 0 ? '1' : '0';
  }
  const wClock = $('#pomoWidgetClock');
  if (wClock) wClock.textContent = pomoClock(ms);
  const wBar = $('#pomoWidgetBar');
  if (wBar) {
    const r = Number(wBar.getAttribute('r')) || 26;
    const c = 2 * Math.PI * r;
    wBar.setAttribute('stroke-dashoffset', (c * (1 - pomoProgress(ms))).toFixed(1));
  }
  Focus.sync();   /* the full-screen timer follows the same tick, when it is open */
}

let pomoTimer = null;
function watchPomo() {
  if (pomoTimer) clearInterval(pomoTimer);
  pomoTimer = setInterval(pomoTick, 250);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pomoTick(); });
  window.addEventListener('focus', pomoTick);
}

function pomoRing(progress, id, r, extraClass) {
  const c = 2 * Math.PI * r;
  return '<svg class="pomo-ring ' + (extraClass || '') + '" viewBox="0 0 180 180" aria-hidden="true">' +
    '<circle class="pomo-track" cx="90" cy="90" r="' + r + '"/>' +
    '<circle class="pomo-bar" id="' + id + '" cx="90" cy="90" r="' + r + '"' +
      ' stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - progress)).toFixed(1) + '"' +
      (progress <= 0 ? ' style="opacity:0"' : '') + '/>' +
  '</svg>';
}

function pomoLengthCard(len) {
  const pay = pomoPayFor(len);
  const fill = Math.round(((len - POMO.minMinutes) / (POMO.maxMinutes - POMO.minMinutes)) * 100);
  return '' +
  '<div class="card pomo-len">' +
    '<div class="card-head"><h3><svg class="ico"><use href="#i-clock"/></svg> مدة الجلسة</h3>' +
      '<span class="chip outline">' + POMO.minMinutes + '–' + POMO.maxMinutes + ' دقيقة</span></div>' +
    '<div class="pomo-len-row" dir="ltr">' +
      '<button class="len-step" data-act="pomo-len-step" data-id="-' + POMO.stepMinutes + '" aria-label="قلّل ' + POMO.stepMinutes + ' دقايق">−</button>' +
      '<div class="pomo-len-val"><b id="pomoLenVal" dir="ltr">' + len + '</b><span>دقيقة</span></div>' +
      '<button class="len-step" data-act="pomo-len-step" data-id="' + POMO.stepMinutes + '" aria-label="زوّد ' + POMO.stepMinutes + ' دقايق">+</button>' +
    '</div>' +
    '<input class="pomo-range" id="pomoRange" type="range" dir="ltr" min="' + POMO.minMinutes + '" max="' + POMO.maxMinutes + '" step="1" value="' + len + '"' +
      ' style="--fill:' + fill + '%" aria-label="مدة الجلسة بالدقايق">' +
    '<div class="pomo-scale" dir="ltr"><span>' + POMO.minMinutes + '</span><span>60</span><span>' + POMO.maxMinutes + '</span></div>' +
    '<div class="pomo-pay" id="pomoPay">الجلسة دي = <b>' + esc(fmtMoney(pay)) + '</b> <span class="tiny muted">(' + esc(fmtMoney(POMO.ratePerHour)) + ' للساعة)</span></div>' +
    '<div class="pomo-presets">' + POMO.presets.map(function (m) {
      return '<button class="preset' + (m === len ? ' active' : '') + '" data-act="pomo-len-set" data-id="' + m + '">' + m + '</button>';
    }).join('') + '</div>' +
  '</div>';
}

/** live preview while the slider thumb is moving; nothing is saved until he lets go */
function pomoLengthPreview(minutes) {
  const m = clamp(Math.round(Number(minutes) || POMO.defaultMinutes), POMO.minMinutes, POMO.maxMinutes);
  state.settings.pomoMinutes = m; /* in memory only, so the running tick follows the thumb */
  const val = $('#pomoLenVal');
  if (val) val.textContent = m;
  const pay = $('#pomoPay');
  if (pay) pay.innerHTML = 'الجلسة دي = <b>' + esc(fmtMoney(pomoPayFor(m))) + '</b> <span class="tiny muted">(' + esc(fmtMoney(POMO.ratePerHour)) + ' للساعة)</span>';
  const label = $('#pomoStartLabel');
  if (label) label.textContent = 'ابدأ جلسة ' + m + ' دقيقة';
  const sub = $('#pomoClockSub');
  if (sub) sub.textContent = m + ' دقيقة';
  const clock = $('#pomoClock');
  if (clock) clock.textContent = pomoClock(m * 60000);
  const range = $('#pomoRange');
  if (range) range.style.setProperty('--fill', Math.round(((m - POMO.minMinutes) / (POMO.maxMinutes - POMO.minMinutes)) * 100) + '%');
  $$('.pomo-presets .preset').forEach(function (b) { b.classList.toggle('active', Number(b.dataset.id) === m); });
}

function pomoScreen() {
  const p = state.pomo;
  const ms = pomoDisplayMs();
  const running = p.status === 'running';
  const idle = p.status === 'idle';
  const sessions = pomoTodaySessions();
  const earned = pomoTodayEarned();
  const len = pomoLength();
  const sessionMin = pomoSessionMinutes();
  const sessionPay = p.rewardCents || pomoPayFor(sessionMin);
  const ownPhoto = state.settings.customPhoto;
  const photoActive = Photos.usingCustom();
  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">Pomo</h1>' +
        '<p class="tiny muted">بومودورو: إنت اللي تختار مدة الجلسة، من ' + POMO.minMinutes + ' لـ' + POMO.maxMinutes + ' دقيقة.</p></div>' +
      '<span class="chip ' + (running ? 'green' : 'outline') + '">' + pomoStatusName() + '</span>' +
    '</div>' +

    '<div class="card pomo-card">' +
      '<div class="pomo-dial">' +
        pomoRing(pomoProgress(ms), 'pomoRingBar', 76) +
        '<div class="pomo-dial-in">' +
          '<div class="pomo-clock" id="pomoClock" dir="ltr">' + pomoClock(ms) + '</div>' +
          '<div class="pomo-clock-sub" id="pomoClockSub">' + (running ? 'ركّز في اللي قدامك' : (p.status === 'paused' ? 'وقفت مؤقتًا' : sessionMin + ' دقيقة')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="pomo-actions">' +
        (running
          ? '<button class="btn btn-primary btn-block" data-act="pomo-pause"><svg class="ico"><use href="#i-clock"/></svg> إيقاف مؤقت</button>'
          : '<button class="btn btn-primary btn-block" data-act="pomo-start"><svg class="ico"><use href="#i-timer"/></svg> <span id="pomoStartLabel">' + (p.status === 'paused' ? 'كمّل الجلسة' : 'ابدأ جلسة ' + len + ' دقيقة') + '</span></button>') +
        (p.status !== 'idle' ? '<button class="btn btn-ghost btn-block" data-act="pomo-reset">إلغاء الجلسة</button>' : '') +
      '</div>' +
      '<p class="tiny muted" style="text-align:center;margin-top:10px">الجلسة بتتحسب بس لما وقتها يخلص كامل. لو ألغيتها أو قفلت التطبيق قبل كده، مش بتاخد حاجة.</p>' +
    '</div>' +

    /* the full-screen focus view: one of his photos, the countdown in the middle */
    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-photo"/></svg> شاشة التركيز</h3>' +
        '<span class="chip ' + (photoActive ? 'green' : 'outline') + '">' + (photoActive ? 'صورتك' : 'صورك') + '</span></div>' +
      '<p class="tiny muted">صورة من صورك بتملا الشاشة كلها، والعدّاد في نصّها. كل مرة تفتحها بتجيلك صورة عشوائية — ومفيش صورة بتتكرر ورا اللي قبلها.</p>' +
      '<button class="btn btn-primary btn-block" style="margin-top:10px" data-act="open-focus">' +
        '<svg class="ico"><use href="#i-photo"/></svg> افتح شاشة التركيز</button>' +
      (ownPhoto
        ? '<div class="focus-file' + (photoActive ? ' active' : '') + '">' +
            '<span class="focus-file-ico"><svg class="ico"><use href="#i-photo"/></svg></span>' +
            '<div class="focus-file-txt">' +
              '<b class="sm ellipsis">' + esc(ownPhoto.name) + '</b>' +
              '<span class="tiny muted">' + fmtFileSize(ownPhoto.size) + ' · ' + (photoActive ? 'بتظهر في شاشة التركيز' : 'محفوظة على الجهاز، مش شغالة') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="btn-row" style="margin-top:8px;flex-wrap:wrap">' +
            (photoActive
              ? '<button class="btn btn-ghost btn-sm" data-act="focus-use-builtin">رجّع صورك</button>'
              : '<button class="btn btn-ghost btn-sm" data-act="focus-use-custom">استخدم صورتك</button>') +
            '<button class="btn btn-ghost btn-sm" data-act="focus-remove-custom">امسح صورتك</button>' +
          '</div>'
        : '') +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="pick-focus-photo">' +
        '<svg class="ico"><use href="#i-photo"/></svg> ' + (ownPhoto ? 'غيّر الصورة من جهازك' : 'اختار صورة من جهازك') + '</button>' +
      '<p class="tiny muted" style="margin-top:8px">صورتك بتفضل على جهازك بس — مش بتترفع على أي سيرفر.</p>' +
    '</div>' +

    (idle ? pomoLengthCard(len) :
      '<div class="card">' +
        '<div class="card-head"><h3><svg class="ico"><use href="#i-timer"/></svg> الجلسة الحالية</h3>' +
          '<span class="chip outline">' + sessionMin + ' دقيقة</span></div>' +
        '<div class="sum"><span>مكافأة الجلسة دي</span><b class="pos">' + esc(fmtMoney(sessionPay)) + '</b></div>' +
        '<p class="tiny muted" style="margin-top:10px">تقدر تغيّر المدة بعد ما الجلسة تخلص أو تلغيها — الجلسة الشغالة محتفظة بمدتها ومكافأتها.</p>' +
      '</div>') +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-wallet"/></svg> حساب البومو</h3></div>' +
      '<div class="sum"><span>الجلسة (' + sessionMin + ' دقيقة)</span><b class="pos">' + esc(fmtMoney(sessionPay)) + '</b></div>' +
      '<div class="sum"><span>الساعة</span><b class="pos">' + esc(fmtMoney(POMO.ratePerHour)) + '</b></div>' +
      '<div class="sum"><span>جلسات النهاردة</span><b>' + sessions + '</b></div>' +
      '<div class="sum"><span>مكسب البومو النهاردة</span><b class="pos">' + esc(fmtMoney(earned)) + '</b></div>' +
      '<p class="tiny muted" style="margin-top:10px">المكافأة بالنسب: ' + esc(fmtMoney(POMO.ratePerHour)) + ' للساعة، وبتتحسب على مدة الجلسة اللي تخلصها. كل جلسة بتنزل في المحفظة وفي سجل المعاملات زي أي مكافأة.</p>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> إزاي تستخدمه</h3></div>' +
      '<div class="note">١. اختار المدة من الكارت اللي فوق. ٢. دوس ابدأ وسيب الموبايل. ٣. لما الجلسة تخلص هتسمع رنّة وتاخد ' + esc(fmtMoney(sessionPay)) + ' على طول.</div>' +
    '</div>' +
  '</section>';
}

HANDLERS['pomo-start'] = function () {
  try {
    Voice.stop();   /* a clip from the last session does not talk over the new one */
    pomoStart();
    Sound.play('tap');
    toast('يلا بينا، ' + pomoSessionMinutes() + ' دقيقة تركيز', 'info');
    render();
  } catch (err) { handleError(err); }
};

/* the length picker: step buttons, presets, and the slider (input/change below) */
HANDLERS['pomo-len-step'] = function (id) {
  try {
    const next = clamp(pomoLength() + (Number(id) || 0), POMO.minMinutes, POMO.maxMinutes);
    if (next === pomoLength()) return;
    commit('pomo-length', function () { state.settings.pomoMinutes = next; });
    Sound.play('tap');
    render();
  } catch (err) { handleError(err); }
};

HANDLERS['pomo-len-set'] = function (id) {
  try {
    const next = clamp(Math.round(Number(id)), POMO.minMinutes, POMO.maxMinutes);
    if (!isFinite(next)) return;
    commit('pomo-length', function () { state.settings.pomoMinutes = next; });
    Sound.play('tap');
    render();
  } catch (err) { handleError(err); }
};

HANDLERS['pomo-pause'] = function () {
  try {
    pomoPause();
    toast('اتوقف مؤقتًا. كمّل في أي وقت.', 'info');
    render();
  } catch (err) { handleError(err); }
};

HANDLERS['pomo-reset'] = function () {
  confirmDialog({
    title: 'تلغي الجلسة؟',
    message: 'الجلسة هتبدأ من الأول، والوقت اللي عدّى مش هيتحسب ومش هتاخد مكافأة عليه.',
    danger: true,
    confirmText: 'الغي الجلسة'
  }).then(function (ok) {
    if (!ok) return;
    try {
      pomoReset();
      toast('اتلغت الجلسة', 'info');
      render();
    } catch (err) { handleError(err); }
  });
};

HANDLERS['pomo-toggle'] = function () {
  try {
    if (state.pomo.status === 'running') pomoPause(); else pomoStart();
    render();
  } catch (err) { handleError(err); }
};

/* ------------------------- the full-screen focus view -------------------- */
HANDLERS['open-focus'] = function () {
  try {
    Sound.play('tap');
    Focus.open();
  } catch (err) { handleError(err); }
};

HANDLERS['focus-close'] = function () { Focus.close(); };

HANDLERS['focus-shuffle'] = function () { Focus.shuffle(); };

HANDLERS['pick-focus-photo'] = function () { photoInput().click(); };

HANDLERS['focus-use-custom'] = function () {
  if (!state.settings.customPhoto) return;
  commit('focus-photo-source', function () { state.settings.focusPhotoSource = 'custom'; });
  Photos.warm();
  toast('صورتك هي اللي هتظهر في شاشة التركيز', 'success');
  render();
  Focus.refresh();
};

HANDLERS['focus-use-builtin'] = function () {
  commit('focus-photo-source', function () { state.settings.focusPhotoSource = 'builtin'; });
  toast('رجعت لصورك — كل مرة صورة عشوائية', 'info');
  render();
  Focus.refresh();
};

HANDLERS['focus-remove-custom'] = function () {
  confirmDialog({
    title: 'تمسح صورتك؟',
    message: 'الصورة هتتشال من الجهاز، وشاشة التركيز هترجع لصورك.',
    confirmText: 'امسح',
    danger: true
  }).then(function (ok) {
    if (!ok) return;
    commit('focus-photo-remove', function () {
      state.settings.customPhoto = null;
      state.settings.focusPhotoSource = 'builtin';
    });
    Photos.dropCustom();
    EngazStorage.delBlob(PHOTOS.storeKey).catch(function () {});
    toast('اتمسحت الصورة', 'success');
    render();
    Focus.refresh();
  });
};

HANDLERS['widgets'] = function () {
  openModal({
    title: 'الودجات',
    body: '<p class="tiny muted" style="margin-bottom:10px">كروت صغيرة على شاشة الرئيسية بألوان إنجاز. دي ودجات جوه التطبيق نفسه — مش ودجت على شاشة الموبايل جنب التطبيقات.</p>' +
      '<div class="stack" id="widgetList">' + widgetToggleRows() + '</div>',
    footer: '<button class="btn btn-primary btn-block" data-close-modal>تمام</button>'
  });
};

HANDLERS['toggle-widget'] = function (id) {
  commit('widget', function () {
    const list = (state.settings.widgets || []).slice();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    state.settings.widgets = WIDGETS.filter(function (w) { return list.indexOf(w.id) >= 0; })
      .map(function (w) { return w.id; });
  });
  const box = $('#widgetList');
  if (box) box.innerHTML = widgetToggleRows();
  render();
};

/* ------------------------------ tasks screen ---------------------------- */

/* ---------------------------- سكاشن المهام ----------------------------- */
/*
   المهام بقت سكاشن مش كوم فوق بعضه:
     · كل يوم في سكشن لوحده، والأحدث فوق، وعلى كل سكشن تاريخه؛
     · جوه اليوم: اللي لسه ماخلصش فوق، واللي خلص بيروح تحت خالص؛
     · وأي مهمة من يوم فات ولسه ماخلصتش بتتجمع في سكشن «متأجل» لوحده.
   اليوم اللي بتتحسب عليه المهمة هو اليوم اللي اتكتبت فيه (createdAt)،
   فمفيش أي تغيير في شكل البيانات المحفوظة ولا في مفاتيحها.
*/

/** اليوم اللي اتكتبت فيه المهمة — ولو مش معروف، يوم استحقاقها، وأخيرًا النهاردة */
function taskDay(t) {
  const iso = t && t.createdAt;
  const d = iso ? new Date(iso) : null;
  if (d && !isNaN(d.getTime())) return dayKey(d);
  if (t && t.due) return t.due;
  return todayKey;
}

/** 25/12 */
function shortDate(key) {
  const p = String(key || '').split('-');
  return p.length === 3 ? p[2] + '/' + p[1] : '';
}

/** عنوان السكشن: النهاردة / إمبارح / 25 ديسمبر */
function dayTitle(key) {
  if (key === todayKey) return 'النهاردة';
  if (key === dayKey(addDays(new Date(), -1))) return 'إمبارح';
  const d = new Date(key + 'T00:00:00');
  return isNaN(d.getTime()) ? shortDate(key) : (d.getDate() + ' ' + AR_MONTHS[d.getMonth()]);
}

/** جوه اليوم: الشغال الأول، وبعده اللي مستني اعتماد، واللي خلص آخر حاجة */
function sortDayTasks(list) {
  const rank = { active: 0, pending: 1, approved: 2 };
  return list.slice().sort(function (a, b) {
    const ra = rank[a.status] == null ? 1 : rank[a.status];
    const rb = rank[b.status] == null ? 1 : rank[b.status];
    if (ra !== rb) return ra - rb;
    if (a.status === 'approved' && b.status === 'approved') {
      return new Date(b.approvedAt || b.completedAt || b.createdAt) -
             new Date(a.approvedAt || a.completedAt || a.createdAt);
    }
    const oa = isOverdue(a) ? 0 : 1;
    const ob = isOverdue(b) ? 0 : 1;
    if (oa !== ob) return oa - ob;
    if (a.due && b.due && a.due !== b.due) return a.due.localeCompare(b.due);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

function daySection(key, tasks) {
  if (!tasks.length) return '';
  const done = tasks.filter(function (t) { return t.status === 'approved'; }).length;
  return '<section class="day-sec">' +
    '<div class="day-head">' +
      '<strong>' + esc(dayTitle(key)) + '</strong>' +
      '<span class="day-meta">' + esc(shortDate(key)) + ' · ' + tasks.length + (tasks.length === 1 ? ' مهمة' : ' مهام') +
        (done ? ' · ' + done + ' خلصت' : '') + '</span>' +
    '</div>' +
    '<div class="list">' + tasks.map(taskRow).join('') + '</div>' +
  '</section>';
}

function carriedSection(tasks) {
  if (!tasks.length) return '';
  return '<section class="day-sec">' +
    '<div class="day-head">' +
      '<strong><svg class="ico"><use href="#i-clock"/></svg> متأجل</strong>' +
      '<span class="day-meta">' + tasks.length + (tasks.length === 1 ? ' مهمة' : ' مهام') + ' من أيام فاتت</span>' +
    '</div>' +
    '<div class="list">' + tasks.map(taskRow).join('') + '</div>' +
  '</section>';
}

function tasksScreen() {
  /* المتأجل: مهام من يوم فات ولسه ماخلصتش — ليها سكشن لوحدها */
  const carried = state.tasks.filter(isCarriedTask);
  const rest = state.tasks.filter(function (t) { return !isCarriedTask(t); });

  const groups = {};
  rest.forEach(function (t) {
    const k = taskDay(t);
    (groups[k] = groups[k] || []).push(t);
  });
  const days = Object.keys(groups).sort().reverse();

  const match = function (t) {
    if (taskFilter === 'active') return t.status === 'active';
    if (taskFilter === 'pending') return t.status === 'pending';
    if (taskFilter === 'approved') return t.status === 'approved';
    if (taskFilter === 'overdue') return isOverdue(t);
    return true;
  };

  const counts = {
    all: state.tasks.length,
    active: state.tasks.filter(function (t) { return t.status === 'active'; }).length,
    pending: state.tasks.filter(function (t) { return t.status === 'pending'; }).length,
    approved: state.tasks.filter(function (t) { return t.status === 'approved'; }).length,
    overdue: state.tasks.filter(isOverdue).length
  };

  const carriedShown = sortDayTasks(carried.filter(match));
  const sections = days.map(function (k) {
    return { key: k, tasks: sortDayTasks(groups[k].filter(match)) };
  }).filter(function (s) { return s.tasks.length; });

  const todaySections = sections.filter(function (s) { return s.key === todayKey; });
  const pastSections = sections.filter(function (s) { return s.key !== todayKey; });
  const shownPast = historyOpen ? pastSections.slice(0, 120) : pastSections.slice(0, 7);
  const hiddenDays = pastSections.length - shownPast.length;
  const anything = carriedShown.length || todaySections.length || shownPast.length;

  const filters = [
    { id: 'all', name: 'الكل', n: counts.all },
    { id: 'active', name: 'قيد التنفيذ', n: counts.active },
    { id: 'pending', name: 'بانتظار الاعتماد', n: counts.pending },
    { id: 'approved', name: 'خلصت', n: counts.approved },
    { id: 'overdue', name: 'متأخرة', n: counts.overdue }
  ];

  const now = new Date();

  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">المهام</h1>' +
      '<p class="tiny muted">كل يوم في سكشن لوحده بتاريخه، والأحدث فوق — واللي خلص بيروح تحت.</p></div>' +
      '<button class="btn btn-primary btn-sm" data-act="add-task"><svg class="ico"><use href="#i-plus"/></svg> جديدة</button>' +
    '</div>' +
    '<div class="filters">' +
      filters.map((f) => '<button class="' + (taskFilter === f.id ? 'active' : '') + '" data-act="filter-tasks" data-id="' + f.id + '">' + f.name + ' (' + f.n + ')</button>').join('') +
    '</div>' +
    (anything ?
      todaySections.map(function (s) { return daySection(s.key, s.tasks); }).join('') +
      carriedSection(carriedShown) +
      shownPast.map(function (s) { return daySection(s.key, s.tasks); }).join('') +
      (hiddenDays > 0 ? '<button class="btn btn-ghost btn-sm btn-block" data-act="toggle-history" style="margin-top:10px">اعرض ' + hiddenDays + ' يوم كمان</button>' : '')
      :
      '<div class="card"><div class="empty"><svg class="ico"><use href="#i-tasks"/></svg>' +
        '<strong>' + (taskFilter === 'all' ? 'مفيش مهام لسه' : 'مفيش مهام في الفلتر ده') + '</strong>' +
        '<p>' + (taskFilter === 'all'
          ? 'اكتب أول مهمة، وكل يوم هيبقى في سكشن لوحده، واللي ماخلصتهوش هتلاقيه في «متأجل».'
          : 'جرّب فلتر تاني، أو أضف مهمة جديدة.') + '</p>' +
        '<button class="btn btn-primary btn-sm" data-act="add-task" style="margin-top:8px"><svg class="ico"><use href="#i-plus"/></svg> أضف مهمة</button>' +
      '</div></div>') +
  '</section>';
}
/* ==========================================================================
   app.js (5) — store screen, product form, purchase flow
   ========================================================================== */

function productCard(p) {
  const cat = productCategoryOf(p.category);
  const afford = p.available && p.price <= state.wallet.balance;
  return '' +
  '<article class="product ' + (p.available ? '' : 'unavailable') + '">' +
    '<div class="product-img">' +
      (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="this.style.display=\'none\'">' : esc(p.emoji || cat.emoji)) +
      '<span class="product-tag chip ' + (p.available ? 'green' : 'red') + '">' + (p.available ? 'متاح' : 'مقفول') + '</span>' +
    '</div>' +
    '<div class="product-body">' +
      '<div class="product-name ellipsis">' + esc(p.name) + '</div>' +
      (p.desc ? '<div class="product-desc">' + esc(p.desc) + '</div>' : '') +
      '<div class="product-foot">' +
        '<span class="product-price">' + esc(fmtMoney(p.price, { currency: false })) + '<span class="cur"> ' + APP.currency + '</span></span>' +
        (storeManage
          ? '<span class="task-actions">' +
              '<button class="mini-btn" data-act="edit-product" data-id="' + p.id + '" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button>' +
              '<button class="mini-btn bad" data-act="delete-product" data-id="' + p.id + '" aria-label="حذف"><svg class="ico"><use href="#i-trash"/></svg></button>' +
            '</span>'
          : '<button class="buy-btn" data-act="buy" data-id="' + p.id + '" ' + (afford ? '' : 'disabled') + ' aria-label="شراء ' + esc(p.name) + '" title="' + (afford ? 'اشتري' : (p.available ? 'الرصيد مش كفاية' : 'غير متاح')) + '">' +
              '<svg class="ico"><use href="#i-plus"/></svg></button>') +
      '</div>' +
    '</div>' +
  '</article>';
}

function storeScreen() {
  let list = state.products.slice();
  if (storeFilter !== 'all') list = list.filter((p) => p.category === storeFilter);
  list.sort(function (a, b) { return Number(b.available) - Number(a.available) || a.price - b.price; });
  const affordable = state.products.filter((p) => p.available && p.price <= state.wallet.balance).length;

  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">المتجر</h1>' +
      '<p class="tiny muted">مكافآت بتشتريها من رصيدك. كل حاجة هنا بإيدك.</p></div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="btn btn-sm ' + (storeManage ? 'btn-primary' : 'btn-ghost') + '" data-act="toggle-manage">' + (storeManage ? 'تم' : 'إدارة') + '</button>' +
        '<button class="btn btn-primary btn-sm" data-act="add-product"><svg class="ico"><use href="#i-plus"/></svg></button>' +
      '</div>' +
    '</div>' +
    '<div class="card tight">' +
      '<div class="row between">' +
        '<div class="row" style="gap:8px"><span class="chip green">رصيدك ' + esc(fmtMoney(state.wallet.balance)) + '</span>' +
          '<span class="chip outline">' + affordable + ' مكافأة في متناولك</span></div>' +
        '<span class="tiny muted">' + state.purchases.length + ' عملية شراء</span>' +
      '</div>' +
    '</div>' +
    '<div class="filters">' +
      '<button class="' + (storeFilter === 'all' ? 'active' : '') + '" data-act="filter-store" data-id="all">الكل</button>' +
      PRODUCT_CATEGORIES.map((c) => '<button class="' + (storeFilter === c.id ? 'active' : '') + '" data-act="filter-store" data-id="' + c.id + '">' + c.emoji + ' ' + c.name + '</button>').join('') +
    '</div>' +
    (list.length ? '<div class="store-grid">' + list.map(productCard).join('') + '</div>' :
      '<div class="card"><div class="empty"><svg class="ico"><use href="#i-store"/></svg><strong>المتجر فاضي</strong>' +
        '<p>ضيف مكافآت تحبها: فيلم، خروجة، لعبة، أي حاجة تستاهل.</p>' +
        '<button class="btn btn-primary btn-sm" data-act="add-product" style="margin-top:8px"><svg class="ico"><use href="#i-plus"/></svg> أضف مكافأة</button></div></div>') +
    (state.purchases.length ?
      '<div class="card">' +
        '<div class="card-head"><h3><svg class="ico"><use href="#i-store"/></svg> مشترياتك</h3><span class="chip outline">' + state.purchases.length + '</span></div>' +
        '<div class="ledger">' + state.purchases.slice(0, 5).map(function (b) {
          return '<div class="ledger-row">' +
            '<div class="ledger-ico out">' + esc(b.emoji || '🎁') + '</div>' +
            '<div class="ledger-main"><strong>' + esc(b.name) + '</strong><span>' + esc(fmtDate(b.ts, true)) + '</span></div>' +
            '<div class="ledger-amt"><b class="neg">−' + esc(fmtMoney(b.price, { currency: false })) + '</b><span>' + APP.currency + '</span></div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>' : '') +
  '</section>';
}

/* ----------------------------- product form ----------------------------- */

function productFormModal(product) {
  const isEdit = !!product;
  const p = product || { name: '', desc: '', price: '', category: 'fun', image: '', emoji: '🎁', available: true };
  const emojis = ['🎁', '🎬', '🍔', '🎮', '🌳', '🛍️', '☕', '🎧', '📱', '🏖️', '🍫', '⚽'];
  const body = '' +
    '<form id="productForm" novalidate>' +
      '<div class="field"><label for="p-name">اسم المكافأة</label>' +
        '<input class="input" id="p-name" name="name" maxlength="60" placeholder="مثال: أتفرج على فيلم" value="' + esc(p.name) + '">' +
        '<span class="err" data-err="name"></span></div>' +
      '<div class="field"><label for="p-desc">الوصف</label>' +
        '<textarea class="textarea" id="p-desc" name="desc" maxlength="200" placeholder="تفاصيل المكافأة">' + esc(p.desc || '') + '</textarea>' +
        '<span class="err" data-err="desc"></span></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="p-price">السعر (' + APP.currency + ')</label>' +
          '<input class="input" id="p-price" name="price" type="number" inputmode="decimal" step="0.5" min="0.5" placeholder="25" value="' + (p.price ? fromCents(p.price) : '') + '">' +
          '<span class="err" data-err="price"></span></div>' +
        '<div class="field"><label for="p-cat">التصنيف</label>' +
          '<select class="select" id="p-cat" name="category">' +
            PRODUCT_CATEGORIES.map((c) => '<option value="' + c.id + '"' + (p.category === c.id ? ' selected' : '') + '>' + c.emoji + ' ' + c.name + '</option>').join('') +
          '</select></div>' +
      '</div>' +
      '<div class="field"><label>الأيقونة</label>' +
        '<div class="filters" style="gap:6px">' + emojis.map((e) =>
          '<button type="button" class="' + (p.emoji === e ? 'active' : '') + '" data-pick-emoji="' + e + '" style="font-size:17px;padding:6px 10px">' + e + '</button>').join('') + '</div>' +
        '<input type="hidden" name="emoji" value="' + esc(p.emoji || '🎁') + '"></div>' +
      '<div class="field"><label for="p-image">لينك صورة (اختياري)</label>' +
        '<input class="input" id="p-image" name="image" placeholder="https://..." value="' + esc(p.image || '') + '">' +
        '<span class="err" data-err="image"></span>' +
        '<span class="hint">لو سبتها فاضية هنستخدم الأيقونة.</span></div>' +
      '<div class="switch-row"><span class="sm">متاح للشراء</span>' +
        '<button type="button" class="switch" id="p-avail" role="switch" aria-checked="' + (p.available ? 'true' : 'false') + '"></button>' +
        '<input type="hidden" name="available" value="' + (p.available ? 'true' : 'false') + '"></div>' +
    '</form>';

  openModal({
    title: isEdit ? 'تعديل المكافأة' : 'مكافأة جديدة',
    body: body,
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button>' +
      '<button class="btn btn-primary" id="productSave">' + (isEdit ? 'حفظ' : 'إضافة') + '</button>',
    onMount: function (root, foot) {
      $$('[data-pick-emoji]', root).forEach(function (btn) {
        btn.addEventListener('click', function () {
          $$('[data-pick-emoji]', root).forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          $('[name="emoji"]', root).value = btn.dataset.pickEmoji;
        });
      });
      const sw = $('#p-avail', root);
      sw.addEventListener('click', function () {
        const on = sw.getAttribute('aria-checked') === 'true';
        sw.setAttribute('aria-checked', on ? 'false' : 'true');
        $('[name="available"]', root).value = on ? 'false' : 'true';
      });
      const submit = function () {
        const form = $('#productForm', root);
        const data = readForm(form);
        data.available = data.available === 'true';
        try {
          commit('save-product', function () {
            if (isEdit) updateProduct(product.id, data);
            else createProduct(data);
          });
          closeModal();
          toast(isEdit ? 'اتعدّلت المكافأة' : 'اتضافت المكافأة', 'success');
          render();
        } catch (err) {
          if (err.name === 'ValidationError') showFieldErrors(form, err.errors);
          handleError(err);
        }
      };
      $('#productSave', foot).addEventListener('click', submit);
      $('#productForm', root).addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    }
  });
}

HANDLERS['add-product'] = function () { productFormModal(null); };
HANDLERS['edit-product'] = function (id) {
  const p = state.products.find((x) => x.id === id);
  if (p) productFormModal(p);
};
HANDLERS['delete-product'] = function (id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  confirmDialog({
    title: 'حذف المكافأة؟',
    message: 'هتحذف «' + p.name + '» من المتجر. المشتريات القديمة بتفضل في السجل.',
    danger: true, confirmText: 'احذف'
  }).then(function (ok) {
    if (!ok) return;
    try {
      commit('delete-product', function () { deleteProduct(id); });
      toast('اتحذفت المكافأة', 'info');
      render();
    } catch (err) { handleError(err); }
  });
};
HANDLERS['filter-store'] = function (id) { storeFilter = id || 'all'; render(); };
HANDLERS['toggle-manage'] = function () { storeManage = !storeManage; render(); };

/* ------------------------------ purchase flow --------------------------- */

HANDLERS.buy = function (id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  const bal = state.wallet.balance;
  if (!p.available) { toast('المكافأة دي غير متاحة', 'error'); return; }
  if (p.price > bal) {
    toast('الرصيد مش كفاية. محتاج ' + fmtMoney(p.price - bal) + ' كمان', 'error');
    return;
  }
  openModal({
    title: 'تأكيد الشراء',
    body: '' +
      '<div class="sum"><span>المكافأة</span><b>' + esc(p.emoji || '') + ' ' + esc(p.name) + '</b></div>' +
      '<div class="sum"><span>السعر</span><b>−' + esc(fmtMoney(p.price)) + '</b></div>' +
      '<div class="sum"><span>رصيدك الحالي</span><b>' + esc(fmtMoney(bal)) + '</b></div>' +
      '<div class="sum"><span>الرصيد بعد الشراء</span><b>' + esc(fmtMoney(bal - p.price)) + '</b></div>' +
      '<div class="note" style="margin-top:12px">الخصم بيتم مرة واحدة وبيتسجل في المحفظة. الرصيد ده داخلي وافتراضي — مش فلوس حقيقية.</div>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="doBuy">اشتري</button>',
    onMount: function (root, foot) {
      $('#doBuy', foot).addEventListener('click', function () {
        try {
          commit('purchase', function () { purchaseProduct(id); });
          closeModal();
          Sound.play('coin');
          toast('مبروك! اشتريت «' + p.name + '»', 'success');
          render();
        } catch (err) {
          closeModal();
          handleError(err);
          render();
        }
      });
    }
  });
};
/* ==========================================================================
   app.js (6) — wallet, ledger, wishlist / savings
   ========================================================================== */

/* ==========================================================================
   حساب المحفظة على السيرفر — الاسم، والرصيد اللي بيتبعت ويستقبل
   --------------------------------------------------------------------------
   قاعدة واحدة: الرصيد اللي بيتبعت منه بيتحسب على السيرفر، مش على الجهاز.
   التطبيق بيبعت كل حركة جديدة في السجل (مكافأة/شراء) للسيرفر بمفتاح ثابت،
   والسيرفر بيرفض أي حاجة تخلّي الرصيد تحت الصفر أو تعدّي السقف اليومي.
   الفلوس اللي بتيجي من حد تاني ملهاش وجود على الجهاز غير بعد ما تنزل من
   السيرفر، فهي اللي بتصحّح الرصيد المحلي لو الاتنين اختلفوا.
   ========================================================================== */

const WALLET_ACCOUNT_KEY = 'engaz-wallet-account';
const WALLET_MIN_CENTS = 100;        /* أقل مبلغ للتحويل: ١ جنيه */
const WALLET_MAX_CENTS = 10000000;   /* سقف السيرفر المطلق: ١٠٠٬٠٠٠ جنيه */

const WALLET_REASONS = {
  bad_name: 'الاسم لازم يكون من حرفين لـ ٢٤ حرف',
  bad_pin: 'الرقم السري لازم من ٤ لـ ٨ أرقام',
  name_taken: 'الاسم ده محجوز لحد تاني — اختار اسم غيره',
  no_account: 'مفيش حساب بالاسم والرقم ده',
  no_recipient: 'مفيش حد في إنجاز بالاسم ده',
  self: 'مش هينفع تحوّل لنفسك',
  insufficient: 'الرصيد مش كفاية',
  bad_amount: 'المبلغ مش صحيح',
  over_limit: 'المبلغ أكبر من الحد المسموح',
  below_min: 'المبلغ أقل من الحد الأدنى',
  above_max: 'المبلغ أكبر من الحد الأقصى',
  daily_cap: 'وصلت لحد المزامنة النهاردة — هيكمّل بكرة',
  network: 'مفيش نت — جرّب تاني'
};

let walletAccount = null;    /* { name, pin, balance, transfers, lastSync, lastPushedId, error } */
let walletSyncing = false;
let walletSyncTimer = null;
let walletHintTimer = null;

function walletAccountRead() {
  try {
    const raw = JSON.parse(localStorage.getItem(WALLET_ACCOUNT_KEY) || 'null');
    if (raw && typeof raw.name === 'string' && typeof raw.pin === 'string' && raw.name && raw.pin) return raw;
  } catch (e) {}
  return null;
}

function walletAccountWrite(v) {
  walletAccount = v;
  try {
    if (v) localStorage.setItem(WALLET_ACCOUNT_KEY, JSON.stringify(v));
    else localStorage.removeItem(WALLET_ACCOUNT_KEY);
  } catch (e) {}
}

function walletOn() { return !!(walletAccount && walletAccount.name && walletAccount.pin); }

/** اللي ينفع يتبعت فعلاً: أقل الرقمين — ما نطلبش من السيرفر فلوس هو مش عارفها */
function walletSpendable() {
  const local = Math.max(0, Number(state.wallet.balance) || 0);
  const srv = (walletAccount && typeof walletAccount.balance === 'number') ? walletAccount.balance : local;
  return Math.min(local, Math.max(0, srv));
}

/** نفس توحيد الاسم اللي على السيرفر — للمقارنة السريعة على الجهاز بس */
function walletKey(s) {
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0640\u0670\u200C\u200D]/g, '')
    .replace(/[أإآٱىة]/g, function (c) { return ({ 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه' })[c] || c; })
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function walletLimits() {
  let min = Number(state.settings.transferMin);
  if (!(min >= WALLET_MIN_CENTS)) min = WALLET_MIN_CENTS;
  let max = Number(state.settings.transferMax);
  if (!(max >= min)) max = 100000;
  max = Math.min(max, WALLET_MAX_CENTS);
  return { min: Math.round(min), max: Math.round(max) };
}

function walletLedgerNum(e) {
  const n = Number(String((e && e.id) || '').replace(/[^0-9]/g, ''));
  return isFinite(n) ? n : 0;
}

/** الحركات اللي لسه ماوصلتش للسيرفر — الأقدم الأول */
function walletPendingDeltas() {
  if (!walletOn()) return [];
  const last = Number(walletAccount.lastPushedId) || 0;
  return state.ledger
    .filter(function (e) { return !e.server && walletLedgerNum(e) > last; })
    .slice()
    .reverse()
    .map(function (e) { return { ref: String(e.id), amount: e.amount, note: String(e.description || '').slice(0, 100) }; });
}

async function walletPushDeltas() {
  const items = walletPendingDeltas();
  if (!items.length) return { ok: true, applied: [] };
  const r = await suRpc('wallet_delta_batch', {
    p_name: walletAccount.name, p_pin: walletAccount.pin, p_items: items
  });
  if (r && r.ok) {
    let maxRef = Number(walletAccount.lastPushedId) || 0;
    (r.applied || []).forEach(function (ref) {
      const n = Number(String(ref).replace(/[^0-9]/g, '')) || 0;
      if (n > maxRef) maxRef = n;
    });
    if (maxRef > (Number(walletAccount.lastPushedId) || 0)) {
      walletAccount.lastPushedId = maxRef;
      walletAccountWrite(walletAccount);
    }
  }
  return r || { ok: false, reason: 'network' };
}

/** يطبّق رصيد السيرفر على السجل المحلي.
    الزيادة بتتاخد على طول (فلوس وصلت من حد). النقص ما بيحصلش لوحده أبدًا:
    بيتعرض كفرق، وصاحبه هو اللي بيقرر ينزّل رصيده لرصيد السيرفر — عشان
    مفيش قرش يختفي من غير تحويل حقيقي اتعمل. */
function walletApplyServer(balance, transfers, opts) {
  opts = opts || {};
  if (typeof balance !== 'number' || !walletOn()) return false;
  let changed = false;
  try {
    commit('wallet-sync', function () {
      (transfers || []).forEach(function (t) {
        if (!t || walletKey(t.to) !== walletKey(walletAccount.name)) return;
        const refId = 'WT-' + t.id;
        if (state.ledger.some(function (e) { return e.refId === refId; })) return;
        const amt = Number(t.amount) || 0;
        if (amt <= 0) return;
        postLedger({ type: 'transfer_in', amount: amt,
          description: 'فلوس وصلت من ' + (t.from || 'حد'),
          refType: 'transfer', refId: refId, server: true });
        changed = true;
      });
      const diff = balance - state.wallet.balance;
      if (diff > 0) {
        postLedger({ type: 'transfer_in', amount: diff,
          description: 'مزامنة مع السيرفر', refType: 'sync', server: true });
        changed = true;
      } else if (diff < 0 && opts.adopt === true) {
        let d = diff;
        if (state.wallet.balance + d < 0) d = -state.wallet.balance;
        if (d !== 0) {
          postLedger({ type: 'transfer_out', amount: d,
            description: 'اعتماد رصيد السيرفر', refType: 'sync', server: true });
          changed = true;
        }
      }
    });
  } catch (err) {
    console.warn('[Engaz] wallet apply failed', err);
    return false;
  }
  return changed;
}

async function walletSync(opts) {
  if (!walletOn() || walletSyncing) return;
  if (navigator.onLine === false) return;
  walletSyncing = true;
  try {
    const push = await walletPushDeltas();
    const st = await suRpc('wallet_state', { p_name: walletAccount.name, p_pin: walletAccount.pin });
    if (!st || !st.ok) {
      const reason = (st && st.reason) || 'network';
      if (reason === 'bad_pin' || reason === 'no_account') {
        walletAccountWrite(null);      /* الرقم اتغير من جهاز تاني، أو الحساب مش موجود */
      } else {
        walletAccount.error = reason;
        walletAccountWrite(walletAccount);
      }
      if (opts && opts.render) render();
      return;
    }
    walletAccount.balance = st.balance;
    walletAccount.transfers = st.transfers || [];
    walletAccount.lastSync = Date.now();
    walletAccount.error = (push && push.ok === false) ? (push.reason || null) : null;
    walletAccountWrite(walletAccount);
    const changed = walletApplyServer(st.balance, st.transfers, { adopt: !!(opts && opts.adopt) });
    /* الفرق اللي بيفضل بعد المزامنة: موجب = جهازك أعلى من السيرفر */
    walletAccount.gap = Math.round(state.wallet.balance - st.balance);
    walletAccountWrite(walletAccount);
    if (changed || (opts && opts.render)) render();
  } catch (err) {
    console.warn('[Engaz] wallet sync failed', err);
  } finally {
    walletSyncing = false;
  }
}

function scheduleWalletSync() {
  if (!walletOn() || walletSyncing) return;
  if (walletSyncTimer) clearTimeout(walletSyncTimer);
  walletSyncTimer = setTimeout(function () { walletSync(); }, 8000);
}

let walletAutoTimer = null;

/** الفلوس اللي بتوصل لازم تبان لوحدها: مزامنة عند الرجوع للتطبيق، وعند رجوع النت، وكل دقيقة وهو مفتوح */
function walletAutoSync() {
  if (walletAutoTimer) clearInterval(walletAutoTimer);
  walletAutoTimer = setInterval(function () {
    if (document.visibilityState === 'visible' && walletOn()) walletSync();
  }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && walletOn()) walletSync();
  });
  window.addEventListener('focus', function () { if (walletOn()) walletSync(); });
  window.addEventListener('online', function () { if (walletOn()) walletSync(); });
}

function walletBoot() {
  const saved = walletAccountRead();
  if (!saved) return;
  walletAccount = saved;
  walletSync({ render: false });
  walletAutoSync();
}

function walletMaxLedgerNum() {
  return state.ledger.reduce(function (m, e) { return Math.max(m, walletLedgerNum(e)); }, 0);
}

async function walletClaim(name, pin) {
  const seed = Math.max(0, Math.round(state.wallet.balance));
  const r = await suRpc('wallet_claim', { p_name: name, p_pin: pin, p_seed: seed });
  if (!r || !r.ok) return r || { ok: false, reason: 'network' };
  /* الرصيد القديم اتزرع مرة واحدة كبداية: تاريخ الجهاز مايتبعتش تاني */
  walletAccountWrite({ name: r.name, pin: pin, balance: r.balance, transfers: [],
    lastSync: Date.now(), lastPushedId: walletMaxLedgerNum(), error: null });
  await walletSync({ render: true });
  return r;
}

async function walletLogin(name, pin) {
  const r = await suRpc('wallet_state', { p_name: name, p_pin: pin });
  if (!r || !r.ok) return r || { ok: false, reason: 'network' };
  walletAccountWrite({ name: r.name, pin: pin, balance: r.balance, transfers: r.transfers || [],
    lastSync: Date.now(), lastPushedId: walletMaxLedgerNum(), error: null });
  await walletSync({ render: true });
  return r;
}

async function walletSend(toName, amount, note) {
  if (!walletOn()) return { ok: false, reason: 'no_account' };
  const lim = walletLimits();
  if (!(amount >= lim.min)) return { ok: false, reason: 'below_min' };
  if (amount > lim.max) return { ok: false, reason: 'above_max' };
  if (amount > walletSpendable()) return { ok: false, reason: 'insufficient' };
  if (walletKey(toName) === walletKey(walletAccount.name)) return { ok: false, reason: 'self' };
  const r = await suRpc('wallet_transfer', {
    p_name: walletAccount.name, p_pin: walletAccount.pin,
    p_to: toName, p_amount: Math.round(amount), p_note: note ? String(note).slice(0, 60) : null
  });
  if (!r || !r.ok) return r || { ok: false, reason: 'network' };
  try {
    commit('wallet-transfer', function () {
      postLedger({ type: 'transfer_out', amount: -Math.round(amount),
        description: 'تحويل لـ ' + (r.to || toName),
        refType: 'transfer', refId: 'WT-' + r.id, server: true });
    });
  } catch (err) {
    console.warn('[Engaz] transfer ledger failed', err);
  }
  if (typeof r.balance === 'number') {
    walletAccount.balance = r.balance;
    walletAccountWrite(walletAccount);
  }
  await walletSync({ render: true });
  return r;
}

/** سطر «الاسم موجود ولا لأ» تحت خانة الاسم */
function walletNameHint(input, hintEl, mode) {
  if (!input || !hintEl) return;
  const v = input.value.trim();
  if (v.length < 2) { hintEl.textContent = ''; hintEl.className = 'tiny muted'; hintEl.style.color = ''; return; }
  suRpc('wallet_lookup', { p_name: v }).then(function (r) {
    if (!r || !r.ok) return;
    const sending = mode === 'transfer';
    if (r.exists && sending) {
      hintEl.textContent = '✓ موجود — هتحوّل لـ ' + (r.name || v);
      hintEl.style.color = 'var(--money-in)';
    } else if (r.exists) {
      hintEl.textContent = 'الاسم ده محجوز — جرّب غيره';
      hintEl.style.color = 'var(--money-out)';
    } else if (sending) {
      hintEl.textContent = 'مفيش حد في إنجاز بالاسم ده';
      hintEl.style.color = 'var(--money-out)';
    } else {
      hintEl.textContent = 'الاسم متاح ✓';
      hintEl.style.color = 'var(--money-in)';
    }
    hintEl.className = 'tiny';
  });
}

function walletTransferRows(list, myName, limit) {
  const rows = (list || []).slice(0, limit || 5);
  if (!rows.length) return '';
  return '<div class="ledger" style="margin-top:10px">' + rows.map(function (t) {
    const incoming = walletKey(t.to) === walletKey(myName);
    const amt = Number(t.amount) || 0;
    return '<div class="ledger-row">' +
      '<div class="ledger-ico ' + (incoming ? 'in' : 'out') + '"><svg class="ico"><use href="#i-send"/></svg></div>' +
      '<div class="ledger-main"><strong class="ellipsis">' + (incoming ? 'من ' : 'إلى ') + esc(incoming ? t.from : t.to) + '</strong>' +
        '<span>' + esc(fmtDate(t.at, true)) + (t.note ? ' · ' + esc(t.note) : '') + '</span></div>' +
      '<div class="ledger-amt"><b class="' + (incoming ? 'pos' : 'neg') + '">' + esc(fmtMoney(incoming ? amt : -amt, { sign: true })) + '</b></div>' +
    '</div>';
  }).join('') + '</div>';
}

function walletTransferCard() {
  const lim = walletLimits();
  if (!walletOn()) {
    return '<div class="card" id="walletTransferCard">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-send"/></svg> تحويل فلوس</h3></div>' +
      '<div class="note">عشان تحوّل فلوس لحد في إنجاز أو حد يحوّلك، احجز اسمك الأول — الاسم هو اللي بتتبعت عليه الفلوس.</div>' +
      '<button class="btn btn-primary btn-block btn-sm" style="margin-top:10px" data-act="goto" data-id="settings">احجز اسمك من الإعدادات</button>' +
    '</div>';
  }
  const transfers = walletAccount.transfers || [];
  return '<div class="card" id="walletTransferCard">' +
    '<div class="card-head"><h3><svg class="ico"><use href="#i-send"/></svg> تحويل فلوس</h3>' +
      '<span class="chip green">' + esc(walletAccount.name) + '</span></div>' +
    '<div class="sum"><span>رصيدك على السيرفر</span><b>' + esc(fmtMoney(walletAccount.balance || 0)) + '</b></div>' +
    '<button class="btn btn-primary btn-block" style="margin-top:10px" data-act="wallet-transfer">' +
      '<svg class="ico"><use href="#i-send"/></svg> حوّل فلوس لحد في إنجاز</button>' +
    '<p class="tiny muted" style="margin-top:8px">الفلوس بتخرج منك وتوصل له في نفس اللحظة على السيرفر. الحد من ' +
      esc(fmtMoney(lim.min)) + ' لـ ' + esc(fmtMoney(lim.max)) + ' — بتغيّرهم من الإعدادات.</p>' +
    (walletAccount.error ? '<div class="note warn" style="margin-top:8px">' + esc(WALLET_REASONS[walletAccount.error] || 'المزامنة متأخرة') + '</div>' : '') +
    (walletAccount.gap
      ? '<div class="note warn" style="margin-top:8px">رصيد جهازك ' + esc(fmtMoney(state.wallet.balance)) +
        ' والسيرفر ' + esc(fmtMoney(walletAccount.balance || 0)) + '. التحويل بيمشي على رصيد السيرفر — اضغط تحديث، أو اعتمد رصيد السيرفر من الإعدادات.</div>'
      : '') +
    (transfers.length
      ? '<div class="between" style="margin-top:12px"><b class="sm">سجل التحويلات</b>' +
        '<span class="tiny muted">' + transfers.length + ' حركة</span></div>' + walletTransferRows(transfers, walletAccount.name, 6)
      : '<p class="tiny muted" style="margin-top:10px">لسه مفيش تحويلات.</p>') +
  '</div>';
}

function walletScreen() {
  const rewards = state.ledger.filter((e) => e.type === 'task_reward' || e.type === 'pomo_reward').reduce((a, e) => a + e.amount, 0);
  const spent = state.ledger.filter((e) => e.type === 'purchase').reduce((a, e) => a + Math.abs(e.amount), 0);
  const saved = state.goals.reduce((a, g) => a + g.saved, 0);
  const transfers = (state.transfers || []).length;
  const recent = state.ledger.slice(0, 6);

  return '' +
  '<section class="screen">' +
    '<div class="hero" style="padding:16px">' +
      '<div class="balance-block" style="margin-top:0">' +
        '<div class="balance-label"><svg class="ico ico-sm"><use href="#i-wallet"/></svg> الرصيد المتاح</div>' +
        '<div class="balance-value">' + esc(fmtMoney(state.wallet.balance, { currency: false })) + ' <span class="cur">' + APP.currency + '</span></div>' +
      '</div>' +
      '<div class="tiles" style="margin-top:14px;grid-template-columns:1fr 1fr">' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>إجمالي المكافآت</span><b style="color:var(--money-in);font-size:16px">' + esc(fmtMoney(rewards)) + '</b></div>' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>إجمالي المشتريات</span><b style="color:var(--money-out);font-size:16px">' + esc(fmtMoney(spent)) + '</b></div>' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>مدخر في الأهداف</span><b style="color:var(--money-saved);font-size:16px">' + esc(fmtMoney(saved)) + '</b></div>' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>طلبات تحويل مسجلة</span><b style="font-size:16px">' + transfers + '</b></div>' +
      '</div>' +
    '</div>' +

    '<div class="grid-2">' +
      '<button class="btn btn-ghost" data-act="goto" data-id="ledger"><svg class="ico"><use href="#i-tasks"/></svg> سجل المعاملات</button>' +
      '<button class="btn btn-ghost" data-act="goto" data-id="wishlist"><svg class="ico"><use href="#i-target"/></svg> الأهداف والادخار</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-trend"/></svg> أحدث الحركات</h3>' +
        '<button class="link-btn" data-act="goto" data-id="ledger">السجل الكامل<svg class="ico"><use href="#i-back"/></svg></button></div>' +
      (recent.length ? '<div class="ledger">' + recent.map(ledgerRow).join('') + '</div>'
        : '<div class="empty"><svg class="ico"><use href="#i-wallet"/></svg><strong>مفيش حركات</strong><p>اعتمد مهمة أو اشتري مكافأة وهتلاقيها هنا.</p></div>') +
    '</div>' +

    walletTransferCard() +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-send"/></svg> التحويل للمحفظة الخارجية</h3></div>' +
      '<div class="note warn">مفيش مزود دفع مربوط بالتطبيق. أي حاجة هنا بتتسجل كـ<strong> طلب يدوي</strong> بس — مفيش فلوس بتتحول فعلًا، والرصيد الداخلي بيفضل زي ما هو.</div>' +
      '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="transfer"><svg class="ico"><use href="#i-send"/></svg> سجّل طلب تحويل</button>' +
      ((state.transfers || []).length ?
        '<div class="ledger" style="margin-top:10px">' + state.transfers.slice(0, 3).map(function (t) {
          return '<div class="ledger-row">' +
            '<div class="ledger-ico neutral"><svg class="ico"><use href="#i-send"/></svg></div>' +
            '<div class="ledger-main"><strong>' + esc(fmtMoney(t.amount)) + ' → ' + esc(t.destination) + '</strong>' +
              '<span>' + esc(fmtDate(t.ts, true)) + ' · مسجل فقط، مش منفذ</span></div>' +
            '<span class="chip amber">بانتظار مزود دفع</span>' +
          '</div>';
        }).join('') + '</div>' : '') +
    '</div>' +
  '</section>';
}

HANDLERS.transfer = function () {
  openModal({
    title: 'طلب تحويل (تسجيل فقط)',
    body: '<div class="note red" style="margin-bottom:12px">التطبيق مش مربوط بأي بوابة دفع. الطلب بيتسجل للمتابعة فقط، ومفيش أي تحويل حقيقي هيحصل، والرصيد مش هيتخصم.</div>' +
      '<form id="transferForm">' +
        '<div class="field"><label for="tr-amt">المبلغ (' + APP.currency + ')</label>' +
          '<input class="input" id="tr-amt" name="amount" type="number" step="0.5" min="1" placeholder="50">' +
          '<span class="err" data-err="amount"></span></div>' +
        '<div class="field"><label for="tr-dest">الوجهة</label>' +
          '<input class="input" id="tr-dest" name="destination" placeholder="مثال: محفظة موبايل / حساب بنكي" maxlength="80">' +
          '<span class="err" data-err="destination"></span></div>' +
      '</form>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="trSave">سجّل الطلب</button>',
    onMount: function (root, foot) {
      $('#trSave', foot).addEventListener('click', function () {
        const data = readForm($('#transferForm', root));
        try {
          commit('transfer', function () { requestExternalTransfer(toCents(data.amount), data.destination); });
          closeModal();
          toast('اتسجل الطلب (بدون تنفيذ)', 'info');
          render();
        } catch (err) { handleError(err); }
      });
    }
  });
};

/* --------------------------- حساب المحفظة ---------------------------- */

HANDLERS['wallet-claim'] = async function () {
  const nameEl = $('#wa-name');
  const pinEl = $('#wa-pin');
  const name = nameEl ? nameEl.value.trim() : '';
  const pin = pinEl ? pinEl.value.trim() : '';
  if (name.length < 2) return toast('اكتب اسمك الأول', 'error');
  if (!/^[0-9]{4,8}$/.test(pin)) return toast(WALLET_REASONS.bad_pin, 'error');
  const r = await walletClaim(name, pin);
  if (!r || !r.ok) return toast(WALLET_REASONS[(r && r.reason) || 'network'] || 'مش قادر أحجز الاسم', 'error');
  toast('اسمك اتحجز: ' + r.name, 'success');
  render();
};

HANDLERS['wallet-login-open'] = function () {
  openModal({
    title: 'ادخل على حسابك',
    body: '<p class="sm dim" style="line-height:1.8">اكتب نفس الاسم والرقم السري اللي حجزت بيهم — كده ترجع لفلوسك على أي جهاز.</p>' +
      '<form id="wlForm" novalidate>' +
        '<div class="field"><label for="wl-name">اسمك</label>' +
          '<input class="input" id="wl-name" maxlength="24" autocomplete="username"></div>' +
        '<div class="field"><label for="wl-pin">الرقم السري</label>' +
          '<input class="input" id="wl-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password"></div>' +
      '</form>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="wlGo">ادخل</button>',
    onMount: function (root, foot) {
      $('#wlGo', foot).addEventListener('click', async function () {
        const name = ($('#wl-name', root) || {}).value || '';
        const pin = ($('#wl-pin', root) || {}).value || '';
        if (name.trim().length < 2) return toast('اكتب اسمك', 'error');
        if (!/^[0-9]{4,8}$/.test(pin.trim())) return toast(WALLET_REASONS.bad_pin, 'error');
        const btn = this; btn.disabled = true; btn.textContent = 'بيدخل…';
        const r = await walletLogin(name.trim(), pin.trim());
        if (!r || !r.ok) {
          btn.disabled = false; btn.textContent = 'ادخل';
          return toast(WALLET_REASONS[(r && r.reason) || 'network'] || 'مش قادر أدخل', 'error');
        }
        closeModal();
        toast('أهلاً ' + r.name + ' — رصيدك ' + fmtMoney(r.balance), 'success');
        render();
      });
    }
  });
};

HANDLERS['wallet-logout'] = function () {
  confirmDialog({
    title: 'تطلع من الحساب؟',
    message: 'هيتشال الاسم والرقم السري من الجهاز ده. حسابك وفلوسك هيفضلوا على السيرفر، وترجع تدخل بنفس الاسم والرقم.',
    confirmText: 'اطلع'
  }).then(function (ok) {
    if (!ok) return;
    walletAccountWrite(null);
    render();
    toast('طلعنا من الحساب', 'info');
  });
};

HANDLERS['wallet-adopt-server'] = async function () {
  if (!walletOn()) return;
  const ok = await confirmDialog({
    title: 'تنزّل رصيدك لرصيد السيرفر؟',
    message: 'رصيد جهازك أعلى من رصيد السيرفر. لو اعتمدت رصيد السيرفر، الفرق هيتشال من جهازك.',
    note: 'رصيد السيرفر: ' + fmtMoney(walletAccount.balance || 0) + ' · رصيد جهازك: ' + fmtMoney(state.wallet.balance),
    confirmText: 'اعتمد رصيد السيرفر'
  });
  if (!ok) return;
  await walletSync({ render: true, adopt: true });
  toast('رصيدك بقى زي السيرفر', 'info');
  render();
};

HANDLERS['wallet-sync'] = async function () {
  await walletSync({ render: true });
  toast(walletOn() ? 'اتحدّث الرصيد' : 'الحساب مش مفتوح', 'info');
};

HANDLERS['wallet-save-limits'] = function () {
  const minEl = $('#wa-min');
  const maxEl = $('#wa-max');
  let min = Math.round(Number(minEl && minEl.value) * 100);
  let max = Math.round(Number(maxEl && maxEl.value) * 100);
  if (!(min >= WALLET_MIN_CENTS)) min = WALLET_MIN_CENTS;
  if (!(max >= min)) return toast('أكبر مبلغ لازم يكون أكبر من الأقل', 'error');
  if (max > WALLET_MAX_CENTS) max = WALLET_MAX_CENTS;
  commit('wallet-limits', function () {
    state.settings.transferMin = min;
    state.settings.transferMax = max;
  });
  toast('حدود التحويل اتظبطت', 'success');
  render();
};

HANDLERS['wallet-transfer'] = function () {
  if (!walletOn()) { toast('احجز اسمك الأول من الإعدادات', 'info'); return; }
  const lim = walletLimits();
  openModal({
    title: 'تحويل فلوس',
    body: '<form id="wtForm" novalidate>' +
      '<div class="field"><label for="wt-to">اسم اللي هتحوّل له</label>' +
        '<input class="input" id="wt-to" maxlength="24" placeholder="اسمه زي ما هو في إنجاز" autocomplete="off">' +
        '<span class="tiny muted" id="wt-to-hint"></span></div>' +
      '<div class="field"><label for="wt-amt">المبلغ (' + APP.currency + ')</label>' +
        '<input class="input" id="wt-amt" type="number" inputmode="decimal" step="1" min="' + Math.round(lim.min / 100) + '" placeholder="' + Math.round(lim.min / 100) + '">' +
        '<span class="tiny muted">من ' + esc(fmtMoney(lim.min)) + ' لـ ' + esc(fmtMoney(lim.max)) + ' · المتاح للتحويل ' + esc(fmtMoney(walletSpendable())) + '</span></div>' +
      '<div class="field"><label for="wt-note">ملاحظة (اختياري)</label>' +
        '<input class="input" id="wt-note" maxlength="60" placeholder="مثال: حق الكتب"></div>' +
    '</form>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="wtNext">التالي</button>',
    onMount: function (root, foot) {
      const toEl = $('#wt-to', root);
      const amtEl = $('#wt-amt', root);
      const noteEl = $('#wt-note', root);
      const hint = $('#wt-to-hint', root);
      if (toEl) {
        toEl.addEventListener('input', function () {
          if (walletHintTimer) clearTimeout(walletHintTimer);
          walletHintTimer = setTimeout(function () { walletNameHint(toEl, hint, 'transfer'); }, 550);
        });
      }
      $('#wtNext', foot).addEventListener('click', async function () {
        const to = toEl ? toEl.value.trim() : '';
        const amount = Math.round(Number(amtEl && amtEl.value) * 100);
        const note = noteEl ? noteEl.value.trim() : '';
        if (to.length < 2) return toast('اكتب اسم اللي هتحوّل له', 'error');
        if (!(amount > 0)) return toast('اكتب المبلغ', 'error');
        if (amount < lim.min) return toast(WALLET_REASONS.below_min, 'error');
        if (amount > lim.max) return toast(WALLET_REASONS.above_max, 'error');
        if (amount > walletSpendable()) return toast(WALLET_REASONS.insufficient + ' (المتاح ' + fmtMoney(walletSpendable()) + ')', 'error');
        if (walletKey(to) === walletKey(walletAccount.name)) return toast(WALLET_REASONS.self, 'error');
        const ok = await confirmDialog({
          title: 'تأكيد التحويل',
          message: 'هتحوّل ' + fmtMoney(amount) + ' لـ «' + to + '».',
          note: 'الفلوس بتخرج من رصيدك على طول. رصيدك بعد التحويل: ' + fmtMoney(Math.max(0, walletSpendable() - amount)) + '.',
          confirmText: 'أيوة، حوّل'
        });
        if (!ok) return;
        const btn = this;
        if (btn) { btn.disabled = true; btn.textContent = 'بيتحوّل…'; }
        const r = await walletSend(to, amount, note);
        if (!r || !r.ok) {
          if (btn) { btn.disabled = false; btn.textContent = 'التالي'; }
          return toast(WALLET_REASONS[(r && r.reason) || 'network'] || 'التحويل ماحصلش', 'error');
        }
        closeModal();
        toast('اتحوّل ' + fmtMoney(r.amount) + ' لـ ' + r.to, 'success');
        render();
      });
    }
  });
};

/* ------------------------------ ledger screen --------------------------- */

function ledgerScreen() {
  const types = [
    { id: 'all', name: 'الكل' },
    { id: 'task_reward', name: 'مكافآت' },
    { id: 'pomo_reward', name: 'بومودورو' },
    { id: 'purchase', name: 'مشتريات' },
    { id: 'savings_allocate', name: 'ادخار' },
    { id: 'savings_release', name: 'استرجاع' },
    { id: 'reversal', name: 'قيود عكسية' }
  ];
  let rows = state.ledger.slice();
  if (ledgerFilter !== 'all') rows = rows.filter((e) => e.type === ledgerFilter);
  const inflow = state.ledger.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
  const outflow = state.ledger.filter((e) => e.amount < 0).reduce((a, e) => a + e.amount, 0);

  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">سجل المعاملات</h1>' +
      '<p class="tiny muted">كل قيد ثابت — التصحيح بقيد عكسي، مش بتعديل.</p></div>' +
      '<button class="btn btn-ghost btn-sm" data-act="export">تصدير</button>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="card tight"><span class="tiny muted">داخل</span><div class="money pos" style="font-size:16px">' + esc(fmtMoney(inflow)) + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">خارج</span><div class="money neg" style="font-size:16px">' + esc(fmtMoney(outflow)) + '</div></div>' +
    '</div>' +
    '<div class="filters">' + types.map((t) =>
      '<button class="' + (ledgerFilter === t.id ? 'active' : '') + '" data-act="filter-ledger" data-id="' + t.id + '">' + t.name + '</button>').join('') + '</div>' +
    (rows.length ?
      '<div class="card"><div class="ledger">' + rows.map(ledgerRow).join('') + '</div></div>'
      : '<div class="card"><div class="empty"><svg class="ico"><use href="#i-wallet"/></svg><strong>مفيش قيود في الفلتر ده</strong><p>جرّب فلتر تاني.</p></div></div>') +
    '<p class="tiny muted" style="text-align:center">كل الأرصدة داخل التطبيق افتراضية وبتُحسب بوحدة ' + APP.currency + ' — مفيش سحب أو تحويل لأموال حقيقية.</p>' +
  '</section>';
}

HANDLERS['filter-ledger'] = function (id) { ledgerFilter = id || 'all'; render(); };

HANDLERS['reverse-entry'] = function (id) {
  const e = state.ledger.find(function (x) { return x.id === id; });
  if (!e) return;
  confirmDialog({
    title: 'قيد عكسي',
    message: 'هيتعمل قيد عكسي للعملية ' + e.id + ' بمبلغ ' + fmtMoney(-e.amount) + '. القيد الأصلي مش هيتعدل ولا هيتشال.',
    note: e.refType === 'task' ? 'المهمة هترجع «بانتظار الاعتماد» وتقدر تعتمدها تاني بعد التصحيح.' : '',
    confirmText: 'اعمل قيد عكسي'
  }).then(function (ok) {
    if (!ok) return;
    try {
      commit('reverse-entry', function () {
        reverseLedger(id, 'تصحيح يدوي');
        if (e.refType === 'task') {
          const t = state.tasks.find(function (x) { return x.id === e.refId; });
          if (t) { t.status = 'pending'; t.rewardLedgerId = null; t.approvedAt = null; }
        }
        if (e.refType === 'goal') {
          const g = state.goals.find(function (x) { return x.id === e.refId; });
          if (g) {
            if (e.type === 'savings_allocate') { g.saved = Math.max(0, g.saved - Math.abs(e.amount)); state.wallet.totalSaved = Math.max(0, state.wallet.totalSaved - Math.abs(e.amount)); }
            else if (e.type === 'savings_release') { g.saved += Math.abs(e.amount); state.wallet.totalSaved += Math.abs(e.amount); }
          }
        }
        if (e.type === 'purchase') {
          const p = state.purchases.find(function (x) { return x.ledgerId === e.id; });
          if (p) p.reversed = true;
          state.wallet.totalSpent = Math.max(0, state.wallet.totalSpent - Math.abs(e.amount));
        }
        if (e.type === 'task_reward' || e.type === 'pomo_reward') {
          state.wallet.totalEarned = Math.max(0, state.wallet.totalEarned - Math.abs(e.amount));
        }
      });
      toast('اتعمل القيد العكسي', 'success');
      render();
    } catch (err) { handleError(err); }
  });
};


/* --------------------------- wishlist / savings ------------------------- */

function goalCard(g) {
  const pct = g.target > 0 ? clamp(Math.round((g.saved / g.target) * 100), 0, 100) : 0;
  const left = Math.max(0, g.target - g.saved);
  const done = g.saved >= g.target;
  return '' +
  '<article class="goal">' +
    '<div class="goal-img">' + (g.image ? '<img src="' + esc(g.image) + '" alt="' + esc(g.name) + '" onerror="this.parentNode.textContent=\'' + esc(g.emoji || '🎯') + '\'">' : esc(g.emoji || '🎯')) + '</div>' +
    '<div class="goal-main">' +
      '<div class="goal-top"><strong>' + esc(g.name) + (done ? ' ✅' : '') + '</strong>' +
        '<span>' + esc(fmtMoney(g.saved)) + ' / ' + esc(fmtMoney(g.target)) + '</span></div>' +
      '<div class="progress ' + (done ? 'green' : 'amber') + ' thin"><i style="width:' + pct + '%"></i></div>' +
      '<div class="between" style="margin-top:2px">' +
        '<span class="tiny muted">' + pct + '% · ' + (done ? 'اكتمل الهدف' : 'فاضل ' + esc(fmtMoney(left))) + '</span>' +
        '<div class="task-actions">' +
          '<button class="mini-btn ok" data-act="allocate" data-id="' + g.id + '" title="خصّص مبلغ" aria-label="تخصيص"><svg class="ico"><use href="#i-plus"/></svg></button>' +
          (g.saved > 0 ? '<button class="mini-btn" data-act="release" data-id="' + g.id + '" title="استرجع" aria-label="استرجاع"><svg class="ico"><use href="#i-back"/></svg></button>' : '') +
          '<button class="mini-btn" data-act="edit-goal" data-id="' + g.id + '" title="تعديل" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button>' +
          '<button class="mini-btn bad" data-act="delete-goal" data-id="' + g.id + '" title="حذف" aria-label="حذف"><svg class="ico"><use href="#i-trash"/></svg></button>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</article>';
}

function wishlistScreen() {
  const totalSaved = state.goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = state.goals.reduce((a, g) => a + g.target, 0);
  const pct = totalTarget > 0 ? clamp(Math.round((totalSaved / totalTarget) * 100), 0, 100) : 0;
  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">قائمة الأمنيات</h1>' +
      '<p class="tiny muted">أهداف بتدخر لها من رصيدك، خطوة خطوة.</p></div>' +
      '<button class="btn btn-primary btn-sm" data-act="add-goal"><svg class="ico"><use href="#i-plus"/></svg> هدف</button>' +
    '</div>' +
    (state.goals.length ?
      '<div class="card">' +
        '<div class="between"><span class="tiny muted">إجمالي المدخر</span><span class="sm"><b>' + esc(fmtMoney(totalSaved)) + '</b> من ' + esc(fmtMoney(totalTarget)) + '</span></div>' +
        '<div class="progress amber" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>' +
      '</div>' +
      '<div class="stack">' + state.goals.map(goalCard).join('') + '</div>'
      : '<div class="card"><div class="empty"><svg class="ico"><use href="#i-target"/></svg><strong>مفيش أهداف لسه</strong>' +
        '<p>ضيف حاجة نفسك فيها، وخصّص جزء من مكافآتك لها.</p>' +
        '<button class="btn btn-primary btn-sm" data-act="add-goal" style="margin-top:8px"><svg class="ico"><use href="#i-plus"/></svg> أضف هدف</button></div></div>') +
    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> ادخار تلقائي</h3></div>' +
      '<div class="switch-row" style="padding-top:0">' +
        '<div><div class="sm">خصّص نسبة من كل مكافأة</div><span class="tiny muted">بتتخصم من المكافأة أول ما تعتمد المهمة</span></div>' +
        '<button class="switch" role="switch" aria-checked="' + (state.settings.autoSavePercent > 0 ? 'true' : 'false') + '" data-act="toggle-autosave"></button>' +
      '</div>' +
      (state.settings.autoSavePercent > 0 ?
        '<div class="filters" style="margin-top:4px">' + [5, 10, 15, 20, 30].map((p) =>
          '<button class="' + (state.settings.autoSavePercent === p ? 'active' : '') + '" data-act="set-autosave" data-id="' + p + '">' + p + '%</button>').join('') + '</div>' +
        '<p class="tiny muted" style="margin-top:6px">الهدف: ' + esc((activeAutoSaveGoal() || {}).name || 'مفيش هدف متاح') + '</p>'
        : '<p class="tiny muted">مقفول — المكافأة كلها بتنزل الرصيد المتاح.</p>') +
    '</div>' +
  '</section>';
}

function goalFormModal(goal) {
  const isEdit = !!goal;
  const g = goal || { name: '', target: '', emoji: '🎯', image: '', note: '' };
  const emojis = ['🎯', '📱', '💻', '🎧', '👟', '🎮', '🚲', '⌚', '📚', '🧳', '🎸', '🛋️'];
  openModal({
    title: isEdit ? 'تعديل الهدف' : 'هدف جديد',
    body: '<form id="goalForm" novalidate>' +
      '<div class="field"><label for="g-name">اسم الهدف</label>' +
        '<input class="input" id="g-name" name="name" maxlength="60" placeholder="مثال: موبايل جديد" value="' + esc(g.name) + '">' +
        '<span class="err" data-err="name"></span></div>' +
      '<div class="field"><label for="g-target">المبلغ المطلوب (' + APP.currency + ')</label>' +
        '<input class="input" id="g-target" name="target" type="number" step="0.5" min="1" placeholder="3000" value="' + (g.target ? fromCents(g.target) : '') + '">' +
        '<span class="err" data-err="target"></span></div>' +
      '<div class="field"><label>الأيقونة</label><div class="filters">' + emojis.map((e) =>
        '<button type="button" class="' + (g.emoji === e ? 'active' : '') + '" data-pick-emoji="' + e + '" style="font-size:17px;padding:6px 10px">' + e + '</button>').join('') + '</div>' +
        '<input type="hidden" name="emoji" value="' + esc(g.emoji || '🎯') + '"></div>' +
      '<div class="field"><label for="g-image">لينك صورة (اختياري)</label>' +
        '<input class="input" id="g-image" name="image" placeholder="https://..." value="' + esc(g.image || '') + '"></div>' +
      '<div class="field"><label for="g-note">ملاحظة</label>' +
        '<input class="input" id="g-note" name="note" maxlength="80" placeholder="ليه عايزه؟" value="' + esc(g.note || '') + '"></div>' +
    '</form>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="goalSave">' + (isEdit ? 'حفظ' : 'إضافة') + '</button>',
    onMount: function (root, foot) {
      $$('[data-pick-emoji]', root).forEach(function (btn) {
        btn.addEventListener('click', function () {
          $$('[data-pick-emoji]', root).forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          $('[name="emoji"]', root).value = btn.dataset.pickEmoji;
        });
      });
      $('#goalSave', foot).addEventListener('click', function () {
        const form = $('#goalForm', root);
        const data = readForm(form);
        try {
          commit('save-goal', function () {
            if (isEdit) updateGoal(goal.id, data);
            else createGoal(data);
          });
          closeModal();
          toast(isEdit ? 'اتعدّل الهدف' : 'اتضاف الهدف', 'success');
          render();
        } catch (err) {
          if (err.name === 'ValidationError') showFieldErrors(form, err.errors);
          handleError(err);
        }
      });
    }
  });
}

HANDLERS['add-goal'] = function () { goalFormModal(null); };
HANDLERS['edit-goal'] = function (id) {
  const g = state.goals.find((x) => x.id === id);
  if (g) goalFormModal(g);
};
HANDLERS['delete-goal'] = function (id) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) return;
  confirmDialog({
    title: 'حذف الهدف؟',
    message: 'هتحذف «' + g.name + '»' + (g.saved > 0 ? '، والمدخر (' + fmtMoney(g.saved) + ') هيرجع للرصيد المتاح.' : '.'),
    danger: true, confirmText: 'احذف'
  }).then(function (ok) {
    if (!ok) return;
    try {
      commit('delete-goal', function () { deleteGoal(id); });
      toast('اتحذف الهدف', 'info');
      render();
    } catch (err) { handleError(err); }
  });
};

function amountModal(opts) {
  openModal({
    title: opts.title,
    body: '<div class="sum"><span>الرصيد المتاح</span><b>' + esc(fmtMoney(state.wallet.balance)) + '</b></div>' +
      (opts.max ? '<div class="sum"><span>المتاح للسحب</span><b>' + esc(fmtMoney(opts.max)) + '</b></div>' : '') +
      '<form id="amountForm" style="margin-top:12px"><div class="field">' +
        '<label for="amt">المبلغ (' + APP.currency + ')</label>' +
        '<input class="input" id="amt" name="amount" type="number" step="0.5" min="0.5" placeholder="10" autofocus>' +
        '<span class="err" data-err="amount"></span></div>' +
        '<div class="filters">' + [5, 10, 25, 50].map((v) => '<button type="button" data-quick="' + v + '">' + v + '</button>').join('') + '</div>' +
      '</form>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button><button class="btn btn-primary" id="amtGo">' + esc(opts.confirmText || 'تأكيد') + '</button>',
    onMount: function (root, foot) {
      $$('[data-quick]', root).forEach(function (b) {
        b.addEventListener('click', function () { $('#amt', root).value = b.dataset.quick; });
      });
      $('#amtGo', foot).addEventListener('click', function () {
        const val = $('#amt', root).value;
        try {
          commit(opts.kind, function () { opts.run(toCents(val)); });
          closeModal();
          toast(opts.success, 'success');
          render();
        } catch (err) { handleError(err); }
      });
    }
  });
}

HANDLERS.allocate = function (id) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) return;
  amountModal({
    title: 'تخصيص للهدف: ' + g.name,
    confirmText: 'خصّص',
    success: 'اتخصم من الرصيد واتضاف للهدف',
    kind: 'allocate',
    run: function (cents) { allocateToGoal(id, cents); }
  });
};
HANDLERS.release = function (id) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) return;
  amountModal({
    title: 'استرجاع من: ' + g.name,
    confirmText: 'استرجع',
    success: 'رجع المبلغ للرصيد المتاح',
    kind: 'release',
    max: g.saved,
    run: function (cents) { releaseFromGoal(id, cents); }
  });
};
HANDLERS['toggle-autosave'] = function () {
  try {
    commit('autosave', function () {
      state.settings.autoSavePercent = state.settings.autoSavePercent > 0 ? 0 : 10;
    });
    toast(state.settings.autoSavePercent > 0 ? 'الادخار التلقائي اتفعّل (10%)' : 'الادخار التلقائي اتقفل', 'info');
    render();
  } catch (err) { handleError(err); }
};
HANDLERS['set-autosave'] = function (id) {
  try {
    commit('autosave-pct', function () { state.settings.autoSavePercent = Number(id) || 0; });
    render();
  } catch (err) { handleError(err); }
};
/* ==========================================================================
   app.js (7) — statistics, calendar, achievements & challenges
   ========================================================================== */

function drawCharts() { /* charts are rendered as inline SVG; nothing to do */ }

/* -------------------------------- charts -------------------------------- */

function barChartSvg(series, opts) {
  const o = opts || {};
  const w = 320, h = 132, pad = 18, bottom = 20;
  const max = Math.max.apply(null, series.map((s) => s.value).concat([1]));
  const bw = (w - pad * 2) / series.length;
  let bars = '';
  series.forEach(function (s, i) {
    const bh = Math.round(((h - bottom - 10) * s.value) / max);
    const x = pad + i * bw + bw * 0.18;
    const y = h - bottom - bh;
    bars += '<rect class="' + (s.alt ? 'bar-alt' : 'bar') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
      '" width="' + (bw * 0.64).toFixed(1) + '" height="' + Math.max(2, bh) + '" rx="4"></rect>';
    if (s.value > 0) {
      bars += '<text class="val" x="' + (x + bw * 0.32).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle">' + Math.round(fromCents(s.value)) + '</text>';
    }
    bars += '<text class="lbl" x="' + (x + bw * 0.32).toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle">' + esc(s.label) + '</text>';
  });
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(o.label || 'رسم بياني') + '">' +
    '<defs><linearGradient id="gBar" x1="0" y1="0" x2="0" y2="1">' +
    '<stop class="stop-a" offset="0" stop-color="#a9702f"/><stop class="stop-b" offset="1" stop-color="#6a4222"/></linearGradient>' +
    '<linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">' +
    '<stop class="stop-c" offset="0" stop-color="rgba(138,90,48,.32)"/><stop class="stop-d" offset="1" stop-color="rgba(138,90,48,0)"/></linearGradient></defs>' +
    '<line class="grid-line" x1="' + pad + '" y1="' + (h - bottom) + '" x2="' + (w - pad) + '" y2="' + (h - bottom) + '"></line>' +
    bars + '</svg>';
}

function lineChartSvg(series) {
  const w = 320, h = 120, pad = 12;
  const values = series.map((s) => s.value);
  const max = Math.max.apply(null, values.concat([1]));
  const min = Math.min.apply(null, values.concat([0]));
  const span = Math.max(1, max - min);
  const stepX = (w - pad * 2) / Math.max(1, series.length - 1);
  const pts = series.map(function (s, i) {
    const x = pad + i * stepX;
    const y = h - 20 - ((s.value - min) / span) * (h - 34);
    return { x: x, y: y, v: s.value, label: s.label };
  });
  const line = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
  const area = line + ' L' + pts[pts.length - 1].x.toFixed(1) + ' ' + (h - 20) + ' L' + pts[0].x.toFixed(1) + ' ' + (h - 20) + ' Z';
  const dots = pts.map((p) => '<circle class="dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.6" fill="#8a5a30"></circle>').join('');
  const labels = pts.filter((p, i) => i % 2 === 0 || i === pts.length - 1)
    .map((p) => '<text class="lbl" x="' + p.x.toFixed(1) + '" y="' + (h - 4) + '" text-anchor="middle">' + esc(p.label) + '</text>').join('');
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="تطور الرصيد">' +
    '<path class="chart-area" d="' + area + '"></path>' +
    '<path class="chart-line" d="' + line + '"></path>' + dots + labels + '</svg>';
}

/* ------------------------------ stats screen ---------------------------- */

function statsScreen() {
  const today = todayEarnings();
  const week = weekEarnings();
  const month = monthEarnings();
  const approvedTasks = state.tasks.filter((t) => t.status === 'approved');

  /* last 7 days earnings */
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const key = dayKey(d);
    const total = state.ledger.filter((e) => (e.type === 'task_reward' || e.type === 'pomo_reward') && dayKey(e.ts) === key)
      .reduce((a, e) => a + e.amount, 0);
    days.push({ label: AR_DAYS_SHORT[d.getDay()], value: total });
  }

  /* balance evolution over last 10 days */
  const balSeries = [];
  for (let i = 9; i >= 0; i--) {
    const endOfDay = addDays(startOfDay(), -i + 1).getTime() - 1;
    const bal = state.ledger.filter((e) => new Date(e.ts).getTime() <= endOfDay)
      .reduce((a, e) => a + e.amount, 0);
    balSeries.push({ label: String(addDays(new Date(), -i).getDate()), value: bal });
  }

  /* category breakdown */
  const byCat = CATEGORIES.map(function (c) {
    const items = approvedTasks.filter((t) => t.category === c.id);
    return { cat: c, count: items.length, sum: items.reduce((a, t) => a + t.value, 0) };
  }).sort((a, b) => b.count - a.count);
  const maxCat = Math.max.apply(null, byCat.map((c) => c.count).concat([1]));
  const top = byCat[0];

  const spent = state.ledger.filter((e) => e.type === 'purchase').reduce((a, e) => a + Math.abs(e.amount), 0);
  const avg = approvedTasks.length ? Math.round(state.wallet.totalEarned / approvedTasks.length) : 0;

  return '' +
  '<section class="screen">' +
    '<div><h1 style="font-size:19px;font-weight:800">الإحصائيات</h1>' +
      '<p class="tiny muted">أرقام حقيقية من بياناتك، مش تقديرات.</p></div>' +

    '<div class="grid-3">' +
      '<div class="card tight"><span class="tiny muted">النهاردة</span><div class="money pos" style="font-size:15px">' + esc(fmtMoney(today)) + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">الأسبوع</span><div class="money pos" style="font-size:15px">' + esc(fmtMoney(week)) + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">الشهر</span><div class="money pos" style="font-size:15px">' + esc(fmtMoney(month)) + '</div></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-chart"/></svg> أرباح آخر 7 أيام</h3>' +
        '<span class="chip outline">' + esc(fmtMoney(days.reduce((a, d) => a + d.value, 0))) + '</span></div>' +
      barChartSvg(days, { label: 'أرباح آخر 7 أيام' }) +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-trend"/></svg> تطور الرصيد (10 أيام)</h3>' +
        '<span class="chip ' + (state.wallet.balance >= 0 ? 'green' : 'red') + '">' + esc(fmtMoney(state.wallet.balance)) + '</span></div>' +
      lineChartSvg(balSeries) +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-tasks"/></svg> أكثر التصنيفات إنجازًا</h3></div>' +
      (approvedTasks.length ? byCat.filter((c) => c.count > 0).map(function (c) {
        const pct = clamp(Math.round((c.count / maxCat) * 100), 4, 100);
        return '<div style="margin-bottom:10px">' +
          '<div class="between" style="margin-bottom:3px"><span class="sm">' + c.cat.emoji + ' ' + esc(c.cat.name) + '</span>' +
          '<span class="tiny muted">' + c.count + ' مهمة · ' + esc(fmtMoney(c.sum)) + '</span></div>' +
          '<div class="progress thin"><i style="width:' + pct + '%"></i></div></div>';
      }).join('') : '<div class="empty"><svg class="ico"><use href="#i-chart"/></svg><strong>مفيش بيانات لسه</strong><p>اعتمد مهام وهتلاقي التصنيفات هنا.</p></div>') +
    '</div>' +

    '<div class="grid-2">' +
      '<div class="card tight"><span class="tiny muted">مهام معتمدة</span><div style="font-size:18px;font-weight:800">' + approvedTasks.length + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">متوسط المكافأة</span><div class="money" style="font-size:15px">' + esc(fmtMoney(avg)) + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">قيمة المشتريات</span><div class="money neg" style="font-size:15px">' + esc(fmtMoney(spent)) + '</div></div>' +
      '<div class="card tight"><span class="tiny muted">أكثر تصنيف</span><div class="sm" style="font-weight:800">' + (top && top.count ? top.cat.emoji + ' ' + esc(top.cat.name) : '—') + '</div></div>' +
    '</div>' +
  '</section>';
}

/* ------------------------------- calendar ------------------------------- */

HANDLERS['cal-prev'] = function () {
  calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
  render();
};
HANDLERS['cal-next'] = function () {
  calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
  render();
};
HANDLERS['cal-today'] = function () {
  calCursor = new Date();
  calSelected = dayKey();
  render();
};
HANDLERS['cal-select'] = function (id) {
  calSelected = id;
  render();
};

function calendarScreen() {
  const year = calCursor.getFullYear();
  const month = calCursor.getMonth();
  const first = new Date(year, month, 1);
  const startOffset = first.getDay(); /* Sunday first, as in Egypt */
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayK = dayKey();

  const tasksByDay = {};
  state.tasks.forEach(function (t) {
    if (!t.due) return;
    (tasksByDay[t.due] = tasksByDay[t.due] || []).push(t);
  });

  let cells = '';
  for (let i = 0; i < startOffset; i++) {
    const d = new Date(year, month, 1 - (startOffset - i));
    cells += '<div class="cal-day out"><span class="n">' + d.getDate() + '</span></div>';
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const key = year + '-' + pad2(month + 1) + '-' + pad2(d);
    const has = !!tasksByDay[key];
    const cls = ['cal-day'];
    if (key === todayK) cls.push('today');
    if (key === calSelected) cls.push('sel');
    if (has) cls.push('has');
    cells += '<button class="' + cls.join(' ') + '" data-act="cal-select" data-id="' + key + '">' +
      '<span class="n">' + d + '</span></button>';
  }
  const tail = (7 - ((startOffset + daysInMonth) % 7)) % 7;
  for (let i = 1; i <= tail; i++) {
    cells += '<div class="cal-day out"><span class="n">' + i + '</span></div>';
  }

  const selTasks = (tasksByDay[calSelected] || []).sort((a, b) => a.status.localeCompare(b.status));
  const weekStart = startOfWeek();
  const weekRows = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const key = dayKey(d);
    const items = tasksByDay[key] || [];
    weekRows.push({
      key: key, label: AR_DAYS_SHORT[d.getDay()], date: d,
      items: items, money: items.filter((t) => t.status === 'approved').reduce((a, t) => a + t.value, 0)
    });
  }

  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">التقويم</h1>' +
        '<p class="tiny muted">مواعيدك النهائية في مكان واحد.</p></div>' +
      '<button class="btn btn-ghost btn-sm" data-act="cal-today">النهاردة</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="cal-head">' +
        '<button class="icon-btn" data-act="cal-next" aria-label="الشهر التالي"><svg class="ico" style="transform:rotate(180deg)"><use href="#i-back"/></svg></button>' +
        '<div class="cal-title">' + AR_MONTHS[month] + ' ' + year + '</div>' +
        '<button class="icon-btn" data-act="cal-prev" aria-label="الشهر السابق"><svg class="ico"><use href="#i-back"/></svg></button>' +
      '</div>' +
      '<div class="cal-grid">' +
        ['ن','ث','ر','خ','ج','س','ح'].map((d) => '<div class="cal-dow">' + d + '</div>').join('') +
        cells +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-calendar"/></svg> ' +
        esc(fmtDate(calSelected)) + '</h3><span class="chip outline">' + selTasks.length + ' مهمة</span></div>' +
      (selTasks.length ? '<div class="list">' + selTasks.map(taskRow).join('') + '</div>'
        : '<div class="empty"><svg class="ico"><use href="#i-calendar"/></svg><strong>مفيش مهام في اليوم ده</strong><p>اضغط على يوم تاني أو ضيف مهمة بموعد.</p></div>') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-clock"/></svg> الأسبوع الحالي</h3>' +
        '<span class="chip outline">' + esc(fmtMoney(weekRows.reduce((a, w) => a + w.money, 0))) + '</span></div>' +
      '<div class="week-list">' + weekRows.map(function (w) {
        const done = w.items.filter((t) => t.status === 'approved').length;
        return '<div class="week-row">' +
          '<span class="wd">' + w.label + ' ' + w.date.getDate() + '</span>' +
          '<span class="wc ellipsis">' + (w.items.length ? w.items.map((t) => esc(t.title)).join(' · ') : '<span class="muted">مفيش مهام</span>') + '</span>' +
          (w.items.length ? '<span class="chip ' + (done === w.items.length ? 'green' : 'outline') + '">' + done + '/' + w.items.length + '</span>' : '') +
        '</div>';
      }).join('') + '</div>' +
    '</div>' +
  '</section>';
}

/* ----------------------------- achievements ----------------------------- */

const CHALLENGES_DAILY = [
  { id: 'd1', name: 'أنجز 3 مهام النهاردة', xp: 30, target: 3,
    value: () => todayApproved().length },
  { id: 'd2', name: 'اكسب 30 ' + APP.currency + ' النهاردة', xp: 25, target: 30,
    value: () => Math.floor(fromCents(todayEarnings())) },
  { id: 'd3', name: 'خلّص مهمة أولوية عالية', xp: 20, target: 1,
    value: () => todayApproved().filter((t) => t.priority === 'high').length }
];

const CHALLENGES_WEEKLY = [
  { id: 'w1', name: '10 مهام في الأسبوع', xp: 80, target: 10,
    value: () => state.tasks.filter((t) => t.status === 'approved' && new Date(t.approvedAt).getTime() >= startOfWeek().getTime()).length },
  { id: 'w2', name: 'اكسب 150 ' + APP.currency + ' الأسبوع ده', xp: 70, target: 150,
    value: () => Math.floor(fromCents(weekEarnings())) },
  { id: 'w3', name: 'سلسلة 5 أيام', xp: 60, target: 5,
    value: () => state.stats.streak }
];

function claimKey(scope) {
  if (scope === 'daily') return 'daily:' + dayKey();
  return 'weekly:' + dayKey(startOfWeek());
}

function isClaimed(scope, id) {
  const bucket = state.claims[claimKey(scope)];
  return Array.isArray(bucket) && bucket.indexOf(id) >= 0;
}

function claimChallenge(scope, id) {
  const list = scope === 'daily' ? CHALLENGES_DAILY : CHALLENGES_WEEKLY;
  const ch = list.find((c) => c.id === id);
  if (!ch) throw new Error('التحدي مش موجود');
  if (isClaimed(scope, id)) throw new Error('التحدي ده اتصرف قبل كده');
  if (ch.value() < ch.target) throw new Error('لسه مكملتش التحدي');
  const key = claimKey(scope);
  if (!state.claims[key]) state.claims[key] = [];
  state.claims[key].push(id);
  addXp(ch.xp, 'challenge');
  notify('challenge', 'تحدي مكتمل: ' + ch.name, 'خدت +' + ch.xp + ' XP');
}

HANDLERS['claim-challenge'] = function (id) {
  const scope = id.indexOf('w') === 0 ? 'weekly' : 'daily';
  try {
    commit('claim', function () { claimChallenge(scope, id); });
    toast('اتصرف التحدي! +XP', 'success');
    render();
  } catch (err) { handleError(err); }
};

function challengeCard(ch, scope) {
  const val = ch.value();
  const pct = clamp(Math.round((val / ch.target) * 100), 0, 100);
  const done = val >= ch.target;
  const claimed = isClaimed(scope, ch.id);
  return '<div style="margin-bottom:10px">' +
    '<div class="between" style="margin-bottom:4px">' +
      '<span class="sm">' + esc(ch.name) + '</span>' +
      (claimed ? '<span class="chip green">اتصرف</span>'
        : done ? '<button class="btn btn-sm btn-primary" data-act="claim-challenge" data-id="' + ch.id + '">استلم +' + ch.xp + ' XP</button>'
        : '<span class="chip outline">' + Math.min(val, ch.target) + '/' + ch.target + '</span>') +
    '</div>' +
    '<div class="progress thin ' + (done ? 'green' : '') + '"><i style="width:' + pct + '%"></i></div>' +
  '</div>';
}

function achievementsScreen() {
  const have = unlockedIds();
  const lvl = levelInfo(state.stats.xp);
  return '' +
  '<section class="screen">' +
    '<div><h1 style="font-size:19px;font-weight:800">الإنجازات</h1>' +
      '<p class="tiny muted">' + have.size + ' من ' + ACHIEVEMENTS.length + ' شارة مفتوحة.</p></div>' +

    '<div class="hero" style="padding:16px">' +
      '<div class="between">' +
        '<div><div class="tiny muted">المستوى الحالي</div><div style="font-size:26px;font-weight:800">' + lvl.level + ' · ' + esc(lvl.title) + '</div></div>' +
        '<div class="level-pill"><span class="dot"></span>' + state.stats.xp + ' XP</div>' +
      '</div>' +
      '<div class="hero-xp"><div class="xp-head"><span dir="ltr">' + lvl.into + ' / ' + lvl.need + '</span><span>للمستوى ' + (lvl.level + 1) + '</span></div>' +
        '<div class="progress"><i style="width:' + lvl.pct + '%"></i></div></div>' +
      '<div class="tiles" style="margin-top:12px;grid-template-columns:1fr 1fr">' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>سلسلة حالية</span><b style="font-size:16px">' + state.stats.streak + ' يوم</b></div>' +
        '<div class="tile" style="background:#fffaf2;border-color:rgba(106,66,34,.26)"><span>أطول سلسلة</span><b style="font-size:16px">' + state.stats.bestStreak + ' يوم</b></div>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-flame"/></svg> تحديات اليوم</h3><span class="chip outline">تتجدد كل يوم</span></div>' +
      CHALLENGES_DAILY.map((c) => challengeCard(c, 'daily')).join('') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-star"/></svg> تحديات الأسبوع</h3><span class="chip outline">من الاثنين</span></div>' +
      CHALLENGES_WEEKLY.map((c) => challengeCard(c, 'weekly')).join('') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-trophy"/></svg> لوحة الشارات</h3></div>' +
      '<div class="ach-grid">' + ACHIEVEMENTS.map(function (a) {
        const on = have.has(a.id);
        return '<div class="ach ' + (on ? 'unlocked' : 'locked') + '">' +
          '<div class="ach-medal">' + (on ? a.icon : '🔒') + '</div>' +
          '<div><b>' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div></div>';
      }).join('') + '</div>' +
    '</div>' +
  '</section>';
}
/* ==========================================================================
   app.js (8) — notifications, more, settings, install, seed, boot
   ========================================================================== */

/* ---------------------------- notifications ----------------------------- */

const NOTIF_ICONS = {
  reward: 'i-check', level: 'i-star', achievement: 'i-trophy', purchase: 'i-store',
  goal: 'i-target', challenge: 'i-spark', due: 'i-clock', transfer: 'i-send', system: 'i-bell'
};

function notificationsScreen() {
  const list = state.notifications;
  return '' +
  '<section class="screen">' +
    '<div class="between">' +
      '<div><h1 style="font-size:19px;font-weight:800">الإشعارات</h1>' +
        '<p class="tiny muted">' + unreadCount() + ' غير مقروء من ' + list.length + '</p></div>' +
      (list.length ? '<button class="btn btn-ghost btn-sm" data-act="mark-all-read">علّم الكل مقروء</button>' : '') +
    '</div>' +
    (list.length ?
      '<div class="card"><div>' + list.map(function (n) {
        return '<div class="notif ' + (n.read ? '' : 'unread') + '">' +
          '<div class="notif-ico"><svg class="ico"><use href="#' + (NOTIF_ICONS[n.type] || 'i-bell') + '"/></svg></div>' +
          '<div class="notif-main"><b>' + esc(n.title) + '</b>' +
            '<p>' + esc(n.body) + '</p><time>' + esc(fmtRelative(n.ts)) + '</time></div>' +
        '</div>';
      }).join('') + '</div></div>'
      : '<div class="card"><div class="empty"><svg class="ico"><use href="#i-bell"/></svg><strong>مفيش إشعارات</strong><p>أول اعتماد مهمة أو شراء هتلاقيه هنا.</p></div></div>') +
  '</section>';
}

HANDLERS['mark-all-read'] = function () {
  commit('mark-read', function () { state.notifications.forEach((n) => { n.read = true; }); });
  render();
};

function openNotifications() {
  commit('open-notifs', function () {});
  navigate('notifications');
  setTimeout(function () {
    commit('mark-read-2', function () { state.notifications.forEach((n) => { n.read = true; }); });
    renderNotifBadge();
  }, 900);
}

/* -------------------------------- more ---------------------------------- */

function moreScreen() {
  const items = [
    { id: 'stats', icon: 'i-chart', title: 'الإحصائيات والتقارير', sub: 'أرباح، مهام، تطور الرصيد' },
    { id: 'calendar', icon: 'i-calendar', title: 'التقويم والتخطيط', sub: 'مواعيدك النهائية' },
    { id: 'achievements', icon: 'i-trophy', title: 'المستويات والإنجازات', sub: 'XP، شارات، تحديات' },
    { id: 'wishlist', icon: 'i-target', title: 'قائمة الأمنيات', sub: 'أهداف وادخار' },
    { id: 'ledger', icon: 'i-tasks', title: 'سجل المعاملات', sub: 'كل قيد مالي' },
    { id: 'notifications', icon: 'i-bell', title: 'الإشعارات', sub: unreadCount() + ' غير مقروء' },
    { id: 'settings', icon: 'i-cog', title: 'الإعدادات', sub: 'بياناتك والتثبيت' }
  ];
  const lvl = levelInfo(state.stats.xp);
  return '' +
  '<section class="screen">' +
    '<div class="hero" style="padding:16px">' +
      '<div class="between">' +
        '<div class="row" style="gap:10px">' +
          '<div class="brand-mark" style="width:44px;height:44px;border-radius:14px">' +
            '<svg viewBox="0 0 512 512"><defs><linearGradient id="bmm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8702f"/><stop offset="0.5" stop-color="#7d4d26"/><stop offset="1" stop-color="#523116"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#bmm)"/><path d="M138.6 309.0 L214.3 412.7 L257.7 371.3 L157.4 291.0 Z" fill="#fff"/><path d="M259.2 411.0 L412.5 193.0 L395.5 179.0 L212.8 373.0 Z" fill="#fff"/><circle cx="148" cy="300" r="13" fill="#fff"/><circle cx="404" cy="186" r="11" fill="#fff"/><circle cx="236" cy="392" r="30" fill="#fff"/><circle cx="386" cy="408" r="24" fill="#f0cd93"/></svg></div>' +
          '<div><div style="font-size:16px;font-weight:800">' + esc(state.profile.name || 'صاحبي') + '</div>' +
            '<div class="tiny muted">مستوى ' + lvl.level + ' · ' + esc(lvl.title) + ' · ' + state.stats.xp + ' XP</div></div>' +
        '</div>' +
        '<span class="chip green">' + esc(fmtMoney(state.wallet.balance)) + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="menu-list">' + items.map(function (it) {
      return '<button class="menu-item" data-act="goto" data-id="' + it.id + '">' +
        '<span class="mi-ico"><svg class="ico"><use href="#' + it.icon + '"/></svg></span>' +
        '<span class="mi-txt"><b>' + it.title + '</b><span>' + esc(it.sub) + '</span></span>' +
        '<span class="chev"><svg class="ico"><use href="#i-back"/></svg></span></button>';
    }).join('') + '</div>' +
    '<p class="tiny muted" style="text-align:center">إنجاز ' + APP.version + ' · بياناتك محفوظة على جهازك</p>' +
    '<p class="more-credit">صنعه <span class="sig-hand sig-inline">حسن الصاوي</span></p>' +
  '</section>';
}

/* ------------------------------- settings ------------------------------- */

/* كارت الإشعارات في الإعدادات: السماح مرة واحدة، وبعدها مفاتيح لكل نوع */
function pushCard() {
  if (!pushSupported()) {
    return '<div class="card"><div class="card-head"><h3><svg class="ico"><use href="#i-bell"/></svg> الإشعارات</h3></div>' +
      '<p class="tiny muted">المتصفح ده مش بيدعم الإشعارات. على الأندرويد افتح إنجاز من كروم، وعلى الأيفون لازم تضيف التطبيق للشاشة الرئيسية الأول.</p></div>';
  }
  const local = pushLocal();
  const on = Notification.permission === 'granted' && !!local && !!local.endpoint;
  const p = state.settings.push || {};
  if (!on) {
    return '<div class="card" id="pushCard">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-bell"/></svg> الإشعارات</h3></div>' +
      '<p class="tiny muted">إنجاز يبعتلك إشعار على الموبايل حتى لو التطبيق مقفول: مهمة معادها جه، تنبيه يومي، ورسالة البداية. محتاج تسمح بالإشعارات مرة واحدة بس.</p>' +
      '<button class="btn btn-primary btn-block btn-sm" style="margin-top:8px" data-act="push-enable">' +
        '<svg class="ico"><use href="#i-bell"/></svg> فعّل الإشعارات</button>' +
      '</div>';
  }
  const row = function (key, title, sub) {
    const isOn = p[key] !== false;
    return '<button class="switch-row" data-act="push-toggle" data-id="' + key + '" style="margin-top:8px">' +
      '<span class="mi-ico"><svg class="ico"><use href="#i-' + (isOn ? 'check' : 'x') + '"/></svg></span>' +
      '<span class="switch-txt"><b>' + title + '</b><span>' + sub + '</span></span>' +
      '<span class="switch ' + (isOn ? 'on' : '') + '" aria-hidden="true"><i></i></span>' +
    '</button>';
  };
  /* ساعة زي أي ساعة على الحيط: ١ لـ ١٢، صباحًا أو مساءً */
  const timePicker = function (id, value24, label) {
    const h24 = Number(value24) >= 0 && Number(value24) <= 23 ? Number(value24) : 0;
    const pm = h24 >= 12;
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const nums = [];
    for (let i = 1; i <= 12; i++) nums.push(i);
    return '<div class="field" style="margin-top:8px"><label for="' + id + '-h">' + label + '</label>' +
      '<div class="row" style="gap:6px">' +
        '<select class="select" id="' + id + '-h" data-time="' + id + '" style="flex:1">' +
          nums.map(function (h) { return '<option value="' + h + '"' + (h === h12 ? ' selected' : '') + '>' + h + '</option>'; }).join('') +
        '</select>' +
        '<select class="select" id="' + id + '-p" data-time="' + id + '" style="flex:1">' +
          '<option value="am"' + (pm ? '' : ' selected') + '>ص</option>' +
          '<option value="pm"' + (pm ? ' selected' : '') + '>م</option>' +
        '</select>' +
      '</div></div>';
  };
  return '<div class="card" id="pushCard">' +
    '<div class="card-head"><h3><svg class="ico"><use href="#i-bell"/></svg> الإشعارات</h3><span class="chip green">شغالة</span></div>' +
    row('task', 'المهام', 'إشعار يوم ما المهمة معادها، في الميعاد اللي تحت') +
    (p.task === false ? '' : timePicker('task', p.taskHour, 'ميعاد تنبيه المهام')) +
    row('pomo', 'البومودورو', 'لما الجلسة تخلص والتطبيق مفتوح') +
    row('daily', 'التنبيه اليومي', 'مرة كل يوم في ميعاد تختاره') +
    (p.daily === false ? '' : timePicker('daily', p.dailyHour, 'ميعاد التنبيه اليومي')) +
    row('notice', 'رسالة البداية', 'بتوصل بالفترة اللي محددة في المشرف') +
    '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:10px" data-act="push-disable">اقفل الإشعارات على الجهاز ده</button>' +
    '</div>';
}

function settingsScreen() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const voiceOn = state.settings.voice !== false;
  const own = state.settings.customVoice;
  const bothOn = state.settings.sound && voiceOn;
  const bothOff = !state.settings.sound && !voiceOn;
  const voiceBlock = '' +
    '<div class="voice-block">' +
      '<div class="between">' +
        '<b class="sm">صوت نهاية الجلسة</b>' +
        '<span class="chip ' + (own && voiceOn ? 'green' : 'outline') + '">' + (own ? (voiceOn ? 'شغال' : 'مقفول') : 'مفيش ملف') + '</span>' +
      '</div>' +
      '<p class="tiny muted" style="margin:4px 0 0">مفيش أصوات جوه التطبيق. اختار ملف صوت من جهازك (تسجيل أو أغنية) وهو اللي بيشتغل آخر كل جلسة — ولو مفيش ملف، مفيش صوت.</p>' +
      '<button class="btn ' + (own ? 'btn-ghost' : 'btn-primary') + ' btn-block btn-sm" style="margin-top:8px" data-act="pick-voice-file">' +
        '<svg class="ico"><use href="#i-voice"/></svg> ' + (own ? 'غيّر الملف من جهازك' : 'اختار صوت من جهازك') + '</button>' +
      '<input type="file" id="voiceFileInput" accept="audio/*" hidden>' +
      (own
        ? '<div class="voice-file' + (voiceOn ? ' active' : '') + '" style="margin-top:8px">' +
            '<span class="voice-file-ico"><svg class="ico"><use href="#i-voice"/></svg></span>' +
            '<div class="voice-file-txt">' +
              '<b class="sm ellipsis">' + esc(own.name) + '</b>' +
              '<span class="tiny muted">' + fmtFileSize(own.size) + ' · ' + (voiceOn ? 'بيشتغل آخر كل جلسة' : 'محفوظ على الجهاز، والصوت مقفول') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="btn-row" style="margin-top:8px;flex-wrap:wrap">' +
            '<button class="btn btn-ghost btn-sm" data-act="play-custom-voice"><svg class="ico"><use href="#i-voice"/></svg> اسمع ملفك</button>' +
            '<button class="btn btn-ghost btn-sm" data-act="remove-custom-voice">امسح الملف</button>' +
          '</div>'
        : '') +
      '<button class="switch-row" data-act="toggle-voice" style="margin-top:8px">' +
        '<span class="mi-ico"><svg class="ico"><use href="#i-' + (voiceOn ? 'check' : 'x') + '"/></svg></span>' +
        '<span class="switch-txt"><b>الصوت</b><span>' + (voiceOn ? 'شغال' : 'متقفل') + '</span></span>' +
        '<span class="switch ' + (voiceOn ? 'on' : '') + '" aria-hidden="true"><i></i></span>' +
      '</button>' +
      '<p class="tiny muted" style="margin-top:8px">الملف بيفضل على جهازك بس — مش بيترفع على أي سيرفر.</p>' +
    '</div>';
  /* الفيدباك: ظرف بسيط، والاسم جواه بيتاخد من اسمه وبيتعدل قبل الإرسال */
  /* حساب المحفظة: الاسم المحجوز، والرصيد اللي على السيرفر، وحدود التحويل */
  const walletLim = walletLimits();
  const walletCard = '' +
    '<div class="card" id="walletAccountCard">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-wallet"/></svg> حسابك في إنجاز</h3>' +
        '<span class="chip ' + (walletOn() ? 'green' : 'outline') + '">' + (walletOn() ? 'مفعّل' : 'مش مفعّل') + '</span></div>' +
      (walletOn()
        ? '<div class="sum"><span>اسمك</span><b>' + esc(walletAccount.name) + '</b></div>' +
          '<div class="sum"><span>رصيدك على السيرفر</span><b>' + esc(fmtMoney(walletAccount.balance || 0)) + '</b></div>' +
          '<div class="sum"><span>آخر مزامنة</span><b>' + (walletAccount.lastSync ? esc(fmtDate(new Date(walletAccount.lastSync).toISOString(), true)) : 'لسه') + '</b></div>' +
          (walletAccount.error ? '<div class="note warn" style="margin-top:8px">' + esc(WALLET_REASONS[walletAccount.error] || 'المزامنة متأخرة') + '</div>' : '') +
          (walletAccount.gap
            ? '<div class="sum"><span>رصيد جهازك</span><b>' + esc(fmtMoney(state.wallet.balance)) + '</b></div>' +
              '<div class="note warn" style="margin-top:8px">في فرق بين رصيد جهازك ورصيد السيرفر. اللي بيتبعت ويستقبل هو رصيد السيرفر — رصيد جهازك مش هيتغيّر لوحده.</div>' +
              '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="wallet-adopt-server">اعتمد رصيد السيرفر (' + esc(fmtMoney(walletAccount.balance || 0)) + ')</button>'
            : '') +
          '<div class="btn-row" style="margin-top:10px">' +
            '<button class="btn btn-ghost btn-sm" data-act="wallet-sync">تحديث</button>' +
            '<button class="btn btn-ghost btn-sm" data-act="wallet-logout">اطلع من الحساب</button>' +
          '</div>' +
          '<p class="tiny muted" style="margin-top:8px">اسمك محجوز ليك لوحدك. الفلوس اللي بتوصل لك محفوظة على السيرفر — لو مسحت التطبيق أو غيّرت موبايل، ادخل بنفس الاسم والرقم السري وهتلاقي فلوسك.</p>'
        : '<p class="tiny muted">عشان تستقبل فلوس من حد أو تحوّل لحد، احجز اسم ليك. الاسم بيتحجز مرة واحدة ومحدش يقدر ياخده بعدك.</p>' +
          '<div class="field" style="margin-top:8px"><label for="wa-name">اسمك في إنجاز</label>' +
            '<input class="input" id="wa-name" maxlength="24" placeholder="مثال: حسن الصاوي" autocomplete="off">' +
            '<span class="tiny muted" id="wa-name-hint"></span></div>' +
          '<div class="field" style="margin-top:8px"><label for="wa-pin">رقم سري (٤ لـ ٨ أرقام)</label>' +
            '<input class="input" id="wa-pin" type="password" inputmode="numeric" maxlength="8" placeholder="••••" autocomplete="new-password">' +
            '<span class="tiny muted">الرقم ده بيفتح حسابك على أي جهاز — متنساهوش.</span></div>' +
          '<button class="btn btn-primary btn-block btn-sm" style="margin-top:10px" data-act="wallet-claim">احجز اسمك</button>' +
          '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="wallet-login-open">عندي حساب — ادخل</button>') +
      '<div style="height:1px;background:rgba(106,66,34,.16);margin:14px 0"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="wa-min">أقل مبلغ (' + APP.currency + ')</label>' +
          '<input class="input" id="wa-min" type="number" step="1" min="1" value="' + Math.round(walletLim.min / 100) + '"></div>' +
        '<div class="field"><label for="wa-max">أكبر مبلغ (' + APP.currency + ')</label>' +
          '<input class="input" id="wa-max" type="number" step="1" min="1" value="' + Math.round(walletLim.max / 100) + '"></div>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="wallet-save-limits">حفظ حدود التحويل</button>' +
    '</div>';
  const fbName = state.profile.name || '';
  const feedbackCard = '' +
    '<div class="card" id="feedbackCard">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-mail"/></svg> الفيدباك</h3></div>' +
      '<p class="tiny muted">عاجبك حاجة في إنجاز؟ مضايقك حاجة؟ اكتبها هنا وابعتها — بتوصل على طول لصاحب التطبيق.</p>' +
      '<div class="field" style="margin-top:8px"><label for="fb-name">اسمك</label>' +
        '<input class="input" id="fb-name" value="' + esc(fbName) + '" maxlength="40" placeholder="اسمك" autocomplete="name"></div>' +
      '<div class="field" style="margin-top:8px"><label for="fb-text">الفيدباك</label>' +
        '<textarea class="textarea" id="fb-text" maxlength="1200" placeholder="اكتب رأيك أو اقتراحك…"></textarea>' +
        '<span class="tiny muted" id="fb-count">0 من 1200 حرف</span></div>' +
      '<button class="btn btn-primary btn-block btn-sm" style="margin-top:8px" data-act="feedback-send">' +
        '<svg class="ico"><use href="#i-mail"/></svg> ابعت الفيدباك</button>' +
      '<p class="tiny muted fb-addr" style="margin-top:8px">' + FEEDBACK_EMAIL + '</p>' +
    '</div>';

  const feedbackPrompt = state.settings.feedbackPrompted ? '' :
    '<div class="card fb-prompt" id="fbPrompt">' +
      '<button class="open-notice-x" data-act="feedback-dismiss" aria-label="إغلاق الرسالة"><svg class="ico"><use href="#i-x"/></svg></button>' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-mail"/></svg> رأيك يهمنا</h3></div>' +
      '<p class="sm">اكتب فيدباك عن إنجاز — أي حاجة عاجبانك أو مضايقاك — من كارت «الفيدباك» اللي تحت.</p>' +
    '</div>';

  return '' +
  '<section class="screen">' +
    '<div><h1 style="font-size:19px;font-weight:800">الإعدادات</h1>' +
      '<p class="tiny muted">كل حاجة بتتحفظ محليًا على جهازك.</p></div>' +
    feedbackPrompt +
    pushCard() +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> الملف الشخصي</h3></div>' +
      '<div class="field" style="margin-bottom:8px"><label for="s-name">الاسم</label>' +
        '<input class="input" id="s-name" value="' + esc(state.profile.name) + '" maxlength="30" placeholder="اسمك" autocomplete="given-name"></div>' +
      '<button class="btn btn-ghost btn-sm" data-act="save-name">حفظ الاسم</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-send"/></svg> شارك إنجاز</h3></div>' +
      '<p class="tiny muted">ابعت لينك التطبيق لأي حد — صاحبك، أو أي حد عايز ينظّم مهامه.</p>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="share-app">' +
        '<svg class="ico"><use href="#i-send"/></svg> مشاركة</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-bell"/></svg> الأصوات</h3>' +
        '<span class="chip ' + (bothOn ? 'green' : 'outline') + '">' + (bothOn ? 'الكل شغال' : (bothOff ? 'الكل مقفول' : 'جزئي')) + '</span></div>' +
      '<p class="tiny muted">نقرة خفيفة، رنّة لما تخلّص مهمة، وصوت شراء من المتجر. كلها بتتولد جوه التطبيق وبتشتغل أوفلاين.</p>' +
      '<button class="switch-row" data-act="toggle-sound" style="margin-top:6px">' +
        '<span class="mi-ico"><svg class="ico"><use href="#i-' + (state.settings.sound ? 'check' : 'x') + '"/></svg></span>' +
        '<span class="switch-txt"><b>أصوات التطبيق</b><span>' + (state.settings.sound ? 'شغالة' : 'متقفلة') + '</span></span>' +
        '<span class="switch ' + (state.settings.sound ? 'on' : '') + '" aria-hidden="true"><i></i></span>' +
      '</button>' +
      '<div class="btn-row" style="margin-top:10px;flex-wrap:wrap">' +
        '<button class="btn btn-ghost btn-sm" data-act="preview-sound" data-id="done">تشيك</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="preview-sound" data-id="coin">شراء</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="preview-sound" data-id="tap">نقر</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="preview-sound" data-id="error">خطأ</button>' +
      '</div>' +
      voiceBlock +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> الودجات</h3></div>' +
      '<p class="tiny muted">كروت صغيرة على الرئيسية: بومو، مهام النهاردة، الرصيد، والسلسلة. اختار اللي يظهر منها.</p>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="widgets">اختار الودجات</button>' +
    '</div>' +

    '<div class="card about">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> عن إنجاز</h3></div>' +
      '<p class="about-txt">إنجاز تطبيق مهام ومكافآت: تحط قيمة لكل مهمة، تعتمدها لما تخلص، والمكافأة تنزل في محفظتك.</p>' +
      '<div class="sig-plate">' +
        '<img class="sig-photo" src="assets/photos/owner-signature.jpg" alt="" aria-hidden="true" decoding="async">' +
        '<span class="sig-veil" aria-hidden="true"></span>' +
        '<span class="sig-plate-in">' +
          '<span class="sig-lbl sig-lbl-photo">صنعه</span>' +
          '<span class="sig-hand sig-on-photo">حسن الصاوي</span>' +
          '<svg class="sig-stroke sig-stroke-photo" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7.2C34 3.4 78 2.4 118 4.1c28 1.2 52 3.2 80 4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
        '</span>' +
      '</div>' +
    '</div>' +

    walletCard +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-lock"/></svg> رسالة الافتتاح</h3></div>' +
      '<p class="tiny muted">كارت صغير بيظهر كل ما تفتح إنجاز، وبيتقفل بالـ ✕ لحد الفتحة الجاية. الكلام اللي جواه مش بيتغير غير من المشرف.</p>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="supervisor">' +
        '<svg class="ico"><use href="#i-lock"/></svg> المشرف</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-install"/></svg> التثبيت على الموبايل</h3></div>' +
      (standalone ?
        '<div class="note">التطبيق مثبّت وبيشتغل كتطبيق مستقل. 👌</div>' :
        '<div class="stack"><div class="note">لو زر التثبيت مش ظاهر، يبقى المتصفح لسه مش معتبر التطبيق قابل للتثبيت. التثبيت محتاج الموقع يكون على بروتوكول آمن وفيه service worker.</div>' +
        '<button class="btn btn-primary btn-block" data-act="install"><svg class="ico"><use href="#i-install"/></svg> تثبيت إنجاز</button>' +
        '<button class="btn btn-ghost btn-block" data-act="install-help">إزاي أثبت من قائمة جوجل كروم؟</button></div>') +
    '</div>' +

    feedbackCard +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-lock"/></svg> بياناتك</h3></div>' +
      '<div class="sum"><span>مكان الحفظ</span><b>نسختين — IndexedDB + LocalStorage</b></div>' +
      '<div class="sum"><span>نسخة احتياطية</span><b>بتتحدث كل ١٠ دقايق</b></div>' +
      '<div class="sum"><span>الحفظ الدائم</span><b>' + (storagePersisted ? 'مفعّل' : 'المتصفح هو اللي بيحدده') + '</b></div>' +
      '<div class="sum"><span>عدد المهام</span><b>' + state.tasks.length + '</b></div>' +
      '<div class="sum"><span>عدد القيود المالية</span><b>' + state.ledger.length + '</b></div>' +
      '<div class="sum"><span>آخر حفظ</span><b>' + esc(fmtDate(state.savedAt || new Date().toISOString(), true)) + '</b></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
        '<button class="btn btn-ghost btn-sm" data-act="export"><svg class="ico"><use href="#i-download"/></svg> تصدير نسخة</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="import"><svg class="ico"><use href="#i-back"/></svg> استرجاع نسخة</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="restore-backup">' +
        '<svg class="ico"><use href="#i-back"/></svg> النسخ المحفوظة على الجهاز</button>' +
      '<input type="file" id="importFile" accept="application/json" hidden>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-spark"/></svg> بيانات تجريبية</h3></div>' +
      '<p class="tiny muted">مهام تجريبية للمعاينة فقط. مفيش فلوس حقيقية، والرصيد الافتراضي بيبدأ من صفر.</p>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="seed-demo">ضيف مهام تجريبية</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-trash"/></svg> البدء من جديد</h3></div>' +
      '<p class="tiny muted">هيتمسح الاسم والتقدم وكل البيانات المحفوظة على الجهاز ده بس، وبعدها هتبدأ من خطوة الترحيب زي أول مرة. ده مش هيأثر على أي جهاز تاني.</p>' +
      '<button class="btn btn-danger btn-block btn-sm" style="margin-top:8px" data-act="reset-all">ابدأ من جديد</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-lock"/></svg> الإدارة</h3></div>' +
      '<p class="tiny muted">خاص بصاحب التطبيق — قايمة اللي دخلوا التطبيق.</p>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="goto" data-id="admin">' +
        '<svg class="ico"><use href="#i-lock"/></svg> الإدارة</button>' +
    '</div>' +

    '<p class="tiny muted" style="text-align:center;line-height:1.9">كل الأرصدة داخل التطبيق افتراضية بوحدة ' + APP.currency +
      '، وليست أموالًا قابلة للسحب أو التحويل أو الاستبدال.<br>إنجاز ' + APP.version + '</p>' +
  '</section>';
}

/* ---------------------- رسالة الافتتاح وأيقونة المشرف -------------------- */

function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  return crypto.subtle.digest('SHA-256', bytes).then(function (buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) {
      return b.toString(16).padStart(2, '0');
    }).join('');
  });
}

/* trim + حروف صغيرة، عشان ميقفلش نفسه برة لو كتبها بمسافة أو بحرف كابيتال */
function supervisorMatch(raw) {
  const clean = String(raw == null ? '' : raw).trim().toLowerCase();
  if (!clean) return Promise.resolve(false);
  if (!(window.crypto && crypto.subtle && crypto.subtle.digest)) return Promise.resolve(false);
  return sha256Hex(clean)
    .then(function (hex) { return hex === SUPERVISOR_HASH; })
    .catch(function () { return false; });
}

/* ------------------- رسالة الافتتاح: النص على السيرفر -------------------- */
/*
   النص بقى في جدول صغير على Supabase (صف واحد)، فكل الأجهزة بتقرا نفس الكلام،
   وأي تعديل من «المشرف» بيبان للناس أول ما يفتحوا التطبيق — من غير ما نستنى
   كاش. القراءة عامة (النص نفسه مش سر)، والكتابة من دالة على السيرفر بتتحقق من
   كلمة سر المشرف هناك، فمفيش مفتاح كتابة في الكود.

   على الجهاز بنحتفظ بآخر نص وصل (NOTICE_CACHE_KEY): الكارت بيظهر بيه فورًا،
   ولو الشبكة وقعت يفضل هو، ولو السيرفر رد بنص جديد بيتغيّر في مكانه.
*/
let serverNotice = null;              /* { body, updated_at } آخر نص من السيرفر */
let noticeDismissedThisRun = false;   /* قفله بنفسه في الفتحة دي */
let supervisorPass = '';              /* كلمة السر اللي اتأكدت — في الذاكرة بس */

/* النص المعروض: اللي على السيرفر لو حد نشره، وإلا نسخة الجهاز زي الأول.
   الصف لسه edited=false معناه إن محدش نشر من المشرف، فالجهاز بيعرض نصه. */
function noticeText() {
  if (serverNotice && serverNotice.edited && typeof serverNotice.body === 'string') {
    return String(serverNotice.body).trim();
  }
  return String((state && state.settings && state.settings.notice) || '').trim();
}

function readNoticeCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTICE_CACHE_KEY) || 'null');
    if (raw && typeof raw.body === 'string') return raw;
  } catch (e) {}
  return null;
}

function writeNoticeCache(body, updatedAt, edited) {
  try {
    localStorage.setItem(NOTICE_CACHE_KEY, JSON.stringify({
      body: String(body == null ? '' : body),
      edited: !!edited,
      updated_at: updatedAt || new Date().toISOString()
    }));
  } catch (e) {}
}

/* بيجيب النص من السيرفر. null يعني مفيش شبكة أو الرد مش مفهوم */
function fetchNotice() {
  return new Promise(function (resolve) {
    let settled = false;
    const finish = function (v) { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(function () { finish(null); }, NOTICE_TIMEOUT_MS);
    try {
      fetch(JOINS_API + '/rest/v1/notice?id=eq.1&select=body,edited,notice_every,updated_at', {
        headers: { 'apikey': JOINS_KEY, 'Authorization': 'Bearer ' + JOINS_KEY },
        cache: 'no-store'
      }).then(function (r) {
        clearTimeout(timer);
        if (!r || !r.ok) return finish(null);
        return r.json().then(function (rows) {
          const row = Array.isArray(rows) ? rows[0] : rows;
          if (!row || typeof row.body !== 'string') return finish(null);
          finish({ body: row.body, edited: !!row.edited, every: Number(row.notice_every) || 0, updated_at: row.updated_at || null });
        }).catch(function () { finish(null); });
      }).catch(function () { clearTimeout(timer); finish(null); });
    } catch (e) { clearTimeout(timer); finish(null); }
  });
}

/* بيتنادى مرة عند الفتح: الكاش فورًا، والسيرفر بيصحّحه بعد لحظة */
function loadNotice() {
  const cached = readNoticeCache();
  if (cached) {
    serverNotice = cached;
    refreshNoticeCard();   /* الكارت ياخد آخر نص معروف قبل أي شبكة */
  }
  fetchNotice().then(function (fresh) {
    if (!fresh) return;
    const changed = !serverNotice || serverNotice.body !== fresh.body || !!serverNotice.edited !== !!fresh.edited;
    serverNotice = fresh;
    writeNoticeCache(fresh.body, fresh.updated_at, fresh.edited);
    if (changed) refreshNoticeCard();
  }).catch(function () {});
}

/* النص اتغير تحتينا والكارت مفتوح: نغيّره من غير ما نعيد رسم الشاشة */
function refreshNoticeCard() {
  const el = $('#openNotice');
  if (!el) return;
  const text = noticeText();
  if (!text) { el.hidden = true; return; }
  const body = $('#openNoticeText');
  if (body) body.textContent = text;
  if (noticeDismissedThisRun) return;              /* قفله بنفسه في الفتحة دي */
  const welcome = $('#welcome');
  if (welcome && !welcome.hidden) return;          /* أول فتح: خطوة الترحيب الأول */
  el.hidden = false;
}

/* بيتنادى عند فتح التطبيق بس (boot)، مش مع كل رِندر */
function showOpenNotice() {
  const el = $('#openNotice');
  if (!el) return;
  const welcome = $('#welcome');
  if (welcome && !welcome.hidden) return;   /* أول فتح: خطوة الترحيب الأول */
  const text = noticeText();
  if (!text) { el.hidden = true; return; }
  const body = $('#openNoticeText');
  if (body) body.textContent = text;
  el.hidden = false;
}

function hideOpenNotice() {
  noticeDismissedThisRun = true;
  const el = $('#openNotice');
  if (el) el.hidden = true;
}

/* الحفظ على السيرفر. النتيجة { ok } أو { ok:false, reason } */
function publishNotice(text, every) {
  return new Promise(function (resolve) {
    let settled = false;
    const finish = function (v) { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(function () { finish({ ok: false, reason: 'timeout' }); }, 15000);
    try {
      fetch(JOINS_API + '/rest/v1/rpc/set_notice', {
        method: 'POST',
        headers: {
          'apikey': JOINS_KEY,
          'Authorization': 'Bearer ' + JOINS_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_body: String(text || ''),
          p_pass: String(supervisorPass || ''),
          p_every: (every == null || every === '') ? null : Number(every)
        })
      }).then(function (r) {
        clearTimeout(timer);
        if (!r || !r.ok) return finish({ ok: false, reason: 'http-' + (r ? r.status : '0') });
        return r.json().then(function (b) {
          if (!b || !b.ok) return finish({ ok: false, reason: (b && b.reason) || 'refused' });
          finish({ ok: true, body: typeof b.body === 'string' ? b.body : text, every: Number(b.every) || 0,
                   pushed: !!b.pushed, updated_at: b.updated_at || null });
        }).catch(function () { finish({ ok: false, reason: 'bad-response' }); });
      }).catch(function () { clearTimeout(timer); finish({ ok: false, reason: 'network' }); });
    } catch (e) { clearTimeout(timer); finish({ ok: false, reason: 'network' }); }
  });
}

/* ----------------------------- إشعارات الويب ------------------------------ */
/*
   الاشتراك بيتسجل في Supabase، ودالة على السيرفر بتبعت الطلبات المستحقة كل دقيقة:
   مهمة معادها جه، تنبيه يومي، ورسالة الافتتاح المتكررة. البومودورو إشعار محلي
   لأن الجلسة أصلاً شغالة والتطبيق مفتوح. كل نوع ليه مفتاح، واللي مقفول مش
   بيتبعت له. الاشتراك بيتجدد لوحده كل مرة يفتح التطبيق، فالسماح مرة واحدة بس.
*/
function pushTypes() {
  const p = (state && state.settings && state.settings.push) || {};
  return { task: p.task !== false, pomo: p.pomo !== false, daily: p.daily !== false, notice: p.notice !== false };
}

function pushAnyOn() {
  const t = pushTypes();
  return t.task || t.pomo || t.daily || t.notice;
}

function pushSupported() {
  return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
}

function pushLocal() {
  try { return JSON.parse(localStorage.getItem(PUSH_LOCAL_KEY) || 'null'); } catch (e) { return null; }
}

function savePushLocal(v) {
  try { localStorage.setItem(PUSH_LOCAL_KEY, JSON.stringify(v)); } catch (e) {}
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function suRpc(name, body) {
  return fetch(JOINS_API + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { 'apikey': JOINS_KEY, 'Authorization': 'Bearer ' + JOINS_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
}

/** مرة واحدة في العمر: السماح + الاشتراك + التسجيل على السيرفر */
async function pushEnable() {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' };
  let perm = Notification.permission;
  if (perm === 'default') {
    try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
  }
  if (perm !== 'granted') return { ok: false, reason: perm };
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }
  const j = sub.toJSON();
  let token = (pushLocal() || {}).token;
  if (!token) token = 'tok-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const res = await suRpc('register_push', { p_sub: {
    endpoint: j.endpoint,
    p256dh: j.keys.p256dh,
    auth: j.keys.auth,
    token: token,
    tz_offset: -new Date().getTimezoneOffset(),
    types: pushTypes()
  } });
  savePushLocal({ endpoint: j.endpoint, token: token });
  await pushSyncJobs();
  return { ok: !!(res && res.ok) };
}

async function pushDisable() {
  const local = pushLocal();
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (local) await suRpc('unregister_push', { p_endpoint: local.endpoint, p_token: local.token });
    if (sub) await sub.unsubscribe();
  } catch (e) {}
  savePushLocal(null);
}

/** كل فتحة: نتأكد إن الاشتراك لسه مسجل، والطلبات محدثة */
async function pushRestore() {
  if (!pushSupported()) return;
  if (Notification.permission !== 'granted') return;
  const local = pushLocal();
  if (!local || !local.endpoint || !local.token) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) { await pushEnable(); return; }
    await suRpc('register_push', { p_sub: {
      endpoint: local.endpoint, p256dh: sub.toJSON().keys.p256dh, auth: sub.toJSON().keys.auth,
      token: local.token, tz_offset: -new Date().getTimezoneOffset(), types: pushTypes()
    } });
    await pushSyncJobs();
  } catch (e) {}
}

let pushSyncTimer = null;
function schedulePushSync() {
  if (pushSyncTimer) clearTimeout(pushSyncTimer);
  pushSyncTimer = setTimeout(function () { pushSyncJobs(); }, 6000);
}

async function pushSyncJobs() {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const local = pushLocal();
  if (!local || !local.endpoint || !local.token) return;
  const jobs = pushAnyOn() ? buildPushJobs() : [];
  await suRpc('sync_push_jobs', { p_endpoint: local.endpoint, p_token: local.token, p_types: pushTypes(), p_jobs: jobs });
}

function localAt(dayKeyStr, hour) {
  const d = new Date(dayKeyStr + 'T00:00:00');
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

/** اللي هيتنبعت في الأيام الجاية: مهام ليها معاد + تنبيه يومي */
function buildPushJobs() {
  const jobs = [];
  const types = pushTypes();
  const now = Date.now();
  const open = state.tasks.filter(function (t) { return t.status !== 'approved'; });
  if (types.task) {
    const taskHour = Number(state.settings.push.taskHour);
    const th = (taskHour >= 0 && taskHour <= 23) ? taskHour : 9;
    open.forEach(function (t) {
      if (!t.due) return;
      const at = localAt(t.due, th);
      const ms = new Date(at).getTime();
      if (!isFinite(ms) || ms < now + 60000 || ms > now + 7 * 86400000) return;
      jobs.push({ send_at: at, title: 'مهمة النهاردة', body: String(t.title || '').slice(0, 80), tag: 'task', url: './' });
    });
  }
  if (types.daily) {
    const dh = Number(state.settings.push.dailyHour);
    const hour = (dh >= 0 && dh <= 23) ? dh : 20;
    const count = open.length;
    for (let i = 0; i < 7; i++) {
      const at = localAt(dayKey(addDays(new Date(), i)), hour);
      if (new Date(at).getTime() < now + 60000) continue;
      jobs.push({
        send_at: at, tag: 'daily', url: './', title: 'إنجاز',
        body: count
          ? 'لسه عندك ' + count + ' مهمة مفتوحة — خلّص واحدة قبل ما اليوم يخلص.'
          : 'يوم جديد — ابدأ بمهمة واحدة صغيرة.'
      });
    }
  }
  jobs.sort(function (a, b) { return a.send_at.localeCompare(b.send_at); });
  return jobs.slice(0, 60);
}

/** إشعار محلي: البومودورو شغال والتطبيق مفتوح، فمش محتاج سيرفر */
function pushLocalNotify(title, body, tag) {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return;
    if (pushTypes().pomo !== true) return;
    navigator.serviceWorker.ready.then(function (reg) {
      reg.showNotification(title, {
        body: body, icon: PUSH_ICON, badge: PUSH_ICON, dir: 'rtl', lang: 'ar',
        tag: tag || 'pomo', data: { url: './' }
      });
    }).catch(function () {});
  } catch (e) {}
}

HANDLERS['push-enable'] = function () {
  pushEnable().then(function (res) {
    if (res.ok) {
      commit('push-on', function () {});
      toast('الإشعارات شغالة', 'success');
    } else if (res.reason === 'denied') {
      toast('المتصفح رافض الإشعارات. تسمح بها من إعدادات الموقع.', 'error');
    } else if (res.reason === 'unsupported') {
      toast('المتصفح ده مش بيدعم الإشعارات.', 'error');
    } else {
      toast('مش قادر أسجل الإشعارات دلوقتي. جرّب تاني.', 'error');
    }
    render();
  }).catch(function () {
    toast('مش قادر أسجل الإشعارات دلوقتي.', 'error');
    render();
  });
};

HANDLERS['push-disable'] = function () {
  pushDisable().then(function () {
    toast('الإشعارات اتقفلت', 'info');
    render();
  }).catch(function () { render(); });
};

HANDLERS['push-toggle'] = function (type) {
  if (!pushTypes().hasOwnProperty(type)) return;
  commit('push-toggle', function () { state.settings.push[type] = !state.settings.push[type]; });
  schedulePushSync();
  render();
};

/** ١٢ بالليل / ٩ الصبح / ٨ بالليل — زي ما أي حد بيقرا ساعة */
function clockLabel(h24) {
  const h = Number(h24);
  if (!(h >= 0 && h <= 23)) return '';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (h === 0) return '١٢ بالليل';
  if (h === 12) return '١٢ الضهر';
  return h12 + (h < 12 ? ' الصبح' : (h < 17 ? ' بعد الضهر' : ' بالليل'));
}

HANDLERS['push-time'] = function (id, h24) {
  const h = Number(h24);
  if (!(h >= 0 && h <= 23)) return;
  const key = id === 'task' ? 'taskHour' : 'dailyHour';
  commit('push-time', function () { state.settings.push[key] = h; });
  schedulePushSync();
  toast((id === 'task' ? 'تنبيه المهام' : 'التنبيه اليومي') + ' الساعة ' + clockLabel(h), 'info');
};

HANDLERS.supervisor = function () {
  openModal({
    title: 'المشرف',
    body: '<p class="sm dim" style="line-height:1.8;margin-bottom:12px">اكتب كلمة سر المشرف عشان تعدّل رسالة الافتتاح.</p>' +
      '<div class="field"><label for="supPass">كلمة السر</label>' +
        '<input class="input" id="supPass" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" placeholder="••••••••">' +
        '<span class="err" id="supErr"></span></div>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button>' +
      '<button class="btn btn-primary" id="supGo">دخول</button>',
    onMount: function () {
      const input = $('#supPass');
      const err = $('#supErr');
      const go = function () {
        if (err) err.textContent = '';
        supervisorMatch(input ? input.value : '').then(function (ok) {
          if (!ok) {
            if (err) err.textContent = 'كلمة السر غلط. جرّب تاني.';
            if (input) { input.value = ''; try { input.focus(); } catch (e) {} }
            return;
          }
          supervisorPass = String(input ? input.value : '');
          noticeEditor();
        });
      };
      const btn = $('#supGo');
      if (btn) btn.addEventListener('click', go);
      if (input) {
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); go(); }
        });
        setTimeout(function () { try { input.focus(); } catch (e) {} }, 80);
      }
    }
  });
};

function noticeEditor() {
  const local = String((state && state.settings && state.settings.notice) || '').trim();
  const onServer = noticeText();
  const localDiffers = !!local && local !== onServer;
  const draftText = localDiffers ? local : onServer;
  const curEvery = (serverNotice && typeof serverNotice.every === 'number') ? serverNotice.every : 60;
  openModal({
    title: 'رسالة الافتتاح',
    body: '<p class="sm dim" style="line-height:1.8;margin-bottom:12px">الكلام ده بيظهر في كارت صغير كل ما يفتح أي حد إنجاز، وبيتحفظ على السيرفر عشان كل الناس تشوفه أول ما تفتح.</p>' +
      (localDiffers ? '<p class="tiny" style="line-height:1.8;margin-bottom:12px">فيه نسخة قديمة على الجهاز ده مش زي اللي على السيرفر. لو حفظت، النسخة اللي تحت دي هي اللي هتظهر للناس كلهم.</p>' : '') +
      '<div class="field"><label for="noticeDraft">نص الرسالة</label>' +
        '<textarea class="textarea" id="noticeDraft" rows="5" maxlength="400">' + esc(draftText) + '</textarea>' +
        '<span class="tiny muted">لو مسحت الكلام كله، الكارت مش هيظهر خالص.</span></div>' +
      '<div class="field" style="margin-top:10px"><label for="noticeEvery">إشعار الرسالة</label>' +
        '<select class="select" id="noticeEvery">' +
          NOTICE_INTERVALS.map(function (o) {
            return '<option value="' + o.v + '"' + (curEvery === o.v ? ' selected' : '') + '>' + o.name + '</option>';
          }).join('') +
        '</select>' +
        '<span class="tiny muted">رسالة البداية بتوصل إشعار للناس المشتركة بالفترة دي، وبتتوقف لو قفلتها.</span></div>',
    footer: '<button class="btn btn-ghost" data-close-modal>إلغاء</button>' +
      '<button class="btn btn-primary" id="noticeSave">حفظ ونشر</button>',
    onMount: function () {
      const draft = $('#noticeDraft');
      const save = $('#noticeSave');
      if (draft) { try { draft.focus(); } catch (e) {} }
      if (!save) return;
      save.addEventListener('click', function () {
        if (save.disabled) return;
        const next = String(draft ? draft.value : '').replace(/\s+$/, '').slice(0, 400);
        const everyEl = $('#noticeEvery');
        const every = everyEl ? Number(everyEl.value) : null;
        const label = save.textContent;
        save.disabled = true;
        save.textContent = 'بنحفظ…';
        publishNotice(next, every).then(function (res) {
          save.disabled = false;
          save.textContent = label;
          if (res && res.ok) {
            serverNotice = { body: res.body, edited: true, every: res.every, updated_at: res.updated_at || new Date().toISOString() };
            writeNoticeCache(serverNotice.body, serverNotice.updated_at, true);
            commit('notice', function () { state.settings.notice = serverNotice.body; });
            closeModal();
            toast(res.pushed
              ? 'اتحفظت واتبعتت إشعار للناس المشتركة'
              : 'اتحفظت — مفيش إشعار جديد لأن النص مااتغيرش', 'success');
            noticeDismissedThisRun = false;
            showOpenNotice();   /* يشوفها على طول كمعاينة */
            return;
          }
          const why = (res && res.reason) === 'bad_password'
            ? 'كلمة سر المشرف مش مقبولة على السيرفر.'
            : 'مش قادر أوصل للسيرفر دلوقتي — الرسالة مااتنشرتش. جرّب تحفظ تاني.';
          toast(why, 'error');
        });
      });
    }
  });
}

HANDLERS['toggle-theme'] = function () {
  const next = themeNow() === 'night' ? 'light' : 'night';
  applyTheme(next);
  commit('theme', function () { state.settings.theme = next; });
  toast(next === 'night' ? 'الوضع الليلي' : 'الوضع النهاري', 'info');
};

HANDLERS['toggle-sound'] = function () {
  let on = true;
  commit('sound', function () {
    state.settings.sound = !state.settings.sound;
    on = state.settings.sound;
  });
  if (on) Sound.play('done');
  toast(on ? 'الأصوات مفتوحة' : 'الأصوات مقفولة', 'info');
  render();
};

HANDLERS['preview-sound'] = function (id) {
  if (!state.settings.sound) { toast('الأصوات مقفولة. افتحها الأول.', 'error'); return; }
  Sound.play(id || 'tap');
};

HANDLERS['toggle-voice'] = function () {
  let on = true;
  commit('voice-switch', function () {
    state.settings.voice = !state.settings.voice;
    on = state.settings.voice;
  });
  if (on) Sound.play('done');
  toast(on ? 'صوت نهاية الجلسة مفتوح' : 'صوت نهاية الجلسة مقفول', 'info');
  render();
};

HANDLERS['play-custom-voice'] = function () {
  if (!Voice.hasCustom()) { toast('مفيش ملف محفوظ على الجهاز', 'error'); return; }
  if (!Voice.enabled()) { toast('صوت نهاية الجلسة مقفول. افتحه الأول.', 'error'); return; }
  Voice.playCustom();
};

HANDLERS['pick-voice-file'] = function () {
  const input = $('#voiceFileInput');
  if (input) input.click();
};

HANDLERS['remove-custom-voice'] = function () {
  confirmDialog({
    title: 'تمسح ملف الصوت؟',
    message: 'الملف هيتشال من الجهاز، ومش هيبقى فيه صوت آخر الجلسة لحد ما تختار ملف تاني.',
    confirmText: 'امسح',
    danger: true
  }).then(function (ok) {
    if (!ok) return;
    commit('voice-file-remove', function () {
      state.settings.customVoice = null;
    });
    Voice.dropCustom();
    EngazStorage.delBlob(VOICE.storeKey).catch(function () {});
    toast('اتمسح الملف', 'success');
    render();
  });
};

HANDLERS['save-name'] = function () {
  const val = ($('#s-name') || {}).value || '';
  if (String(val).trim().length < 2) { toast('الاسم قصير', 'error'); return; }
  commit('name', function () { state.profile.name = String(val).trim(); });
  toast('اتحفظ الاسم', 'success');
  render();
};

/* --------------------------- إشعار «حد جديد انضم» ------------------------- */
/*
   أول اسم بيتكتب في التطبيق على الجهاز ده، بيتبعت إيميل لصاحب التطبيق يقول
   مين انضم. مفيش سيرفر بنشغّله: الوسيط FormSubmit بيوصّل الفورم على الإيميل،
   وبيتفعّل بضغطة واحدة على أول إيميل بيوصله. الطلب مش بنستنى ردّه ومش بيعطّل
   التطبيق — لو الوسيط وقع، الاسم بيتحفظ عادي ومفيش أي رسالة خطأ للمستخدم.
   بيتبعت مرة واحدة بس لكل جهاز، وأبداً لأي حد عنده بيانات محفوظة قبل كده.
*/
const JOIN_RELAY = 'https://formsubmit.co/ajax/' + FEEDBACK_EMAIL;

/* نفس الإشعار، بس بيتسجل كمان في جدول صغير على Supabase عشان صاحب التطبيق يفتح
   صفحة admin.html ويشوف الأسماء متجمعة بدل إيميل لكل واحد. المفتاح هنا عام
   بطبيعته، والكتابة مسموحة بس من خلال دالة على السيرفر بتتحقق من السر ده،
   والقراءة مقفولة على حساب صاحب التطبيق وحده. */
const JOINS_API = 'https://tzmlbkcwmpektzzsvbza.supabase.co';
const JOINS_KEY = 'sb_publishable_KrYyPik6ORUH_Tl80LdMRw_-Amckzt6';
const JOINS_SECRET = 'a2090d32f24c22752ac0c231cf6b9c2c';

function recordJoin(name) {
  try {
    fetch(JOINS_API + '/rest/v1/rpc/record_join', {
      method: 'POST',
      mode: 'cors',
      headers: {
        'apikey': JOINS_KEY,
        'Authorization': 'Bearer ' + JOINS_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_name: name,
        p_app: APP.version,
        p_device: String(navigator.userAgent || '').slice(0, 160),
        p_secret: JOINS_SECRET
      }),
      keepalive: true
    }).catch(function () {});
  } catch (err) { /* الإشعار مش مهم للدرجة اللي توقف التطبيق */ }
}

function notifyNewUser(name) {
  try {
    const body = new URLSearchParams({
      _subject: 'عضو جديد في إنجاز: ' + name,
      _template: 'table',
      name: name,
      joined_at: new Date().toISOString(),
      app: 'إنجاز ' + APP.version,
      device: String(navigator.userAgent || '').slice(0, 160)
    }).toString();
    fetch(JOIN_RELAY, {
      method: 'POST',
      mode: 'no-cors',                       /* مش محتاجين نقرا الرد */
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body,
      keepalive: true
    }).catch(function () {});
  } catch (err) {
    console.warn('[Engaz] join notice skipped', err);
  }
}

/* -------------------------------- الإدارة --------------------------------- */
/*
   قايمة «اللي دخلوا» جوه التطبيق نفسه، مقفولة بكلمة سر. كلمة السر بتتحقق على
   سيرفر Supabase (مخزّنة مشفّرة عندهم)، ومفيش نسخة منها في كود الصفحة. من غير
   جلسة صحيحة، قراءة الأسماء بترجع permission denied — يعني كلمة سر غلط = مفيش
   أي اسم. الجلسة بتتحفظ على الجهاز، فمش بيكتبها غير أول مرة.
   نفس مفتاح التخزين اللي admin.html بيستخدمه، فالجهاز بيفضل داخل في الاتنين.
*/
const ADMIN_EMAIL = 'hassan102elsawy@gmail.com';
const ADMIN_KEY = 'engaz-admin-session';
const ADMIN_COLS = 'name,joined_at,app_version';

function adminSession() {
  try { return JSON.parse(localStorage.getItem(ADMIN_KEY) || 'null'); } catch (e) { return null; }
}
function adminSave(s) {
  try { localStorage.setItem(ADMIN_KEY, JSON.stringify(s)); } catch (e) {}
}
function adminClear() {
  try { localStorage.removeItem(ADMIN_KEY); } catch (e) {}
}

function adminRowsHTML(rows) {
  if (!rows.length) {
    return '<p class="tiny muted" style="text-align:center;padding:12px 0">لسه محدش دخل باسمه.</p>';
  }
  return rows.map(function (row) {
    return '<div class="sum"><span>' + esc(row.name || 'بدون اسم') + '</span><b>' +
      esc(fmtDate(row.joined_at, true)) + (row.app_version ? ' · ' + esc(row.app_version) : '') + '</b></div>';
  }).join('');
}

async function adminRows() {
  const s = adminSession();
  if (!s || !s.access_token) return null;
  const url = JOINS_API + '/rest/v1/joins?select=' + ADMIN_COLS + '&order=joined_at.desc';
  let r = await fetch(url, { headers: { 'apikey': JOINS_KEY, 'Authorization': 'Bearer ' + s.access_token } })
    .catch(function () { return null; });
  if (!r) return null;
  if (r.status === 401 && s.refresh_token) {
    const rr = await fetch(JOINS_API + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { 'apikey': JOINS_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).catch(function () { return null; });
    if (rr && rr.ok) {
      const nb = await rr.json().catch(function () { return null; });
      if (nb && nb.access_token) {
        adminSave({ access_token: nb.access_token, refresh_token: nb.refresh_token });
        return adminRows();
      }
    }
    adminClear();
    return null;
  }
  if (!r.ok) return null;
  const rows = await r.json().catch(function () { return []; });
  return Array.isArray(rows) ? rows : [];
}

async function adminLoad() {
  const first = document.getElementById('adminList');
  if (!first) return;
  const rows = await adminRows();
  if (!document.getElementById('adminList')) return;
  if (rows === null) { adminClear(); render(); return; }   /* الجلسة خلصت — نرجع لخانة الباسورد */
  document.getElementById('adminList').innerHTML = adminRowsHTML(rows);
  const c = document.getElementById('adminCount');
  if (c) c.textContent = rows.length ? rows.length + ' واحد' : '';
}

function adminScreen() {
  const signed = !!adminSession();
  if (!signed) {
    return '' +
    '<section class="screen">' +
      '<div class="card">' +
        '<div class="card-head"><h3><svg class="ico"><use href="#i-lock"/></svg> الإدارة</h3></div>' +
        '<p class="tiny muted">خاص بصاحب التطبيق. اكتب كلمة السر عشان تشوف قايمة اللي دخلوا.</p>' +
        '<div class="field" style="margin-top:10px"><label for="adminPass">كلمة السر</label>' +
          '<input class="input" id="adminPass" type="password" inputmode="text" autocomplete="current-password" dir="ltr" placeholder="••••••••"></div>' +
        '<button class="btn btn-primary btn-block btn-sm" style="margin-top:8px" data-act="admin-signin">' +
          '<svg class="ico"><use href="#i-lock"/></svg> ادخل</button>' +
        '<p class="tiny" id="adminErr" style="min-height:16px;margin-top:6px;color:#c0392b"></p>' +
        '<p class="tiny muted">كلمة السر مرة واحدة بس — بعد كده الصفحة بتفضل مفتوحة على جهازك.</p>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm" data-act="goto" data-id="settings">رجوع للإعدادات</button>' +
    '</section>';
  }
  return '' +
  '<section class="screen">' +
    '<div class="card">' +
      '<div class="card-head"><h3><svg class="ico"><use href="#i-lock"/></svg> الإدارة — اللي دخلوا</h3>' +
        '<span class="chip outline" id="adminCount"></span></div>' +
      '<div id="adminList"><p class="tiny muted" style="padding:12px 0">بيحمّل…</p></div>' +
      '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:12px" data-act="admin-signout">خروج</button>' +
    '</div>' +
    '<button class="btn btn-ghost btn-block btn-sm" data-act="goto" data-id="settings">رجوع للإعدادات</button>' +
  '</section>';
}

HANDLERS['admin-signin'] = async function () {
  const inp = document.getElementById('adminPass');
  const errEl = document.getElementById('adminErr');
  const btn = document.querySelector('[data-act="admin-signin"]');
  const pass = inp ? String(inp.value || '') : '';
  if (!pass) { if (errEl) errEl.textContent = 'اكتب كلمة السر.'; return; }
  if (errEl) errEl.textContent = '';
  if (btn) { btn.disabled = true; btn.textContent = 'بنتأكد…'; }
  const r = await fetch(JOINS_API + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { 'apikey': JOINS_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: pass })
  }).catch(function () { return null; });
  const body = r ? await r.json().catch(function () { return null; }) : null;
  if (r && r.ok && body && body.access_token) {
    adminSave({ access_token: body.access_token, refresh_token: body.refresh_token });
    render();
    return;
  }
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '<svg class="ico"><use href="#i-lock"/></svg> ادخل';
  }
  if (errEl) errEl.textContent = 'كلمة السر غلط.';
  if (inp) { inp.value = ''; inp.focus(); }
};

HANDLERS['admin-signout'] = function () {
  adminClear();
  render();
};

/* ------------------------------- الفيدباك -------------------------------- */
/*
   الظرف اللي في الإعدادات: المستخدم بيكتب رأيه، والاسم بيتاخد من اسمه في
   التطبيق وبيتعدل قبل الإرسال. الإرسال بيفتح تطبيق الإيميل على عنوان صاحب
   التطبيق (mailto)، ولو مفيش تطبيق إيميل النص بيتنسخ ويتقاله يبعته هو.
   وكل فيدباك بيتحفظ على الجهاز كمان، فمش بيضيع لو الإيميل مفتحش.
*/

let lastFeedback = null;

function feedbackMessage(name, text) {
  const subject = 'فيدباك إنجاز - ' + (name || 'مستخدم');
  const body = 'الاسم: ' + (name || '—') + '\n\n' + text +
    '\n\n—\nإنجاز ' + APP.version + ' · ' + fmtDate(new Date().toISOString(), true);
  return { subject: subject, body: body, full: subject + '\n\n' + body };
}

function copyPlainText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text)
      .then(function () { return true; })
      .catch(function () { return legacyCopy(text); });
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

/** رسالة «اكتب فيدباك» بتظهر مرة واحدة بس، أول ما الإعدادات تتفتح */
function markFeedbackPromptSeen() {
  if (!state || state.settings.feedbackPrompted) return;
  commit('feedback-prompt', function () { state.settings.feedbackPrompted = true; });
}

HANDLERS['feedback-dismiss'] = function () {
  const el = $('#fbPrompt');
  if (el) el.remove();
  markFeedbackPromptSeen();
  toast('تقدر تكتب فيدباك من كارت «الفيدباك» في أي وقت', 'info');
};

HANDLERS['feedback-send'] = function () {
  const nameEl = $('#fb-name');
  const textEl = $('#fb-text');
  const name = String((nameEl && nameEl.value) || '').trim().slice(0, 40);
  const text = String((textEl && textEl.value) || '').trim();
  if (text.length < 5) {
    toast('اكتب الفيدباك الأول', 'error');
    if (textEl) textEl.focus();
    return;
  }

  const msg = feedbackMessage(name, text);
  lastFeedback = msg.full;

  /* نسخة على الجهاز: بتفضل في التطبيق وبتنزل مع التصدير */
  commit('feedback', function () {
    state.feedback.unshift({ id: 'fb-' + Date.now(), name: name, text: text, at: new Date().toISOString() });
    if (!state.profile.name && name) state.profile.name = name;
  });

  const href = 'mailto:' + FEEDBACK_EMAIL +
    '?subject=' + encodeURIComponent(msg.subject) +
    '&body=' + encodeURIComponent(msg.body);
  try {
    const a = document.createElement('a');
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (err) {
    console.warn('[Engaz] mailto did not open', err);
  }

  if (textEl) textEl.value = '';
  const counter = $('#fb-count');
  if (counter) counter.textContent = '0 من 1200 حرف';

  openModal({
    title: 'الفيدباك جاهز',
    body: '<div class="stack">' +
      '<p class="sm">بنحاول نفتح تطبيق الإيميل على <b class="fb-addr">' + FEEDBACK_EMAIL + '</b>. ابعت الرسالة من هناك وخلاص.</p>' +
      '<div class="note">لو مفيش تطبيق إيميل على الجهاز، اضغط «انسخ النص» وابعته من أي إيميل عندك على نفس العنوان.</div>' +
      '</div>',
    footer: '<button class="btn btn-ghost" data-act="feedback-copy">انسخ النص</button>' +
      '<button class="btn btn-primary" data-close-modal>تمام</button>'
  });
};

HANDLERS['feedback-copy'] = function () {
  const text = lastFeedback || ('فيدباك إنجاز\n\n' + FEEDBACK_EMAIL);
  copyPlainText(text).then(function (ok) {
    if (ok) toast('اتنسخ — ابعته على ' + FEEDBACK_EMAIL, 'success');
    else toast('مش قادر أنسخ. العنوان: ' + FEEDBACK_EMAIL, 'info');
  });
};

/* -------------------------------- المشاركة -------------------------------- */
/* لينك التطبيق نفسه: من غير أي hash، فبيفتح على الرئيسية عند اللي هيستقبله. */
function appShareUrl() {
  return (location.origin + location.pathname).replace(/index\.html$/, '');
}

function shareFallback(url) {
  copyPlainText(url).then(function (ok) {
    if (ok) toast('اتنسخ لينك التطبيق — ابعته لأي حد', 'success');
    else toast('لينك التطبيق: ' + url, 'info');
  });
}

HANDLERS['share-app'] = function () {
  const url = appShareUrl();
  const payload = {
    title: 'إنجاز',
    text: 'إنجاز — مهام بقيمة ومكافآت، وكل حاجة محفوظة على جهازك.',
    url: url
  };
  if (navigator.share) {
    navigator.share(payload).then(function () {
      toast('تمام، اتبعت', 'success');
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;   /* قفل قائمة المشاركة مش خطأ */
      shareFallback(url);
    });
    return;
  }
  shareFallback(url);
};

HANDLERS.export = function () {
  const data = JSON.stringify({ app: 'engaz', version: APP.version, exportedAt: new Date().toISOString(), state: state }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'engaz-backup-' + dayKey() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('اتعملت نسخة احتياطية', 'success');
};

HANDLERS.import = function () {
  const input = $('#importFile');
  if (!input) return;
  input.value = '';
  input.onchange = function () {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result));
        const next = parsed && parsed.state ? parsed.state : parsed;
        if (!next || !Array.isArray(next.tasks)) throw new Error('الملف مش نسخة إنجاز صحيحة');
        commit('import', function () { state = migrate(next); });
        reconcileWallet();
        persist();
        toast('اترجعت النسخة بنجاح', 'success');
        render();
      } catch (err) {
        handleError(err);
      }
    };
    reader.readAsText(file);
  };
  input.click();
};

/* ---------------------------- استرجاع نسخة ------------------------------ */
/*
   كل نسخة لسه موجودة على الجهاز (الأساسية، الاحتياطية، نسخة الأمان، ومفاتيح
   قديمة) بتتعرض هنا بتاريخها وعدد مهامها ورصيدها، وبضغطة واحدة ترجعها.
   النسخة الحالية بتتحفظ في نسخة الأمان قبل الاستبدال، فحتى الاختيار الغلط
   مش بيضيّع اللي موجود.
*/
HANDLERS['restore-backup'] = async function () {
  let copies = [];
  try { copies = await EngazStorage.list(); } catch (e) { copies = []; }
  const rows = copies.map(function (c, i) {
    const v = c.value || {};
    const tasks = (v.tasks || []).length;
    const bal = (v.wallet || {}).balance || 0;
    const name = (v.profile || {}).name || 'بدون اسم';
    const when = v.savedAt ? fmtDate(v.savedAt, true) : 'وقت غير معروف';
    return '<button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px;text-align:start" data-restore="' + i + '">' +
        '<b>' + esc(name) + '</b> · ' + tasks + ' مهمة · ' + esc(fmtMoney(bal)) +
        '<br><span class="tiny muted">' + esc(when) + '</span>' +
      '</button>';
  }).join('');
  openModal({
    title: 'استرجاع نسخة سابقة',
    body: copies.length
      ? '<p class="tiny muted">دي النسخ اللي لسه موجودة على الجهاز، الأكبر الأول. اختار اللي عايز ترجعها.</p>' + rows
      : '<p class="sm dim">مفيش أي نسخة محفوظة على الجهاز.</p>',
    footer: '<button class="btn btn-ghost" data-close-modal>إغلاق</button>',
    onMount: function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-restore]'), function (btn) {
        btn.addEventListener('click', function () {
          const copy = copies[Number(btn.dataset.restore)];
          if (!copy) return;
          confirmDialog({
            title: 'ترجع النسخة دي؟',
            message: 'اللي على الجهاز دلوقتي هيتستبدل بالنسخة اللي اخترتها. النسخة الحالية بتتحفظ في نسخة الأمان قبل الاستبدال.',
            confirmText: 'رجّعها'
          }).then(async function (ok) {
            if (!ok) return;
            try {
              await EngazStorage.save(copy.value, { force: true });
              state = migrate(copy.value);
              revCounter = Math.max(revCounter, snapshotRev(state));
              await EngazStorage.save(stampSnapshot(), { force: true });
              closeModal();
              navigate('home');
              render();
              toast('رجعت النسخة اللي اخترتها', 'success');
            } catch (err) {
              handleError(err);
            }
          });
        });
      });
    }
  });
};

HANDLERS['reset-all'] = function () {
  confirmDialog({
    title: 'تبدأ من جديد على الجهاز ده؟',
    message: 'هيمسح الاسم والتقدم وكل البيانات المحفوظة على الجهاز ده بس. مش هيأثر على أي جهاز تاني، ومش هينفع ترجع البيانات إلا لو عندك نسخة احتياطية.',
    danger: true, confirmText: 'امسح وابدأ من جديد'
  }).then(async function (ok) {
    if (!ok) return;
    try {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      await saveChain;
      /* keep what he had, so a wrong tap can still be undone */
      if (stateHasContent(state)) EngazStorage.keepSafety(stampSnapshot());
      await EngazStorage.clear();
      try { localStorage.removeItem(DHIKR_OPEN_KEY); } catch (e) {}
      state = blankState();
      seedDefaults();
      revCounter = 0;
      await EngazStorage.save(stampSnapshot(), { force: true });
      toast('رجعت للبداية على الجهاز ده', 'info');
      navigate('home');
      render();
      maybeWelcome();
    } catch (err) {
      handleError(err);
    }
  });
};

HANDLERS['seed-demo'] = function () {
  commit('seed-demo', function () {
    const demo = [
      { title: 'أخلّص مراجعة فصل التفاضل', desc: 'تمرين 1 و2 + ملخص', value: 25 * CENTS, due: dayKey(addDays(new Date(), 1)), priority: 'high', category: 'study' },
      { title: 'أتمرن 30 دقيقة', desc: '', value: 10 * CENTS, due: dayKey(), priority: 'medium', category: 'health' },
      { title: 'أرتب المكتب', desc: '', value: 8 * CENTS, due: dayKey(addDays(new Date(), 2)), priority: 'low', category: 'home' }
    ];
    demo.forEach(function (d) { const t = createTask(d); t.demo = true; });
  });
  toast('اتضافت مهام تجريبية', 'success');
  navigate('tasks');
  render();
};

/* ------------------------------- welcome -------------------------------- */

/* First open only: ask the person for their own name. Nothing is prefilled,
   skipping is one tap, and it never comes back — and it never appears at all
   for someone who already has a name saved on this device. */
function maybeWelcome() {
  if (state.profile.name || state.settings.welcomed) return;
  const el = $('#welcome');
  if (!el) return;
  el.hidden = false;
  const input = $('#welcomeName');
  if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 380);
}

function closeWelcome() {
  const el = $('#welcome');
  if (el) el.hidden = true;
}

function wireWelcome() {
  const form = $('#welcomeForm');
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    const name = String((($('#welcomeName') || {}).value) || '').trim().slice(0, 30);
    const firstJoin = !!name && !state.settings.welcomed && !state.settings.joinNotified;
    commit('welcome', function () {
      state.settings.welcomed = true;
      if (name) state.profile.name = name;
      if (firstJoin) state.settings.joinNotified = true;
    });
    if (firstJoin) {
      notifyNewUser(name);   /* الإيميل زي ما هو */
      recordJoin(name);      /* وكمان صف في الجدول اللي بيتقرا من admin.html */
    }
    closeWelcome();
    render();
    if (name) toast('أهلاً يا ' + name + ' 👋', 'success');
    showOpenNotice();
  });
  const skip = $('#welcomeSkip');
  if (skip) skip.addEventListener('click', function () {
    commit('welcome-skip', function () { state.settings.welcomed = true; });
    closeWelcome();
    render();
    showOpenNotice();
  });
}

/* -------------------------------- install ------------------------------- */

let deferredInstall = null;

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function showInstallBanner() {
  const banner = $('#installBanner');
  if (!banner) return;
  /* the browser can fire beforeinstallprompt before the state has loaded */
  if (!state) return;
  if (isStandalone() || state.settings.installDismissed || !deferredInstall) {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
}

function hideInstallBanner() {
  const banner = $('#installBanner');
  if (banner) banner.hidden = true;
}

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredInstall = e;
  showInstallBanner();
});

window.addEventListener('appinstalled', function () {
  deferredInstall = null;
  hideInstallBanner();
  commit('installed', function () {
    state.settings.installDismissed = true;
    notify('system', 'إنجاز اتثبت على جهازك 🎉', 'هتلاقيه في شاشة التطبيقات وبيشتغل بدون إنترنت.');
  });
  toast('تم التثبيت!', 'success');
  renderNotifBadge();
});

HANDLERS.install = function () {
  if (!deferredInstall) {
    installHelpModal();
    return;
  }
  deferredInstall.prompt();
  deferredInstall.userChoice.then(function (choice) {
    if (choice && choice.outcome === 'accepted') {
      toast('تمام، بنثبت...', 'success');
    } else {
      toast('لو غيّرت رأيك، هتلاقي زر التثبيت هنا', 'info');
    }
    deferredInstall = null;
    hideInstallBanner();
  });
};

HANDLERS['dismiss-install'] = function () {
  commit('dismiss-install', function () { state.settings.installDismissed = true; });
  hideInstallBanner();
};

function installHelpModal() {
  openModal({
    title: 'تثبيت إنجاز من Chrome',
    body: '<div class="stack">' +
      '<p class="sm dim">لو نافذة التثبيت مش ظاهرة، اعمل كده من متصفح Chrome على الأندرويد:</p>' +
      '<div class="radio-cards">' +
        '<div class="radio-card"><span class="rc-ico">1</span><span>افتح التطبيق في Chrome وخلّي الصفحة تحمّل خالص.</span></div>' +
        '<div class="radio-card"><span class="rc-ico">2</span><span>اضغط قائمة النقط التلاتة (⋮) فوق على اليمين.</span></div>' +
        '<div class="radio-card"><span class="rc-ico">3</span><span>اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</span></div>' +
        '<div class="radio-card"><span class="rc-ico">4</span><span>أكّد، وهتلاقي أيقونة إنجاز على شاشتك.</span></div>' +
      '</div>' +
      '<div class="note">التثبيت محتاج الصفحة تكون مفتوحة على HTTPS (زي GitHub Pages) عشان الـ service worker يشتغل.</div>' +
    '</div>',
    footer: '<button class="btn btn-primary btn-block" data-close-modal>تمام</button>'
  });
}

HANDLERS['install-help'] = installHelpModal;

/* ------------------------------ due reminders --------------------------- */

function checkDueNotifications() {
  const today = dayKey();
  if (!state.dueNotified) state.dueNotified = {};
  let changed = false;
  state.tasks.forEach(function (t) {
    if (t.status === 'approved' || !t.due) return;
    const d = daysUntil(t.due);
    if (d !== null && d <= 1 && state.dueNotified[t.id] !== today) {
      state.dueNotified[t.id] = today;
      notify('due', d < 0 ? 'مهمة متأخرة: ' + t.title : (d === 0 ? 'مهمة النهاردة: ' + t.title : 'مهمة بكرة: ' + t.title),
        'الموعد النهائي ' + fmtDate(t.due) + ' · القيمة ' + fmtMoney(t.value));
      changed = true;
    }
  });
  if (changed) persist();
}

/* -------------------------------- seeding ------------------------------- */

function seedDefaults() {
  if (!state.products.length) {
    const defaults = [
      { name: 'أتفرج على فيلم', desc: 'فيلم واحد براحتي من غير مقاطعة', price: 20, category: 'fun', emoji: '🎬' },
      { name: 'خروجة مع الأصحاب', desc: 'مشوار بره البيت', price: 60, category: 'outing', emoji: '🌳' },
      { name: 'ساعة لعب زيادة', desc: 'وقت ترفيه إضافي', price: 15, category: 'games', emoji: '🎮' },
      { name: 'أطلب الأكل اللي بحبه', desc: 'أوردر كامل', price: 45, category: 'food', emoji: '🍔' },
      { name: 'أشتري حاجة نفسي فيها', desc: 'مكافأة شخصية', price: 120, category: 'shopping', emoji: '🛍️' },
      { name: 'يوم راحة كامل', desc: 'مفيش مهام، راحة تامة', price: 80, category: 'personal', emoji: '🎁' }
    ];
    defaults.forEach(function (d) {
      const p = createProduct(d);
      p.seeded = true;
    });
  }
  state.settings.seeded = true;
}

/* ------------------------------ screens map ----------------------------- */

const SCREENS = {
  home: homeScreen,
  tasks: tasksScreen,
  pomo: pomoScreen,
  store: storeScreen,
  wallet: walletScreen,
  ledger: ledgerScreen,
  wishlist: wishlistScreen,
  stats: statsScreen,
  calendar: calendarScreen,
  achievements: achievementsScreen,
  notifications: notificationsScreen,
  more: moreScreen,
  settings: settingsScreen,
  admin: adminScreen
};

/* --------------------------------- boot --------------------------------- */

async function boot() {
  requestPersistentStorage();

  let loaded = null;
  try {
    loaded = await EngazStorage.load();
  } catch (err) {
    console.error('[Engaz] load failed', err);
  }
  /* an adapter may hand back a bare state; the default one reports where the
     copy came from so a recovery can be said out loud */
  const loadedState = loaded && Object.prototype.hasOwnProperty.call(loaded, 'state') ? loaded.state : loaded;
  const recoveredFrom = loaded && loaded.recovered ? loaded.source : null;

  state = migrate(loadedState);
  revCounter = Math.max(revCounter, snapshotRev(state));
  applyTheme(state.settings.theme === 'night' ? 'night' : 'light');
  if (!Array.isArray(state.transfers)) state.transfers = [];
  if (!state.dueNotified) state.dueNotified = {};
  booted = true;

  if (!state.settings.seeded) seedDefaults();
  reconcileWallet();
  checkAchievements();
  checkDueNotifications();

  /* shell wiring */
  $('#btnNotifications').addEventListener('click', openNotifications);
  $('#btnQuickAdd').addEventListener('click', function () { taskFormModal(null); });
  $('#btnInstallNow').addEventListener('click', function () { HANDLERS.install(); });
  $('#btnInstallDismiss').addEventListener('click', function () { HANDLERS['dismiss-install'](); });
  const noticeX = $('#openNoticeClose');
  if (noticeX) noticeX.addEventListener('click', hideOpenNotice);
  const noticeRoot = $('#openNotice');
  if (noticeRoot) noticeRoot.addEventListener('click', function (ev) {
    if (ev.target === noticeRoot) hideOpenNotice();   /* بره الكارت كمان بيقفلها */
  });

  window.addEventListener('hashchange', render);
  document.addEventListener('input', function (ev) {
    const el = ev.target;
    if (!el) return;
    if (el.id === 'fb-text') {
      const counter = $('#fb-count');
      if (counter) counter.textContent = el.value.length + ' من 1200 حرف';
      return;
    }
    if (el.id === 'wa-name') {
      if (walletHintTimer) clearTimeout(walletHintTimer);
      walletHintTimer = setTimeout(function () { walletNameHint(el, $('#wa-name-hint')); }, 650);
    }
  });
  if (!location.hash) location.hash = '#/home';
  todayKey = dayKey();
  render();
  /* writes both copies, which also heals whichever one was missing or broken */
  persist();
  if (recoveredFrom) {
    notify('storage', 'رجّعت بياناتك من نسخة احتياطية',
      'النسخة الأساسية كانت ناقصة، فإنجاز فتح النسخة الاحتياطية اللي على الجهاز.');
    toast('رجّعت بياناتك من نسخة احتياطية', 'success');
  }
  watchDayBoundary();
  watchPomo();
  Voice.warm();   /* his own clip, ready before the first session ends */

  wireWelcome();
  maybeWelcome();
  pushRestore();   /* الاشتراك بيتجدد لوحده لو السماح موجود، ومفيش أي طلب تاني */
  walletBoot();       /* الحساب المحفوظ على الجهاز، ومزامنة هادية مع السيرفر */
  loadNotice();       /* آخر نص معروف من الكاش فورًا، والسيرفر بيصحّحه بعد لحظة */
  showOpenNotice();   /* رسالة الافتتاح: آخر نسخة معروفة */

  /* only offer install when the browser actually says the app is installable */
  showInstallBanner();
  setTimeout(function () {
    if (!deferredInstall) hideInstallBanner();
  }, 4000);
}

document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  closeModal();
  hideOpenNotice();
});

/* ------------------------- version / update flow ------------------------- */
/*
   The service worker takes over as soon as a new version is fetched
   (skipWaiting + clients.claim in service-worker.js). This code watches for that
   and shows a calm notice, because the page still runs the old JavaScript until
   it reloads. The notice never appears on a first install, and never appears
   when there is nothing new.
*/

const hadControllerAtBoot = !!(navigator.serviceWorker && navigator.serviceWorker.controller);

let applyingUpdate = false;

function showUpdateNotice(kind) {
  const el = $('#updateBanner');
  if (!el) return;
  if (applyingUpdate) return; /* we are already reloading into it */
  const title = $('#updateTitle');
  const sub = $('#updateSub');
  const btn = $('#btnUpdateNow');
  if (kind === 'applied') {
    if (title) title.textContent = 'النسخة الجديدة اشتغلت';
    if (sub) sub.textContent = 'اضغط تحديث عشان تفتحها. بياناتك هتفضل زي ما هي.';
    if (btn) btn.textContent = 'تحديث الآن';
  } else {
    if (title) title.textContent = 'فيه نسخة جديدة من إنجاز';
    if (sub) sub.textContent = 'نزّلناها في الخلفية. اضغط تحديث عشان تفتحها.';
    if (btn) btn.textContent = 'تحديث';
  }
  el.hidden = false;
}

function hideUpdateNotice() {
  const el = $('#updateBanner');
  if (el) el.hidden = true;
}

function reloadIntoNewVersion() {
  if (applyingUpdate) return;
  applyingUpdate = true;
  try {
    persist();
  } catch (e) { /* never block the reload */ }
  hideUpdateNotice();
  showUpdatingState();

  /* Reload only once the new worker actually controls this page, so the reload
     is served from the new cache. The timeout is a safety net: a reload always
     wins over a notice that never goes away. */
  let reloaded = false;
  const go = function () {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  };
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('controllerchange', go);
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg) return go();
      if (reg.waiting) {
        reg.waiting.postMessage('skip-waiting');
      } else if (navigator.serviceWorker.controller) {
        go();
      } else {
        reg.update().catch(function () {}).then(go);
      }
    }).catch(go);
  }
  setTimeout(go, 2000);
}

/* a quiet "بيحدّث…" line instead of a dead-looking button */
function showUpdatingState() {
  const btn = $('#btnUpdateNow');
  const sub = $('#updateSub');
  const backup = $('#btnUpdateBackup');
  if (sub) sub.textContent = 'بنفتح النسخة الجديدة… بياناتك محفوظة.';
  if (btn) { btn.disabled = true; btn.textContent = 'بيحدّث…'; }
  if (backup) backup.disabled = true;
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('service-worker.js').then(function (reg) {
      /* look for a new version on each visit, when the tab is refocused, and hourly */
      const checkForUpdate = function () { reg.update().catch(function () {}); };
      setInterval(checkForUpdate, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkForUpdate();
      });
      reg.addEventListener('updatefound', function () {
        const incoming = reg.installing;
        if (!incoming) return;
        incoming.addEventListener('statechange', function () {
          if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateNotice('ready');
          }
        });
      });
    }).catch(function (err) {
      console.warn('[Engaz] service worker registration failed', err);
    });
  });

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    /* a first install also fires this; only a real update deserves a notice */
    if (!hadControllerAtBoot) return;
    showUpdateNotice('applied');
  });

  document.addEventListener('DOMContentLoaded', function () {
    const now = $('#btnUpdateNow');
    const backup = $('#btnUpdateBackup');
    if (now) now.addEventListener('click', reloadIntoNewVersion);
    if (backup) backup.addEventListener('click', function () { HANDLERS.export(); });
  });
}

/* expose a tiny debug handle (harmless, useful for manual checks) */
window.EngazApp = {
  get state() { return state; },
  reload: function () { render(); },
  reset: function () { state = blankState(); seedDefaults(); persist(); render(); }
};

document.addEventListener('DOMContentLoaded', boot);
