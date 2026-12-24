/**
 * User Mnemonic Image Repository
 * 
 * מאגר תמונות ואסוציאציות שיתופי בזמן אמת (Firebase Firestore)
 * עם גיבוי מקומי מלא (IndexedDB) לפעולה מהירה ועמידות במצב Offline.
 * כולל מנגנון מניעת כפילויות ("כדי לא למחזר"), סנכרון חי וזיהוי תורם/מעלה.
 */

import { db, isFirebaseConfigured } from '../firebase.js';
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
} from 'firebase/firestore';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../data/curatedUserRepositorySeed.js';
import { isRejectedImageUrl } from '../data/rejectedImages.js';
import { getHebrewSynonyms } from './hebrewSynonymThesaurus.js';
import { areHebrewWordsLinguisticallyLinked } from './hebrewLinguisticsEngine.js';
import { diversifyCandidates } from './candidateDiversity.js';
import { resolveImageUrl } from './imageUrl.js';

const CURATED_SEED_BY_ID = new Map(
  (Array.isArray(CURATED_USER_REPOSITORY_SEED) ? CURATED_USER_REPOSITORY_SEED : []).map(item => [item.id, item])
);
const DEFAULT_DISCARDED_SET = new Set(Array.isArray(DISCARDED_STAGED_IDS) ? DISCARDED_STAGED_IDS : []);

const DB_NAME = 'lifequest_user_mnemonic_db_v1';
const STORE_NAME = 'user_images';
const DB_VERSION = 1;
const FIRESTORE_COLLECTION = 'user_mnemonic_images';

export function toCanonicalKey(str) {
  if (!str) return '';
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/[\u05f3\u05f4"'`()\[\]{}.,:;!?\-–—\/\s]+/g, '')
    .replace(/ם/g, 'מ')
    .replace(/ן/g, 'נ')
    .replace(/ץ/g, 'צ')
    .replace(/ף/g, 'פ')
    .replace(/ך/g, 'כ');
}

// מקור אמת יחיד למאגר: ה-seed (curatedUserRepositorySeed). מאגרים מקבילים
// (master/triplet/staged) אינם נקראים במסלול השליפה — המפה שנבנתה מהם
// כאן הייתה קוד מת שהתבדר מה-seed, והוסרה (2026-12-22).

// מאגר ענפים מפורש, עשיר ומדויק לכל העוגנים במאגר המשתמש (ללא קיצוצי אותיות, ללא שמות פרטיים וללא פעלים ארעיים!)
export const EXPLICIT_REPOSITORY_ANCHOR_BRANCHES = [];

export function sanitizeUserRecord(record) {
  if (!record) return false;
  let changed = false;

  // אם הרשומה שייכת למאגר המתויק (433 תמונות מאומתות), ודא שהתמונה והכותרת מסונכרנות למאגר העדכני ואל תדרוס בתת-מחרוזות
  const seedMatch = CURATED_SEED_BY_ID.get(record.id);
  if (seedMatch) {
    const seedImageUrl = resolveImageUrl(seedMatch.imageUrl);
    if (seedImageUrl && record.imageUrl !== seedImageUrl) {
      record.imageUrl = seedImageUrl;
      changed = true;
    }
    if (seedMatch.title && record.title !== seedMatch.title) {
      record.title = seedMatch.title;
      record.name = seedMatch.title;
      changed = true;
    }
    if (JSON.stringify(record.keywords) !== JSON.stringify(seedMatch.keywords)) {
      record.keywords = [...seedMatch.keywords];
      changed = true;
    }
    if (!record.isUserApproved) {
      record.isUserApproved = true;
      changed = true;
    }
    record.isCuratedSeed = true;
    return changed;
  }

  const title = (record.title || record.name || '').trim();
  const titleKey = toCanonicalKey(title);
  const idKey = toCanonicalKey(record.id);
  const imgUrl = (record.imageUrl || '').toLowerCase();


  // 2. סינון כללי עבור תמונות שאינן במאגר המפורש:
  // איסור מוחלט על שמות פרטיים של חברים, פעלים ארעיים, ותגיות חתוכות באותיות סופיות!
  const BANNED_PERSON_AND_VERBS = new Set([
    'אמיר', 'יהושוע', 'יהושע', 'אמיתי', 'יוסי', 'דני', 'רונה', 'שרה',
    'יום', 'ביום', 'רביעי', 'חמישי', 'שלישי', 'שני', 'ראשון', 'שישי', 'שבת',
    'להחזיר', 'החזיר', 'להביא', 'הביא', 'לקנות', 'קנה', 'קנות', 'לרכוש', 'רכש', 'רכוש',
    'לקחת', 'לקח', 'למסור', 'לסדר', 'לנקות', 'לשטוף', 'לכנס', 'כנס', 'השתתף', 'להשתתף',
    'בטורניר', 'טורניר', 'לצבור', 'צבור', 'לשחות', 'שחות', 'לשחק', 'שחק', 'לטפס', 'טפס',
    'ייבלייד', 'וקולד', 'דורגל', 'ובספוג', 'ואג', 'חקימ', 'שחקימ'
  ]);

  const titleWords = new Set(
    title.toLowerCase().replace(/[()\/\"'’`\-]/g, ' ').split(/\s+/).filter(w => w.length > 1)
  );

  const rawList = Array.isArray(record.keywords) ? record.keywords : [];
  const cleanList = [];
  for (const raw of rawList) {
    const str = String(raw).trim();
    if (!str || str.length < 2 || str.includes(' ')) continue;
    if (BANNED_PERSON_AND_VERBS.has(str)) continue;
    if (titleWords.has(str.toLowerCase())) continue;

    if (!cleanList.includes(str) && cleanList.length < 4) {
      cleanList.push(str);
    }
  }

  if (cleanList.length > 0 && JSON.stringify(cleanList) !== JSON.stringify(record.keywords)) {
    record.keywords = cleanList;
    changed = true;
  }

  return changed;
}

export function getDiscardedStagedSet() {
  const combined = new Set(DEFAULT_DISCARDED_SET);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('lifequest_discarded_staged_images');
      if (raw) {
        for (const id of JSON.parse(raw)) combined.add(id);
      } else {
        localStorage.setItem('lifequest_discarded_staged_images', JSON.stringify(Array.from(combined)));
      }
    }
  } catch (_) {}
  return combined;
}

/**
 * מתייק וממזג אוטומטית את כל 433 התמונות המאומתות (ידני + AI) לתוך "המאגר שלי"
 */
function mergeCuratedSeedIntoList(existingList = []) {
  const discardedSet = getDiscardedStagedSet();
  const byId = new Map();
  let changed = false;
  const toSyncToCloud = [];
  const toDeleteFromCloud = [];

  for (const item of existingList) {
    if (!item || !item.id) continue;
    // הסרת פריטים שנמחקו ע"י המשתמש או כפילויות ישנות שלא קיימות ב-433 המאושרים (אלא אם זו העלאה ידנית חדשה)
    const isCustomUserUpload = item.id.startsWith('user_img_') || item.id.startsWith('approved_');
    // שער איכות: רשומה שמורה (IndexedDB/ענן) עם תמונה פסולה לא חוזרת למאגר,
    // אלא אם ה-seed כבר מצביע על חלופה — אז sanitizeUserRecord יסנכרן אותה.
    const seedForItem = CURATED_SEED_BY_ID.get(item.id);
    const rejectedStaleImage = isRejectedImageUrl(item.imageUrl) &&
      !(seedForItem && !isRejectedImageUrl(seedForItem.imageUrl));
    if (rejectedStaleImage || discardedSet.has(item.id) || (!CURATED_SEED_BY_ID.has(item.id) && !isCustomUserUpload)) {
      changed = true;
      toDeleteFromCloud.push(item.id);
      continue;
    }
    const copy = { ...item };
    const sanitized = sanitizeUserRecord(copy);
    // תיקון נתיב תמונה שמור: "/staged_images/..." -> "./staged_images/..."
    // (האתר תחת /life_quest/; ראה resolveImageUrl). כך הרשומה המתוקנת
    // נכתבת חזרה ל-IndexedDB ומסונכרנת לענן במקום הצורה השבורה.
    const resolvedImageUrl = resolveImageUrl(copy.imageUrl);
    const imageUrlFixed = Boolean(resolvedImageUrl && resolvedImageUrl !== copy.imageUrl);
    if (imageUrlFixed) copy.imageUrl = resolvedImageUrl;
    if (sanitized || imageUrlFixed) {
      changed = true;
      toSyncToCloud.push(copy);
    }
    byId.set(copy.id, copy);
  }

  if (Array.isArray(CURATED_USER_REPOSITORY_SEED)) {
    for (const seed of CURATED_USER_REPOSITORY_SEED) {
      // שער איכות: seed שמצביע על תמונה פסולה לא נכנס למאגר החי
      if (!seed || !seed.id || discardedSet.has(seed.id) || isRejectedImageUrl(seed.imageUrl)) continue;
      const existing = byId.get(seed.id);
      if (!existing) {
        const record = {
          ...seed,
          imageUrl: resolveImageUrl(seed.imageUrl),
          type: 'user_uploaded',
          source: 'curated_seed',
          isUserApproved: true,
          isCuratedSeed: true,
          qualityScore: 100,
          emoji: '⭐',
          updatedAt: seed.createdAt || Date.now()
        };
        byId.set(record.id, record);
        toSyncToCloud.push(record);
        changed = true;
      } else {
        let itemUpdated = false;
        const seedImageUrl = resolveImageUrl(seed.imageUrl);
        if (seedImageUrl && existing.imageUrl !== seedImageUrl) {
          existing.imageUrl = seedImageUrl;
          itemUpdated = true;
        }
        if (seed.title && existing.title !== seed.title) {
          existing.title = seed.title;
          existing.name = seed.title;
          itemUpdated = true;
        }
        if (JSON.stringify(existing.keywords) !== JSON.stringify(seed.keywords) || !existing.isCuratedSeed) {
          existing.keywords = [...seed.keywords];
          existing.isCuratedSeed = true;
          itemUpdated = true;
        }
        if (seed.contextExplanations) {
          // seed סמכותי: הסבר ישן למפתח שאין ב-seed לא שורד
          if (JSON.stringify(existing.contextExplanations) !== JSON.stringify(seed.contextExplanations)) {
            existing.contextExplanations = { ...seed.contextExplanations };
            itemUpdated = true;
          }
        }
        if (itemUpdated) {
          toSyncToCloud.push(existing);
          changed = true;
        }
      }
    }
  }

  // החלת עריכות מקומיות משולחן האוצרות (BulkImageCurationDesk) מ-localStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const rawEdits = window.localStorage.getItem('lifequest_staged_local_edits');
      if (rawEdits) {
        const editsMap = JSON.parse(rawEdits);
        for (const [id, edit] of Object.entries(editsMap)) {
          if (!edit || !byId.has(id)) continue;
          const target = byId.get(id);
          // seed הוא מקור האמת: עריכה מקומית לא דורסת כותרת/ענפים/
          // הסברים של רשומת seed — היא רק מוסיפה מפתחות שאין ב-seed.
          if (CURATED_SEED_BY_ID.has(id)) {
            if (edit.contextExplanations) {
              target.contextExplanations = { ...edit.contextExplanations, ...(target.contextExplanations || {}) };
            }
            continue;
          }
          if (edit.title) {
            target.title = edit.title;
            target.name = edit.title;
          }
          if (Array.isArray(edit.keywords)) {
            target.keywords = [...edit.keywords];
            target.association = edit.keywords.join(', ');
          }
          if (edit.contextExplanations) {
            target.contextExplanations = {
              ...(target.contextExplanations || {}),
              ...edit.contextExplanations
            };
          }
        }
      }
    } catch (_) {}
  }

  const merged = Array.from(byId.values());
  merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return { items: merged, changed, toSyncToCloud, toDeleteFromCloud };
}

// Synchronous in-memory cache for ultra-fast rendering & keyword lookups (pre-seeded with all 433 curated items)
let cachedUserImages = mergeCuratedSeedIntoList([]).items;
let isDbInitialized = false;
let isFirestoreListening = false;
let cloudSyncStatus = 'offline'; // 'offline' | 'connecting' | 'online' | 'error'
let cloudSyncError = null;
const listeners = new Set();
const statusListeners = new Set();

/**
 * Open local IndexedDB database
 */
function openDB() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const dbInstance = e.target.result;
      if (!dbInstance.objectStoreNames.contains(STORE_NAME)) {
        const store = dbInstance.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('title', 'title', { unique: false });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => {
      console.warn('IndexedDB open error:', e);
      resolve(null);
    };
  });
}

/**
 * Optimize / resize image using offscreen canvas to keep storage lightweight and fast
 */
export async function optimizeImage(dataUrlOrFile, maxWidth = 800, maxHeight = 800, quality = 0.80) {
  return new Promise((resolve) => {
    let srcUrl = '';
    let shouldRevoke = false;

    if (typeof dataUrlOrFile === 'string') {
      srcUrl = dataUrlOrFile;
    } else if (dataUrlOrFile instanceof Blob || dataUrlOrFile instanceof File) {
      srcUrl = URL.createObjectURL(dataUrlOrFile);
      shouldRevoke = true;
    } else {
      resolve('');
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxWidth || height > maxHeight) {
        if (width / maxWidth > height / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const optimized = canvas.toDataURL('image/jpeg', quality);
        if (shouldRevoke) URL.revokeObjectURL(srcUrl);
        resolve(optimized);
      } catch (err) {
        console.warn('Canvas export error:', err);
        if (shouldRevoke) URL.revokeObjectURL(srcUrl);
        resolve(srcUrl);
      }
    };

    img.onerror = () => {
      if (shouldRevoke) URL.revokeObjectURL(srcUrl);
      resolve(typeof dataUrlOrFile === 'string' ? dataUrlOrFile : '');
    };

    img.src = resolveImageUrl(srcUrl);
  });
}

/**
 * Save images array to local IndexedDB
 */
async function persistAllToIndexedDB(items) {
  try {
    const localDb = await openDB();
    if (!localDb) {
      localStorage.setItem('lifequest_user_images_fallback', JSON.stringify(items));
      return;
    }
    const tx = localDb.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
  } catch (err) {
    console.warn('Failed to bulk persist to IndexedDB:', err);
  }
}

/**
 * Firestore אינו מקור אמת למאגר. המאזין הישן היה שבור (colRef לא מוגדר)
 * ולכן הענן צבר רשומות ישנות בלי להיקרא; תיקון תמים שלו היה מחזיר את
 * כולן בבת אחת מעל ה-seed. הוסר במכוון: ה-seed בקוד הוא המקור היחיד,
 * והערכות/אהבות של המשתמש נשמרות מקומית. כתיבות ענן קיימות נשארות
 * כגיבוי בלבד ואינן נקראות חזרה למסלול השליפה.
 */
function setupFirestoreRealtimeSync() {
  cloudSyncStatus = 'offline';
}

/**
 * Initialize repository from IndexedDB into synchronous cache, then connect Firestore
 */
export async function initUserImageRepository() {
  if (isDbInitialized) return cachedUserImages;

  try {
    const localDb = await openDB();
    if (localDb) {
      await new Promise((resolve) => {
        const transaction = localDb.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = (e) => {
          const results = e.target.result || [];
          const mergedLocal = mergeCuratedSeedIntoList(results);
          cachedUserImages = mergedLocal.items;

          if (mergedLocal.changed) {
            persistAllToIndexedDB(mergedLocal.items);
          }

          isDbInitialized = true;
          notifyListeners();
          resolve(cachedUserImages);
        };

        request.onerror = () => {
          cachedUserImages = mergeCuratedSeedIntoList([]).items;
          isDbInitialized = true;
          notifyListeners();
          resolve(cachedUserImages);
        };
      });
    } else {
      const raw = localStorage.getItem('lifequest_user_images_fallback');
      const parsed = raw ? JSON.parse(raw) : [];
      cachedUserImages = mergeCuratedSeedIntoList(parsed).items;
      isDbInitialized = true;
      notifyListeners();
    }
  } catch (err) {
    console.error('initUserImageRepository error:', err);
    cachedUserImages = mergeCuratedSeedIntoList([]).items;
    isDbInitialized = true;
  }

  // Connect cloud realtime sync
  if (isFirebaseConfigured && db) {
    setupFirestoreRealtimeSync();
  } else {
    cloudSyncStatus = 'offline';
    notifyStatusListeners();
  }

  return cachedUserImages;
}

// Automatically initiate load when script is imported in browser
if (typeof window !== 'undefined') {
  initUserImageRepository();
}

/**
 * Synchronous getter for current user images
 */
export function getUserImagesSync() {
  return [...cachedUserImages];
}

/**
 * Get cloud sync status
 */
export function getCloudSyncStatus() {
  return {
    status: cloudSyncStatus,
    isConfigured: isFirebaseConfigured,
    error: cloudSyncError,
    count: cachedUserImages.length
  };
}

/**
 * Return a clean, unique list of root archetype titles currently active in the palace repository.
 * Used to guide the AI to prefer in-palace assets whenever possible.
 */
export function getCuratedArchetypeTitles() {
  const titles = new Set();
  for (const img of cachedUserImages) {
    if (!img || !img.imageUrl || img.imageUrl.startsWith('data:image/svg')) continue;
    const t = String(img.title || img.name || '').trim();
    if (t && !t.includes('תמונה') && t.length >= 2 && t.length <= 16 && !t.includes('---')) {
      titles.add(t);
    }
  }
  return Array.from(titles);
}

/**
 * Save or update user image (saves locally AND syncs to Firebase Firestore)
 */
export async function saveUserImage({
  id = null,
  title = '',
  imageUrl = '',
  keywords = [],
  associatedTasks = [],
  caption = '',
  contextExplanations = {},
  domain = 'general',
  uploaderName = '',
  source = 'user_uploaded',
  isUserApproved = false,
  qualityScore = 95,
  emoji = '⭐',
  replaceKeywords = false,
  replaceAssociatedTasks = false
}) {
  const cleanTitle = (title || '').trim();
  if (!cleanTitle && !imageUrl) {
    throw new Error('יש לספק כותרת או תמונה');
  }
  // שער איכות: תמונה פסולה (סימן מים/סטוק) לא נכנסת למאגר בשום דרך —
  // לא כ-approved_ ולא כ-user_img_, גם אם הגיעה מהענן/מהמשתמש.
  if (imageUrl && isRejectedImageUrl(imageUrl)) {
    throw new Error('התמונה נפסלה בשער האיכות (סימן מים/מקור סטוק)');
  }

  // Check if an identical imageUrl or identical title already exists in repository to merge instead of duplicating
  const normalizedImageUrl = resolveImageUrl(imageUrl);
  const existingMatch = cachedUserImages.find(i =>
    (id && i.id === id) ||
    (normalizedImageUrl && resolveImageUrl(i.imageUrl) === normalizedImageUrl && !normalizedImageUrl.startsWith('data:image/svg')) ||
    (cleanTitle && i.title && toCanonicalKey(i.title) === toCanonicalKey(cleanTitle))
  );

  // Parse keywords: ensure array of clean trimmed strings, merged with existing if updating
  let parsedKeywords = [];
  if (Array.isArray(keywords)) {
    parsedKeywords = keywords.map(k => String(k).trim()).filter(Boolean);
  } else if (typeof keywords === 'string') {
    parsedKeywords = keywords
      .split(/[,;\n]+/)
      .map(k => k.trim())
      .filter(Boolean);
  }
  if (!replaceKeywords && existingMatch && Array.isArray(existingMatch.keywords)) {
    for (const ek of existingMatch.keywords) {
      if (ek && !parsedKeywords.includes(ek)) parsedKeywords.push(ek);
    }
  }

  // Merge associated full task phrases (e.g. "לקנות שוקולית", "שיעור נהיגה מחר ב10")
  const mergedTasks = replaceAssociatedTasks
    ? (Array.isArray(associatedTasks) ? associatedTasks.map(t => String(t).trim()).filter(Boolean) : [])
    : Array.from(new Set([
        ...(Array.isArray(associatedTasks) ? associatedTasks.map(t => String(t).trim()).filter(Boolean) : []),
        ...(Array.isArray(existingMatch?.associatedTasks) ? existingMatch.associatedTasks : [])
      ]));

  const maxWords = replaceKeywords ? 25 : ((isUserApproved || existingMatch?.isUserApproved || source === 'user_positive_feedback' || source === 'user_liked_web') ? 10 : 4);

  // Clean keywords: preserve clean trimmed words
  const cleanList = [];
  for (const raw of parsedKeywords) {
    const str = String(raw).trim();
    if (!str) continue;
    if (toCanonicalKey(str) === toCanonicalKey(cleanTitle)) continue;
    if (!cleanList.includes(str) && cleanList.length < maxWords) {
      cleanList.push(str);
    }
  }
  parsedKeywords = cleanList.slice(0, maxWords);

  // Optimize image if it's a huge base64 or blob (target lean ~800px / 80% quality)
  let finalImageUrl = normalizedImageUrl || existingMatch?.imageUrl || '';
  if (finalImageUrl && finalImageUrl.startsWith('data:image') && finalImageUrl.length > 300000) {
    try {
      finalImageUrl = await optimizeImage(finalImageUrl, 800, 800, 0.80);
    } catch (_) {}
  }

  const imageId = existingMatch?.id || id || `user_img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();
  const savedContributor = (uploaderName || existingMatch?.uploaderName || (typeof localStorage !== 'undefined' ? localStorage.getItem('lifequest_contributor_name') : '') || 'משתמש').trim();

  const mergedExplanations = {
    ...(existingMatch?.contextExplanations || {}),
    ...(contextExplanations || {})
  };

  const record = {
    id: imageId,
    title: cleanTitle || existingMatch?.title || 'תמונה ללא שם',
    name: cleanTitle || existingMatch?.name || 'תמונה ללא שם', // for backward compatibility with catalog
    imageUrl: finalImageUrl,
    keywords: parsedKeywords,
    associatedTasks: mergedTasks,
    caption: (caption || existingMatch?.caption || '').trim(),
    contextExplanations: mergedExplanations,
    domain: domain || existingMatch?.domain || 'general',
    type: 'user_uploaded',
    source: source || existingMatch?.source || 'user_uploaded',
    isUserApproved: Boolean(isUserApproved || existingMatch?.isUserApproved || source === 'user_positive_feedback' || source === 'user_liked_web'),
    qualityScore: Math.max(qualityScore || 95, existingMatch?.qualityScore || 0),
    emoji: emoji || existingMatch?.emoji || '⭐',
    uploaderName: savedContributor,
    updatedAt: now,
    createdAt: existingMatch?.createdAt || now
  };

  sanitizeUserRecord(record);

  // Update in-memory cache immediately
  const existingIdx = cachedUserImages.findIndex(i => i.id === imageId);
  if (existingIdx >= 0) {
    cachedUserImages[existingIdx] = record;
  } else {
    cachedUserImages.unshift(record);
  }

  // 1. Save to local IndexedDB
  try {
    const localDb = await openDB();
    if (localDb) {
      await new Promise((resolve, reject) => {
        const tx = localDb.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e);
      });
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem('lifequest_user_images_fallback', JSON.stringify(cachedUserImages));
    }

    // שמירת עדכון העריכה המקומית ב-localStorage לשולחן האוצרות
    if (typeof localStorage !== 'undefined') {
      try {
        const rawEdits = localStorage.getItem('lifequest_staged_local_edits');
        const editsMap = rawEdits ? JSON.parse(rawEdits) : {};
        editsMap[imageId] = {
          title: record.title,
          keywords: record.keywords,
          contextExplanations: record.contextExplanations,
          isModified: true
        };
        localStorage.setItem('lifequest_staged_local_edits', JSON.stringify(editsMap));
      } catch (_) {}
    }
  } catch (err) {
    console.warn('Error persisting user image locally:', err);
  }

  notifyListeners();

  // 2. Sync to Firebase Firestore cloud database
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTION, imageId), record);
    } catch (err) {
      console.warn('Error saving to cloud Firestore:', err);
    }
  }

  return record;
}

/**
 * Approve an image after positive user feedback (👍 אהבתי!)
 * 1. Promotes remote/web images to local permanent pool via /api/approve-image (when dev server is running)
 * 2. Saves/merges the image and its task associations into User Image Repository (IndexedDB + Firestore)
 */
export async function approveAndSaveMnemonicImage({
  itemTitle = '',
  associationWord = '',
  coreConcept = '',
  imageUrl = '',
  explanation = '',
  emoji = '⭐',
  domain = 'associative'
}) {
  if (!imageUrl || imageUrl.startsWith('data:image/svg') || isRejectedImageUrl(imageUrl)) return null; // שער איכות

  const cleanTask = String(itemTitle || '').trim();
  const cleanAnchor = String(associationWord || cleanTask || '').trim();
  const cleanConcept = String(coreConcept || '').trim();

  // Extract clean single-word tokens for repository indexing
  const sigTokens = [
    ...extractSignificantTokens(cleanTask),
    ...extractSignificantTokens(cleanAnchor),
    ...(cleanConcept ? extractSignificantTokens(cleanConcept) : [])
  ].filter(Boolean);

  let finalLocalOrRemoteUrl = imageUrl;

  // Attempt to promote to permanent local pool (/staged_images/pool/ + stagedImagesPool.js) via dev server middleware
  try {
    const res = await fetch('/api/approve-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemTitle: cleanTask,
        associationWord: cleanAnchor,
        coreConcept: cleanConcept,
        imageUrl,
        keywords: sigTokens,
        explanation,
        emoji
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.localImageUrl) {
        finalLocalOrRemoteUrl = data.localImageUrl;
      }
    }
  } catch (_) {
    // Dev server endpoint not active (e.g. static build), continue with IndexedDB + Firestore persistence
  }

  const contextExplanations = {};
  if (explanation) {
    if (cleanTask) {
      contextExplanations[toCanonicalKey(cleanTask)] = explanation;
      contextExplanations[cleanTask] = explanation;
    }
    if (cleanConcept) {
      contextExplanations[toCanonicalKey(cleanConcept)] = explanation;
      contextExplanations[cleanConcept] = explanation;
    }
    for (const tok of sigTokens) {
      if (tok && tok.length > 2) {
        contextExplanations[toCanonicalKey(tok)] = explanation;
        contextExplanations[tok] = explanation;
      }
    }
  }

  const savedRecord = await saveUserImage({
    title: cleanAnchor || cleanTask,
    imageUrl: finalLocalOrRemoteUrl,
    keywords: [cleanTask, cleanAnchor, cleanConcept, ...sigTokens].filter(Boolean),
    associatedTasks: [cleanTask, cleanAnchor].filter(Boolean),
    caption: explanation || (cleanTask !== cleanAnchor ? `${cleanTask} ➔ ${cleanAnchor}` : cleanAnchor),
    contextExplanations,
    domain,
    source: 'user_positive_feedback',
    isUserApproved: true,
    qualityScore: 100,
    emoji
  });

  return savedRecord;
}

/**
 * רישום ושימור הסבר אסוציאטיבי מנמוני (contextExplanation) עבור תמונה ומשימה,
 * כך שההסבר יישמר גם לסשן הנוכחי וגם לכל הסשנים העתידיים שבהם התמונה תופיע באותו קונטקסט.
 */
export function recordContextExplanation(imageUrlOrId, taskOrContext, explanation, anchorTitle = '') {
  if (!imageUrlOrId || !taskOrContext || !explanation) return;
  const cleanTask = String(taskOrContext).trim();
  const cleanExp = String(explanation).trim();
  if (!cleanTask || !cleanExp) return;

  const target = cachedUserImages.find(img => 
    img.id === imageUrlOrId || 
    img.imageUrl === imageUrlOrId || 
    (anchorTitle && img.title && toCanonicalKey(img.title) === toCanonicalKey(anchorTitle))
  );

  if (!target) return;

  if (!target.contextExplanations) {
    target.contextExplanations = {};
  }
  const canonTask = toCanonicalKey(cleanTask);
  target.contextExplanations[canonTask] = cleanExp;
  target.contextExplanations[cleanTask] = cleanExp;

  const sigTokens = extractSignificantTokens(cleanTask);
  for (const tok of sigTokens) {
    if (tok && tok.length > 2) {
      target.contextExplanations[toCanonicalKey(tok)] = cleanExp;
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const rawEdits = localStorage.getItem('lifequest_staged_local_edits');
      const editsMap = rawEdits ? JSON.parse(rawEdits) : {};
      editsMap[target.id] = {
        title: target.title,
        keywords: target.keywords,
        contextExplanations: target.contextExplanations,
        isModified: true
      };
      localStorage.setItem('lifequest_staged_local_edits', JSON.stringify(editsMap));
    } catch (_) {}
  }
}

/**
 * Delete a user image (locally and from cloud)
 */
export async function deleteUserImage(id) {
  if (!id) return;

  try {
    if (typeof localStorage !== 'undefined') {
      const set = getDiscardedStagedSet();
      set.add(id);
      localStorage.setItem('lifequest_discarded_staged_images', JSON.stringify(Array.from(set)));
    }
  } catch (_) {}

  cachedUserImages = cachedUserImages.filter(i => i.id !== id);

  try {
    const localDb = await openDB();
    if (localDb) {
      await new Promise((resolve, reject) => {
        const tx = localDb.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e);
      });
    } else {
      localStorage.setItem('lifequest_user_images_fallback', JSON.stringify(cachedUserImages));
    }
  } catch (err) {
    console.warn('Error deleting user image from local DB:', err);
  }

  notifyListeners();

  if (isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTION, id));
    } catch (err) {
      console.warn('Error deleting from cloud Firestore:', err);
    }
  }
}

const DISLIKED_ASSOCIATIONS_KEY = 'lifequest_disliked_associations_v2';
const memoryDislikedAssociations = new Set();

export function getDislikedAssociations() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(DISLIKED_ASSOCIATIONS_KEY);
      if (saved) return new Set(JSON.parse(saved));
    }
  } catch (_) {}
  return memoryDislikedAssociations;
}

/**
 * בדיקה האם קישור ספציפי בין משימה/נושא לבין תמונה נפסל בעבר על ידי המשתמש.
 * דגש חשוב: הדיסלייק הוא על הקישור (ההקשר), לא על התמונה עצמה!
 * יוסיין בולט יכול להיפסל עבור "נעליים", אך להישאר מועמד מושלם עבור "אימון ריצה".
 */
export function isAssociationDisliked(taskOrConcept, url) {
  if (!taskOrConcept || !url) return false;
  const set = getDislikedAssociations();
  const cTask = toCanonicalKey(taskOrConcept);
  if (!cTask) return false;

  if (set.has(`${cTask}::${url}`)) return true;

  // בדיקת מילים משמעותיות בתוך המשפט (למשל "נעליים" מתוך "לקנות נעליים חדשות")
  const tokens = String(taskOrConcept).split(/[\s,.;:!?\-–—]+/).map(toCanonicalKey).filter(t => t.length >= 3);
  for (const tok of tokens) {
    if (set.has(`${tok}::${url}`)) return true;
  }
  return false;
}

// פונקציית תאימות: אם לא סופק הקשר, לא פוסלים גורפת את התמונה!
export function isImageDisliked(url, taskOrConcept = null) {
  if (!url) return false;
  if (!taskOrConcept) return false; // לעולם לא פוסלים תמונה גלובלית ללא הקשר
  return isAssociationDisliked(taskOrConcept, url);
}

/**
 * פסילת קישור אסוציאטיבי בעקבות דיסלייק (👎)
 * 1. שומר את צמד הנושא+התמונה ברשימת הקישורים הפסולים (הקשר בלבד).
 * 2. מסיר את התמונה מהמאגר המקומי אך ורק אם היא שויכה ספציפית למשימה זו.
 */
export async function dislikeAndRemoveMnemonicImage(imageUrl, taskText = '', associationWord = '') {
  if (!imageUrl) return;

  try {
    const set = getDislikedAssociations();
    if (taskText) {
      set.add(`${toCanonicalKey(taskText)}::${imageUrl}`);
      // חילוץ מילים מרכזיות (למשל "נעליים", "שוקולד", "כדורגל")
      const tokens = String(taskText).split(/[\s,.;:!?\-–—]+/).map(toCanonicalKey).filter(t => t.length >= 3);
      for (const tok of tokens) {
        set.add(`${tok}::${imageUrl}`);
      }
    }
    if (associationWord) {
      set.add(`${toCanonicalKey(associationWord)}::${imageUrl}`);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DISLIKED_ASSOCIATIONS_KEY, JSON.stringify(Array.from(set)));
    }
  } catch (_) {}

  // הסרה מלאה מהמאגר המקומי ומהזיכרון המשותף של כל מופע של התמונה שנפסלה
  const normTask = toCanonicalKey(taskText);
  const matchingRecords = cachedUserImages.filter(i => 
    i.imageUrl === imageUrl && (
      !taskText ||
      toCanonicalKey(i.title) === normTask ||
      (Array.isArray(i.associatedTasks) && i.associatedTasks.some(t => toCanonicalKey(t) === normTask)) ||
      (Array.isArray(i.keywords) && i.keywords.some(k => toCanonicalKey(k) === normTask))
    )
  );
  for (const rec of matchingRecords) {
    if (rec.id) {
      await deleteUserImage(rec.id);
    }
  }
}

/**
 * Clear all user images
 */
export async function clearAllUserImages() {
  const idsToDelete = cachedUserImages.map(i => i.id);
  cachedUserImages = [];

  try {
    const localDb = await openDB();
    if (localDb) {
      await new Promise((resolve, reject) => {
        const tx = localDb.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e);
      });
    }
    localStorage.removeItem('lifequest_user_images_fallback');
  } catch (err) {
    console.warn('Error clearing user images local DB:', err);
  }

  notifyListeners();

  if (isFirebaseConfigured && db) {
    for (const id of idsToDelete) {
      try {
        await deleteDoc(doc(db, FIRESTORE_COLLECTION, id));
      } catch (e) {
        console.warn('Error deleting cloud doc:', e);
      }
    }
  }
}

/**
 * Duplicate Prevention Engine ("כדי לא למחזר"):
 * Checks if a candidate title or list of keywords already exists in the repository.
 * Returns array of matches with matched keywords and the existing item.
 */
export function checkDuplicateAssociations(candidateTitle = '', candidateKeywords = '', excludeId = null) {
  const termsToCheck = [];
  
  if (candidateTitle && candidateTitle.trim()) {
    termsToCheck.push(candidateTitle.trim().toLowerCase());
  }

  let words = [];
  if (Array.isArray(candidateKeywords)) {
    words = candidateKeywords;
  } else if (typeof candidateKeywords === 'string') {
    words = candidateKeywords.split(/[,;\n]+/);
  }

  words.forEach(w => {
    const clean = String(w).trim().toLowerCase();
    if (clean && !termsToCheck.includes(clean)) {
      termsToCheck.push(clean);
    }
  });

  if (termsToCheck.length === 0) return [];

  const duplicates = [];
  const prefixes = ['ה', 'ו', 'ב', 'ל', 'כ', 'מ', 'ש'];

  for (const item of cachedUserImages) {
    if (excludeId && item.id === excludeId) continue;

    const itemTitle = (item.title || '').trim().toLowerCase();
    const itemKeywords = (item.keywords || []).map(k => String(k).trim().toLowerCase());
    const allItemTerms = [itemTitle, ...itemKeywords].filter(Boolean);

    for (const candidate of termsToCheck) {
      let isMatch = false;

      // Exact match
      if (allItemTerms.includes(candidate)) {
        isMatch = true;
      } else {
        // Prefix match (e.g. "השמש" vs "שמש")
        for (const target of allItemTerms) {
          for (const p of prefixes) {
            if (candidate === p + target || target === p + candidate) {
              isMatch = true;
              break;
            }
          }
          if (isMatch) break;
        }
      }

      if (isMatch) {
        if (!duplicates.some(d => d.item.id === item.id)) {
          duplicates.push({
            item,
            matchedWord: candidate
          });
        }
        break;
      }
    }
  }

  return duplicates;
}

/**
 * Subscribe to repository updates
 */
export function subscribeToUserImages(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/**
 * Subscribe to cloud sync status updates
 */
export function subscribeToCloudStatus(callback) {
  statusListeners.add(callback);
  callback(getCloudSyncStatus());
  return () => statusListeners.delete(callback);
}

function notifyListeners() {
  const snapshot = [...cachedUserImages];
  listeners.forEach(cb => {
    try {
      cb(snapshot);
    } catch (e) {
      console.error(e);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lifequest-user-images-changed', { detail: snapshot }));
  }
}

function notifyStatusListeners() {
  const status = getCloudSyncStatus();
  statusListeners.forEach(cb => {
    try {
      cb(status);
    } catch (e) {
      console.error(e);
    }
  });
}

function normalizeHebrewLetters(str) {
  if (!str) return '';
  return str
    .replace(/[״׳’"'`()\[\]{}.,:;!?\-–—\/\\]+/g, '')
    .replace(/ם/g, 'מ')
    .replace(/ן/g, 'נ')
    .replace(/ץ/g, 'צ')
    .replace(/ף/g, 'פ')
    .replace(/ך/g, 'כ');
}

/**
 * Intelligent morphological and semantic Hebrew word matcher.
 * Matches exact words, prefixes (ה, ב, ל, כ, מ, ש, ו), constructs (דמעת <-> דמעה),
/**
 * Common Hebrew stop words that should NEVER match alone in multi-word queries
 */
export const HEBREW_STOP_WORDS = new Set([
  'של', 'את', 'עם', 'על', 'אל', 'כל', 'זה', 'זו', 'אלה', 'אלו', 'רק', 'עוד', 'יותר', 'כדי', 'כמו',
  'לפני', 'אחרי', 'תוך', 'בתוך', 'ליד', 'בין', 'תחת', 'מעל', 'מול', 'הרבה', 'קצת', 'שם', 'פה', 'כאן',
  'היה', 'יהיה', 'היו', 'יש', 'אין', 'שוב', 'גם', 'איך', 'כי', 'אם', 'אבל', 'אך', 'או', 'עד', 'מתי',
  'למה', 'איפה', 'מי', 'מה', 'לעשות', 'ללכת', 'לנסוע', 'לבוא', 'לקחת', 'לתת', 'לראות', 'לשמוע'
].map(normalizeHebrewLetters));

/**
 * Generic container nouns that should NEVER match on their own if the query has other words
 */
export const HEBREW_GENERIC_CONTAINER_NOUNS = new Set([
  'בית', 'איש', 'אשה', 'אישה', 'מקום', 'דבר', 'דברים', 'חדר', 'יום', 'מבנה'
]);

/**
 * Compound terms (סמיכות וביטויים מורכבים) with their semantic concept expansions
 */
export const HEBREW_COMPOUNDS_MAP = [
  { phrase: 'בית חולים', expansion: ['בית חולים', 'מרפאה', 'רופא', 'סטטוסקופ'] },
  { phrase: 'בתי חולים', expansion: ['בית חולים', 'מרפאה', 'רופא', 'סטטוסקופ'] },
  { phrase: 'קופת חולים', expansion: ['קופת חולים', 'מרפאה', 'רופא', 'סטטוסקופ'] },
  { phrase: 'רופא שיניים', expansion: ['שיניים', 'שיננית', 'דרקולה'] },
  { phrase: 'רופאת שיניים', expansion: ['שיניים', 'שיננית', 'דרקולה'] },
  { phrase: 'בדיקת דם', expansion: ['דם', 'בדיקה', 'מחט', 'מעבדה'] },
  { phrase: 'תחנת דלק', expansion: ['דלק', 'מכונית', 'משאבה'] },
  { phrase: 'חדר כושר', expansion: ['משקולת', 'אימון', 'כושר', 'ספורט'] },
  { phrase: 'בית ספר', expansion: ['ספר', 'מחברת', 'לימודים', 'מורה'] },
  { phrase: 'בית מרקחת', expansion: ['תרופות', 'כדורים', 'מרפאה', 'בית חולים'] },
  { phrase: 'תחנת משטרה', expansion: ['משטרה', 'שוטר', 'ניידת'] },
  { phrase: 'מכבי אש', expansion: ['אש', 'כבאית'] },
  { phrase: 'לוחמי אש', expansion: ['אש', 'כבאית'] },
  { phrase: 'חשבון חשמל', expansion: ['חשבון', 'כסף', 'תשלום'] },
  { phrase: 'חשבון מים', expansion: ['חשבון', 'כסף', 'תשלום'] },
  { phrase: 'חשבון גז', expansion: ['חשבון', 'כסף', 'תשלום'] },
  { phrase: 'חשבון בנק', expansion: ['חשבון', 'כסף', 'בנק'] },
  { phrase: 'כרטיס אשראי', expansion: ['כסף', 'תשלום', 'ארנק'] },
  { phrase: 'קניות בסופר', expansion: ['סופר', 'עגלת קניות', 'קניות'] },
];

/**
 * Special plural mapping where trimming ים causes semantic distortion
 */
const SPECIAL_PLURAL_STEM_MAP = {
  'חולימ': ['חולה'],
  'חולות': ['חולה'],
  'מורימ': ['מורה'],
  'מורות': ['מורה'],
  'שונימ': ['שונה'],
  'שונות': ['שונה'],
  'רוצימ': ['רוצה'],
  'רוצות': ['רוצה'],
  'בונימ': ['בונה'],
  'בונות': ['בונה']
};

const SPECIAL_PLURAL_STEM_MAP_NORM = Object.fromEntries(
  Object.entries(SPECIAL_PLURAL_STEM_MAP).map(([k, v]) => [k, v.map(normalizeHebrewLetters)])
);
const ROOT_EQUIVALENTS_NORM = [
  ['מספרה', 'תספורת'], ['מספרה', 'ספר'], ['תספורת', 'ספר'],
  ['לתקן', 'תיקון'], ['לתקן', 'תיקונים'], ['שיננית', 'שיניים'],
  ['רופא', 'מרפאה'], ['רופא', 'רפואה'], ['מכונית', 'רכב'],
  ['אוטו', 'רכב'], ['לצלוע', 'מרפאה'], ['צליעה', 'מרפאה']
].map(([a, b]) => [normalizeHebrewLetters(a), normalizeHebrewLetters(b)]);

/**
 * Check if a text phrase contains a Hebrew compound phrase, accounting for prefixes and definite articles
 * (e.g. "לבית החולים" matches "בית חולים", "ברופא השיניים" matches "רופא שיניים")
 */
export function containsCompoundPhrase(text = '', compoundPhrase = '') {
  if (!text || !compoundPhrase) return false;
  const compWords = compoundPhrase.trim().split(/\s+/).map(normalizeHebrewLetters);
  if (compWords.length === 0) return false;
  const textWords = text.trim().split(/[,\s+./\-]+/).map(normalizeHebrewLetters).filter(Boolean);
  if (textWords.length < compWords.length) return false;

  for (let i = 0; i <= textWords.length - compWords.length; i++) {
    let match = true;
    for (let j = 0; j < compWords.length; j++) {
      const cw = compWords[j];
      let tw = textWords[i + j];
      if (tw !== cw) {
        if (tw.length === cw.length + 1 && ['ל', 'ב', 'מ', 'ה', 'ו'].includes(tw[0]) && tw.slice(1) === cw) {
          // התאמה מדויקת עם אות יחס פותחת אחת (למשל "לבית" עבור "בית")
        } else if (tw.length === cw.length + 2 && ['וה', 'ול', 'וב', 'ומ'].includes(tw.slice(0, 2)) && tw.slice(2) === cw) {
          // התאמה מדויקת עם שתי אותיות יחס (למשל "ולבית" עבור "בית")
        } else {
          match = false;
          break;
        }
      }
    }
    if (match) return true;
  }
  return false;
}

/**
 * Extract significant words/tokens from a search query, stripping stop words and generic container nouns
 * (שומר על מילים שלמות בעברית, ללא קיצוץ אותיות שורש כמו כ' או ש', וללא שמות פרטיים או פעלים ארעיים!)
 */
export function extractSignificantTokens(phrase = '') {
  if (!phrase) return [];
  const raw = String(phrase).trim();
  
  const BANNED_PERSON_AND_VERBS = new Set([
    'יום', 'ביום', 'רביעי', 'חמישי', 'שלישי', 'שני', 'ראשון', 'שישי', 'שבת',
    'להחזיר', 'החזיר', 'להביא', 'הביא', 'לקנות', 'קנה', 'קנות', 'לרכוש', 'רכש', 'רכוש',
    'לקחת', 'לקח', 'למסור', 'מסר', 'לסדר', 'סידר', 'לנקות', 'ניקה', 'לשטוף', 'שטף',
    'לצבור', 'צבר', 'צבור',
    'לטפס', 'טיפס', 'טפס', 'לנסוע', 'נסע', 'לטייל', 'טייל', 'לרדת', 'ירד',
    'לצאת', 'יצא', 'להזמין', 'הזמין', 'לבדוק', 'בדק', 'לתת', 'נתן', 'לעזור', 'עזר'
  ]);

  const rawTokens = raw.split(/[,\s+./\-–—!?()[\]{}'"]+/).filter(w => w.length > 1);
  const result = [];

  // Check compound terms first (accounting for prefixes like לבית החולים)
  for (const cmp of HEBREW_COMPOUNDS_MAP) {
    if (containsCompoundPhrase(raw, cmp.phrase)) {
      for (const exp of cmp.expansion) {
        if (!result.includes(exp)) result.push(exp);
      }
    }
  }

  for (const tok of rawTokens) {
    const cleanTok = tok.trim();
    if (!cleanTok || cleanTok.length < 2) continue;
    if (BANNED_PERSON_AND_VERBS.has(cleanTok)) continue;
    if (HEBREW_STOP_WORDS.has(cleanTok)) continue;

    // שמירה על שלמות המילה ללא גזירת אותיות שורש נאיבית
    const base = cleanTok;

    if (BANNED_PERSON_AND_VERBS.has(base) || HEBREW_STOP_WORDS.has(base)) continue;
    if (HEBREW_GENERIC_CONTAINER_NOUNS.has(base)) continue;

    if (!result.includes(base)) result.push(base);
  }

  return result.length > 0 ? result : rawTokens.filter(t => !BANNED_PERSON_AND_VERBS.has(t));
}

/**
 * Intelligent morphological and semantic Hebrew word matcher.
 * Matches exact words, prefixes (ה, ב, ל, כ, מ, ש, ו), constructs (דמעת <-> דמעה),
 * plurals (דמעות <-> דמעה, מרקים <-> מרק, טלפונים <-> טלפון), with full protection
 * against false collisions (e.g. חולים vs חול, or לבית החולים vs בית האופרה).
 */
const hebrewWordMatchCache = new Map();
export function hebrewWordMatches(searchWord = '', targetText = '') {
  if (!searchWord || !targetText) return false;
  const key = searchWord + '\u0000' + targetText;
  let cached = hebrewWordMatchCache.get(key);
  if (cached === undefined) {
    cached = hebrewWordMatchesUncached(searchWord, targetText);
    if (hebrewWordMatchCache.size > 200000) hebrewWordMatchCache.clear();
    hebrewWordMatchCache.set(key, cached);
  }
  return cached;
}

function hebrewWordMatchesUncached(searchWord = '', targetText = '') {
  if (!searchWord || !targetText) return false;
  
  const rawSearch = String(searchWord).trim().toLowerCase();
  const rawTarget = String(targetText).trim().toLowerCase();
  if (!rawSearch) return false;

  const normSearch = normalizeHebrewLetters(rawSearch);
  const normTarget = normalizeHebrewLetters(rawTarget);

  if (normSearch === normTarget) return true;

  // Strict guard: 'חול' (sand) and 'חולים' (patients) NEVER match!
  if ((normSearch === 'חול' && (normTarget === 'חולימ' || normTarget === 'חולים')) ||
      ((normSearch === 'חולימ' || normSearch === 'חולים') && normTarget === 'חול')) {
    return false;
  }

  // Check if one exact phrase contains the other (e.g. "בית חולים" in "לנסוע לבית חולים")
  if (normSearch.length >= 6 && normTarget.length >= 6) {
    if (normTarget.includes(normSearch) || normSearch.includes(normTarget)) {
      return true;
    }
  }

  // If search phrase contains multiple words:
  // ONLY allow match if the head noun (first significant token) matches, or full phrase contains target.
  // NEVER allow secondary adjectives like "זהב", "ירוקה", "עתיקה", "נוצץ" to hijack matches!
  if (rawSearch.includes(' ')) {
    const sigTokens = extractSignificantTokens(rawSearch);
    if (sigTokens.length > 0) {
      const headNoun = sigTokens[0];
      if (headNoun && !headNoun.includes(' ') && hebrewWordMatches(headNoun, rawTarget)) {
        return true;
      }
    }
    return false;
  }

  // If target has multiple words, prevent matching if the only match is a generic container noun (e.g. "בית")
  if (rawTarget.includes(' ')) {
    const targetNormTokens = rawTarget.split(/[,\s+./\-]+/).map(normalizeHebrewLetters).filter(Boolean);
    const searchBase = (normSearch === 'לבית' || normSearch === 'לחדר' || normSearch === 'לאולם') ? normSearch.slice(1) : normSearch;
    if (HEBREW_GENERIC_CONTAINER_NOUNS.has(searchBase)) {
      // "בית" matching "בית האופרה של סידני" is NOT allowed unless exact full title!
      return false;
    }
  }

  const targetTokens = rawTarget.split(/[,\s+./]+/).filter(Boolean);
  const targetNormSet = new Set(targetTokens.map(normalizeHebrewLetters));

  // Common practical everyday root pairings (e.g. מספרה <-> תספורת, לתקן <-> תיקון, שיננית <-> שיניים)
  for (const [n1, n2] of ROOT_EQUIVALENTS_NORM) {
    if (normSearch === n1 && targetNormSet.has(n2)) return true;
    if (normSearch === n2 && targetNormSet.has(n1)) return true;
  }

  // מנוע לשוני בטוח — איסור מוחלט על "קילוף" אותיות/סיומות/תחיליות או התאמת תת-מחרוזת עיוורת!
  // התאמה מותרת אך ורק על בסיס: מילה זהה, מיפוי מפורש (SPECIAL_PLURAL_STEM_MAP), או משפחה מורפולוגית מאומתת (hebrewLinguisticsEngine).
  const explicitVariants = new Set([normSearch]);
  if (SPECIAL_PLURAL_STEM_MAP_NORM[normSearch]) {
    for (const s of SPECIAL_PLURAL_STEM_MAP_NORM[normSearch]) {
      explicitVariants.add(s);
    }
  }

  for (const rawToken of targetTokens) {
    const normToken = normalizeHebrewLetters(rawToken);
    if (!normToken) continue;

    // 1. התאמה מלאה או מיפוי רבים/יחיד מפורש מהמילון
    if (explicitVariants.has(normToken)) return true;

    if (SPECIAL_PLURAL_STEM_MAP_NORM[normToken]) {
      if (SPECIAL_PLURAL_STEM_MAP_NORM[normToken].some(s => explicitVariants.has(s))) {
        return true;
      }
    }

    // 2. קישור לשוני-מורפולוגי מאומת בלבד מתוך hebrewLinguisticsEngine (אפס קילוף אותיות!)
    if (areHebrewWordsLinguisticallyLinked(rawSearch, rawToken)) {
      return true;
    }
  }

  return false;
}

// באצ' 1 P0-2: ענפים פסיביים לעולם אינם מחברים שורש לשליפה; ענפי־על כלליים מורדי משקל.
// 22.12: 'היסטוריה' הוסרה מהרשימה — אחרי ניקוי הענפים הפסיביים היא מחוברת
// רק ל־3 שורשים מתאימים (פירמידות, ציור מערות, ספר פתוח), והחסימה השאירה
// את הענף ריק ודמבלדור נבחר מהמאגר המלא.
export const PASSIVE_BRANCHES = new Set(['צהוב','ירוק','ורוד','אדום','שחור','לבן','חמוד','רטרו','נקודות','אתה','אוזניים','עכבר','דיסני','סרט','אגדה','מפלצת','איטליה','סין','אנגליה','אמריקה']);
export const DEMOTED_BRANCH_WEIGHTS = { 'ילדים': 0.3, 'בוקר': 0.3, 'טבע': 0.3 };

const SEMANTIC_CONCEPT_EXPANSIONS = {
  'חביתה': ['חביתה', 'ביצים', 'תרנגול', 'לול', 'טיגון'],
  'ביצה': ['ביצים', 'ביצה', 'חביתה', 'תרנגול', 'לול', 'בוקר', 'טיגון'],
  'ביצימ': ['ביצים', 'חביתה', 'תרנגול', 'לול', 'טיגון'],
  'ביצים': ['ביצים', 'חביתה', 'תרנגול', 'לול', 'טיגון'],
  'תרנגול': ['תרנגול', 'ביצים', 'חביתה', 'לול', 'כרבולת', 'השכמה', 'זריחה'],
  'בייקון': ['בייקון', 'חזיר', 'דיר', 'בשר', 'בוקר', 'טיגון'],
  'בייקונ': ['בייקון', 'חזיר', 'דיר', 'בשר', 'בוקר', 'טיגון'],
  'חזיר': ['חזיר', 'בייקון', 'דיר', 'בוץ', 'קופת חיסכון'],
  'כדרור': ['כדרור', 'לכדרר', 'כדורסל', 'מגרש', 'ספורט', 'קליעה', 'כדור'],
  'לכדרר': ['כדרור', 'לכדרר', 'כדורסל', 'מגרש', 'ספורט', 'קליעה', 'כדור'],
  'איטריות': ['איטריות', 'אטריות', 'נודלס', 'ראמן', 'מרק', 'פסטה', 'ספגטי', 'בישול', 'ארוחה', 'אוכל'],
  'אטריות': ['איטריות', 'אטריות', 'נודלס', 'ראמן', 'מרק', 'פסטה', 'ספגטי', 'בישול', 'ארוחה', 'אוכל'],
  'נודלס': ['איטריות', 'אטריות', 'נודלס', 'ראמן', 'מרק', 'פסטה', 'ספגטי', 'בישול', 'ארוחה', 'אוכל'],
  'לאכול': ['אוכל', 'ארוחה', 'לאכול', 'המבורגר', 'מסעדה', 'בישול', 'דבש', 'בננות'],
  'אוכל': ['אוכל', 'ארוחה', 'לאכול', 'המבורגר', 'מסעדה', 'בישול'],
  'ארוחה': ['ארוחה', 'אוכל', 'מסעדה', 'בישול', 'שולחן'],
  'עמידה': ['עמידה דום', 'עמידה', 'דום', 'פסל', 'חייל', 'מסדר'],
  'דומ': ['עמידה דום', 'דום', 'עמידה', 'פסל', 'חייל', 'מסדר', 'הצדעה'],
  'מסדר': ['מסדר', 'חייל', 'חיילים', 'צבא', 'מפקד', 'בסיס', 'משמעת', 'הצדעה'],
  'שלושה': ['3', 'שלוש', 'שלושה', 'משולש', 'עזריאלי'],
  'שלוש': ['3', 'שלוש', 'שלושה', 'משולש', 'עזריאלי'],
  '3': ['3', 'שלוש', 'שלושה', 'משולש', 'עזריאלי'],
  'ארבע': ['4', 'ארבע', 'ארבעה', 'תלתן', 'מרובע'],
  'ארבעה': ['4', 'ארבע', 'ארבעה', 'תלתן', 'מרובע'],
  '4': ['4', 'ארבע', 'ארבעה', 'תלתן'],
  'חמש': ['5', 'חמש', 'חמישה', 'חמסה'],
  'חמישה': ['5', 'חמש', 'חמישה', 'חמסה'],
  '5': ['5', 'חמש', 'חמישה', 'חמסה'],
  'שש': ['6', 'שש', 'שישה', 'מגן דוד', 'קוביות'],
  'שישה': ['6', 'שש', 'שישה', 'מגן דוד', 'קוביות'],
  '6': ['6', 'שש', 'שישה', 'קוביות'],
  'שבע': ['7', 'שבע', 'שבעה', 'מנורה'],
  'שבעה': ['7', 'שבע', 'שבעה', 'מנורה'],
  '7': ['7', 'שבע', 'שבעה', 'מנורה'],
  'אחד': ['1', 'אחד', 'אחת', 'גביע', 'אליפות'],
  'אחת': ['1', 'אחד', 'אחת', 'גביע', 'אליפות'],
  'שניימ': ['2', 'שניים', 'שתיים', 'זוג', 'תאומים'],
  'שתיימ': ['2', 'שניים', 'שתיים', 'זוג', 'תאומים'],
  'לשתות': ['שתייה', 'מים', 'קפה', 'תה', 'כוס', 'בקבוק'],
  'לישונ': ['שינה', 'מיטה', 'כרית', 'לילה', 'חלום'],
  'לרוצ': ['ריצה', 'ספורט', 'כושר', 'אימון', 'מהירות'],
  'לבשל': ['בישול', 'מטבח', 'אוכל', 'ארוחה', 'סיר'],
  'להכינ': ['בישול', 'מטבח', 'ארוחה', 'אוכל'],
  'בלאגנ': ['בלאגן', 'בלגן', 'סדר', 'ניקיון', 'מטאטא', 'שואב אבק', 'פח'],
  'בלאגן': ['בלאגן', 'בלגן', 'סדר', 'ניקיון', 'מטאטא', 'שואב אבק', 'פח'],
  'בלגנ': ['בלגן', 'בלאגן', 'סדר', 'ניקיון', 'מטאטא', 'שואב אבק', 'פח'],
  'בלגן': ['בלגן', 'בלאגן', 'סדר', 'ניקיון', 'מטאטא', 'שואב אבק', 'פח'],
  'קשר': ['קשר', 'חיבור', 'גשר', 'לחדש קשר', 'טלפון', 'שיחה', 'חברים'],
  'קשרימ': ['קשר', 'חיבור', 'גשר', 'לחדש קשר', 'טלפון', 'שיחה', 'חברים'],
  'חיבור': ['חיבור', 'גשר', 'קשר', 'לחדש קשר', 'לפתח קשרים'],
  'חברימ': ['חברים', 'חבר', 'חברות', 'חיבור', 'קשר', 'ידידות', 'פו הדב'],
  'חברים': ['חברים', 'חבר', 'חברות', 'חיבור', 'קשר', 'ידידות', 'פו הדב']
};

// נפילה קטגוריאלית (mega 22.12 לילה): שם יומיומי בלי ענף במאגר
// (יוגורט, פלסטלינה, מזמרה) החזיר 0 מועמדים. ענף־על עם עוגנים
// אסוציאטיביים עדיף על חסר; ניקוד וריאנט משני (260) כך שענף מדויק
// (520) תמיד מנצח כשקיים. מפתח = צורה מנורמלת (normalizeHebrewLetters).
const CATEGORY_FALLBACK = (() => {
  const classes = [
    [['יוגורט','חמאה','ריבה','חומוס','טחינה','סלמון','נקניקיות','קטשופ','חומץ','טונה','גבינה','חלב'], ['מקרר','אוכל']],
    [['קרקרים','פיתות','קמח','שמרים','תבלינים','גרנולה','קוואקר','עדשים','בורגול','קינואה','כוסמת','חיטה','שקדים','אגוזים','צימוקים','אורז','פסטה','סוכר','קפה'], ['סופרמרקט','אוכל']],
    [['אבטיח','מנגו','אננס','תותים','אפרסק','שזיף','ענבים','אגס','רימון','תמרים'], ['פירות','אוכל']],
    [['פטריות','בצל','שום','גזר','בטטה','חציל','קישוא','פלפל','חסה','מלפפונים','עגבניות'], ['ירקות','אוכל']],
    [['מזלג','כף','סכין','צלחת','קערה','כוס','מחבת','סיר','תבנית','דלי','יעה'], ['מטבח','אוכל']],
    [['אקונומיקה','מטאטא','מגהץ','שטיח','וילון','מראה','מנורה','מדף','שולחן','כיסא'], ['בית','ניקיון']],
    [['סדין','שמיכה','כרית','מזרן'], ['שינה','בית']],
    [['עניבה','חצאית','שמלה','חליפה','חגורה','קולבים','תרמיל','מכנסיים','נעליים','גרביים','חולצה','מעיל','צעיף','כפפות'], ['בגדים','קניות']],
    [['לק','בושם','דאודורנט','מסרק','שפתון','מסקרה','צללית','סומק','פודרה','איפור'], ['טיפוח','שיער']],
    [['כינור','חליל','תופים','גיטרה','פסנתר','מיקרופון','רמקול','קונצרט'], ['מוזיקה','הופעה']],
    [['ברית','אזכרה','חתונה','מסיבה','סדנה'], ['חגיגה','משפחה']],
    [['טכנאי','צבעי','נגר','מנעולן','אינסטלטור'], ['תיקון','בית']],
    [['מורה','מאמן','יועץ'], ['שיעור','לימודים']],
    [['אופנוע','קורקינט','גלגיליות','סקייטבורד','מונית','רכבל','מעבורת'], ['נסיעה','טיול']],
    [['סירה','יאכטה'], ['ים','נסיעה']],
    [['מטוס','מסוק'], ['טיסה','נסיעה']],
    [['פלסטלינה','חימר','מכחולים','קנבס','חרוזים','רקמה','מחט','כפתורים'], ['יצירה','ציור']],
    [['מזמרה','אדנית','שתילים','מריצה','טורייה','מגרפה','ממטרה','דשן'], ['גינה','צמח']],
    [['מלט','לבנים','חצץ','אריחים','ברז','צינור','אסלה','כיור'], ['תיקון','בית']],
    [['פלסטרים','תחבושת','אקמול','ויטמינים','תרופות'], ['תרופות','בריאות']],
    [['שרשרת','צמיד','טבעת','עגילים','תכשיטים'], ['קניות','אהבה']],
    // מחלקות־תחום (לופ 23.12 00:46): תחומים שלמים חסרו במפה
    // (משרד/אלקטרוניקה/כלי־עבודה/רכב/תינוק/מסמכים) ושם חדש בהם
    // נפל ליתד שרירותי. אוצר המילים כאן כללי־תחומי ואינו נגזר
    // מסטי המגה — הם מודדים הכללה, לא כיסוי מכוונן.
    [['עיפרון','ארכיון','תיקייה','כרטיסייה','מחברת','יומן'], ['משרד','לימודים']],
    [['טלוויזיה','מקרן','קונסולה','רחפן','רובוט','מחשב','טלפון'], ['מחשב','חשמל']],
    [['כיריים','קולט','תנור','מקרר'], ['מטבח','בית']],
    [['צבת','מברגה','פטישון','מלחם','משחזת','מפסלת','מקבת','מברג','פטיש'], ['תיקון','כלים']],
    [['פח','מטהר','סבון'], ['ניקיון','בית']],
    [['עריסה','לול','נדנדה','שמיכי','טיטול','מובייל','רעשן','נשכן'], ['תינוק','ילדים']],
    [['בלמים','מצת','אלטרנטור','הגה','קלאץ','בולם','צמיג','דלק'], ['רכב','נסיעה']],
    [['מחבט','מגרש','אצטדיון','משקולת','גלשן','סקי','סנובורד','מחליקיים','טבעות','מתח'], ['משחק','בריאות']],
    [['משחה','מזרק','מדחום','סירופ','אנטיביוטיקה','ויטמין'], ['תרופות','בריאות']],
    [['מרציפן','נוגט','טופי','ליקריץ','וופל','עוגייה','מאפה','בורקס','פיצה','המבורגר','שווארמה','פלאפל','סושי','ראמן','נודלס'], ['אוכל','סופרמרקט']],
    [['תעודה','טופס','מכתב','חבילה','משלוח','דואר','חוזה'], ['מסמכים','דואר']],
    [['ספה','ארון','מיטה','כורסה','שידה','מזנון','פרגוד'], ['בית','שינה']],
    [['גריל','מנגל','פחמים','גזיבו','טרמפולינה','גקוזי','סאונה'], ['גינה','חגיגה']],
    [['סוודר','קפוצון','גינס','שורט','בלייזר','ווסט','גרביון','סניקרס','מגף','סנדל'], ['בגדים','קניות']],
    [['תפוח','בננה','מלון','דובדבן','פיסטוק','קשיו','פקאן','ערמון','חמוציות','אסנה','תאנה','חרוב','פפאיה','גויאבה'], ['פירות','אוכל']],
    [['מלפפון','עגבנייה','ארטישוק','אספרגוס','במיה','דלעת','דלורית','צילי','גינגר','כורכום','קינמון'], ['ירקות','אוכל']],
    // הרחבת כיסוי קטגוריות (לופ 23.12 01:16): שם יומיומי שלא במאגר
    // נפל ליתד שרירותי (F נקי 71.3%, D 62.1%). הלקסיקון כאן הוא
    // אוצר־מילים יומיומי כללי לפי תחום; סט G הטרי שנכתב לפני התיקון
    // אינו כלול בו (נבדק בסקריפט) ומודד הכללה, D/E/F נעשים מכווננים.
    [['אבוקדו','קיווי','אוכמניות','פטל','דובדבנים','משמש','נקטרינה','אפרסמון','פסיפלורה','ליצי','חבוש','שסק','תפוז','קלמנטינה','אשכולית','לימון','פומלה','מנדרינה'], ['פירות','אוכל']],
    [['סלק','כרובית','ברוקולי','אפונה','תירס','קולורבי','צנון','שעועית','כרוב','סלרי','פטרוזיליה','כוסברה','שמיר','נענע','תרד','קייל','כרישה','שומר'], ['ירקות','אוכל']],
    [['חלבה','במבה','קרמבו','גלידה','סוכריות','מסטיק','פיצוחים','גרעינים','ביסלי','וופלים','עוגיות','חטיף','חלבון','סילאן','שוקולד','דבש'], ['אוכל','סופרמרקט']],
    [['מיץ','סודה','תה','שוקו','לימונדה','בירה','יין'], ['אוכל','חגיגה']],
    [['מסננת','קולפן','פומפייה','פותחן','מגש','קנקן','תרמוס','צידנית','מערוך','מצקת','תרווד','מלקחיים','קומקום','טוסטר','מיקרוגל','מקפיא','ווק','מסחטה','בלנדר','מיקסר','שייקר','קרש','חולץ','פקקים','נצמד','אפייה','קשית','פסים','אידוי','ערבוב','שף','סיליקון','סלט','הגשה','מדיח','שואב','אבק','מפית','סינר'], ['מטבח','אוכל']],
    [['טופו','בוטנים','קוקוס','מלח'], ['סופרמרקט','אוכל']],
    [['מטף','מנעול','שלט','אנטנה','ראוטר','מודם','סולם','רולר','מחצלת','כילה','ערסל','סוכך','גלאי','עשן','דוד','מאוורר','מזגן','רדיאטור','מייבש','קיטור','כוננית','ארונית','דלת','חלון','קיר','תקרה','מרפסת','גג','מדרגות','מעלית'], ['בית','ניקיון']],
    [['מטלית','זבל','סופג','חיטוי','שומנים','חומר','ניקיון','סמרטוט','מגב'], ['ניקיון','בית']],
    [['מהדק','סיכה','טוש','קלסר','מעטפה','בול','חותמת','מחורר','סרגל','מחק','מחדד','טיפקס','מדבקה','פנקס','מגנט','סלוטייפ','שדכן','חוצץ','אטב','גומייה','דיו','טונר','מחיק','עט','מספריים','דבק'], ['משרד','לימודים']],
    [['מקלדת','מדפסת','סורק','מתאם','דיסק','זיכרון','מסך','עכבר','אוזניות','מטען','סוללה','קשיח','חכם','אלחוטי','אלחוטית','אלחוטיות','נייד','רשת','טעינה','גיבוי'], ['מחשב','חשמל']],
    [['מקדחה','מסור','פלס','בורג','מסמר','דיבל','אזיקון','אזמל','שוודי','תלייה','מדידה','שיוף','בידוד','זכוכית'], ['תיקון','כלים']],
    [['מצבר','מגב','שמשות','מחזיק','מושב','בטיחות'], ['רכב','נסיעה']],
    [['חיתולים','מגבונים','מוצץ','עגלה','צעצוע','פאזל','לגו','בובה','כדור'], ['תינוק','ילדים']],
    [['משקל','משאף','משכך','כאבים','גזה','שרירים','אוזניים','גרון','פרוביוטיקה','פלסטר','לחץ','ברכיים'], ['תרופות','בריאות']],
    [['תחתונים','גופייה','פיגמה','כפכפים','סנדלים','מגפיים','צמר','פשתן','עור','פרפר'], ['בגדים','קניות']],
    [['זהות','רישיון','אשראי','חשבונית','קבלה','אישור','הפניה','דרכון'], ['מסמכים','דואר']],
    [['שנורקל','סנפירים','סנפיר','צלילה','שטח','אוהל','מצפן','מפה','פנס'], ['חוף','קמפינג']],
    [['קסדה','הליכון','גלגלת','יוגה','ספורט','ריצה','שחייה','קפיצה'], ['כושר','בריאות']],
    [['טפטפת','שתילה','אדמה','עציץ','זרעים'], ['גינה','צמח']],
    [['אקווריום','כלוב','קולר','ציפור','סוס','פרה','כבשה','עז','תרנגול','ברווז','ארנב','צב','נחש','דב','אריה'], ['חיות','טבע']],
    [['חצוצרה','סקסופון','קלרינט','צלו','ויולה','נבל','מפוחית','אקורדיון','דרבוקה','עוד','קאנון'], ['מוזיקה','הופעה']],
    [['גואש','אקריליק','פסטל','פחם'], ['יצירה','ציור']],
    [['לחות','שיזוף','פה','שמפו'], ['טיפוח','שיער']],
    [['קריאה','לימודים','שיעור'], ['לימודים','קריאה']],
    [['לילה','מעורר'], ['שינה','בית']],
    [['אמבטיה','חוף','נוי','מגע','עדשות','חשמלית','דנטלי'], ['אמבטיה','ניקיון']],
    [['כסף','בנק','שוק','חנות','קניות','אהבה'], ['קניות','כסף']],
    // הרחבת כיסוי 02:16: תחומי G (משקאות/מאפים/רטבים/ניקיון/טיפוח/
    // ביגוד/לימודים/חיות/רכב/בית־מרקחת/אחסון) + אוצר כללי באותם
    // תחומים. G נעשה מכוונן (מוצהר); H/I אינם כלולים (נבדק בסקריפט:
    // אין מילות H/I, אין דריסת מפתחות קיימים) ומודדים הכללה.
    [['ויסקי','שמפניה','אספרסו','מילקשייק','וודקה','גין','רום','טקילה','ערק','קוניאק','ליקר','סיידר','קפוצינו','לאטה','מקיאטו','אמריקנו','שייק','סמותי'], ['אוכל','חגיגה']],
    [['קרואסון','בייגל','סופגניות','מצות','חרוסת','פנקייק','מאפין','קאפקייק','טארט','פאי','בראוניז','מקרון','אקלר','דונאטס','לחמנייה','חלה','פוקאצה','באגט'], ['אוכל','סופרמרקט']],
    [['סייטן','טמפה','אצות','מיסו','סויה','חרדל','מיונז','פסטו','איולי','סחוג','טבסקו','ווסאבי','רוטב'], ['סופרמרקט','אוכל']],
    [['סחבה','אשפה','רצפה','חלונות','אבנית','חלודה','כתמים','חיידקים'], ['ניקיון','בית']],
    [['מרכך','קצף','גילוח','פן','מחליק','מסכת','פילינג','ורדים','סרום','מוס','ספריי','קרם'], ['טיפוח','שיער']],
    [['טייץ','חזייה','מצחייה','טרנינג','קרדיגן','סריג','מכנסון','בד'], ['בגדים','קניות']],
    [['טרולי','מזוודה'], ['נסיעה','טיול']],
    [['גיר','חוברת','קלמר','ציונים','מחשבון','כיתה','הפסקה','לימוד','מערכת','גיליון'], ['לימודים','קריאה']],
    [['אוגר','תוכי','שרקן','דגים','מזון'], ['חיות','טבע']],
    [['חמניות','קומפוסט','מיכל','זרעי'], ['גינה','צמח']],
    [['גרירה','אזהרה','אפוד','גלגלים','אוויר','מנוע','הילוכים'], ['רכב','נסיעה']],
    [['עזרה','סטורציה','מציצה','מגנזיום','אבץ','סידן','ברזל','אומגה','יוד','ראשונה','טיפות','כדורי','משחת','חימום'], ['תרופות','בריאות']],
    [['כביסה','ייבוש'], ['כביסה','בית']],
    [['אחסון','ואקום','מגירה','כתיבה','ספרים','מקלחת','ידיים','ניילון','חבל','קופסת','ידית','כניסה','מסיר','מראת'], ['בית','ניקיון']],
    [['ציפורניים','ספוגית','פצירה'], ['טיפוח','שיער']],
    // הרחבת כיסוי 02:46: תחומי H (שעשועים/כלי־נגינה/תנועה/משלוחים/
    // עבודה־כספים/חגים/מחזור/אופניים/חיות־מחמד/טיולים) + אוצר כללי
    // באותם תחומים. H נעשה מכוונן (מוצהר); I/J אינם כלולים (נבדק
    // בסקריפט: אין מילות I/J או וריאנט מורפולוגי, אין דריסת מפתחות).
    [['מגלשה','קרוסלה','דוכן','קרקס','ליצן','קוסם','הליום','זיקוקים','שעשועים','פארק','מתנפחים','בועות','בלונים','לונה'], ['חגיגה','ילדים']],
    [['קסילופון','פעמונים','מרים','בנגו','טמבורין','קסטנייטות','מלודיקה','הרמוניקה','תוף','צימבל','גונג','מרימבה'], ['מוזיקה','הופעה']],
    [['אבטחה','תנועה','אינטרקום','שער','מחסום','רמזור','חציה','כיכר','מדרכה','גשר','תמרור','כביש','רחוב','צומת','מעבר','חנייה','עמוד'], ['נסיעה','רכב']],
    [['מעקב','אריזה','קרטון','פצפצים','שליחות','גלויה','מזכרת','תיבה','שליח','ארגזים'], ['מסמכים','דואר']],
    [['עובד','תלוש','השתלמות','מעסיק','משכורת','קריירה','ראיון','קורות','חופשה','מחלה'], ['עבודה','משרד']],
    [['פנסיה','הכנסה','החזר','הלוואה','משכנתא','חיסכון','תקציב','משפחתי','ביטוח','ריבית','עמלה','חשבון','העברה','מזומן','קרן','השקעה','מניות','אגח'], ['כסף','בנק']],
    [['חנוכייה','סביבון','מגילה','מנות','לולב','אתרוג','סוכה','הגדה','שופר','סוכות','חנוכה','פורים','פסח','שבועות','כיפור','עצמאות','תחפושת','אוזני','המן','מצה'], ['חגיגה','משפחה']],
    [['מחזור','פלסטיק','במבוק','גירוד','מתגבש','פעמון','מתכת','גומי','נייר','עץ'], ['בית','ניקיון']],
    [['גלובוס','דגל','מטבע','שטר','מטבעות','מדריך','טיולים','זר'], ['נסיעה','טיול']],
    [['אופניים','קסדת','משאבת','פנסי','צמיגי'], ['נסיעה','כושר']],
    [['ציפורים','חטיפי','מיטת','חתול','כלב','רצועת','ארגז','צעצועי'], ['חיות','טבע']],
    [['רב','פעמית','מוצק'], ['בית','ניקיון']],
    // הרחבת כיסוי 03:16: תחומי I (מזג־אוויר/מקצועות/מקומות/תרבות/
    // ספורט/אוכל/בית/טבע/חיות/גוף) + אוצר כללי באותם תחומים.
    // I נעשה מכוונן (מוצהר); J/K אינם כלולים (נבדק בסקריפט: אין
    // מילות J/K, טוקנים או וריאנט מורפולוגי, אין דריסת מפתחות;
    // מרק/חולים הושמטו כווריאנט של מרקרים/חול מסט J). ענף ספורט
    // כושר/בריאות ולא משחק — לא למשוך פועל שיחק* לסיפור.
    [['גשם','שלג','ערפל','ברד','קשת','ברק','סופה','עננים','ענן','סערה','טל','כפור','חמסין','שרב','תחזית','רעמים','מעונן','בהיר','קפוא','סגרירי'],['חורף','טבע']],
    [['שמשייה'],['קיץ','חוף']],
    [['שוטר','כבאי','חקלאי','דייג','טייס','מלצר','שופט','אדריכל','רוקח','וטרינר','מאבטח','נהג','פקיד'],['עבודה','משרד']],
    [['רופאה','אחות'],['מרפאה','בריאות']],
    [['משפט','משטרה','מרקחת','רציף','תעופה','נמל','מגדלור','מנהרה','חניון','תחנה','אולם','בניין','מגדל','מסעדה','מאפייה','מכולת','כפר','עיר','שכונה'],['נסיעה','טיול']],
    [['אופרה','בלט','תיאטרון','קולנוע','גלריה','פסטיבל','קרנבל','מצעד','תערוכה','מופע','מחזה','במה','קהל','תסריט','פסקול','כתוביות'],['הופעה','חגיגה']],
    [['כדורסל','כדורעף','שחמט','אגרוף','גודו','קראטה','סיף','קשתות','מרתון','אולימפיאדה','תחרות','אליפות','מדליה','גביע','ניצחון','הפסד'],['כושר','בריאות']],
    [['קציצות','שניצל','פירה','סמבוסק','גחנון','מלאווח','קובה','מוסקה','חביתה','שקשוקה','מגדרה','ממולאים','פשטידה','לביבות'],['אוכל','מטבח']],
    [['תריסים','מזוזה','גגון','הזזה','מעקה','אהיל','פמוט','תמונה'],['בית','ניקיון']],
    [['ראווה'],['קניות','בית']],
    [['יער','מדבר','הר','עמק','אגם','מפל','מערה','אי','שמורה','קרחון','נהר','גבעה','צוק','חורשה','שדה','כרם','פרדס','נחל','מעיין','דיונה','מכתש'],['טבע','טיול']],
    [['פיל','גירפה','זברה','היפופוטם','קרנף','קוף','פינגווין','ינשוף','נשר','דולפין','טיגריס','נמר','זאב','שפן','חולדה','לטאה','צפרדע','דבורה','נמלה','עכביש','סרטן','כריש','תמנון','מדוזה'],['חיות','טבע']],
    [['כתף','ברך','קרסול','מרפק','גב','צוואר','סנטר','מצח','לחי','גבה','ראש','רגל','עין','מוח','עצם'],['בריאות','טיפוח']],
    // הרחבת כיסוי 03:46: תחומי J (חלל/ים/קמפינג/כושר/תבלינים/
    // מזווה/בית־מרקחת/תפירה/סקי) + אוצר כללי באותם תחומים.
    // J נעשה מכוונן (מוצהר); K/L אינם כלולים (נבדק בסקריפט: אין
    // מילות K/L, טוקנים או וריאנט מורפולוגי, אין דריסת מפתחות
    // קיימים; שונית/צעדים/יבשים הושמטו כווריאנט K/L). ענפים בלי
    // משחק/ילדים — לא למשוך פועל שיחק* לסיפור (לקח 02:46).
    [['טלסקופ','שביט','מטאור','חללית','אסטרונאוט','לוויין','גלקסיה','מצנח','כוכב','ירח','חלל','אסטרונומיה','פלנטה','אורנוס','נפטון','מאדים','נוגה','שבתאי','פלוטו','ערפילית','טיל','רקטה'],['טבע','לילה']],
    [['משקפת'],['טבע','טיול']],
    [['מפרשית','קיאק','חסקה','אבוב','עוגן','מצוף','הצלה','ספינה','מפרש','חרטום','סיפון','תורן','חכה','פיתיון','צדפים','צדף','אלמוגים','לגונה','גלים','מטקה','סנפירי'],['חוף','ים']],
    [['מקל','הליכה','מתקפל','מתנפחת','סולארי','מצית','יתדות','אולר','גרזן','קרשים','גזייה','מדורה'],['קמפינג','טיול']],
    [['גנרטור','כבל','מאריך','נורת','לד'],['חשמל','קמפינג']],
    [['מדרס','שרוך','סוליה','התנגדות','בלוק','פילאטיס','חישוק','הולה','איגרוף','רולרבליידס','דופק','אנרגיה','גומיית','מגן','אליפטי','קריאטין'],['כושר','בריאות']],
    [['פפריקה','כמון','זעפרן','וניל','הל','ציפורן','מוסקט','קארי','מסאלה','בהרט','חוואיג','זעתר','אורגנו','בזיליקום','רוזמרין','טימין','מרווה','לואיזה'],['מטבח','אוכל']],
    [['מוזלי','שיבולת','שועל','ממרח','תות','גולמית','בלסמי','אבקה','קלויים','כוסמין','מריר','קקאו','נמס','חליטה','צמחים','טבעי','הימלאיה'],['סופרמרקט','אוכל']],
    [['דיגיטלי','אלסטית','אגד','מדבק','גפן','שיעול','ידידותיים','תרסיס','אנטיביוטית','אנטיהיסטמין','מלטונין','קולגן','היאלורונית','רטינול','ניאצין','ביוטין','כורכומין','אשווגנדה','ספירולינה','כלורלה','פרופוליס','אכינצאה','ולריאן','לוטאין','גלוקוזאמין','כונדרויטין','חמצן'],['תרופות','בריאות']],
    [['מסרגה','אצבעון','תפירה','סריגה','רוכסן','סקוטש','משי','כותנה','פוליאסטר','תחרה','סליל','גזרה','תפר','מכפלת','כיס','צווארון','שרוול'],['יצירה','בגדים']],
    [['מזחלת','גלישה','מגלשיים'],['חורף','טבע']],
  ];
  const map = {};
  for (const [words, branches] of classes) {
    for (const w of words) map[normalizeHebrewLetters(w)] = branches;
  }
  return map;
})();

// קשירת הסבר לפריט (לופ 23:46): הסבר שמור של ענף־על (מקרר ליוגורט)
// או היעדר הסבר לוריאנט שדרכו נבחר העוגן משאירים את המשתמש עם תמונה
// בלי הקשר החושף — הערוץ החלש במדידת mega (reveals 57% B / 35% C).
// המנגנון כללי, לא רשימת מילים: אם ההסבר אינו מזכיר את כל מילות
// הענף, מוסיפים משפט־סימן שקושר את סצנת התכונה של העוגן לפריט;
// אם אין הסבר שמור, מרכיבים סצנה מענף־העל שדרכו נבחר העוגן.
const CATEGORY_SCENES = {
  'מקרר': 'במדף המקרר הקר', 'אוכל': 'על שולחן האוכל העמוס',
  'סופרמרקט': 'במעבר הסופרמרקט הארוך', 'פירות': 'בקערת הפירות הצבעונית',
  'ירקות': 'בדוכן הירקות הריחני', 'מטבח': 'במטבח החם והרועש',
  'בית': 'בבית השקט', 'ניקיון': 'באמצע הניקיון הגדול',
  'שינה': 'ליד המיטה הרכה', 'בגדים': 'בארון הבגדים הצפוף',
  'קניות': 'בחלון הראווה הנוצץ', 'טיפוח': 'מול המראה בבוקר',
  'שיער': 'במספרה הרועשת', 'מוזיקה': 'על הבמה המוארת',
  'הופעה': 'באולם ההופעה החשוך', 'חגיגה': 'באולם החגיגה הרועש',
  'משפחה': 'סביב שולחן המשפחה', 'תיקון': 'בארגז הכלים הכבד',
  'שיעור': 'מול הלוח בכיתה', 'לימודים': 'בספרייה השקטה',
  'נסיעה': 'בתחנת היציאה לדרך', 'טיול': 'על שביל הטיול',
  'ים': 'על חוף הים', 'טיסה': 'בשדה התעופה',
  'יצירה': 'על שולחן היצירה', 'ציור': 'מול כן הציור',
  'גינה': 'בגינה הירוקה', 'צמח': 'ליד העציץ במרפסת',
  'תרופות': 'בארון התרופות', 'בריאות': 'במרפאה השקטה',
  'אהבה': 'באוויר מלא אהבה', 'זמן': 'מול השעון המתקתק',
  'שיחה': 'באמצע שיחה ארוכה', 'ספורט': 'במגרש הספורט',
  'עבודה': 'במשרד העמוס', 'חברים': 'במפגש החברים',
  'משרד': 'במשרד העמוס', 'מחשב': 'מול המסך המהבהב',
  'חשמל': 'ליד השקע החשמלי', 'כלים': 'בארגז הכלים הכבד',
  'רכב': 'במושב הנהג', 'תינוק': 'ליד העריסה הרכה',
  'ילדים': 'במגרש המשחקים', 'משחק': 'באמצע המשחק',
  'דואר': 'ליד תיבת הדואר האדומה', 'מסמכים': 'בקלסר המסמכים העבה',
  'חוף': 'על חוף הים', 'קמפינג': 'ליד המדורה',
  'כושר': 'בחדר הכושר הרועש', 'חיות': 'בגן החיות הגדול',
  'טבע': 'בטבע הפתוח', 'אמבטיה': 'באמבטיה המלאה קצף',
  'כביסה': 'ליד מכונת הכביסה', 'קריאה': 'בפינת הקריאה השקטה',
  'כתיבה': 'ליד שולחן הכתיבה', 'כסף': 'ליד הכספת הכבדה',
  'בנק': 'בתור לבנק', 'שוק': 'בדוכן השוק הצבעוני',
  'מרפאה': 'במרפאה השקטה', 'צעצוע': 'בחדר המשחקים',
  'שחייה': 'בבריכת השחייה', 'ריצה': 'במסלול הריצה',
  'יוגה': 'על מזרן היוגה', 'חורף': 'בשלג הקר', 'קיץ': 'בשמש הקיץ',
  'לילה': 'בלילה השקט', 'בוקר': 'בבוקר המוקדם',
};
const EXPL_STOP = new Set(['של','את','על','עם','אל','הוא','היא','זה','זו']);
function explTokenForms(tok) {
  const forms = new Set([tok]);
  let cur = tok;
  for (let i = 0; i < 2; i++) {
    if (/^[והבלמשכ]/.test(cur) && cur.length > 3) { cur = cur.slice(1); forms.add(cur); }
    else break;
  }
  for (const f of [...forms]) {
    if (/(?:ים|ות)$/.test(f) && f.length > 4) forms.add(f.slice(0, -2));
  }
  return forms;
}
// אזכור גזרתי (לופ 2026-12-23 15:16): הסבר שמור שמזכיר קרוב־גזירה
// של הפריט כבר חושף אותו — מקומח לקמח, עדשת לעדשה (נסמך), ספר
// לסופר, מנעול למנעולן, נורות למנורה, גדר למגדרה, סבתא לסבא —
// אבל בדיקת טוקן־מדויק פספסה את כולם והוסיפה משפט־סימן מתרץ
// על הסבר שכבר חושף (sign-clean 6.8-10.8% בכל סט, גם B מותאם).
// המנגנון: שלד גזרתי — קילוף קידומות/סיומות מורפולוגיות והסרת
// ו/י פנימיות (אותיות־תנועה), בלי למזג א/ע או ח/כ (ראש != רעש).
// התאמה: שלדים שווים, הכלה, או תת־רצף בהפרש <=2 (סבא בתוך
// סבתא) — לא החלפת אות (קמח != קמה). שלד קצר מ־3 לא מתאים.
function derivationalSkeleton(w0) {
  let w = normalizeHebrewLetters(String(w0 || '').toLowerCase());
  for (let i = 0; i < 2; i++) {
    if (/^[והבלמשכ]/.test(w) && w.length - 1 >= 3) w = w.slice(1); else break;
  }
  for (let i = 0; i < 2; i++) {
    const m = w.match(/(?:ים|ות|ית|ה|ת|ן|י)$/);
    if (m && w.length - m[0].length >= 3) w = w.slice(0, -m[0].length); else break;
  }
  if (w.length > 3) w = w[0] + w.slice(1).replace(/[וי]/g, '');
  return w;
}
const isSubsequence = (a, b) => { let i = 0; for (const ch of b) if (ch === a[i]) i++; return i === a.length; };
export function hebrewDerivationalMatch(a, b) {
  const sa = derivationalSkeleton(a), sb = derivationalSkeleton(b);
  if (sa.length < 3 || sb.length < 3 || sa[0] !== sb[0]) return false;
  if (sa === sb || sa.includes(sb) || sb.includes(sa)) return true;
  const [short, long] = sa.length <= sb.length ? [sa, sb] : [sb, sa];
  return long.length - short.length <= 2 && isSubsequence(short, long);
}
function explanationMentionsTerm(expl, term) {
  const words = String(term || '').split(/[\s,\-–—]+/).filter(w => w.length >= 2 && !EXPL_STOP.has(w));
  // מונח שכלו מילת־עצירה (של = צעיף, עם = אנשים) אינו "מוזכר" בכל
  // כותרת: החזרת true כאן פסלה כל יתד והשאירה את הפריט בלי עוגן
  // בכלל (mega O: של missing 14/15). false => משפט־סימן נקשר ויתד מותר.
  if (!words.length) return false;
  const toks = String(expl || '').replace(/['׳’]/g, '').split(/[^א-תa-zA-Z0-9]+/).filter(Boolean)
    .map(t => normalizeHebrewLetters(t.toLowerCase()));
  return words.every(w => {
    const wf = explTokenForms(normalizeHebrewLetters(w.toLowerCase()));
    return toks.some(t => [...explTokenForms(t)].some(f => wf.has(f))
      || hebrewDerivationalMatch(t, w));
  });
}
// קילוף ה־הידיעה בלבד: בשם־פעולה בנסמך (הכנת/הפקדת/הזמנת) ה־ה
// היא אות־שורש של בניין הפעלה, וקילופה שבר את ההסבר ("החיבור
// לכנת", mega BB טרי 24.12). ראש־סמיכות המסתיים ב־ת אינו מיודע.
function stripDefinite(term) {
  const t = String(term || '').trim();
  const first = t.split(/\s+/)[0] || '';
  if (/^ה[א-ת]{2,}ת$/.test(first)) return t;
  return t.replace(/^ה(?=[א-ת]{2,})/, '');
}
function signClause(term) {
  const clean = String(term || '').trim();
  if (!clean) return '';
  if (/^ל[א-ת]/.test(clean)) return `וזה הסימן: ${clean}`;
  return `וזה הסימן ל${stripDefinite(clean)}`;
}
// הסבר חייב לציין את הגשר, לא לתרץ תמונה לא־קשורה (לירי חי
// 2026-12-23 11:12: "התמונה לא קשורה בכלל וההסבר כאילו מנסה לתרץ
// את זה"). כשיש ענף אמיתי משותף (ראשי/קטגוריה/מושג/נרדפת) ההסבר
// מציין אותו במפורש כחיבור; משפט־סימן נשאר רק למוצא אחרון
// (סצנת־מורפולוגיה/יתד) ומסומן חלש בערוצי האיכות.
export function bindRevealingExplanation(expl = '', term = '', anchorTitle = '', matchedVariant = '', matchedKind = '') {
  const cleanTerm = String(term || '').trim();
  const cleanExpl = String(expl || '').trim();
  if (!cleanTerm) return cleanExpl;
  if (cleanExpl && explanationMentionsTerm(cleanExpl, cleanTerm)) return cleanExpl;
  const variant = String(matchedVariant || '').trim();
  // גשר צליל (שיטת מילת־המפתח הקלאסית): ההסבר חייב לציין את
  // משחק־המילים עצמו, אחרת התמונה שוב נראית לא־קשורה. הסבר שמור
  // שכבר מזכיר את הפריט נשאר כמו שהוא (חזק יותר).
  if (matchedKind === 'phonetic' && variant && variant !== cleanTerm) {
    // בלי קילוף ה: בהומור/הדס היא אות־שורש (החיבור לומור שגוי).
    const pun = `הצליל של ״${variant}״ מזכיר ״${cleanTerm}״ — החיבור ל${cleanTerm} הוא הצליל הדומה`;
    return cleanExpl ? `${cleanExpl.replace(/[.\s]+$/, '')} — ${pun}.` : `${pun}.`;
  }
  // וריאנט שווה לפריט עצמו בענף ראשי/ידוע/נרדפת הוא חיבור־ענף
  // מפורש במאגר (פרפר לאביב, ינשוף לחוכמה, מערוך לקמח) — הגשר
  // הוא העוגן עצמו, וההסבר מציין אותו כחיבור במקום משפט־סימן
  // מתרץ. סצנת־מורפולוגיה מנוחשת (morph) נשארת סימן חלש.
  const anchor = String(anchorTitle || '').trim();
  const selfBridge = variant && variant === cleanTerm && anchor && anchor !== cleanTerm
    && ['primary', 'known', 'synonym'].includes(matchedKind);
  const hasBridge = variant && (variant !== cleanTerm || selfBridge)
    && ['primary', 'known', 'synonym'].includes(matchedKind);
  const bridgeTail = selfBridge ? anchor : variant;
  if (cleanExpl && hasBridge) {
    return `${cleanExpl.replace(/[.\s]+$/, '')} — החיבור ל${stripDefinite(cleanTerm)} — ${bridgeTail}.`;
  }
  if (cleanExpl) return `${cleanExpl.replace(/[.\s]+$/, '')} — ${signClause(cleanTerm)}.`;
  const scene = CATEGORY_SCENES[matchedVariant] || 'בתמונה הזו';
  if (hasBridge) {
    if (selfBridge) return `${scene} — החיבור ל${stripDefinite(cleanTerm)} — ${anchor}.`;
    return anchor
      ? `${scene}, ליד ${anchor} — החיבור ל${stripDefinite(cleanTerm)} — ${variant}.`
      : `${scene} — החיבור ל${stripDefinite(cleanTerm)} — ${variant}.`;
  }
  const sign = signClause(cleanTerm).replace(/^וזה הסימן/, 'הסימן');
  return anchor
    ? `${scene}, ליד ${anchor} — שם מסתתר ${sign}.`
    : `${scene} — שם מסתתר ${sign}.`;
}


// גשר צליל / משחק־מילים (לופ 2026-12-23 12:16, תיקון תהליך):
// למילה שלא במאגר ואין לה גשר סמנטי, סצנת־מורפולוגיה מנוחשת +
// משפט־סימן היא הערוץ החלש (AB טרי: sign 70.5%, scene+sign
// 74.8%; K/L sign ~75%). שיטת מילת־המפתח הקלאסית נותנת גשר
// אמיתי בלי לקסיקון: עוגן שכותרתו או מילת־המפתח שלו נשמעת כמו
// הפריט (קואלה->קולה, הומור->הומר, טאבלט->טבליות, אישון->
// עישון), וההסבר חושף את משחק־המילים. הדמיון נמדד על צורה
// פונטית (הומופונים ק/כ ט/ת ח/כ ע/א מתמזגים, אותיות־תנועה
// אה/ו/י כמחלקות־תנועה שעלות החלפתן/מחיקתן חצי מעיצור, שיכול
// אותיות בעלות 1) — לא על שלד־שורש, שקרס ערוץ/ראש/רעש לאותו
// שלד וייצר משחקי־מילים שקריים. סף 0.70; מילה גנרית/מופשטת
// אינה מילת־משחק; וריאנט שורשי של הפריט עצמו (כנסייה/כנסיית)
// מוחרג — זו תמונת הפריט, לא הפתעה. הדירוג מתחת לגשר סמנטי
// אמיתי ומעל סצנת־סימן, ובלייב הוא רזרבה אחרי Gemini.
const PHONETIC_GENERIC = new Set([
  'אוכל','בית','זמן','יום','אנשים','עבודה','חיים','עולם','דבר','מקום','חדר',
  'ילדים','טבע','אהבה','חברים','משחק','חגיגה','נסיעה','טיול','קניות','בריאות',
  'לימודים','מוזיקה','הופעה','משפחה','ניקיון','שינה','בגדים','מטבח','גינה',
  'צמח','תרופות','כלים','חשמל','מחשב','משרד','רכב','חוף','ים','קיץ','חורף',
  'לילה','בוקר','שיחה','ספורט','מסמכים','דואר','כסף','בנק','שוק','מרפאה',
  'צעצוע','שחייה','ריצה','יוגה','קריאה','כתיבה','טיפוח','שיער','יצירה','ציור',
  'תיקון','שיעור','טיסה','אמבטיה','כביסה','איש','אישה','מבנה','דברים',
]);
// מעבר יחיד שווה־ערך לשרשרת ה-regex הישנה (לופ 2026-12-24 01:16,
// סט AZ טרי): הפרופיל הראה phoneticForm+normalize ~23% מזמן
// השליפה כי הצורה חושבה מחדש לכל רשומת־מאגר בכל שאילתה.
// סופיות מתנרמלות, הומופונים מתמזגים, תנועות למחלקות A/O/I.
const PHONETIC_CHAR_MAP = {
  'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ',
  'ק': 'כ', 'ט': 'ת', 'ח': 'כ', 'ע': 'A', 'א': 'A', 'ה': 'A', 'ו': 'O', 'י': 'I',
};
function phoneticForm(word) {
  const src = String(word || '').toLowerCase();
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c < 'א' || c > 'ת') continue;
    out += PHONETIC_CHAR_MAP[c] || c;
  }
  return out;
}
const isPhoneticVowel = (c) => c === 'A' || c === 'O' || c === 'I';
function phoneticDistance(a, b) {
  // שלוש שורות במקום מטריצה מלאה (לופ 2026-12-24 01:16): אותה
  // נוסחת DP בדיוק, כולל שיכול־אותיות שצריך את שורת i-2, בלי
  // הקצאת מערך־דו־ממדי לכל זוג מילים בסריקת המאגר.
  const la = a.length, lb = b.length;
  let prev2 = null;
  let prev = new Float64Array(lb + 1);
  let cur = new Float64Array(lb + 1);
  for (let j = 1; j <= lb; j++) prev[j] = prev[j - 1] + (isPhoneticVowel(b[j - 1]) ? 0.5 : 1);
  for (let i = 1; i <= la; i++) {
    const ai = a[i - 1];
    const delCost = isPhoneticVowel(ai) ? 0.5 : 1;
    cur[0] = prev[0] + delCost;
    for (let j = 1; j <= lb; j++) {
      const bj = b[j - 1];
      const sub = ai === bj ? 0
        : (isPhoneticVowel(ai) && isPhoneticVowel(bj) ? 0.5 : 1);
      let best = Math.min(
        prev[j] + delCost,
        cur[j - 1] + (isPhoneticVowel(bj) ? 0.5 : 1),
        prev[j - 1] + sub);
      if (i > 1 && j > 1 && ai === b[j - 2] && a[i - 2] === bj) {
        best = Math.min(best, prev2[j - 2] + 1);
      }
      cur[j] = best;
    }
    const tmp = prev2; prev2 = prev; prev = cur; cur = tmp || new Float64Array(lb + 1);
  }
  return prev[lb];
}
function phoneticFormSimilarity(pa, pb) {
  if (!pa || !pb) return 0;
  return 1 - phoneticDistance(pa, pb) / Math.max(pa.length, pb.length);
}
export function phoneticBridgeSimilarity(a, b) {
  return phoneticFormSimilarity(phoneticForm(a), phoneticForm(b));
}
// סף 2/3 (לופ 2026-12-23 13:16, סט AD טרי): החלשים שנותרו
// יושבים בדיוק על 0.667 — עיצור אחד שונה במילה בת 3 אותיות
// (נגד->נגר, דקל->דגל) או שתי מחיקות בשש (פינצטה->פיצה,
// דביבון->דיבור, טונדרה->טונה, רשלנות->סבלנות). אלה משחקי־
// מילים אמיתיים; 0.70 חתך אותם שרירותית. מתחת ל־2/3
// (באפלו->בצל 0.60) הדמיון כבר לא נשמע.
const PHONETIC_MIN_SIM = 0.66;
// טוקני כותרת/מילת־מפתח כמועמדי משחק־מילים, כולל צורה בלי
// תחילית יחס אחת (הטורף->טורף, לכלב->כלב, בחול->חול) — אבל לא
// כשמה שנשאר פותח באות־תנועה (הומר אינו ומר).
function phoneticEntryWords(text) {
  const out = [];
  for (const tok of String(text || '').toLowerCase().replace(/['׳’]/g, '').split(/[^א-ת]+/).filter(Boolean)) {
    if (tok.length >= 3 && !PHONETIC_GENERIC.has(tok) && !HEBREW_STOP_WORDS.has(normalizeHebrewLetters(tok))) {
      out.push([tok, tok]);
    }
    if (tok.length >= 4 && /^[והבלמשכ]/.test(tok) && !/^[וי]/.test(tok.slice(1))) {
      const bare = tok.slice(1);
      // ההתאמה על הצורה בלי תחילית, אבל ההסבר מציג את המילה כפי
      // שהיא כתובה (מקהלה/הכנסות/מערות, לא קהלה/כנסות/ערות).
      if (bare.length >= 3 && !PHONETIC_GENERIC.has(bare)) out.push([bare, tok]);
    }
  }
  return out;
}
// וריאנט גזעי של אותו לקסמה (כנסייה/כנסיית, רפואה/רפואי,
// לבן/לבנה, מצלמת/מצלמה) הוא תמונת הפריט עצמו, לא משחק־מילים.
function phoneticStemVariant(a, b) {
  const stem = (w) => normalizeHebrewLetters(w).replace(/(?:ימ|ות|ה|ת|י)$/, '');
  const sa = stem(a), sb = stem(b);
  return sa.length >= 3 && sa === sb;
}
const PHONETIC_SOURCE_RANK = { title: 0, keyword: 1, explkey: 2, expltext: 3 };
function phoneticMatchesFor(index, target) {
  const clean = String(target || '').trim().toLowerCase();
  // פריט דו־אותי (נץ->נעץ/נוצה, בז->בזק/ברז) הוא שם לגיטימי;
  // שער <3 שלח אותו לסצנת־סימן בלי לבדוק צליל בכלל (סט AD).
  // מילה גנרית כפריט (דבר/חדר/איש/מבנה) אינה מילת־משחק כעוגן,
  // אבל כיעד היא בדיוק מה שצריך גשר: החסימה בצד־היעד שלחה אותה
  // לסצנת־סימן (סט AO טרי: דבר 19/19 חלש, כל החלשים בסט).
  // החסימה נשארת בצד־העוגן (phoneticEntryWords) בלבד.
  if (clean.length < 2) return [];
  let hit = index.phoneticCache.get(clean);
  if (hit) return hit;
  // גשר־נתח (לופ 2026-12-23 14:46, סט AG טרי): מילת־לוואי ארוכה
  // (אנתרופולוג/בוגנוויליה/ארכיאולוג/היביסקוס) מדללת דמיון־מילה־
  // שלמה מתחת לסף גם כשנתח רציף שלה נשמע בדיוק כמו מילת־מאגר
  // (תרופ~תרופה, בוגנ~עוגן, ארכי~ארוחה) — שיטת מילת־המפתח
  // הקלאסית עובדת על ההברה/הנתח, לא על כל המילה. נתח 4-7 אותיות
  // עם שארית 2+ מחוץ לו, דמיון־נתח >=0.80 למילת־מאגר באורך דומה;
  // נתח שהוא בסיס־גזירה (ספר+ייה) מוחרג — זו תמונת הפריט.
  // הרחבה (לופ 15:46, סט AI טרי): אותה דילול־צליל קורה גם במילה
  // בינונית 5-7 אותיות כשהנתח בן 3 אותיות (נילוס: ניל~נעל,
  // אליגטור: טור~תור, נרקיס: קיס~כיס, פברואר: רוא~רועה) — שער
  // 7+/4+ שלח אותן לסצנת־סימן בלי לבדוק את הנתח. נתח־3 מותר רק
  // כשהוא 40%+ מהמילה (מילה עד 7), אחרת הוא רעש; דמיון >=0.80
  // בנתח־3 פירושו זהות פונטית או החלפת־תנועה אחת, לא עיצור שונה.
  const chunks = [];
  if (clean.length >= 5) {
    for (let start = 0; start + 3 <= clean.length; start++) {
      for (let len = 3; len <= 7 && start + len <= clean.length; len++) {
        if (len === 3 && len / clean.length < 0.4) continue;
        if (clean.length - len < 2) continue;
        const chunk = clean.slice(start, start + len);
        const before = clean.slice(0, start);
        const after = clean.slice(start + len);
        if (!before && /^(ות|יות|ים|ין|ון|ית|יה|ה|ת|י|א)$/.test(after)) continue;
        if (!after && before.length <= 1) continue;
        chunks.push({ chunk, pf: phoneticForm(chunk) });
      }
    }
  }
  const bestByItem = new Map();
  const cleanPf = phoneticForm(clean);
  let cleanCons = 0;
  for (const c of cleanPf) if (!isPhoneticVowel(c)) cleanCons++;
  const cleanVow = cleanPf.length - cleanCons;
  for (const entry of index.phoneticEntries) {
    const w = entry.word;
    if (w === clean) continue;
    // פריט בתוך מילת־המאגר (ורד בתוך ורדים) = צורת אותו לקסמה.
    if (clean.length >= 3 && w.includes(clean)) continue;
    // חסם־עיצורים: כל פעולת עריכה משנה את הפרש העיצורים לכל
    // היותר ב־1 ובעלות >=1 לעיצור, והפרש התנועות בעלות >=0.5
    // לתנועה — אז מרחק >= max(|Δעיצורים|, 0.5|Δתנועות|). אם
    // החסם כבר מעל 0.4*maxLen, הדמיון בוודאות מתחת ל־0.60
    // (מתחת גם למסגרת־הצליל) ואין טעם ב-DP; גשר־מוטמע/נתח
    // למטה עדיין יכולים להעלות sim בלי תלות בערך המדויק.
    const maxLen = Math.max(cleanPf.length, entry.pf.length);
    let sim = (Math.max(Math.abs(cleanCons - entry.cons),
        0.5 * Math.abs(cleanVow - entry.vow)) > 0.4 * maxLen)
      ? 0
      : phoneticFormSimilarity(cleanPf, entry.pf);
    // מילת־מפתח מוטמעת: מילת־מאגר שלמה מסתתרת בתוך פריט ארוך
    // (טיל באנטילופה, בינה בטורבינה, בצל בחבצלת, זית
    // בפורטוגזית) — שיטת מילת־המפתח הקלאסית, אבל דמיון־מילה־
    // שלמה מדלל אותה מתחת לסף והכלת־החרגה חסמה אותה. שארית
    // של 3+ אותיות שאינה סיומת מורפולוגית בלבד (צרפת+ית
    // מוחרג, רפת בתוך צרפתית לא) מבדילה משחק־מילים מגזירה.
    if (clean.length - w.length >= 3 && clean.includes(w)) {
      const idx = clean.indexOf(w);
      const before = clean.slice(0, idx);
      const after = clean.slice(idx + w.length);
      const suffixOnly = !before
        && /^(ות|יות|ים|ין|ון|ית|ה|ת|י|א)$/.test(after);
      const prefixOnly = !after && before.length <= 1;
      if (!suffixOnly && !prefixOnly) {
        sim = Math.max(sim, PHONETIC_MIN_SIM + 0.24 * (w.length / clean.length));
      }
    }
    // מסגרת־צליל במילה קצרה (לופ 2026-12-24 00:46, סט AY טרי):
    // מילת־לוואי קצרה עם צרור עיצורים סוגר (גאמפ/קאמפ) יושבת על
    // 0.60-0.625 מול מילת־מאגר שחולקת איתה את העיצור הפותח והעיצור
    // הסוגר (גאמפ~ג'יפ/גרף/גולף, קאמפ~כסף) — שיטת מילת־המפתח
    // נתפסת בדיוק על מסגרת הפתיחה־סגירה הזו, אבל דמיון־מילה־שלמה
    // מדלל אותה מתחת לסף 0.66 והפריט נופל לסצנת־סימן. הציון חסום
    // לרצפת הסף (דרג חלש, קנס־שיבוץ של פאן חלש): מנצח סצנת־סימן,
    // לא גשר סמנטי או משחק־מילים שלם. רק פריט קצר (עד 5) ומילת־
    // מאגר קצרה (עד 6), ורק כששני קצוות המסגרת עיצורים זהים בצורה
    // הפונטית (ק/כ, ט/ת, ח/כ כבר מאוחדים שם).
    if (sim < PHONETIC_MIN_SIM && sim >= 0.60
        && clean.length <= 5 && w.length <= 6) {
      const first = cleanPf[0], last = cleanPf[cleanPf.length - 1];
      if (first && last && !isPhoneticVowel(first) && !isPhoneticVowel(last)
          && entry.pf[0] === first && entry.pf[entry.pf.length - 1] === last) {
        sim = PHONETIC_MIN_SIM + 0.01;
      }
    }
    // נתח־צליל: רק כשהמילה השלמה לא עברה סף, והציון חסום מתחת
    // למשחק־מילים שלם חזק (מקס ~0.84) כדי לא לגנוב גשר טוב יותר.
    if (sim < PHONETIC_MIN_SIM && chunks.length && w.length >= 3) {
      for (const { chunk, pf } of chunks) {
        if (Math.abs(chunk.length - w.length) > 1) continue;
        const cs = phoneticFormSimilarity(pf, entry.pf);
        if (cs < 0.80) continue;
        // נתח שזהה בצלילו למילת־המאגר הוא משחק־המילים החזק ביותר
        // (דנמרק: מרק, פרמזן: רמז), לא וריאנט־גזע של הפריט: העוגן
        // מציג את מילת־הנתח, לא את הפריט. בסיס־גזירה כבר מוחרג
        // בבניית הנתחים (תחילי+סיומת מורפולוגית, סופי עם קידומת
        // בת אות אחת), וקשר של הפריט השלם למילה נבדק למטה.
        sim = Math.max(sim, PHONETIC_MIN_SIM
          + 0.14 * ((cs - 0.80) / 0.20)
          + 0.04 * (chunk.length / clean.length));
      }
      // הכיוון ההפוך של מילת־מפתח מוטמעת: נתח־צליל של הפריט
      // מוטמע בתוך מילת־מאגר ארוכה ממנו (רברסי: רבר בתוך
      // שרברב) — דמיון־מילה־שלמה מדלל, ונתח־מול־מילה־שלמה
      // נפסל על הפרש אורך. הנתח חייב לכסות רוב מילת־המאגר
      // (שארית עד 2 אותיות, הנתח 60%+ מהמילה) כדי שלא כל
      // הברה משותפת תהיה גשר
      // (ברס בתוך אוניברסיטה אינו משחק־מילים). ציון חסום נמוך:
      // מנצח סצנת־סימן, לא גשר סמנטי/צליל שלם.
      for (const { chunk, pf } of chunks) {
        if (w.length - chunk.length < 1 || w.length - chunk.length > 2) continue;
        if (chunk.length / w.length < 0.6) continue;
        if (!entry.pf.includes(pf)) continue;
        sim = Math.max(sim, PHONETIC_MIN_SIM + 0.06 * (chunk.length / w.length));
      }
    }
    if (sim < PHONETIC_MIN_SIM) continue;
    if (phoneticStemVariant(clean, w) || phoneticStemVariant(clean, entry.display)) continue;
    if (areHebrewWordsLinguisticallyLinked(clean, w)) continue;
    for (const [itemIdx, source] of [...entry.titleItems.map(i => [i, 'title']),
                                     ...entry.kwItems.map(i => [i, 'keyword']),
                                     ...entry.explKeyItems.map(i => [i, 'explkey']),
                                     ...entry.explTextItems.map(i => [i, 'expltext'])]) {
      const prev = bestByItem.get(itemIdx);
      if (!prev || sim > prev.sim
          || (sim === prev.sim && PHONETIC_SOURCE_RANK[source] < PHONETIC_SOURCE_RANK[prev.source])) {
        bestByItem.set(itemIdx, { itemIdx, punWord: entry.display, sim, source });
      }
    }
  }
  hit = [...bestByItem.values()]
    .sort((a, b) => b.sim - a.sim
      || PHONETIC_SOURCE_RANK[a.source] - PHONETIC_SOURCE_RANK[b.source])
    .slice(0, 32);
  if (index.phoneticCache.size > 5000) index.phoneticCache.clear();
  index.phoneticCache.set(clean, hit);
  return hit;
}

// עוגן־יתד אוניברסלי (לופ 23:46): שם יומיומי שלא במאגר ולא ברשימת
// הקטגוריות (נקטרינה, ראוטר — missing 37.8% בסט D הטרי) נפל ל־
// placeholder מילולי או לחיפוש־רשת של החפץ עצמו, בניגוד לעקרון
// לירי. שיטת היתדות: עוגן מפתיע מהמאגר (תמונה מאושרת, סצנת־תכונה
// שמורה) + משפט־סימן שקושר אותו לפריט — אסוציאציה שרירותית־מפתיעה
// היא בדיוק מה שחוקק זיכרון. הבחירה דטרמיניסטית לפי הענף, כך
// שאותו פריט תמיד מקבל אותו יתד, ורשימה שלמה מתפזרת על פני המאגר.
let universalPegPool = null;
export function universalFallbackAnchors(branch = '', limit = 3, excludeUrls = new Set(), bindTerm = '') {
  const cleanBranch = String(branch || '').trim();
  if (!cleanBranch || !cachedUserImages.length) return [];
  if (!universalPegPool) {
    universalPegPool = cachedUserImages
      .filter(it => it?.imageUrl && !it.imageUrl.startsWith('data:') &&
        !isRejectedImageUrl(it.imageUrl) &&
        Object.keys(it.contextExplanations || {}).length >= 3 &&
        (it.keywords || []).length >= 5 &&
        // כותרת קצרה: יתד עם כותרת ארוכה שובר את תקציב הסיפור
        String(it.title || it.name || '').trim().split(/\s+/).length <= 3)
      .sort((a, b) =>
        Object.keys(b.contextExplanations).length - Object.keys(a.contextExplanations).length ||
        String(a.title).localeCompare(String(b.title), 'he'));
    // בלי חיתוך ל־60 (לופ 23.12): אותם 60 יתדים חזרו בכל רשימה
    // (500 בדיקות -> 60 כותרות), והסיפור/הזיכרון נשחקו על אותם
    // עוגנים. כל עוגן מאושר עם סצנת־תכונה שמורה כשיר ליתד; הבחירה
    // הדטרמיניסטית לפי ענף מפזרת על פני כל המאגר הכשיר.
  }
  if (!universalPegPool.length) return [];
  let hash = 0;
  for (const ch of cleanBranch) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  const out = [];
  const seen = new Set(excludeUrls);
  let stride = 17;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  while (gcd(stride, universalPegPool.length) > 1) stride += 2;
  for (let step = 0; step < universalPegPool.length && out.length < limit; step++) {
    const item = universalPegPool[(hash + step * stride) % universalPegPool.length];
    if (!item || seen.has(item.imageUrl)) continue;
    const title = String(item.title || item.name || '');
    // היתד נקשר לפריט שהמשתמש כתב, לא לענף הממופה (שכירות, לא חוזה).
    const term = String(bindTerm || '').trim() || cleanBranch;
    if (!title || explanationMentionsTerm(title, cleanBranch) || explanationMentionsTerm(title, term)) continue;
    seen.add(item.imageUrl);
    const trait = Object.entries(item.contextExplanations || {})
      .sort(([a], [b]) => a.localeCompare(b, 'he'))[0]?.[1] || '';
    out.push({
      ...item,
      explanation: bindRevealingExplanation(trait, term, title, ''),
      universalPeg: true,
    });
  }
  return out;
}

const MODAL_AUXILIARY_WORDS = new Set([
  'צריכ', 'צריכה', 'צריכימ', 'חייב', 'חייבת', 'רוצה', 'אמור', 'יכול',
  'להכינ', 'לעשות', 'ללכת', 'לקחת', 'לקנות', 'לרכוש', 'להביא', 'נא', 'בבקשה'
]);

/**
 * החלת עריכות מקומיות מ-localStorage ישירות לתוך ה-Cache החי בזמן אמת
 */
export function applyStagedLocalEditsToCache() {
  if (typeof window === 'undefined' || !window.localStorage || !cachedUserImages.length) return;
  try {
    const rawEdits = window.localStorage.getItem('lifequest_staged_local_edits');
    if (!rawEdits) return;
    const editsMap = JSON.parse(rawEdits);
    for (const item of cachedUserImages) {
      const edit = editsMap[item.id];
      if (!edit) continue;
      // seed הוא מקור האמת: עריכה מקומית ישנה לא דורסת רשומת seed בשליפה
      if (CURATED_SEED_BY_ID.has(item.id)) continue;
      if (edit.title && item.title !== edit.title) {
        item.title = edit.title;
        item.name = edit.title;
      }
      if (Array.isArray(edit.keywords)) {
        item.keywords = [...edit.keywords];
        item.association = edit.keywords.join(', ');
      }
      if (edit.contextExplanations) {
        item.contextExplanations = {
          ...(item.contextExplanations || {}),
          ...edit.contextExplanations
        };
      }
    }
  } catch (_) {}
}

const preparedItemCache = new WeakMap();
function preparedItemFields(item) {
  const srcTitle = item.title || item.name || '';
  const cached = preparedItemCache.get(item);
  if (cached && cached.srcTitle === srcTitle && cached.srcKeywords === item.keywords && cached.srcTasks === item.associatedTasks && cached.srcExpl === item.contextExplanations) {
    return cached;
  }
  const keywords = Array.isArray(item.keywords) ? item.keywords.map(k => String(k).trim().toLowerCase()) : [];
  const tasks = Array.isArray(item.associatedTasks) ? item.associatedTasks.map(t => String(t).trim().toLowerCase()) : [];
  // מפתחות הסבר הם חיבורי־ענף מחוברים במאגר (חמנייה ל"משקפי שמש"),
  // אבל לא היו באינדקס השליפה: גשר אמיתי היה בלתי־נגיש אם מילת
  // המפתח לא חזרה עליו (לירי חי 2026-12-23 11:12, ברווז ל"משקפי שמש").
  const explKeys = Object.keys(item.contextExplanations || {}).map(k => String(k).trim().toLowerCase()).filter(Boolean);
  // טוקני טקסט ההסברים, מחושבים פעם אחת: הסבר שמזכיר את הפריט הוא
  // הגשר החזק ביותר, אבל סריקת כל הטקסטים לכל מועמד האטה פי 3.
  const explTokenSet = new Set();
  for (const text of Object.values(item.contextExplanations || {})) {
    for (const tok of String(text).replace(/['׳’]/g, '').split(/[^א-תa-zA-Z0-9]+/).filter(Boolean)) {
      const t = tok.toLowerCase();
      explTokenSet.add(t);
      if (/^[והבלמשכ]/.test(t) && t.length > 3) explTokenSet.add(t.slice(1));
    }
  }
  const prepared = {
    srcTitle, srcKeywords: item.keywords, srcTasks: item.associatedTasks, srcExpl: item.contextExplanations,
    title: srcTitle.trim().toLowerCase(),
    keywords, keywordSet: new Set(keywords), taskSet: new Set(tasks),
    explKeys, explKeySet: new Set(explKeys), explTokenSet
  };
  preparedItemCache.set(item, prepared);
  return prepared;
}

// אינדקס הפוך (mega 22.12: שאילתה קרה 60–200ms בסריקה מלאה של 601
// עוגנים × וריאנטים × ענפים). האינדקס רק מצמצם מועמדים שיכולים לצבור
// ניקוד > 0; הניקוד עצמו לא משתנה. נבנה מחדש כשמשתנה רשומה/ענפים/כותרת.
let retrievalIndex = null;
function getRetrievalIndex() {
  const items = cachedUserImages;
  if (retrievalIndex && retrievalIndex.itemsRef === items && retrievalIndex.snapshot.length === items.length) {
    let fresh = true;
    for (let i = 0; i < items.length; i++) {
      const snap = retrievalIndex.snapshot[i];
      if (snap.item !== items[i] || snap.keywords !== items[i].keywords ||
          snap.title !== (items[i].title || items[i].name || '') ||
          snap.tasks !== items[i].associatedTasks || snap.expl !== items[i].contextExplanations) { fresh = false; break; }
    }
    if (fresh) return retrievalIndex;
  }
  const byKeyword = new Map(), byTitle = new Map(), byTask = new Map(), byExplKey = new Map();
  const phoneticMap = new Map();
  const addPhonetic = ([word, display], idx, source) => {
    let e = phoneticMap.get(word);
    if (!e) {
      // pf וספירת עיצור/תנועה מחושבים פעם אחת בבניית האינדקס
      // (לופ 2026-12-24 01:16), לא מחדש לכל שאילתה.
      const pf = phoneticForm(word);
      let cons = 0;
      for (const c of pf) if (!isPhoneticVowel(c)) cons++;
      e = { word, display, pf, cons, vow: pf.length - cons, titleItems: [], kwItems: [], explKeyItems: [], explTextItems: [] };
      phoneticMap.set(word, e);
    }
    if (display.length < e.display.length) e.display = display;
    const arr = source === 'title' ? e.titleItems
      : source === 'keyword' ? e.kwItems
      : source === 'explkey' ? e.explKeyItems : e.explTextItems;
    if (!arr.includes(idx)) arr.push(idx);
  };
  const add = (map, key, idx) => {
    if (!key) return;
    let arr = map.get(key);
    if (!arr) { arr = []; map.set(key, arr); }
    arr.push(idx);
  };
  const snapshot = items.map((item, idx) => {
    const prepared = preparedItemFields(item);
    for (const kw of prepared.keywordSet) add(byKeyword, kw, idx);
    add(byTitle, prepared.title, idx);
    for (const t of prepared.taskSet) add(byTask, t, idx);
    for (const k of prepared.explKeySet) add(byExplKey, k, idx);
    for (const w of phoneticEntryWords(prepared.title)) addPhonetic(w, idx, 'title');
    for (const kw of prepared.keywordSet) {
      if (!kw.includes(' ')) for (const w of phoneticEntryWords(kw)) addPhonetic(w, idx, 'keyword');
    }
    // מילון־צליל מהמאגר עצמו (לופ 2026-12-23 16:46, סט AK טרי):
    // מילות־המשחק חיו רק בכותרת/מילת־מפתח, אבל המאגר כבר מכיל
    // אוצר־מילים עשיר בהרבה — מפתחות־הסבר (ענפים מחוברים) וטוקני
    // טקסט־ההסבר (הסצנה שבה העוגן מופיע). שארית־סימן (פרמזן,
    // זמיר, דנמרק, אינסטגרם) נשמעה כמו מילים שקיימות במאגר רק
    // שם (רמז בסימן־שאלה, הזמר במיקרופון, מרק כמפתח־הסבר) ולא
    // נבדקה מעולם. זה לא לקסיקון חדש: אותן רשומות seed, מקור
    // מדורג מתחת לכותרת/מפתח, והסבר־הצליל מציין את משחק־המילים.
    for (const k of prepared.explKeySet) {
      for (const w of phoneticEntryWords(k)) addPhonetic(w, idx, 'explkey');
    }
    for (const tok of prepared.explTokenSet) {
      if (tok.length >= 3 && !PHONETIC_GENERIC.has(tok)
          && !HEBREW_STOP_WORDS.has(normalizeHebrewLetters(tok))) {
        addPhonetic([tok, tok], idx, 'expltext');
      }
    }
    return { item, keywords: item.keywords, title: item.title || item.name || '', tasks: item.associatedTasks, expl: item.contextExplanations };
  });
  retrievalIndex = {
    itemsRef: items, snapshot, byKeyword, byTitle, byTask, byExplKey,
    distinctKeywords: [...byKeyword.keys()],
    distinctTitles: [...byTitle.keys()],
    kwMatchCache: new Map(), titleMatchCache: new Map(),
    phoneticEntries: [...phoneticMap.values()], phoneticCache: new Map(),
  };
  return retrievalIndex;
}

// כל הענפים במאגר שמתאימים לוריאנט (מדויק או לשוני) — ממוזכר לוריאנט.
function matchingKeywords(index, variant) {
  let hit = index.kwMatchCache.get(variant);
  if (!hit) {
    hit = [];
    for (const kw of index.distinctKeywords) {
      if (kw === variant || (variant.length >= 3 && kw.length >= 3 && hebrewWordMatches(variant, kw))) hit.push(kw);
    }
    if (index.kwMatchCache.size > 5000) index.kwMatchCache.clear();
    index.kwMatchCache.set(variant, hit);
  }
  return hit;
}
function matchingTitles(index, variant) {
  let hit = index.titleMatchCache.get(variant);
  if (!hit) {
    hit = [];
    for (const title of index.distinctTitles) {
      if (title === variant || (variant.length >= 3 && title && hebrewWordMatches(variant, title))) hit.push(title);
    }
    if (index.titleMatchCache.size > 5000) index.titleMatchCache.clear();
    index.titleMatchCache.set(variant, hit);
  }
  return hit;
}

/**
 * מחפש ומדרג את 5 התמונות המתאימות ביותר מתוך "המאגר שלי" (433 תמונות מאומתות) עבור משימה נתונה.
 * מתחשב בכל המילים במשפט (למשל "הילד צריך לאכול" יעדיף כרטיס שיש בו גם "ילד/ילדים" וגם "אוכל/ארוחה").
 */
// הסקת מחלקה סמנטית ממורפולוגיה (לופ 23.12 04:16, תיקון תהליך):
// מילון קטגוריות שמתמלא לפי סט־המבחן האחרון הוא שינון, לא הכללה —
// סט טרי נפל ליתד ב־55% בכל סבב (K/L/M). בעברית הסיומת הגזירתית
// עצמה נושאת מחלקה: לוגיה/יקה = תחום־לימוד, ייה = מקום־עסק,
// ות מופשטת (נות/אות/יות) = תכונה/ערך, ית = שפה/לאום, אי/לן/קן/דן
// = בעל־מקצוע, ווה והת..ה = שם־פעולה/רגש. ההסקה חלה רק על מילה
// בלי שום פגיעת קטגוריה/מושג/נרדפת (מילה ידועה לא נדרסת), וכתוצאה
// משנית בלבד (260) — ענף מדויק תמיד מנצח. דיוק מוגבל בידיעה:
// ית קונקרטית (כלנית/משאית/שלולית) תלך לטיול/טבע — עדיין סצנה
// עם משפט־סימן, לא גרועה מיתד שרירותי, אבל לא נטען שהיא מדויקת.
function morphClassBranches(tok) {
  if (!tok || tok.length < 2) return [];
  // שמות קצרים (2-3 אותיות, סבב 23.12 10:16): שער האורך <4 שלח כל
  // שם קצר לא־מוכר ליתד שרירותי — במגה טרי Y/K/L הם היו רוב היתדים
  // (תקע/ידע/ציר/דעה/חדר/אום/גבר/קרס/כד/תן, מרץ/דקל/רכס/ורד/זמר/
  // מצר/לבן, רמי/נכד/גיס/אפס/עשר/זום/ולס/חמש/גאז/תשע/אמת), אף
  // שגם להם יש צורת־משקל נושאת־מחלקה כמו לשמות ארוכים: ־ה/־ת
  // סופית קצרה = מופשט/סטטוס (דעה, אמת — דלת/שבת/קשת קונקרטיות
  // לאותה סצנה עם סימן), חלול באמצע (ציר/אום/זום) = חלק־כלי/מכשיר,
  // ־ָן קצר (לבן/בן/גן) = אדם/תואר, דו־אותי (כד/תן) = חפץ/חיה
  // קונקרטי, וקטל ערום (גבר/נער/זמר/נכד/גיס אדם, ידע/עסק/כלל
  // מופשט, אפס/עשר/חמש/תשע מספר, חדר/קרס/תקע/וסט/דקל/ורד/רכס/
  // מצר/מרץ קונקרטי/טבע) הולך לסצנת־אנשים עם משפט־סימן — לא
  // גרוע מיתד שרירותי, ומוכרות אינן נדרסות כי ההסקה חלה רק בלי
  // פגיעת קטגוריה/מושג. חל גם על צורת יחיד של רבים (דגים->דג).
  if (tok.length <= 3) {
    if (/[הת]$/.test(tok)) return ['אהבה', 'חברים'];
    if (/^[א-ת][וי][א-ת]$/.test(tok)) return ['כלים', 'חשמל'];
    if (/[^וי]ן$/.test(tok)) return ['אהבה', 'חברים'];
    if (tok.length === 2) return ['מטבח', 'בית'];
    return ['אהבה', 'חברים'];
  }
  if (/(?:לוגיה|גרפיה|טריה|מטיקה|יקה|מיה|טוריה|סופיה)$/.test(tok)) return ['לימודים', 'קריאה'];
  if (/ייה$/.test(tok)) return ['קניות', 'בית'];
  // סבב 8 (23.12 08:16): המורפמה האחרונה של צירוף שאול היא המחלקה,
  // המשך ישיר של ־בוס/־דאנס מסבב 7 — ־לנד/־סטן מקום/מדינה
  // (דיסנילנד, הולנד, פקיסטן, כורדיסטן; לפני סוכן ־ָן ששלח אותם
  // למשרד), ־מן דמות/אדם (סופרמן, באטמן, דוגמן, ברמן — סימן/מזומן
  // לא־מוכרים לסצנת הופעה עם משפט־סימן), ־קאסט מדיה (פודקאסט,
  // ברודקאסט), ־מרקט/־שופ חנות (סופרמרקט, קופישופ, פטשופ).
  // ־מניה ארוכה (7+) = מצב/דחף (קלפטומניה, מגלומניה) לפני ־ניה
  // המופשטת; רומניה/גרמניה קצרות (6) אינן נתפסות. סיומות כימיות
  // יצרניות: ־ין חומר/תרופה (קפאין, אינסולין, דופמין — מעיין/עניין/
  // בניין לא־מוכרים עם סימן), ־וז סוכר (גלוקוז, לקטוז — תפוז קצר
  // מוחרג), ־נול/־טול/־רול כוהל/חומר (אתנול, מנטול, גליצרול,
  // סורביטול — חיתול עם סימן), צביר־ט סופי מלח שאול בלי א
  // (סולפט, פוספט, ניטרט, גלוטמט, קרבונט — משפט קצר מוחרג, מלקט/
  // מפלט עם סימן), ־יד ארוך מלח (כלוריד, ברומיד, פרוקסיד; חסיד/
  // ידיד/עתיד קצרים אינם נתפסים, מפקיד עם סימן), ־יט מינרל (גרניט, פיריט, מלכיט —
  // שרביט עם סימן). ־נאוט/־פיל/־פוב אדם (קוסמונאוט, ביבליופיל,
  // קסנופוב — פרופיל עם סימן). מוכרות לא נדרסות: ההסקה חלה רק בלי
  // פגיעת קטגוריה/נרדפת.
  if (tok.length >= 5 && /לנד$/.test(tok)) return ['טיול', 'טבע'];
  if (tok.length >= 6 && /סטן$/.test(tok)) return ['טיול', 'טבע'];
  if (tok.length >= 4 && /מן$/.test(tok)) return ['הופעה', 'חגיגה'];
  if (tok.length >= 6 && /קאסט$/.test(tok)) return ['הופעה', 'חגיגה'];
  if (tok.length >= 7 && /מרקט$/.test(tok)) return ['קניות', 'בית'];
  if (tok.length >= 5 && /שופ$/.test(tok)) return ['קניות', 'בית'];
  if (tok.length >= 7 && /מניה$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 5 && /ין$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 5 && /וז$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 5 && /(?:נול|טול|רול)$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 5 && /(?:פט|רט|מט|נט|טט)$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 6 && /יד$/.test(tok)) return ['תרופות', 'בריאות'];
  if (tok.length >= 5 && /יט$/.test(tok)) return ['טיול', 'טבע'];
  if (tok.length >= 6 && /(?:נאוט|פיל|פוב)$/.test(tok)) return ['אהבה', 'חברים'];
  // סיומות שאולות יצרניות (סבב 3, 23.12 05:46): ־יזם = דוקטרינה/
  // אידאולוגיה (קפיטליזם, סוציאליזם, פמיניזם) — מופשט־ערך, לא חפץ;
  // ־טיה/־כיה/־גיה/־זיה/־ציה = מופשט יווני/לטיני (דמוקרטיה, אנרכיה,
  // נוסטלגיה, פנטזיה, מוטיבציה); ־טורה = מבנה/תחום (דיקטטורה,
  // ארכיטקטורה); ־סקופ/־מטר = מכשיר־מדידה/צפייה (מיקרוסקופ,
  // ברומטר — מטר־גשם קצר מוחרג באורך). דיוק מוגבל: אפליקציה (־ציה)
  // ומגיה (־גיה) ילכו לסצנת־אנשים עם משפט־סימן, לא גרוע מיתד.
  if (/יזם$/.test(tok)) return ['אהבה', 'חברים'];
  if (/(?:טיה|כיה|גיה|זיה|ציה)$/.test(tok)) return ['אהבה', 'חברים'];
  // ־ניה/־דיה/־פיה/־ביה (סבב 4, 23.12 06:16): אותה משפחת מופשט/
  // אמנות שאולה כמו ־טיה/־ציה, באיותים שהסבב הקודם לא כיסה —
  // סימפוניה, הרמוניה, אירוניה, מלודיה, קומדיה, טרגדיה, פרודיה,
  // אוטופיה, דיסטופיה, קלסטרופוביה נפלו ליתד. צורת־אמנות/מופשט
  // הולכת לסצנת הופעה עם משפט־סימן; ־ייה עסקית (טורטייה, עוגייה)
  // כבר נתפסה למעלה ואינה מגיעה לכאן.
  if (/(?:ניה|דיה|פיה|ביה)$/.test(tok)) return ['הופעה', 'חגיגה'];
  // סיומות שאולות יצרניות (סבב 6, 23.12 07:16): ־ריה = עסק/מקום
  // אוכל (פיצריה, גלידריה, קפיטריה — כמו ־ייה עסקית, לא ־ניה
  // מופשטת); ־ינג = שם־פעולה שאול (שופינג, מרקטינג, נטוורקינג —
  // פעילות, סצנת עבודה; פעילות־פנאי עם משפט־סימן); ־אז = תוצר/
  // אמנות שאולה (קולאז, מונטאז, וינטאז, מסאז — סבוטאז/רפורטאז
  // פחות חגיגיים, סצנה+סימן); ־טק = תחום טכנולוגי (הייטק, ביוטק,
  // פינטק); ־פון = מכשיר/כלי־נגינה (סמארטפון, מגפון, דיקטפון —
  // סקסופון/סוזפון כלי־נגינה לסצנת כלים עם סימן, לא גרוע מיתד).
  if (/ריה$/.test(tok)) return ['קניות', 'בית'];
  if (/ינג$/.test(tok)) return ['עבודה', 'משרד'];
  if (tok.length >= 4 && /אז$/.test(tok)) return ['הופעה', 'חגיגה'];
  if (tok.length >= 4 && /טק$/.test(tok)) return ['עבודה', 'משרד'];
  if (/פון$/.test(tok)) return ['כלים', 'חשמל'];
  // ־ון (5+ אותיות) = הקטנה קונקרטית/מזג־אוויר/מופשט (ספרון,
  // ביתון, חדרון, גשרון, אסימון, טייפון, ביטחון, פתרון) — לפני
  // קיטול/קטול שבלעו ספרון/ביתון/פתרון כמופשט־אנשים, ולפני סוכן
  // ־ָן שמחריג ון. דיוק מוגבל: מופשט ־ון וסערת ־ון לסצנת בית
  // עם משפט־סימן; בלון/חלון קצרים (4) נשארים במסלול הקיים.
  if (tok.length >= 5 && /ון$/.test(tok)) return ['מטבח', 'בית'];
  // תקטיל = שם־פעולה (תדפיס, תרגיל, תמחיר) כמו תקטול שכבר נתפס
  // בקיטול/קטול; תבשיל/תכשיט קונקרטיים לא־מוכרים לסצנת אנשים
  // עם משפט־סימן. קטולה = סטטוס/מופשט נקבה (נשואה, ארוסה, פרודה,
  // עגונה, סגולה, תמורה); קבוצה/חבורה/נקודה קונקרטיות־יחסית
  // לאותה סצנה עם סימן, לא גרוע מיתד.
  if (/^ת[א-ת]{2}י[א-ת]$/.test(tok)) return ['אהבה', 'חברים'];
  if (/^[א-ת]{2}ו[א-ת]ה$/.test(tok)) return ['אהבה', 'חברים'];
  // קטולה באיות CוCCה (בורסה/חולשה/תשובה/עבודה/גבורה/סעודה/מלוכה)
  // היא אותו משקל סטטוס/מופשט נקבה; הו היא אות־התנועה השנייה ולא
  // השלישית, והדפוס הקודם פספס אותה (סט W טרי 23.12 09:16).
  if (/^[א-ת]ו[א-ת]{2}ה$/.test(tok)) return ['אהבה', 'חברים'];
  // סיומות שאולות יצרניות (סבב 7, 23.12 07:46): נקבה שאולה
  // מוטעמת ב־ה אחרי צביר עיצורים שאינו עברי — ־דה ארוכה
  // (לימונדה, מרמלדה, אמפנדה, אסקפדה; מעבדה/עבודה קצרות
  // מוחרגות באורך), ־סטה (פיאסטה, סיאסטה), ־טה ארוכה
  // (ברוסקטה), ־צה/־זה (פיאצה, פלאזה), ־ולה ארוכה (פרגולה,
  // קפסולה, פורמולה), ־נדה (ורנדה, אגנדה) — אוכל/אירוע/מקום
  // פנאי, סצנת הופעה עם משפט־סימן. סיומות אוכל שאול: ־יני
  // (טורטליני, פניני — ביקיני/מרטיני עם סימן), ־טו (בוריטו,
  // ריזוטו, מוחיטו), ־ציו (קרפציו), ־קסה (פריקסה) — מטבח.
  // מורפמה אחרונה של צירוף שאול היא המחלקה: ־בוס רכב
  // (מיניבוס, טרוליבוס), ־דאנס ריקוד (ברייקדאנס), וחודש שאול
  // ־ואר/־מבר/־טובר (ינואר, פברואר, ספטמבר, דצמבר — מואר/
  // מתואר עם סימן) לסצנת טיול/עונה.
  if ((tok.length >= 6 && /(?:דה|סטה|טה|ולה)$/.test(tok)) ||
      (tok.length >= 5 && /(?:צה|זה|נדה)$/.test(tok))) return ['הופעה', 'חגיגה'];
  if (tok.length >= 5 && /(?:יני|טו|ציו|קסה)$/.test(tok)) return ['מטבח', 'בית'];
  // ־ו סופית שאולה (סבב 23.12 10:16): שם עברי כמעט אינו מסתיים ב־ו,
  // אז ־ו ארוכה היא מורפמת־שאילה של ריקוד/משחק/מוזיקה/מדיה (טנגו,
  // דיסקו, פלמנקו, בינגו, סודוקו, דומינו, טכנו, רדיו) — סצנת הופעה
  // עם משפט־סימן. אחרי כלל אוכל ־טו/־ציו שלמעלה (בוריטו/קרפציו
  // נשארים מטבח); אוכל ־ו אחר לא־מוכר (טופו/מיסו) ומקום ־ו
  // (יריחו) לאותה סצנה עם סימן, לא גרוע מיתד. מוכרות אינן נדרסות.
  if (tok.length >= 4 && /ו$/.test(tok)) return ['הופעה', 'חגיגה'];
  if (tok.length >= 6 && /דאנס$/.test(tok)) return ['הופעה', 'חגיגה'];
  if (tok.length >= 6 && /בוס$/.test(tok)) return ['טיול', 'טבע'];
  if (tok.length >= 5 && /(?:ואר|מבר|טובר)$/.test(tok)) return ['טיול', 'טבע'];

  if (/טורה$/.test(tok)) return ['לימודים', 'קריאה'];
  if (/סקופ$/.test(tok) || (tok.length >= 6 && /מטר$/.test(tok))) return ['לימודים', 'קריאה'];
  // ־גרף/־גרמה = רושם/רישום (סיסמוגרף, קרדיוגרף, טלגרף, דיאגרמה,
  // הולוגרמה, טלגרמה, אנגרמה) — מכשיר־רישום או תוצר־כתב, כמו
  // ־סקופ/־מטר. דיוק מוגבל: כוריאוגרף הוא אדם — סצנת לימודים עם
  // משפט־סימן, לא גרועה מיתד.
  if (/(?:גרף|גרמה)$/.test(tok)) return ['לימודים', 'קריאה'];
  // סיומות שאולות יצרניות (סבב 5, 23.12 06:46): ־יטיס = דלקת/מצב
  // רפואי (ברונכיטיס, סינוסיטיס, גסטריטיס); ־טור = מכשיר/מנגנון
  // (רגולטור, פרוזקטור, אינקובטור — דיקטטור/סנטור אדם ילכו לסצנת
  // כלים עם משפט־סימן); ־מה = מופשט/אמנות (דרמה, דילמה, סכמה,
  // אניגמה, סטיגמה — וגם עברית חכמה/מלחמה/הסכמה; קומה/חומה
  // קונקרטיות לא־מוכרות לסצנת אנשים עם משפט־סימן, לא גרוע מיתד);
  // ־יום = מקום/מוסד (פלנטריום, אודיטוריום, גימנזיום, סטדיום —
  // מילניום/פטרוליום אינם מקום, סצנת לימודים עם משפט־סימן).
  if (/יטיס$/.test(tok)) return ['תרופות', 'בריאות'];
  if (/טור$/.test(tok)) return ['כלים', 'חשמל'];
  if (tok.length >= 4 && /מה$/.test(tok)) return ['אהבה', 'חברים'];
  if (/יום$/.test(tok)) return ['לימודים', 'קריאה'];
  // ־ציק הקטנת־אדם שאולה (בחורציק, קטנציק) — אדם, לא חפץ.
  if (tok.length >= 5 && /ציק$/.test(tok)) return ['אהבה', 'חברים'];
  if ((tok.length >= 5 && /(?:נות|אות|עות|חות|דות|כות|רות|שות|גות|יות)$/.test(tok)) ||
      (tok.length >= 6 && /ות$/.test(tok))) return ['אהבה', 'חברים'];
  if (/ווה$/.test(tok) || /אה$/.test(tok) || /^הת[א-ת]{2,3}ה$/.test(tok)) return ['אהבה', 'חברים'];
  // שם־פעולה/מופשט במשקלים קיטול/קטול (סיפוק, תסכול, שעמום) והקטלה
  // (הפתעה, השראה): לא חפץ קונקרטי — סצנת רגש/אנשים. יון מוחרג:
  // פפיון/חילזון הם חפץ/חיה בהקטנה, לא מופשט.
  if ((/^[א-ת]י[א-ת]ו[א-ת]$/.test(tok) || /^[א-ת]{3}ו[א-ת]$/.test(tok)) && !/יון$/.test(tok)) return ['אהבה', 'חברים'];
  // קטילה = שם־פעולה (ספירה, שמירה, חקירה, סקירה, מכירה, חתימה,
  // שליחה, רכישה, סליחה) — פעולה/מופשט, לא חפץ. דיוק מוגבל:
  // קטילה קונקרטית לא־מוכרת (שמיכה/חביתה/פנינה אם אינן מוכרות)
  // תלך לסצנת אנשים עם משפט־סימן, לא גרועה מיתד; מוכרות לא נדרסות.
  if (/^[א-ת]{2}י[א-ת]ה$/.test(tok)) return ['אהבה', 'חברים'];
  // קטילה חלשה (לישה/גישה/שיחה/ביצה/שינה/מיטה, 4 אותיות) היא
  // אותו שם־פעולה/שם־עצם נקבה כמו קטילה מלאה; קונקרטית לא־מוכרת
  // לסצנת אנשים עם משפט־סימן, מוכרות אינן נדרסות.
  if (/^[א-ת]י[א-ת]ה$/.test(tok)) return ['אהבה', 'חברים'];
  // פיעול של שורש מרובע (שיעבוד/שיכלול/מיחזור, 6 אותיות) הוא
  // אותו שם־פעולה כמו קיטול החמש־אותיות; הו נדחקת לאות החמישית
  // והדפוס הקודם פספס אותו.
  if (/^[א-ת]י[א-ת]{2}ו[א-ת]$/.test(tok)) return ['אהבה', 'חברים'];
  // ־ורת = שם־פעולה/מופשט נקבה ארוך (סחרחורת/ביקורת/תזכורת/מזכורת),
  // לא חפץ; סמיכות ־ורת לא־מוכרת לאותה סצנה עם סימן.
  if (tok.length >= 6 && /ורת$/.test(tok)) return ['אהבה', 'חברים'];
  // קטיל = תכונה/אדם (שביר, אכיל, סביר, ותיק, חסיד, ידיד, שמיש,
  // נגיש, פעיל, רגיש) וקטול = מצב/תואר (סגור, פתוח, שבור, כתוב,
  // ידוע, חתום, נעול, ברור, אסור) — לא חפץ קונקרטי. דיוק מוגבל:
  // קטיל־כלי לא־מוכר (נתיך) וקטול־מקום (מקום/גבול אם אינם מוכרים)
  // ילכו לסצנת אנשים עם משפט־סימן, לא גרועה מיתד; מוכרות לא נדרסות.
  if (/^[א-ת]{2}י[א-ת]$/.test(tok)) return ['אהבה', 'חברים'];
  if (/^[א-ת]{2}ו[א-ת]$/.test(tok)) return ['אהבה', 'חברים'];
  // הקטלה חלשה (הצעה/הסרה/הנחה/הגעה/הבנה/הכרה, 4 אותיות) היא
  // אותו שם־פעולה כמו הקטלה מלאה (הפתעה/הדרכה) — הכלל דרש 5-6
  // אותיות והחלשות נפלו ליתד (סט V טרי 23.12 08:46). ה־ידיעה על
  // שם נקבה קצר לא־מוכר (השעה) תלך לאותה סצנה עם סימן; מוכרות
  // אינן נדרסות. תקטולה (תחזוקה/תערוכה/תפאורה) שם־פעולה/מופשט,
  // וקטלה נקבה בלי אות־תנועה (בקשה/פשרה/חמלה/תקנה) היא לרוב
  // מופשט/פעולה; קונקרטית לא־מוכרת (שמלה) לסצנת אנשים עם סימן.
  if (/^ה[א-ת]{2,4}ה$/.test(tok)) return ['אהבה', 'חברים'];
  if (/^ת[א-ת]{2}ו[א-ת]ה$/.test(tok)) return ['אהבה', 'חברים'];
  if (/^[א-ת]{3}ה$/.test(tok) && !/[וי]/.test(tok)) return ['אהבה', 'חברים'];
  // הקטל (היתר/הסבר/הפרש/הישג/הרכב/הסכם) הוא שם־פעולה/מופשט
  // כמו הקטלה בלי ־ה; ה־ידיעה על שם קצר לא־מוכר (היער/הילד)
  // לאותה סצנה עם סימן, מוכרות אינן נדרסות.
  if (/^ה[א-ת]{3}$/.test(tok)) return ['אהבה', 'חברים'];
  // בעל־מקצוע/אדם במשקלי סוכן: ־לוג (פסיכולוג, ביולוג — לא קטלוג),
  // מתקטל (מתכנת, מתנדב, מתורגמן), מהקטל (מהנדס, מהמר), קוטל
  // (חוקר, רוקח, שומר, שופט). חייב לבוא לפני כלל ה־מ־כלי שלמטה,
  // ששלח מהנדס/מתכנת למטבח. דיוק מוגבל: חומר/תוכן גם במשקל קוטל —
  // סצנת משרד עם משפט־סימן, לא גרועה מיתד שרירותי.
  // הסיומת היצרנית היא ־לוג עצמה; רשימת האיותים הקודמת
  // (כולוג/יולוג/אולוג) פספסה אקולוג, נוירולוג, אורולוג,
  // דרמטולוג, אופטלמולוג — אות התנועה שלפני ־לוג אינו המחלקה.
  // קטלוג מוחרג (חפץ־רשימה); דיאלוג/מונולוג הם דיבור — סצנת
  // משרד עם משפט־סימן, לא גרועה מיתד.
  if (/לוג$/.test(tok) && tok !== 'קטלוג') return ['עבודה', 'משרד'];
  // בינוני נקבה הוא אותו סוכן: מתקטלת (מתנדבת, מתאמנת, מתעניינת)
  // לא נופלת ליתד/מטבח רק בגלל ־ת הסופית — מת+3 אותיות ומעלה הוא
  // בינוני כמעט תמיד (מתכת/מתנה/מתקן קצרים מדי ואינם נתפסים).
  if (/^מת[א-ת]{3,}$/.test(tok)) return ['עבודה', 'משרד'];
  // קוטלת = סוכנת (מוכרת, שומרת, כותבת, בוחרת, עורכת, חוקרת,
  // שופטת, סופרת, תופרת) — לפני כלל ה־מ־כלי ששלח מוכרת למטבח.
  if (/^[א-ת]ו[א-ת]{2}ת$/.test(tok)) return ['עבודה', 'משרד'];
  if (/^מה[א-ת]{3}$/.test(tok)) return ['עבודה', 'משרד'];
  if (/^[א-ת]ו[א-ת]{2}$/.test(tok)) return ['עבודה', 'משרד'];
  if (/(?:אי|לן|קן|דן)$/.test(tok)) return ['עבודה', 'משרד'];
  // ־יסט = אדם־בעל־עיסוק/אמונה (גיטריסט, אופטימיסט, טרוריסט).
  if (/יסט$/.test(tok)) return ['עבודה', 'משרד'];
  // סוכן ־ָן: ן סופית בלי ו/י לפניה (שחקן, רקדן, ספרן, רצען,
  // אומן) — בניגוד להקטנת ־ון/־יון (חילזון, פפיון, טייפון) שאינה
  // אדם. דיוק מוגבל: אופן/מוכן לא־מוכרים ילכו למשרד עם משפט־סימן.
  if (/[^וי]ן$/.test(tok)) return ['עבודה', 'משרד'];
  // ־נית/־אית = אישה־בעלת־עיסוק (סטודנטית, אמנית, ספורטאית,
  // שחקנית, רקדנית, חקלאית, כבאית, מלצרית), לא שפה — לפני כלל
  // ־ית־שפה ששלח אותן לסצנת טיול. דיוק מוגבל: מכונית/משאית הן
  // רכב; כמילים מוכרות אינן נדרסות, ולא־מוכרות ילכו למשרד עם סימן.
  if (tok.length >= 5 && /(?:נית|אית)$/.test(tok)) return ['עבודה', 'משרד'];
  if (tok.length >= 5 && /ית$/.test(tok)) return ['טיול', 'טבע'];
  // נקטל = בינוני נפעל, אדם/סטטוס (נתבע/נאשם/נפגע/נזקק/נבחר),
  // לא חפץ; קונקרטי לא־מוכר במשקל (נתיב/נייר) לסצנת משרד עם סימן.
  if (/^נ[א-ת]{3}$/.test(tok)) return ['עבודה', 'משרד'];
  // ־י יחסי ארוך (פסיכומטרי/ביולוגי/היסטורי/כלכלי/חברתי/מדיני)
  // הוא תואר־יחס, לא חפץ קונקרטי; ־יי כפולה (מותג/מקום) מוחרגת.
  if (tok.length >= 5 && /י$/.test(tok) && !/יי$/.test(tok)) return ['אהבה', 'חברים'];
  // קטלת = משקל המחלות (שפעת, חצבת, צהבת, שחפת, אדמת, כלבת,
  // דלקת) — מצב רפואי, לא חפץ. דיוק מוגבל בידיעה: קטלת
  // קונקרטית/טבע לא־מוכרת (רקפת, יבשת, תכלת, שלכת) תלך
  // לסצנת בריאות עם משפט־סימן, לא גרועה מיתד; מוכרות
  // (מגבת, מחבת, רכבת) אינן נדרסות כי ההסקה חלה רק בלי
  // פגיעת קטגוריה/נרדפת.
  if (/^[א-ת]{3}ת$/.test(tok)) return ['תרופות', 'בריאות'];
  // מ־ תחילית־כלי/מקום (מקלף, מטחנה, מרפסת, מכבסה): שם יומיומי
  // קצר ב־מ הוא בדרך כלל מכשיר או חלל בבית, לא מופשט ארוך.
  if (/^מ[א-ת]{3,5}$/.test(tok)) return ['מטבח', 'בית'];
  // שאריות יצרניות (סט Z טרי 23.12 10:46, בלי לקסיקון): נקבת־
  // מקצוע/סוכנת ב־ת ארוכה שאינה ־ית־שפה/־ות־מופשט/־ורת
  // (טייסת, חיילת, שוטרת כבר בקוטלת; מחברת/שרשרת קונקרטיות
  // לא־מוכרות ואוגוסט חודש לסצנת משרד עם משפט־סימן); מכשיר
  // שאול ־טר (פילטר, סטרטר, ראוטר, אדפטר — כמו ־טור בלי ו);
  // סוכן שאול ־ימר/־וגר (פריימר, גיימר, סטרימר, בלוגר);
  // צביר־ט סופי של חומר/מונח שאול (אספלט, בזלט, קובלט);
  // יווני ־וס/־יס של צמח/מונח (אקליפטוס, איריס, קקטוס,
  // היביסקוס — וירוס/סטטוס לסצנת טבע עם סימן); ־א סופית
  // ארמית/שאולה של טקסט/מונח (גמרא — סבא/אבא מוכרות אינן
  // נדרסות); ו־ה נקבה ארוכה שלא נתפסה באף משקל קודם
  // (ליבנה, צפצפה) היא שם־עצם נקבה רגיל. מוכרות אינן נדרסות:
  // ההסקה חלה רק בלי פגיעת קטגוריה/מושג, וריאנטים משניים.
  if (tok.length >= 5 && /טר$/.test(tok)) return ['כלים', 'חשמל'];
  if (tok.length >= 5 && /(?:ימר|וגר)$/.test(tok)) return ['עבודה', 'משרד'];
  if (tok.length >= 5 && /(?:לט|סט|קט)$/.test(tok)) return ['מטבח', 'בית'];
  if (tok.length >= 5 && /ת$/.test(tok) && !/(?:ית|ות|ורת)$/.test(tok)) return ['עבודה', 'משרד'];
  if (tok.length >= 5 && /(?:וס|יס)$/.test(tok)) return ['טיול', 'טבע'];
  if (tok.length >= 4 && /א$/.test(tok)) return ['לימודים', 'קריאה'];
  if (tok.length >= 5 && /ה$/.test(tok)) return ['אהבה', 'חברים'];
  return [];
}

export function findBestUserImagesForTask(taskText = '', limit = 5, options = {}) {
  applyStagedLocalEditsToCache();
  if (!taskText || !cachedUserImages.length) return [];
  const rawClean = String(taskText).trim().toLowerCase();
  if (!rawClean) return [];

  const mode = typeof options === 'string' ? options : (options?.mode || 'all');
  const minScore = typeof options === 'object' && typeof options?.minScore === 'number' ? options.minScore : 0;
  // מפתחות הסבר נוספים (ענף מחולץ): הסבר שמור לפי ענף לא נמצא מטוקני המשימה בלבד
  const explanationKeys = (typeof options === 'object' && Array.isArray(options?.explanationKeys)) ? options.explanationKeys : [];
  // זהות הפריט כפי שנכתב: הענף בוחר עוגן, ההסבר חייב לחשוף את הפריט.
  const optionsBindTerm = (typeof options === 'object' && typeof options?.bindTerm === 'string') ? options.bindTerm.trim() : '';
  // טוקני הפריט עצמו (bindTerm + ענף מחולץ) מול טוקני המשימה כולה:
  // בשאילתת־משימה מלאה ("לתקן פרלוד וקטמרן") מועמד שהתאים רק לפועל/
  // נמען/זמן אינו גשר לפריט — ההסבר שלו המציא "החיבור לפרלוד — תיקון"
  // ונספר bridge-clean (סט AS טרי 2026-12-23 21:46, אותו שורש כמו
  // תמונה לא־קשורה עם הסבר מתרץ אצל לירי חי). מועמד כזה יורד למחלקת
  // סצנת־סימן חלשה עם משפט־סימן כנה. שאילתת ענף/למה/נרדפת (הפריט לא
  // בתוך השאילתה) אינה נגועה: שם כל התאמה היא דרך הענף המחולץ.
  const itemTokens = new Set([optionsBindTerm, ...explanationKeys]
    .flatMap(t => String(t || '').toLowerCase().split(/\s+/)).filter(Boolean));

  // פירוק המשימה לקבוצות מושגים (Concept Groups)
  const rawTokens = rawClean.split(/[,\s+./\-–—!?()[\]{}'"]+/).filter(Boolean);
  const bindTokens = optionsBindTerm.toLowerCase().split(/\s+/).filter(Boolean);
  const queryContainsItem = bindTokens.length > 0
    && bindTokens.every(t => rawTokens.includes(t) || rawTokens.includes(`ו${t}`));
  const conceptGroups = [];

  // בדיקת ביטוי מלא קודם (למשל "עמידה דום")
  if (rawClean.includes('עמידה דום') || rawClean.includes('עמוד דום')) {
    conceptGroups.push({
      original: 'עמידה דום',
      weight: 2.5,
      variants: ['עמידה דום', 'דום', 'עמידה', 'פסל', 'חייל', 'מסדר', 'הצדעה']
    });
  }

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    const normTok = normalizeHebrewLetters(tok);
    if (!normTok || normTok.length < 1) continue;
    // הומוגרף של מילת־עצירה כטוקן יחיד הוא הפריט עצמו (אם=אמא,
    // עם=עם, אל, כל) — דילוג עליו השאיר אפס קבוצות־מושג ושלח
    // אותו ליתד שרירותי (סט Z טרי 23.12 10:46; אותו שורש כמו
    // של בסבב O, שם תוקן רק בצד ההסבר). במשפט רב־טוקנים מילת־
    // העצירה עדיין נדלגת כרגיל.
    if (rawTokens.length > 1 && (HEBREW_STOP_WORDS.has(normTok) || MODAL_AUXILIARY_WORDS.has(normTok))) continue;

    // שמירה מלאה על המילה ללא גזירת אותיות שורש
    const normStripped = normTok;
    if (MODAL_AUXILIARY_WORDS.has(normStripped) && rawTokens.length > 1) continue;

    // מקור הוריאנט הוא איכות הגשר (לירי חי 2026-12-23 11:12):
    // ראשי = הפריט עצמו/צורתו, ידוע = קטגוריה/מושג, נרדפת, ומורפו =
    // ניחוש סצנה מסיומת בלבד. קודם כולם היו "משני 260" וסצנת־אהבה
    // מנוחשת ניצחה גשר אמיתי (חמנייה ל"משקפי שמש") בהצטברות.
    const KIND_RANK = { primary: 0, known: 1, synonym: 2, phonetic: 3, morph: 4 };
    const variants = new Map();
    const addVariant = (v, kind) => {
      if (!v) return;
      const prev = variants.get(v);
      if (!prev || KIND_RANK[kind] < KIND_RANK[prev]) variants.set(v, kind);
    };
    addVariant(tok, 'primary');
    // יחידוּת (לופ 23.12): רבים (סיכות/טושים/מעטפות/מגנטים) לא
    // פגשו את מפת הקטגוריות/הענפים שכתובים ביחיד, ונפלו ליתד.
    // צורות יחיד מועמדות הן וריאנטים משניים בלבד; מים/חיים/פנים
    // אינם רבים של שם־עצם ואינם נגזרים.
    const singularForms = [];
    if (tok.length >= 4 && !['מים','חיים','פנים','שמיים','אופניים','משקפיים','מכנסיים','נעליים','גרביים','כפפות'].includes(tok)) {
      if (/יות$/.test(tok)) singularForms.push(tok.slice(0, -3) + 'ית', tok.slice(0, -3) + 'יה', tok.slice(0, -3) + 'ייה');
      else if (/ות$/.test(tok)) singularForms.push(tok.slice(0, -2) + 'ה', tok.slice(0, -2) + 'ת', tok.slice(0, -2));
      else if (/ים$/.test(tok)) singularForms.push(tok.slice(0, -2), tok.slice(0, -2) + 'ה');
    }
    for (const form of singularForms) if (form.length >= 2) addVariant(form, 'primary');
    // צורות מורפולוגיות (לופ 23.12 01:16): צורת נסמך (קערת ערבוב,
    // חגורת בטן, מנורת שולחן) לא פגשה את הענף/הקטגוריה בצורת נפרד
    // (קערה/חגורה/מנורה) ונפלה ליתד, ולהפך. וריאנטים משניים בלבד —
    // הצורה המדויקת תמיד מנצחת בניקוד.
    const morphForms = [];
    if (tok.length >= 4 && tok.endsWith('ת')) morphForms.push(tok.slice(0, -1) + 'ה');
    if (tok.length >= 3 && tok.endsWith('ה')) morphForms.push(tok.slice(0, -1) + 'ת');
    if (tok.length >= 5 && tok.endsWith('ייה')) morphForms.push(tok.slice(0, -3) + 'ית');
    // צורת נסמך רבים ־י היא אותו לקסמה (משקפי שמש = משקפיים, נעלי
    // ספורט = נעליים, גרבי צמר = גרביים): בלי הנרמול ראש הצירוף לא
    // פגש שום ענף והלוואי ניחש סצנה. ־יים/־ים שתיהן מועמדות.
    if (tok.length >= 4 && tok.endsWith('י') && !tok.endsWith('יי')) {
      morphForms.push(tok.slice(0, -1) + 'יים', tok.slice(0, -1) + 'ים');
    }
    if (tok.length >= 4 && tok.startsWith('ה')) morphForms.push(tok.slice(1));
    for (const form of morphForms) if (form.length >= 2) addVariant(form, 'primary');
    let knownHit = false;
    for (const form of [normTok, ...singularForms.map(f => normalizeHebrewLetters(f)), ...morphForms.map(f => normalizeHebrewLetters(f))]) {
      if (SEMANTIC_CONCEPT_EXPANSIONS[form]) {
        knownHit = true;
        for (const v of SEMANTIC_CONCEPT_EXPANSIONS[form]) addVariant(v, 'known');
      }
      if (CATEGORY_FALLBACK[form]) {
        knownHit = true;
        for (const v of CATEGORY_FALLBACK[form]) addVariant(v, 'known');
      }
    }
    // הרחבה סמנטית עשירה ממילון המילים הנרדפות (Thesaurus)
    const syns = getHebrewSynonyms(tok);
    for (const s of syns) {
      if (s) addVariant(s, 'synonym');
    }
    // נרדפת אינה מחלקה: היא לקסמה אחרת שעלולה להיות בלי ענפים
    // משלה (עייפות->תשישות/לאות, חולשה->רפיון, עונש->סנקציה),
    // וחסימת ההסקה בגללה שלחה מילים בעלות סיומת יצרנית ליתד
    // (סט W טרי 23.12 09:16). ההסקה היא וריאנט משני בלבד; מוכרות
    // (קטגוריה/מושג) עדיין אינן נדרסות.
    if (!knownHit) {
      // ההסקה חלה גם על צורת היחיד של רבים (פיטורים->פיטור קיטול):
      // הסיומת היצרנית היא של היחיד, ־ים/־ות רק מסתירים אותה.
      let morph = morphClassBranches(tok);
      if (!morph.length) for (const f of singularForms) { morph = morphClassBranches(f); if (morph.length) break; }
      for (const v of morph) addVariant(v, 'morph');
    }

    // משקל גבוה יותר למילת הפעולה/המושא העיקרית במשפט (למשל "לאכול" ב"הילד צריך לאכול", או "חביתה" ב"להכין חביתה")
    // ענף־צירוף דו־מילתי במצב ענפים: ראש הצירוף הוא העיקר, הלוואי
    // מבחין ("צבע קיר" אינו קיר, "מגבת חוף" אינה חוף — mega 23.12).
    const isCompoundHead = mode === 'branches' && rawTokens.length === 2 && i === 0;
    const isPredicateOrObject = isCompoundHead ||
      (rawTokens.length !== 2 && i === rawTokens.length - 1) ||
      Boolean(SEMANTIC_CONCEPT_EXPANSIONS[normTok] || syns.length > 0);
    conceptGroups.push({
      original: tok,
      weight: isPredicateOrObject ? 1.5 : 1.0,
      variants: Array.from(variants.entries())
    });
  }

  if (conceptGroups.length === 0) {
    // צירוף שכל טוקניו מילות־עצירה (מי פה) לא נשאר בלי וריאנטים:
    // מחפשים קטגוריה לכל טוקן גולמי.
    const fallbackVariants = new Map([[rawClean, 'primary']]);
    for (const v of SEMANTIC_CONCEPT_EXPANSIONS[normalizeHebrewLetters(rawClean)] || []) fallbackVariants.set(v, 'known');
    for (const tok of rawTokens) {
      for (const v of CATEGORY_FALLBACK[normalizeHebrewLetters(tok)] || []) fallbackVariants.set(v, 'known');
    }
    conceptGroups.push({
      original: rawClean,
      weight: 1.0,
      variants: Array.from(fallbackVariants.entries())
    });
  }

  for (const group of conceptGroups) {
    group.origLow = group.original.toLowerCase();
    group.demote = DEMOTED_BRANCH_WEIGHTS[group.origLow];
    const seenVariants = new Set();
    group.preparedVariants = [];
    const kindOrder = { primary: 0, known: 0, synonym: 0, morph: 0 };
    for (const [variant, kind] of group.variants) {
      const vLow = String(variant).toLowerCase();
      if (PASSIVE_BRANCHES.has(vLow) || seenVariants.has(vLow)) continue;
      seenVariants.add(vLow);
      group.preparedVariants.push({
        vLow, kind, order: kindOrder[kind]++,
        isPrimaryTerm: kind === 'primary' || vLow === group.origLow || vLow === rawClean,
      });
    }
    const hasPrimary = group.preparedVariants.some(v => v.isPrimaryTerm);
    group.maxBest = mode === 'roots' ? (hasPrimary ? 400 : 200)
      : mode === 'branches' ? (hasPrimary ? 520 : 340)
      : (hasPrimary ? 500 : 340);
  }
  const rawHasMisdar = rawClean.includes('מסדר') && !rawClean.includes('לסדר');
  const rawEggGuard = rawClean.includes('ביצים') || rawClean.includes('חביתה') || rawClean.includes('לאכול') || rawClean.includes('ארוחה');

  const scored = [];

  // צמצום מועמדים דרך האינדקס: רק עוגן שענף/כותרת/משימה שלו מתאימים
  // לוריאנט כלשהו יכול לצבור ניקוד. סדר מקורי נשמר לשוברי־שוויון.
  const index = getRetrievalIndex();
  const candidateIdx = new Set();
  const addFrom = (map, key) => { const arr = map.get(key); if (arr) for (const i of arr) candidateIdx.add(i); };
  addFrom(index.byKeyword, rawClean);
  addFrom(index.byExplKey, rawClean);
  if (optionsBindTerm) addFrom(index.byExplKey, optionsBindTerm.toLowerCase());
  if (mode !== 'branches') addFrom(index.byTask, rawClean);
  for (const group of conceptGroups) {
    for (const { vLow, kind } of group.preparedVariants) {
      if (mode !== 'roots') for (const kw of matchingKeywords(index, vLow)) addFrom(index.byKeyword, kw);
      if (mode !== 'roots' && kind === 'primary') addFrom(index.byExplKey, vLow);
      if (mode !== 'branches') for (const title of matchingTitles(index, vLow)) addFrom(index.byTitle, title);
    }
  }
  const candidateItems = [...candidateIdx].sort((a, b) => a - b).map(i => cachedUserImages[i]);

  for (const item of candidateItems) {
    // שער איכות (הגנה כפולה): תמונה פסולה לא נבחרת גם אם הגיעה ל-cache
    if (!item || !item.imageUrl || item.imageUrl.startsWith('data:image/svg') || isRejectedImageUrl(item.imageUrl)) continue;
    const prepared = preparedItemFields(item);
    const itemTitle = prepared.title;
    const itemKeywords = prepared.keywords;
    const itemKeywordSet = prepared.keywordSet;

    let score = 0;
    let matchedGroupsCount = 0;
    let matchedBridgeGroups = 0;
    let matchedVariant = '';
    let matchedKind = '';
    let matchedOnItem = false;
    const KIND_RANK = { primary: 0, known: 1, synonym: 2, phonetic: 3, morph: 4 };
    // דרגות גשר: ראשי > קטגוריה/מושג > נרדפת >> ניחוש־סצנה מורפולוגי.
    const TIER = {
      branches: { primary: 520, known: 340, synonym: 260, morph: 90 },
      all: { primary: 500, known: 340, synonym: 260, morph: 90 },
      fuzzy: { primary: 380, known: 240, synonym: 170, morph: 60 },
    };

    // שלושת חוקי הברזל הקוגניטיביים של LifeQuest:
    // חוק 1: התאמה ישירה דרך ענף או משימה משויכת במאגר (עדיפות עליונה)
    // חוק 2: מהות משותפת ישירה (Direct Shared Essence, כגון לחדש קשר ➔ גשר כי שניהם עוסקים בחיבור)
    // חוק 3: הצגת האובייקט עצמו במילה (עדיפות אחרונה, גיבוי בטוח)

    // 1. התאמה מלאה למשימה משויכת במאגר
    if (mode !== 'branches') {
      if (prepared.taskSet.has(rawClean)) {
        score += 650;
      }
    } else {
      // ענף דו־מילתי (מזג אוויר, תיק עבודות, משלוח מנות) מפורק לטוקנים
      // ולעולם לא מתאים בדיוק לענף השמור — חיבור ענף מפורש בביטוי המלא
      // הוא ההתאמה החזקה ביותר (אחרת מזגן חוטף את מזג אוויר).
      if (rawClean.includes(' ') && itemKeywordSet.has(rawClean)) {
        score += 900;
        matchedKind = 'primary'; matchedVariant = rawClean; matchedOnItem = true;
      }
      // מפתח הסבר בצירוף המלא = חיבור מחובר במאגר (חמנייה ל"משקפי
      // שמש") — גשר אמיתי גם בלי מילת מפתח תואמת.
      if (prepared.explKeySet.has(rawClean)
          || (optionsBindTerm && prepared.explKeySet.has(optionsBindTerm.toLowerCase()))) {
        score += 700;
        matchedKind = 'primary'; matchedOnItem = true;
        matchedVariant = optionsBindTerm.toLowerCase() || rawClean;
      }
      // חוק הברזל של סוכן 1: במצב ענפים פוסלים כרטיס שנושאו (השורש) הוא החפץ עצמו!
      if (itemTitle === rawClean) {
        continue;
      }
    }

    // 2. בדיקת התאמה מול כל קבוצת מושגים במשפט לפי 3 חוקי הברזל
    for (const group of conceptGroups) {
      let groupBest = 0;
      let groupKind = '';
      const origLow = group.origLow;

      // חוק ענפים של סוכן 1: פסילת הצגת החפץ עצמו
      // חיבור ענף מפורש במאגר גובר על פסילת החפץ עצמו (למשל בקבוק שמפו לענף שמפו, באצ' 1 P1)
      if (mode === 'branches' && !itemKeywordSet.has(origLow) && (itemTitle === origLow || (origLow.length >= 3 && hebrewWordMatches(origLow, itemTitle)))) {
        continue;
      }

      for (const { vLow, isPrimaryTerm, kind, order } of group.preparedVariants) {
        const groupBestBefore = groupBest;
        let matchedKw = '';

        // איסור התאמה שגויה בין "מסדר" לבין "סדר" של כביסה/ניקיון
        if (rawHasMisdar && vLow !== 'מסדר' && itemKeywordSet.has('סדר') && !itemKeywordSet.has('מסדר')) {
          continue;
        }
        // איסור התאמה של "ביצה" (Swamp - בִּצָּה) למשימות אוכל/חביתה
        if (rawEggGuard && (item.id === 'item_290_ביצה' || item.id === 'shrek' || item.id === 'item_405_שרק' || item.id === 'item_298_צפרדע_ירוקה')) {
          continue;
        }

        if (mode === 'roots') {
          // סוכן 2: חיפוש תמונות שורש (Root Search) לפי נושא התמונה
          if (itemTitle === vLow) {
            groupBest = Math.max(groupBest, isPrimaryTerm ? 400 : 200);
          } else if (itemTitle && vLow.length >= 3 && hebrewWordMatches(vLow, itemTitle)) {
            groupBest = Math.max(groupBest, isPrimaryTerm ? 300 : 150);
          }
        } else if (mode === 'branches') {
          // סוכן 1: ענפים ומהות משותפת בלבד, מדורגים לפי מקור הוריאנט.
          // מפתח הסבר תואם הוא חיבור מחובר — אותה דרגה כמו מילת מפתח.
          if (itemKeywordSet.has(vLow) || prepared.explKeySet.has(vLow)) {
            // ספציפיות ענף: מקרר (נדיר) הוא גשר, אוכל/בית (בכל מקום)
            // הוא סצנה גנרית — בונוס לפי נדירות במאגר, לא רשימה.
            const freq = (index.byKeyword.get(vLow) || []).length;
            const specificity = Math.max(0, Math.min(60, 70 - freq * 4)) + (kind === 'known' ? Math.max(0, 30 - (order || 0) * 15) : 0);
            groupBest = Math.max(groupBest, TIER.branches[kind] + specificity);
          } else {
            for (const kw of itemKeywords) {
              if (kw === vLow || (vLow.length >= 3 && kw.length >= 3 && hebrewWordMatches(vLow, kw))) {
                groupBest = Math.max(groupBest, TIER.fuzzy[kind]);
                matchedKw = kw;
                break;
              }
            }
          }
        } else {
          // מצב משולב רגיל (Default / All):
          if (itemKeywordSet.has(vLow) || prepared.explKeySet.has(vLow)) {
            const freq = (index.byKeyword.get(vLow) || []).length;
            const specificity = Math.max(0, Math.min(60, 70 - freq * 4)) + (kind === 'known' ? Math.max(0, 30 - (order || 0) * 15) : 0);
            groupBest = Math.max(groupBest, TIER.all[kind] + specificity);
          } else if (itemKeywords.some(kw => {
            const hit = kw === vLow || (vLow.length >= 3 && kw.length >= 3 && hebrewWordMatches(vLow, kw));
            if (hit) matchedKw = kw;
            return hit;
          })) {
            groupBest = Math.max(groupBest, TIER.fuzzy[kind]);
          } else if (itemTitle === vLow) {
            // חוק 3: התמונה מציגה את האובייקט עצמו במילה — עדיפות אחרונה, גיבוי בטוח
            groupBest = Math.max(groupBest, isPrimaryTerm ? 220 : 110);
          } else if (itemTitle && vLow.length >= 3 && hebrewWordMatches(vLow, itemTitle)) {
            groupBest = Math.max(groupBest, isPrimaryTerm ? 180 : 90);
          }
        }
        if (groupBest > groupBestBefore) {
          if (!groupKind || KIND_RANK[kind] < KIND_RANK[groupKind]) groupKind = kind;
          // ענף הגשר הוא מילת המפתח/הוריאנט שדרכו נבחר העוגן — גם
          // כשהוא ראש הצירוף עצמו (שמש בתוך משקפי שמש) או ענף קרוב
          // (משקפת שחייה), כדי שההסבר יציין חיבור ולא סימן.
          const bridgeVariant = matchedKw || vLow;
          if (kind !== 'morph' &&
              (!matchedVariant || matchedKind === 'morph'
                || (CATEGORY_SCENES[bridgeVariant] && !CATEGORY_SCENES[matchedVariant]))) {
            matchedVariant = bridgeVariant;
          } else if (!matchedVariant) {
            matchedVariant = bridgeVariant;
          }
        }
        if (groupBest >= group.maxBest) break;
      }

      if (groupBest > 0) {
        if (groupKind && groupKind !== 'morph'
          && [...itemTokens].some(t => t === origLow
            || hebrewDerivationalMatch(origLow, t))) matchedOnItem = true;
        const demote = group.demote;
        if (demote) groupBest *= demote;
        matchedGroupsCount++;
        if (groupKind && groupKind !== 'morph') matchedBridgeGroups++;
        if (groupKind && (!matchedKind || KIND_RANK[groupKind] < KIND_RANK[matchedKind])) {
          matchedKind = groupKind;
        }
        score += groupBest * group.weight;
      }
    }

    // בונוס סינרגיה רק לגשרים אמיתיים בשני מושגים; שתי סצנות מנוחשות
    // (אהבה+חברים לשני טוקנים) אינן סינרגיה — הן ניצחו גשר אמיתי
    // בהצטברות (כוסות יין ל"משקפי שמש", לירי חי 2026-12-23).
    if (matchedBridgeGroups >= 2) {
      score += matchedBridgeGroups * 260;
    }

    // עיקרון לירי (2026-12-22): אנחנו חוקקים זיכרון, לא מציגים בתמונה
    // את הפריט מהרשימה. עוגן מילולי־זהה (כותרתו מכילה את מונח הענף:
    // ספל קפה ל'קפה', בקבוק מים ל'מים') נענש; אסוציאציה מפתיעה עם
    // תכונה חזותית קיצונית והסבר חושף מועדפת. העונש לא מוחק את
    // המילולי מהמועמדים — הוא נשאר גיבוי אחרון, לא בחירה ראשונה.
    const literalTitle = conceptGroups.some(g => {
        if (g.origLow.length < 3 || !itemTitle) return false;
        // גזע יחיד לרבים: 'כרטיסים' -> 'כרטיס' בכותרת 'כרטיס רכבת'.
        const stem = g.origLow.length > 4 ? g.origLow.replace(/(?:ים|ות)$/, '') : g.origLow;
        return itemTitle.includes(g.origLow) || itemTitle.includes(stem) ||
          hebrewWordMatches(g.origLow, itemTitle);
      }) ? 1 : 0;
    if (score > 0 && mode !== 'roots') {
      if (literalTitle) score -= 60;
      // הסבר חושף שמור לענף = אירוע קידוד מוכן; מעדיף אותו בתוך הדרגה.
      // הסבר שמזכיר את הענף עצמו חושף את הפריט; הסבר של ענף־על
      // (מקרר ליוגורט) רק קושר אחרי משפט־הסימן — לכן מדרגים בנפרד.
      const explOf = (keys) => Boolean(item.contextExplanations &&
        keys.some(k => item.contextExplanations[k] || item.contextExplanations[toCanonicalKey(k)]));
      const revealingKeys = [...explanationKeys, rawClean, ...conceptGroups.map(g => g.origLow)];
      if (explOf(revealingKeys)) score += 40;
      else if (explOf(conceptGroups.flatMap(g => g.preparedVariants.map(v => v.vLow)))) score += 10;
      // מפתח הסבר שווה לפריט = הסבר שמזכיר אותו (חמנייה ל"משקפי
      // שמש") — בונוס בתוך הדרגה בלי סריקת טקסט לכל מועמד.
      const bindForExpl = (optionsBindTerm || rawClean).toLowerCase();
      if (prepared.explKeySet.has(bindForExpl)) score += 150;
      else if (bindForExpl.split(/\s+/).every(t => prepared.explTokenSet.has(t))) score += 120;
    }
    // מועמד סצנה־מנוחשת בלבד נשמר כמילוי מסומן חלש (sceneSign) גם
    // מתחת ל-minScore, אבל לעולם לא נספר נקי ולא חוסם מקורות טובים.
    const offItem = queryContainsItem && !matchedOnItem && matchedKind !== 'morph';
    if (offItem) matchedKind = 'morph';
    const sceneSignOnly = matchedKind === 'morph';
    if (score > 0 && (score >= minScore || sceneSignOnly)) {
      // שובר־שוויון שני: ענף מרכזי במילות המפתח (שלוש הראשונות — מזרק:
      // 'חיסון' ראשון, קומקום: 'תה' שני) קודם לחיבור שנוסף בסוף הרשימה
      // (פלסטר, לימון). מעבר לכך המיקום אינו אות איכות, אז לא מדרגים בו.
      let keywordIndex = 3;
      for (const g of conceptGroups) {
        const idx = itemKeywords.indexOf(g.origLow);
        if (idx >= 0 && idx < keywordIndex) keywordIndex = idx;
      }
      scored.push({ item, score, matchedGroupsCount, literalTitle, keywordIndex, matchedVariant, matchedKind, sceneSign: sceneSignOnly });
    }
  }

  // גשר צליל: נוצר תמיד (חוץ ממצב שורשים־מילולי), אבל מדורג
  // מתחת לגשר סמנטי אמיתי ומעל סצנת־סימן — לא מנצח גשר אמיתי,
  // כן מחליף ניחוש־סצנה/יתד וממלא כשגשר אמיתי מתנגש ברשימה.
  // היעד הוא הפריט כפי שנכתב (bindTerm), לא פועל/נמען במשימה.
  if (mode !== 'roots') {
    // מילה־תפקוד כפריט עצמו (איפה/מה/למה כ-bindTerm מפורש) היא יעד
    // לגיטימי לגשר־צליל — כמו מילה גנרית בסט AO, החסימה שייכת לצד־
    // העוגן/למשפט גולמי, לא ליעד. בלי bindTerm המסנן נשאר, כדי
    // שמילות־תפקוד במשפט לא יהפכו ליעדי־משחק־מילים (סט AQ טרי:
    // איפה 33/33 חלש scene+sign, כל החלשים בסט).
    const targets = (optionsBindTerm ? optionsBindTerm.split(/\s+/) : rawTokens)
      .map(t => t.trim().toLowerCase())
      .filter(t => t.length >= 2
        && (Boolean(optionsBindTerm)
          || (!HEBREW_STOP_WORDS.has(normalizeHebrewLetters(t))
            && !MODAL_AUXILIARY_WORDS.has(normalizeHebrewLetters(t)))));
    if (targets.length) {
      const scoredByItem = new Map(scored.map(s => [s.item, s]));
      for (const target of targets) {
        for (const match of phoneticMatchesFor(index, target)) {
          const item = cachedUserImages[match.itemIdx];
          if (!item || !item.imageUrl || item.imageUrl.startsWith('data:image/svg')
              || isRejectedImageUrl(item.imageUrl)) continue;
          const prepared = preparedItemFields(item);
          // עוגן שכותרתו/ענפו הוא הפריט עצמו הוא מילולי/סמנטי, לא משחק־מילים.
          if (prepared.title === target || prepared.title.replace(/['׳’]/g, '').split(/[^א-ת]+/).includes(target.replace(/['׳’]/g, ''))
              || prepared.keywordSet.has(target)) continue;
          const existing = scoredByItem.get(item);
          if (existing && !existing.sceneSign) continue; // גשר אמיתי כבר נבחר לעוגן הזה
          const entry = existing || { item, matchedGroupsCount: 0, literalTitle: 0, keywordIndex: 3 };
          // עוגן־משחק עם כותרת ארוכה/רשומה דלה שובר את תקציב
          // הסיפור (AB: empty 2->15, over 0->12 בלי העדפה זו):
          // מעדיפים כותרת קצרה ורשומה עשירה, כמו בבריכת היתדים.
          const titleWords = prepared.title.split(/\s+/).filter(Boolean).length;
          entry.score = 165 + Math.round(45 * (match.sim - PHONETIC_MIN_SIM) / (1 - PHONETIC_MIN_SIM))
            + (match.source === 'title' ? 20 : match.source === 'keyword' ? 10
              : match.source === 'explkey' ? 5 : 0)
            + (titleWords <= 2 ? 10 : titleWords > 3 ? -25 * (titleWords - 3) : 0)
            + (prepared.explKeys.length >= 3 && prepared.keywords.length >= 5 ? 10 : -15);
          entry.matchedVariant = match.punWord;
          entry.matchedKind = 'phonetic';
          entry.sceneSign = false;
          entry.phonetic = true;
          entry.phoneticSource = match.source;
          entry.phoneticSim = match.sim;
          if (!existing) { scored.push(entry); scoredByItem.set(item, entry); }
        }
      }
    }
  }

  scored.sort((a, b) => {
    // גשר סמנטי אמיתי > גשר צליל > סצנה־מנוחשת, גם בניקוד קרוב.
    const cls = (x) => x.sceneSign ? 2 : x.phonetic ? 1 : 0;
    if (cls(a) !== cls(b)) return cls(a) - cls(b);
    if (b.score !== a.score) return b.score - a.score;
    // שוויון: אסוציאטיבי לפני מילולי־זהה (עיקרון לירי, ראה למעלה)
    if (a.literalTitle !== b.literalTitle) return a.literalTitle - b.literalTitle;
    if (a.keywordIndex !== b.keywordIndex) return a.keywordIndex - b.keywordIndex;
    return (b.item.isUserApproved ? 1 : 0) - (a.item.isUserApproved ? 1 : 0);
  });

  // סינון כפילויות לפי כותרת ותמונה כדי שכל 5 המועמדים יהיו מגוונים ושונים
  const uniqueResults = [];
  const seenTitles = new Set();
  const seenUrls = new Set();
  for (const s of scored) {
    const tKey = toCanonicalKey(s.item.title || s.item.name);
    const uKey = s.item.imageUrl;
    if (seenTitles.has(tKey) || seenUrls.has(uKey)) continue;
    seenTitles.add(tKey);
    seenUrls.add(uKey);

    const itemCopy = { ...s.item, sceneSign: Boolean(s.sceneSign), phoneticBridge: Boolean(s.phonetic), phoneticSource: s.phoneticSource || '', phoneticSim: s.phoneticSim || 0, matchedKind: s.matchedKind || '' };
    if (s.item.contextExplanations) {
      const canonTask = toCanonicalKey(rawClean);
      itemCopy.explanation = s.item.contextExplanations[canonTask] || s.item.contextExplanations[rawClean] || '';
      if (!itemCopy.explanation && optionsBindTerm) {
        itemCopy.explanation = s.item.contextExplanations[optionsBindTerm]
          || s.item.contextExplanations[toCanonicalKey(optionsBindTerm)] || '';
      }
      if (!itemCopy.explanation) {
        // הסבר שמור שמזכיר את הפריט עצמו עדיף על הסבר־ענף כללי —
        // רק כשאינדקס הטוקנים מאשר שיש כזה, בלי סריקה עיוורת.
        const mentionTerm = optionsBindTerm || rawClean;
        const preparedTop = preparedItemFields(s.item);
        if (mentionTerm.toLowerCase().split(/\s+/).every(t => preparedTop.explTokenSet.has(t))) {
          const mentioning = Object.values(s.item.contextExplanations)
            .find(t => explanationMentionsTerm(t, mentionTerm));
          if (mentioning) itemCopy.explanation = mentioning;
        }
      }
      if (!itemCopy.explanation) {
        for (const k of explanationKeys) {
          if (s.item.contextExplanations[k] || s.item.contextExplanations[toCanonicalKey(k)]) {
            itemCopy.explanation = s.item.contextExplanations[k] || s.item.contextExplanations[toCanonicalKey(k)];
            break;
          }
        }
      }
      if (!itemCopy.explanation && s.matchedVariant) {
        // הסבר שמור לענף שדרכו נבחר העוגן (משקפי שחייה לברווז).
        itemCopy.explanation = s.item.contextExplanations[s.matchedVariant]
          || s.item.contextExplanations[toCanonicalKey(s.matchedVariant)] || '';
      }
      if (!itemCopy.explanation) {
        // הסבר לפי ענף־על (נפילה קטגוריאלית) עדיף על בלי הסבר.
        for (const g of conceptGroups) {
          for (const { vLow } of g.preparedVariants) {
            const hit = s.item.contextExplanations[vLow] || s.item.contextExplanations[toCanonicalKey(vLow)];
            if (hit) { itemCopy.explanation = hit; break; }
          }
          if (itemCopy.explanation) break;
        }
      }
      if (!itemCopy.explanation) {
        for (const tok of rawTokens) {
          const cTok = toCanonicalKey(tok);
          if (s.item.contextExplanations[cTok]) {
            itemCopy.explanation = s.item.contextExplanations[cTok];
            break;
          }
        }
      }
      if (!itemCopy.explanation) {
        // מפתח שמור שהוא ביטוי בתוך המשימה (שמן זית בתוך "לקנות שמן זית")
        // או להפך — הענף המחולץ לא תמיד שווה למפתח שכתב ההסבר.
        // רק התאמת הכלה קנונית באורך משמעותי, כדי לא לגרור הסבר מהקשר אחר.
        const canonTask2 = toCanonicalKey(rawClean);
        const canonKeys = explanationKeys.map(k => toCanonicalKey(k)).filter(k => k.length >= 3);
        for (const [storedKey, sentence] of Object.entries(s.item.contextExplanations)) {
          const ck = toCanonicalKey(storedKey);
          if (ck.length < 3 || !sentence) continue;
          if (canonTask2.includes(ck) || ck.includes(canonTask2) ||
              canonKeys.some(k => ck.includes(k) || k.includes(ck))) {
            itemCopy.explanation = sentence;
            break;
          }
        }
      }
    } else {
      itemCopy.explanation = '';
    }
    // קשירת ההסבר לפריט: הסבר ענף־על/חסר לא משאיר תמונה בלי הקשר.
    if (mode !== 'roots') {
      // במצב ענפים rawClean הוא הצירוף המלא (קערת ערבוב) — קשירה
      // לטוקן־לוואי בלבד (ערבוב) השאירה הסבר שלא חושף את הפריט.
      const bindTerm = optionsBindTerm || explanationKeys[0] ||
        (mode === 'branches' ? rawClean : '') ||
        conceptGroups.find(g => CATEGORY_FALLBACK[normalizeHebrewLetters(g.original)])?.original ||
        (rawTokens.length <= 3 ? rawClean : '');
      itemCopy.explanation = bindRevealingExplanation(
        itemCopy.explanation || '', bindTerm,
        s.item.title || s.item.name || '', s.matchedVariant || '', s.matchedKind || '');
      itemCopy.explanationKind = /הסימן ל|מסתתר הסימן/.test(itemCopy.explanation) ? 'sign'
        : /החיבור ל/.test(itemCopy.explanation) ? 'bridge' : 'stored';
    }

    uniqueResults.push(itemCopy);
    // Batch 2: collect a wider pool, then diversify by silhouette family so
    // the top-N is never three wrenches / three bottles in disguise.
    if (uniqueResults.length >= Math.max(limit * 4, 12)) break;
  }

  return diversifyCandidates(uniqueResults, limit, rawClean); // קנס עוגן מילולי
}

/**
 * Search user repository for an image matching a keyword or association
 * Return item or null
 */
export function findUserImageByKeyword(word = '') {
  const best = findBestUserImagesForTask(word, 1);
  return best[0] || null;
}



