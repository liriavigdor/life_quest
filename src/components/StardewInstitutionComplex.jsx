import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  DoorOpen, 
  Sparkles, 
  Check, 
  Plus, 
  X, 
  Trash2, 
  Brain, 
  Compass,
  RotateCcw,
  Key,
  GitBranch,
  Layers,
  Dices,
  Lock,
  Unlock,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds } from '../utils/sound';
import { drawCompleteVillager } from '../utils/villagerRenderer';
import { 
  VectorAnchorToken,
  VECTOR_ANCHOR_TOKENS
} from './stardewArt/StardewVectorAssets';
import { BizarreStackingEngine, generatePegKeyword } from './stardewArt/BizarreStackingEngine';
import { BizarreStackingModal } from './stardewArt/BizarreStackingModal';
import { ComplexArchitectureSVG, ComplexLightingSVG } from './stardewArt/ComplexArchitecture';
import { StardewDoorsLayer, INTERIOR_DOORS_CONFIG } from './stardewArt/StardewDoors';
import { LociCumulativeQuizModal } from './LociCumulativeQuizModal';
import { LociItemInspectionModal } from './LociItemInspectionModal';
import { LociSurpriseCelebrationModal } from './LociSurpriseCelebrationModal';
import { QuickListInputModal } from './QuickListInputModal';
import { MnemonicStudioModal } from './MnemonicStudioModal';
import { authorWeaveStoryWithGemini } from '../utils/theAuthorStoryEngine';
import { logSessionEvent } from '../utils/sessionLogger';
import { subscribeToUserImages, findUserImageByKeyword } from '../utils/userImageRepository';
// (Legacy get5MnemonicAssociationsForTask removed to prevent destructive overwriting of curated stations)
import { generateDynamicFallbackCard } from '../utils/fallbackCard';
import { authorWeaveStory, hasEnumerationOnlyStory, hasBrokenAnchorName } from '../utils/theAuthorStoryEngine';
import { processTaskListChronologically, revealingExplanation } from '../utils/mnemonicPipelineOrchestrator';
import { isLiteralAnchor } from '../utils/candidateDiversity.js';
import { isRejectedImageUrl } from '../data/rejectedImages.js';
import { APP_VERSION, ENGINE_VERSION, loadPracticeStations, savePracticeStations, stripDerivedStationFields } from '../utils/engineVersion.js';
import { LOCI_DOOR_STAGES, LOCI_WORK_PRACTICE_ITEMS } from '../data/lociPracticeData';
import { DepositModal } from './DepositModal';
import { PhotoFrameModal } from './PhotoFrameModal';
import { AcronymChestModal } from './AcronymChestModal';
import { VintageRadioModal } from './VintageRadioModal';
import { MemoryHierarchyTreeModal } from './MemoryHierarchyTreeModal';
import { ActiveRecallLocker } from './ActiveRecallLocker';
import { ActiveRecallSingle } from './ActiveRecallSingle';
import { BizarreSortChallengeModal } from './BizarreSortChallengeModal';
import { getRetentionVisualBadge } from '../utils/spacedRepetitionEngine';
import { 
  getChamberForPosition, 
  HOUSE_CHAMBERS, 
  getStoredDeposits,
  LOCKER_POSITIONS,
  WALL_PHOTO_POSITIONS,
  CHEST_POSITIONS,
  RADIO_POSITIONS
} from '../utils/keyMethodStorage';
import {
  COMPLEX_PAD,
  COMPLEX_WORLD_W,
  COMPLEX_WORLD_H,
  resolveMove,
  snapToWalkable,
  buildRoute,
  computeCamera
} from '../utils/complexNavigation';
import { resolveImageUrl } from '../utils/imageUrl.js';

// Helper to detect if coordinates are resting on a thick woven Area Rug
const isOnAreaRug = (x, y) => {
  // The architectural shell is intentionally empty: no rugs exist.
  return false;
};

const ROOM_SEQUENCE = [
  { roomId: 'entry_foyer', roomName: 'חדר הכניסה (הנעה וציוד)', roomShortName: 'כניסה' },
  { roomId: 'left_store', roomName: 'אגף שמאל (דחוף)', roomShortName: 'אגף שמאל' },
  { roomId: 'main_hall', roomName: 'האולם המרכזי (בטיפול)', roomShortName: 'אולם מרכזי' },
  { roomId: 'right_sanctuary', roomName: 'היכל השלווה (שגרה צפון)', roomShortName: 'היכל שלווה' },
  { roomId: 'right_south', roomName: 'היכל השלווה הדרומי (ארכיון)', roomShortName: 'חדר דרומי' }
];

const DEFAULT_STATION_ANCHORS = ['משקפי שמש', 'טלפון', 'חולצה להחלפה', 'בקבוק מים', 'מפתחות לאוטו'];

// מיגרציית נתיבי תמונה בתחנות שמורות: "/staged_images/..." (מוחלט מהשורש,
// 404 תחת /life_quest/) -> "./staged_images/..." יחסי. מיושם בטעינה
// מ-localStorage ובבניית תחנות, כדי שהנתונים הקיימים ייטענו ויישמרו מתוקנים.
function normalizeStationImageUrls(stations) {
  if (!Array.isArray(stations)) return stations;
  const fix = (url) => (url ? resolveImageUrl(url) : url);
  return stations.map((st) => {
    if (!st || typeof st !== 'object') return st;
    return {
      ...st,
      imageUrl: fix(st.imageUrl),
      celebrationImage: fix(st.celebrationImage),
      candidates: Array.isArray(st.candidates)
        ? st.candidates.map((c) => (c && typeof c === 'object' ? { ...c, imageUrl: fix(c.imageUrl) } : c))
        : st.candidates
    };
  });
}

function buildCustomPracticeStations(input = DEFAULT_STATION_ANCHORS, forcedStory = null) {
  let storyResult = null;
  let customGrandStory = forcedStory;

  // Handle both { stations: [...] } from Gemini AND [...] array of curated objects from curateListWithAi!
  const rawStations = Array.isArray(input)
    ? (typeof input[0] === 'object' && input[0] !== null ? input : null)
    : (input && Array.isArray(input.stations) ? input.stations : null);

  if (rawStations) {
    storyResult = {
      stations: rawStations.map((s, i) => ({
        order: i + 1,
        itemTitle: s.title || s.originalItem || s.itemTitle || `פריט ${i + 1}`,
        coreConcept: s.coreConcept || s.title || '',
        card: s.card || s,
        associationWord: s.associationWord || s.card?.name || s.title,
        hasRepositoryImage: Boolean(s.hasRepositoryImage ?? (s.imageUrl && !s.imageUrl.startsWith('data:image/svg'))),
        isUserApproved: Boolean(s.isUserApproved),
        candidates: Array.isArray(s.candidates) ? s.candidates : [],
        currentCandidateIndex: typeof s.currentCandidateIndex === 'number' ? s.currentCandidateIndex : 0,
        imageUrl: s.imageUrl,
        isLoading: Boolean(s.isLoading),
        explanation: s.explanation || s.story || '',
        roomSensoryGuidedPrompt: s.story || `${s.associationWord || s.title} בארמון`,
        roomQuote: s.story || `${s.associationWord || s.title} בארמון`
      })),
      grandFinaleStory: (input && input.grandFinaleStory) || forcedStory || '',
      headline: 'סיפור הדרך של הארמון (AI Live Engine) 📜✨'
    };
    customGrandStory = (input && input.grandFinaleStory) || forcedStory;
  } else {
    // נתיב יחיד: כותרות בלבד אינן נשלפות כאן ממאגר מקביל. התחנות נבנות
    // כשלד ומחושבות בנתיב השליפה היחיד (processTaskListChronologically).
    const titles = (Array.isArray(input) ? input : []).filter(t => typeof t === 'string' && t.trim());
    storyResult = {
      stations: titles.map((t, i) => ({
        order: i + 1, itemTitle: t, coreConcept: t, card: null,
        associationWord: t, hasRepositoryImage: false, isUserApproved: false,
        candidates: [], currentCandidateIndex: 0, imageUrl: '', isLoading: true,
        explanation: '', roomSensoryGuidedPrompt: '', roomQuote: ''
      })),
      grandFinaleStory: '',
      headline: 'סיפור הדרך של הארמון'
    };
    customGrandStory = forcedStory;
  }

  if (!storyResult?.stations) return LOCI_WORK_PRACTICE_ITEMS;

  const initialStorySig = storyResult.stations
    .map(st => st.associationWord || st.card?.name || st.itemTitle || '')
    .filter(Boolean)
    .join(' | ');

  return normalizeStationImageUrls(storyResult.stations.map((st, idx) => {
    const room = ROOM_SEQUENCE[idx] || ROOM_SEQUENCE[ROOM_SEQUENCE.length - 1];
    const isLastIndex = idx === storyResult.stations.length - 1;
    const finalGrand = customGrandStory || storyResult.grandFinaleStory;
    const srcObj = Array.isArray(input) && typeof input[idx] === 'object' ? input[idx] : null;
    const candidates = st.candidates || srcObj?.candidates || [];
    const currentCandidateIndex = typeof st.currentCandidateIndex === 'number'
      ? st.currentCandidateIndex
      : (typeof srcObj?.currentCandidateIndex === 'number' ? srcObj.currentCandidateIndex : 0);

    let finalImageUrl = st.imageUrl;
    let finalCandidates = candidates;
    let finalAssocWord = st.associationWord || st.card?.name || st.itemTitle;
    let finalEmoji = st.card?.emoji || srcObj?.emoji || st.celebrity?.emoji || '📌';
    let finalStory = srcObj?.story || st.roomSensoryGuidedPrompt;

    // Self-healing: תחנה בלי תמונה אמיתית מקבלת עוגן מהמאגר — אבל
    // לעולם לא עוגן מילולי־זהה למשימה (עיקרון לירי) ולא על חשבון
    // הסבר קיים: החלפה רק אם ההסבר החדש תקין או שאין הסבר קיים.
    let finalExplanation = st.explanation || srcObj?.explanation || '';
    if (!st.isLoading && !srcObj?.userChosenAnchor
      && (!finalImageUrl || finalImageUrl.startsWith('data:image/svg') || isRejectedImageUrl(finalImageUrl)
        || (st.itemTitle === 'ביצים' && finalImageUrl.includes('360')))) {
      const match = findUserImageByKeyword(st.itemTitle);
      if (match && match.imageUrl && !match.imageUrl.startsWith('data:image/svg')
        && !isRejectedImageUrl(match.imageUrl)
        && !isLiteralAnchor({ title: match.title }, st.itemTitle)) {
        const matchExplanation = revealingExplanation(match.title, st.itemTitle, match.explanation);
        if (!finalExplanation || matchExplanation) {
          finalImageUrl = match.imageUrl;
          finalAssocWord = match.title;
          if (matchExplanation) finalExplanation = matchExplanation;
          if (!finalCandidates || finalCandidates.length === 0) {
            finalCandidates = [{
              anchorName: match.title,
              imageUrl: match.imageUrl,
              emoji: match.emoji || '⭐',
              explanation: matchExplanation
            }];
          }
        }
      }
    }

    return {
      id: `loci-custom-${idx + 1}`,
      order: idx + 1,
      roomId: room.roomId,
      roomName: room.roomName,
      roomShortName: room.roomShortName,
      title: st.itemTitle,
      coreConcept: st.coreConcept || srcObj?.coreConcept || st.itemTitle,
      hasRepositoryImage: Boolean(finalImageUrl && !finalImageUrl.startsWith('data:image/svg')),
      isUserApproved: Boolean(st.isUserApproved || srcObj?.isUserApproved),
      candidates: finalCandidates,
      currentCandidateIndex,
      emoji: finalEmoji,
      associationWord: finalAssocWord,
      story: finalStory,
      explanation: finalExplanation,
      roomQuote: finalStory || st.roomQuote,
      memoryAnchor: `עוגן ${idx + 1}: ${st.itemTitle}`,
      hint: finalStory,
      imageUrl: finalImageUrl,
      isLoading: Boolean(st.isLoading),
      grandFinaleStory: finalGrand || '',
      _engineVersion: srcObj?._engineVersion || (Array.isArray(input) ? undefined : input?._engineVersion),
      _generation: srcObj?._generation ?? (Array.isArray(input) ? undefined : input?.generationId),
      userChosenAnchor: Boolean(srcObj?.userChosenAnchor),
      totalStations: storyResult.stations.length,
      isLastStation: isLastIndex,
      _storySignature: customGrandStory ? initialStorySig : '',
      celebrationTitle: isLastIndex ? (storyResult.headline || 'סיום המסלול 📜✨') : `תחנה ${idx + 1}: ${st.itemTitle}`,
      celebrationSubtitle: isLastIndex ? 'משפט הזיכרון המזוקק שנחרט לנצח:' : finalStory,
      celebrationImage: finalImageUrl,
      quote: isLastIndex ? finalGrand : (finalStory || st.roomQuote)
    };
  }));
}

export function StardewInstitutionComplex({
  building,
  catalogItem,
  onClose,
  villagerLook = {},
  currentOutfit = 'autumn_sweater',
  onSwitchToCabin
}) {
  const isGym = building?.type === 'gym' || catalogItem?.id === 'gym' || catalogItem?.renderType === 'gym' || building?.id === 'gym';

  // Persistent storage key
  const storageKey = `lifequest_institution_complex_loci_${building?.gx || 0}_${building?.gy || 0}`;

  // Clean loci state - empty by default for the user to edit their own visual anchors
  const [lociData, setLociData] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }

    const initialGymItems = [
      { id: '1', text: 'טלפון', completed: false },
      { id: '2', text: 'משקפי שמש', completed: false },
      { id: '3', text: 'חולצה להחלפה', completed: false },
      { id: '4', text: 'בקבוק מים', completed: false },
      { id: '5', text: 'משקולת', completed: false },
      { id: '6', text: 'תיק אימון', completed: false }
    ];

    return {
      fixedLoci: {
        shop_counter: { id: 'shop_counter', name: isGym ? 'דלפק הציוד והקבלה' : 'דלפק החנות והקופה', icon: isGym ? 'dumbbell' : 'scroll', title: '', note: '', lastCultivated: null },
        shelf_top: { id: 'shelf_top', name: isGym ? 'לוקר עליון ומדף ציוד' : 'מדף עליון בחנות', icon: isGym ? 'backpack' : 'potion', title: '', note: '', lastCultivated: null },
        shelf_bottom: { id: 'shelf_bottom', name: isGym ? 'מדף משקולות תחתון' : 'מדף תחתון בחנות', icon: isGym ? 'dumbbell' : 'bread', title: '', note: '', lastCultivated: null },
        produce_bin: { id: 'produce_bin', name: isGym ? 'ארגז כדורי כוח ומגבות' : 'ארגז תוצרת טרייה', icon: isGym ? 'shield' : 'wheat', title: '', note: '', lastCultivated: null },
        notice_board: { 
          id: 'notice_board', 
          name: isGym ? 'לוח תוכניות ורשימת אימון' : 'לוח מודעות ומגדל זיכרון', 
          icon: 'book', 
          title: isGym ? 'ציוד אימון (אבא)' : 'רשימת אימון (אבא)', 
          items: initialGymItems
        },
        grand_hearth: { id: 'grand_hearth', name: isGym ? 'אח החימום וההתאוששות' : 'אח האבן המרכזית', icon: 'star', title: '', note: '', lastCultivated: null },
        community_carpet: { id: 'community_carpet', name: isGym ? 'משטח המתיחות והתרגילים' : 'השטיח העגול בסלון', icon: 'compass', title: '', note: '', lastCultivated: null },
        tea_table: { id: 'tea_table', name: isGym ? 'שולחן תה התאוששות וחלבון' : 'שולחן המפגש והתה', icon: 'coffee', title: '', note: '', lastCultivated: null },
        golden_altar: { id: 'golden_altar', name: isGym ? 'במת הניצחונות והמדליות' : 'מזבח הזהב והקריסטל', icon: 'gem', title: '', note: '', lastCultivated: null },
        shrine_benches: { id: 'shrine_benches', name: isGym ? 'ספסלי מנוחה ונשימה' : 'ספסלי הקטיפה בהיכל', icon: 'shield', title: '', note: '', lastCultivated: null }
      },
      bizarreStackConfig: {
        activePresetId: isGym ? 'gym_dad' : 'gym_dad',
        activeTitle: isGym ? 'ציוד אימון כושר של אבא 🏋️' : 'רשימת מגדל זיכרון אישי',
        items: initialGymItems,
        targetLocus: 'shelf_top'
      },
      customAnchors: []
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(lociData));
    } catch (e) {
      console.error(e);
    }
  }, [lociData, storageKey]);

  // Active Locus Editor Modal
  const [editingLocusKey, setEditingLocusKey] = useState(null);
  const [locusFormIcon, setLocusFormIcon] = useState('key');
  const [locusFormTitle, setLocusFormTitle] = useState('');
  const [locusFormNote, setLocusFormNote] = useState('');
  const [locusFormUrgency, setLocusFormUrgency] = useState('yellow');
  const [locusFormBizarreStory, setLocusFormBizarreStory] = useState('');

  // Custom Bizarre Stacking Manager Modal
  const [isStackingModalOpen, setIsStackingModalOpen] = useState(false);

  const handleUpdateStackConfig = (newCfg) => {
    setLociData(prev => ({
      ...prev,
      bizarreStackConfig: {
        ...(prev.bizarreStackConfig || {}),
        ...newCfg
      }
    }));
    showToast('מגדל הזיכרון עודכן בהצלחה! ⚡');
  };

  // Notice board new item
  const [newBoardItem, setNewBoardItem] = useState('');

  // Custom Anchor Modal
  const [isAddingCustomAnchor, setIsAddingCustomAnchor] = useState(false);
  const [customFormIcon, setCustomFormIcon] = useState('key');
  const [customFormTitle, setCustomFormTitle] = useState('');
  const [customFormNote, setCustomFormNote] = useState('');

  const [toastMessage, setToastMessage] = useState('');
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2400);
  };

  // Player Positioning & Real-time Canvas Rendering
  const playerPosRef = useRef({ x: 555, y: 510 });
  const isWalkingRef = useRef(false);
  const facingLeftRef = useRef(false);
  const walkCycleRef = useRef(0);
  const heldKeysRef = useRef(new Set());
  const destinationMarkerRef = useRef(null);
  const playerTargetRef = useRef(null);
  const routeRef = useRef([]);
  const animationFrameRef = useRef(null);
  const canvasRef = useRef(null);

  const villagerLookRef = useRef(villagerLook);
  useEffect(() => { villagerLookRef.current = villagerLook; }, [villagerLook]);

  const currentOutfitRef = useRef(currentOutfit);
  useEffect(() => { currentOutfitRef.current = currentOutfit; }, [currentOutfit]);

  // Key Method State (שיטת המפתחות)
  const [selectedLociItem, setSelectedLociItem] = useState(null);
  const lastAutoOpenedPhotoRoomRef = useRef(null);
  const [discoveredPhotoRooms, setDiscoveredPhotoRooms] = useState(() => {
    try {
      const saved = localStorage.getItem('lifequest_discovered_photos');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const markPhotoDiscovered = (roomId) => {
    if (!roomId) return;
    setDiscoveredPhotoRooms((prev) => {
      if (prev.includes(roomId)) return prev;
      const updated = [...prev, roomId];
      try {
        localStorage.setItem('lifequest_discovered_photos', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
  };
  const [celebrationData, setCelebrationData] = useState(null);
  const prevChamberRef = useRef('entry_foyer');
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [selectedWallPhotoRoom, setSelectedWallPhotoRoom] = useState(null);
  const [isHierarchyTreeOpen, setIsHierarchyTreeOpen] = useState(false);
  const [modalTargetRoom, setModalTargetRoom] = useState(null);
  const [storedDeposits, setStoredDeposits] = useState(() => getStoredDeposits());
  const [inspectingLockerData, setInspectingLockerData] = useState(null);
  const [inspectingChestData, setInspectingChestData] = useState(null);
  const [isRadioModalOpen, setIsRadioModalOpen] = useState(false);
  const [selectedRadioRoom, setSelectedRadioRoom] = useState(null);
  const [isRoomChallengeOpen, setIsRoomChallengeOpen] = useState(false);
  const [isQuickListModalOpen, setIsQuickListModalOpen] = useState(false);
  const [isMnemonicStudioOpen, setIsMnemonicStudioOpen] = useState(false);
  const [activePracticeStations, setActivePracticeStations] = useState(() => {
    const { stations, stale } = loadPracticeStations();
    if (stations && stations.length > 0) {
      // תחנות מגרסת מנוע ישנה מוצגות זמנית ומתרפאות באפקט למטה —
      // חישוב מחדש מהכותרות בנתיב השליפה היחיד, בלי ניקוי cache ידני.
      return normalizeStationImageUrls(stations).map(st => ({ ...st, _staleEngine: stale }));
    }
    return buildCustomPracticeStations(DEFAULT_STATION_ANCHORS);
  });

  // טוקן־דור של הרשימה הפעילה: עדכון (Pass1/Pass2/healing) מדור ישן
  // לא דורס רשימה חדשה שהמשתמש כבר החליף אליה.
  const listGenerationRef = useRef(activePracticeStations[0]?._generation ?? 0);

  // ריפוי נתונים ישנים: אי־התאמת גרסת מנוע (או שלד כותרות) => שליפה מחדש.
  // בחירת עוגן מפורשת של המשתמש נשמרת; כל השאר נגזר מהמנוע הנוכחי.
  useEffect(() => {
    const needsHealing = activePracticeStations.some(st => st?._staleEngine || st?.isLoading || st?._healingFailed);
    if (!needsHealing) return;
    const titles = activePracticeStations.map(st => st.title || st.itemTitle).filter(Boolean);
    if (titles.length === 0) return;
    const healingGeneration = listGenerationRef.current;
    let cancelled = false;
    const isCurrent = () => !cancelled && listGenerationRef.current === healingGeneration;
    const attemptHealing = async (attempt) => {
      try {
        const result = await processTaskListChronologically(titles, { generationId: healingGeneration });
        if (!isCurrent()) return;
        if (!result?.stations?.length) throw new Error('healing produced no stations');
        const rebuilt = buildCustomPracticeStations(result.stations);
        const healed = rebuilt.map((st, i) => {
          const prev = activePracticeStations[i];
          // בחירת משתמש נשמרת רק אם התמונה עוברת את שער האיכות —
          // תמונה פסולה לא שורדת healing רק כי המשתמש בחר אותה פעם.
          if (prev?.userChosenAnchor && prev.imageUrl
            && !prev.imageUrl.startsWith('data:image/svg')
            && !isRejectedImageUrl(prev.imageUrl)) {
            return { ...st, associationWord: prev.associationWord, imageUrl: prev.imageUrl,
              celebrationImage: prev.imageUrl, explanation: prev.explanation || st.explanation,
              userChosenAnchor: true, isLoading: false, _healingFailed: false };
          }
          return { ...st, isLoading: false, _healingFailed: false };
        });
        setActivePracticeStations(healed);
        savePracticeStations(healed);
      } catch (err) {
        if (!isCurrent()) return;
        // כשל healing לא נבלע בשקט: ניסיון נוסף אחד, ואז סימון
        // מפורש על התחנות + הודעה — הטעינה הבאה תנסה שוב (stale).
        console.error(`Station healing failed (attempt ${attempt + 1}):`, err);
        if (attempt < 1) {
          attemptHealing(attempt + 1);
          return;
        }
        setActivePracticeStations((prev) => {
          if (listGenerationRef.current !== healingGeneration) return prev;
          const marked = prev.map(st => ({ ...st, _healingFailed: true }));
          savePracticeStations(marked);
          return marked;
        });
        showToast('ריפוי התחנות נכשל — ננסה שוב בטעינה הבאה ⚠️');
      }
    };
    attemptHealing(0);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // עדכון מהמאגר רק לתחנה שבאמת חסרה תמונה אמיתית — לעולם לא
  // החלפת עוגן קיים במילולי־זהה למשימה בלי קנס (העקיפה שנסגרה),
  // לא דריסת בחירת משתמש, ולא פגיעה בהסבר קיים.
  useEffect(() => {
    const unsubscribe = subscribeToUserImages(() => {
      setActivePracticeStations((prev) => {
        let changed = false;
        const refreshed = prev.map((st) => {
          const title = st.title || st.itemTitle || '';
          const needsHealing = !st.imageUrl || st.imageUrl.startsWith('data:image/svg')
            || isRejectedImageUrl(st.imageUrl)
            || (title === 'ביצים' && st.imageUrl.includes('360'));
          if (!needsHealing || st.userChosenAnchor || st.isLoading) return st;
          const matchedUserImg = findUserImageByKeyword(title);
          if (!matchedUserImg?.imageUrl || matchedUserImg.imageUrl.startsWith('data:image/svg')
            || isRejectedImageUrl(matchedUserImg.imageUrl)
            || st.imageUrl === matchedUserImg.imageUrl
            || isLiteralAnchor({ title: matchedUserImg.title }, title)) {
            return st;
          }
          const matchExplanation = revealingExplanation(matchedUserImg.title, title, matchedUserImg.explanation);
          if (st.explanation && !matchExplanation) return st;
          changed = true;
          return {
            ...st,
            imageUrl: matchedUserImg.imageUrl,
            celebrationImage: matchedUserImg.imageUrl,
            associationWord: matchedUserImg.title,
            explanation: matchExplanation || st.explanation || '',
            story: matchExplanation || st.story || '',
            hasRepositoryImage: true,
            isUserApproved: true
          };
        });
        if (!changed) return prev;
        try {
          savePracticeStations(refreshed);
        } catch (_) {}
        return refreshed;
      });
    });
    return unsubscribe;
  }, []);

  // Dynamic Journey Story for the active palace practice (Hybrid: Gemini Live Author + instant deterministic fallback)
  // סיפור נגזר תמיד מהעוגנים הנוכחיים, במנוע אחד (theAuthor). לא נשמר.
  const fallbackPalaceStory = useMemo(() => {
    if (activePracticeStations.some(st => st?.isLoading || st?._staleEngine)) return '';
    return authorWeaveStory(activePracticeStations) || '';
  }, [activePracticeStations]);

  const anchorSignature = useMemo(() => {
    return (activePracticeStations || [])
      .map(st => st?.associationWord || st?.title || '')
      .filter(Boolean)
      .join(' | ');
  }, [activePracticeStations]);

  // סיפור AI נשמר עם חתימת העוגנים שיצרה אותו ומוצג רק כשהיא תואמת
  // לעוגנים הנוכחיים — סיפור מרשימה קודמת לא דורס את המקומי החדש.
  const [aiPalaceStory, setAiPalaceStoryState] = useState({ story: '', signature: '' });
  const setAiPalaceStory = (story, signature = anchorSignature) =>
    setAiPalaceStoryState({ story: story || '', signature: story ? signature : '' });

  useEffect(() => {
    if (!activePracticeStations || activePracticeStations.length < 2) {
      setAiPalaceStory('');
      return;
    }
    // ממתינים לסיום הטעינה הכרונולוגית של כל התחנות לפני אריגת הסיפור
    if (activePracticeStations.some(st => st?.isLoading)) {
      return;
    }
    // אם הרשימה הגיעה זה עתה מצינור הסינרגיה עם סיפור שנארג במיוחד עבורה, משתמשים בו מיד
    const prewoven = activePracticeStations[0]?.grandFinaleStory;
    // סיפור prewoven לא עוקף את שער המנייה/שם־שבור רק כי הגיע מהצינור:
    // סיפור Gemini ישן עם מניית־עם לא יוצג שוב (2026-12-22 לילה).
    if (prewoven && !hasEnumerationOnlyStory(prewoven) && !hasBrokenAnchorName(prewoven)
      && activePracticeStations[0]?._engineVersion === ENGINE_VERSION && activePracticeStations[0]?._storySignature === anchorSignature) {
      setAiPalaceStory(prewoven);
      return;
    }

    let cancelled = false;
    // Debounce קצר של 1.2 שניות כדי שהחלפות מהירות ברצף לא יציפו את ה-API ויחטפו 429
    const timerId = setTimeout(() => {
      authorWeaveStoryWithGemini(activePracticeStations).then((woven) => {
        if (!cancelled && woven) {
          setAiPalaceStory(woven);
          logSessionEvent({
            type: 'story_updated',
            story: woven,
            anchors: activePracticeStations.map(st => st?.associationWord || st?.title || '').filter(Boolean)
          }).catch(() => {});
        }
      }).catch(() => {});
    }, 1200);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [anchorSignature]);

  const grandPalaceStory = (aiPalaceStory.signature === anchorSignature && aiPalaceStory.story) || fallbackPalaceStory;

  // Stardew Valley Proximity Discovery State:
  // Contents of lockers and wall frames remain concealed until the player approaches!
  const [nearObjectId, setNearObjectId] = useState(null);
  const nearObjectIdRef = useRef(null);
  const [hoveredObjectId, setHoveredObjectId] = useState(null);

  const roomItemsForChallenge = useMemo(() => {
    if (!inspectingLockerData?.deposits) return [];
    const list = [];
    inspectingLockerData.deposits.forEach(d => {
      if (d.type === 'list' && Array.isArray(d.items)) {
        d.items.forEach(it => list.push(it));
      } else if (d.itemName) {
        list.push({ id: d.id, name: d.itemName });
      }
    });
    return list;
  }, [inspectingLockerData]);

  useEffect(() => {
    const handleUpdate = () => setStoredDeposits(getStoredDeposits());
    window.addEventListener('lifequest_deposits_updated', handleUpdate);
    return () => window.removeEventListener('lifequest_deposits_updated', handleUpdate);
  }, []);

  // Controlled Cognitive Interior Progression:
  // Starts with only Room 1 (entry_foyer) unlocked and 100% lit.
  // All other rooms are dimmed by 65% behind physical closed 2.5D wooden doors.
  // Mastering Room 1 unlocks door_c3, lifts the darkness veil, and illuminates the Grand Hall.
  const interiorMasteryKey = `lifequest_interior_mastery_${building?.id || 'main'}`;
  const [interiorMastery, setInteriorMastery] = useState(() => {
    try {
      const saved = localStorage.getItem(interiorMasteryKey);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {
      unlockedRooms: ['entry_foyer', 'main_hall', 'left_store', 'right_sanctuary', 'right_south'],
      masteredRooms: [],
      doors: {
        door_c3: false,
        door_c1: false,
        door_c2: false,
        door_east_south: false
      }
    };
  });

  const doorsRef = useRef(interiorMastery.doors);
  useEffect(() => {
    doorsRef.current = interiorMastery.doors;
    try {
      localStorage.setItem(interiorMasteryKey, JSON.stringify(interiorMastery));
    } catch (e) {
      console.error(e);
    }
  }, [interiorMastery, interiorMasteryKey]);

  // Active quiz state for unlocking doors via fast Active Recall Check
  const [activeQuizDoor, setActiveQuizDoor] = useState(null);

  const handleDoorClick = (door, isLocked) => {
    if (!isLocked) {
      showToast(`דלת ${door.toRoomName} פתוחה לרווחה ✨`);
      return;
    }
    setActiveQuizDoor(door);
  };

  const handlePassDoorQuiz = (door) => {
    sounds.playLevelUp?.();
    try {
      confetti({
        particleCount: 140,
        spread: 85,
        origin: { y: 0.55 }
      });
    } catch (e) {}

    // Map door to the surprise celebration item for the current active practice list
    const doorToSurpriseItem = {
      door_c3: activePracticeStations.find(i => i.order === 1),
      door_c1: activePracticeStations.find(i => i.order === 2),
      door_c2: activePracticeStations.find(i => i.order === 3),
      door_east_south: activePracticeStations.find(i => i.order === 4),
      vault_master: activePracticeStations.find(i => i.order === 5) || activePracticeStations[activePracticeStations.length - 1]
    };
    const surpriseItem = doorToSurpriseItem[door.id];
    if (surpriseItem) {
      setCelebrationData(surpriseItem);
    }

    if (door.id === 'vault_master') {
      showToast('גאונות! הושלמה כל שרשרת ארמון הזיכרון! 🏆👑✨');
      setActiveQuizDoor(null);
      return;
    }

    setInteriorMastery(prev => {
      const nextDoors = { ...prev.doors, [door.id]: false };
      const nextUnlocked = Array.from(new Set([...prev.unlockedRooms, door.toRoom]));
      const nextMastered = Array.from(new Set([...prev.masteredRooms, door.requiredRoom]));
      return {
        doors: nextDoors,
        unlockedRooms: nextUnlocked,
        masteredRooms: nextMastered
      };
    });

    showToast(`שליטה ב${door.fromRoomName} אומתה! דלת ${door.toRoomName} נפתחה והחדר הואר במלואו 💡`);
    setActiveQuizDoor(null);
  };

  const handleResetLociProgress = () => {
    sounds.playTap?.();
    setInteriorMastery({
      unlockedRooms: ['entry_foyer'],
      masteredRooms: [],
      doors: {
        door_c3: false,
        door_c1: false,
        door_c2: false,
        door_east_south: false
      }
    });
    setDiscoveredPhotoRooms([]);
    try {
      localStorage.removeItem('lifequest_discovered_photos');
    } catch (_) {}
    showToast('החדרים ננעלו מחדש! כעת ניתן לתרגל שוב את שרשרת הזיכרון מתחילתה 🏰🔒');
  };

  // Autonomous Behind-the-Scenes Memory Engine (Progressive Chronological Streaming)
  const handleGenerateQuickList = (parsedItems, generationId = null) => {
    sounds.playLevelUp?.();
    const generation = generationId ?? parsedItems?.generationId ?? (listGenerationRef.current + 1);
    listGenerationRef.current = generation;
    const newStations = buildCustomPracticeStations(parsedItems)
      .map(st => ({ ...st, _generation: generation }));
    setActivePracticeStations(newStations);
    setAiPalaceStory('');
    try {
      savePracticeStations(newStations);
    } catch (_) {}

    const allChambers = ['entry_foyer', 'main_hall', 'left_store', 'right_sanctuary', 'right_south'];
    setInteriorMastery({
      unlockedRooms: allChambers,
      masteredRooms: [],
      doors: {
        door_c3: false,
        door_c1: false,
        door_c2: false,
        door_east_south: false
      }
    });
    // כל המסגרות מתחילות מוסתרות ונחשפות רק כשהדמות מתקרבת אליהן (הפתעה + קושי רצוי + טעינה ברקע!)
    setDiscoveredPhotoRooms([]);
    try {
      localStorage.setItem('lifequest_discovered_photos', JSON.stringify([]));
    } catch (_) {}

    const readyCount = newStations.filter(s => !s.isLoading).length;
    showToast(readyCount < newStations.length
      ? `תחנה #1 מוכנה! צא לדרך — שאר החדרים נטענים ברקע 🏰✨`
      : `הרשימה שובצה אוטומטית ב-${newStations.length} חדרי הבית! צא לדרך 🏰💡`
    );
  };

  // עדכון חי של תחנות כשהן מסיימות להיטען כרונולוגית ברקע — רק
  // מהדור הנוכחי; עדכון מרשימה ישנה נזרק.
  const handleStreamStationUpdate = (resolvedStation, idx, _allStations, generationId = null) => {
    if (!resolvedStation) return;
    const generation = generationId ?? resolvedStation._generation ?? null;
    if (generation !== null && generation !== listGenerationRef.current) return;
    setActivePracticeStations((prev) => {
      if (generation !== null && generation !== listGenerationRef.current) return prev;
      const updated = prev.map((st, i) => {
        if (i !== idx && st.order !== resolvedStation.order) return st;
        if (st.userChosenAnchor) return st;
        const img = resolveImageUrl(resolvedStation.imageUrl || st.imageUrl);
        const assoc = resolvedStation.associationWord || st.associationWord;
        const exp = resolvedStation.explanation || resolvedStation.story || '';
        return {
          ...st,
          isLoading: false,
          coreConcept: resolvedStation.coreConcept || st.coreConcept,
          associationWord: assoc,
          imageUrl: img,
          celebrationImage: img,
          emoji: resolvedStation.emoji || st.emoji,
          explanation: exp,
          story: exp,
          roomQuote: exp || st.roomQuote,
          hint: exp || st.hint,
          hasRepositoryImage: Boolean(img && !img.startsWith('data:image/svg')),
          candidates: Array.isArray(resolvedStation.candidates) ? resolvedStation.candidates : st.candidates,
          currentCandidateIndex: typeof resolvedStation.currentCandidateIndex === 'number' ? resolvedStation.currentCandidateIndex : 0
        };
      });
      try {
        savePracticeStations(updated);
      } catch (_) {}
      return updated;
    });
  };

  // עדכון סופי של הסיפור המלא לאחר שכל התחנות הסתיימו ברקע
  const handleAllStationsReady = (finalPayload, generationId = null) => {
    const generation = generationId ?? finalPayload?.generationId ?? null;
    if (generation !== null && generation !== listGenerationRef.current) return;
    if (finalPayload?.grandFinaleStory) {
      const sig = (finalPayload.stations || [])
        .map(st => st?.associationWord || st?.title || '').filter(Boolean).join(' | ');
      setAiPalaceStory(finalPayload.grandFinaleStory, sig);
    }
  };

  // חשיפה ופתיחה אוטומטית של תמונת הקיר ב-Full Display ברגע שהדמות מתקרבת למסגרת (Proximity Auto Full Display)
  useEffect(() => {
    if (nearObjectId && nearObjectId.startsWith('photo_')) {
      const roomId = nearObjectId.replace('photo_', '');
      const lociItem = activePracticeStations.find(item => item.roomId === roomId) || LOCI_WORK_PRACTICE_ITEMS.find(item => item.roomId === roomId);
      const photoDeposit = storedDeposits.find(d => d.roomId === roomId && d.type === 'photo');
      const activeItem = lociItem || photoDeposit;

      if (roomId && activeItem && !activeItem.isLoading) {
        if (!discoveredPhotoRooms.includes(roomId)) {
          markPhotoDiscovered(roomId);
        }
        if (lastAutoOpenedPhotoRoomRef.current !== roomId) {
          lastAutoOpenedPhotoRoomRef.current = roomId;
          heldKeysRef.current.clear();
          playerTargetRef.current = null;
          routeRef.current = [];
          sounds.playTap?.();
          setSelectedLociItem(activeItem);
        }
      }
    } else {
      // כשהדמות מתרחקת מהמסגרת מאפסים את המעקב כדי שתוכל להיפתח שוב אם תחזור
      lastAutoOpenedPhotoRoomRef.current = null;
    }
  }, [nearObjectId, activePracticeStations, storedDeposits, discoveredPhotoRooms]);

  // Update station image when client uploads custom image or AI regenerates
  const handleUpdateStationImage = (targetItem, rawNewImageUrl, newAssociationWord = null) => {
    if (!targetItem || !rawNewImageUrl) return;
    const newImageUrl = resolveImageUrl(rawNewImageUrl);
    setActivePracticeStations((prev) => {
      const updated = prev.map((st) => {
        if (st.id === targetItem.id || st.title === targetItem.title || st.order === targetItem.order) {
          return {
            ...st,
            imageUrl: newImageUrl,
            celebrationImage: newImageUrl,
            userChosenAnchor: true,
            ...(newAssociationWord ? { associationWord: newAssociationWord } : {})
          };
        }
        return st;
      });
      try {
        savePracticeStations(updated);
      } catch (_) {}
      return updated;
    });

    if (selectedLociItem && (selectedLociItem.id === targetItem.id || selectedLociItem.title === targetItem.title)) {
      setSelectedLociItem((prev) => prev ? { 
        ...prev, 
        imageUrl: newImageUrl, 
        celebrationImage: newImageUrl,
        ...(newAssociationWord ? { associationWord: newAssociationWord } : {})
      } : null);
    }
    if (celebrationData && (celebrationData.id === targetItem.id || celebrationData.title === targetItem.title)) {
      setCelebrationData((prev) => prev ? { 
        ...prev, 
        imageUrl: newImageUrl, 
        celebrationImage: newImageUrl,
        ...(newAssociationWord ? { associationWord: newAssociationWord } : {})
      } : null);
    }
    showToast(`התמונה עודכנה ושובצה בחדר ובמאגר האישי שלך! 📸✨`);
  };



  // Full-screen responsive fit scale
  const stageRef = useRef(null);
  const worldRef = useRef(null);
  const [fitScale, setFitScale] = useState(1);

  // Dynamically calculate scale to fit the entire structure inside the screen
  useEffect(() => {
    const updateScale = () => {
      if (stageRef.current) {
        const sw = stageRef.current.clientWidth;
        const sh = stageRef.current.clientHeight;
        if (sw > 0 && sh > 0) {
          const scale = Math.min((sw - 16) / COMPLEX_WORLD_W, (sh - 16) / COMPLEX_WORLD_H);
          setFitScale(Math.max(0.35, scale));
        }
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    const ro = new ResizeObserver(updateScale);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => {
      window.removeEventListener('resize', updateScale);
      ro.disconnect();
    };
  }, []);

  // Keyboard navigation event listeners
  useEffect(() => {
    const validKeys = new Set([
      'KeyW', 'KeyS', 'KeyA', 'KeyD',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
    ]);

    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (selectedLociItem || celebrationData) return;

      if (e.code === 'Space' || e.code === 'Enter') {
        checkProximityInteraction();
        return;
      }

      if (e.code === 'Escape') {
        if (editingLocusKey || isAddingCustomAnchor) {
          setEditingLocusKey(null);
          setIsAddingCustomAnchor(false);
        } else {
          onClose();
        }
        return;
      }

      if (validKeys.has(e.code)) {
        e.preventDefault();
        heldKeysRef.current.add(e.code);
        // Manual keyboard cancels mouse click routing immediately
        playerTargetRef.current = null;
        routeRef.current = [];
        if (destinationMarkerRef.current) {
          destinationMarkerRef.current.active = false;
        }
      }
    };

    const handleKeyUp = (e) => {
      if (validKeys.has(e.code)) {
        heldKeysRef.current.delete(e.code);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [editingLocusKey, isAddingCustomAnchor, onClose, selectedLociItem, celebrationData]);

  // Responsive fluid Click-to-move pathfinding + keyboard navigation
  const handleFloorClick = (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / fitScale;
    const clickY = (e.clientY - rect.top) / fitScale;

    const snapped = snapToWalkable(clickX, clickY, doorsRef.current);
    if (!snapped) return;

    const cur = playerPosRef.current;
    const route = buildRoute(cur, snapped, doorsRef.current);
    if (route && route.length > 0) {
      destinationMarkerRef.current = {
        x: snapped.x,
        y: snapped.y,
        createdAt: performance.now(),
        active: true
      };
      playerTargetRef.current = route.shift();
      routeRef.current = route;
    }
  };

  // Continuous 60fps Autonomous Physics & Canvas Rendering Engine
  useEffect(() => {
    let isCancelled = false;
    let lastTime = performance.now();
    let lastProximityTime = 0;

    const loop = (time) => {
      if (isCancelled) return;

      const rawDt = (time - lastTime) / 1000;
      lastTime = time;
      const dt = Math.min(0.04, Math.max(0.001, rawDt));

      const curPos = playerPosRef.current;
      const heldKeys = heldKeysRef.current;
      const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      const walkSpeed = 235; // Agile, fluid Stardew pace (px/sec)

      // 1. KEYBOARD NAVIGATION
      if (heldKeys.size > 0 && !isTyping) {
        let kdx = 0;
        let kdy = 0;

        if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) kdy -= 1;
        if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) kdy += 1;
        if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) kdx -= 1;
        if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) kdx += 1;

        if (kdx !== 0 || kdy !== 0) {
          const len = Math.hypot(kdx, kdy);
          const stepDist = walkSpeed * dt;
          const vx = (kdx / len) * stepDist;
          const vy = (kdy / len) * stepDist;

          const next = resolveMove(curPos, vx, vy, doorsRef.current);

          if (kdx < 0) facingLeftRef.current = true;
          else if (kdx > 0) facingLeftRef.current = false;

          playerPosRef.current = next;
          isWalkingRef.current = true;
          walkCycleRef.current += Math.PI * 2 * 2.0 * dt;

          // Village exit check
          if (next.x >= 550 && next.x <= 640 && next.y >= 570) {
            showToast('יציאה לכפר 🍃');
            setTimeout(() => onClose(), 160);
          }
        } else {
          isWalkingRef.current = false;
        }
      } 
      // 2. CLICK-TO-MOVE PATHFINDING
      else if (playerTargetRef.current) {
        const target = playerTargetRef.current;
        const dx = target.x - curPos.x;
        const dy = target.y - curPos.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 6) {
          playerPosRef.current = { x: target.x, y: target.y };
          if (routeRef.current.length > 0) {
            playerTargetRef.current = routeRef.current.shift();
          } else {
            playerTargetRef.current = null;
            isWalkingRef.current = false;
            if (destinationMarkerRef.current) {
              destinationMarkerRef.current.active = false;
            }
            if (target.x >= 550 && target.x <= 640 && target.y >= 570) {
              showToast('יציאה לכפר 🍃');
              setTimeout(() => onClose(), 160);
            }
          }
        } else {
          const stepDist = Math.min(dist, walkSpeed * dt);
          const vx = (dx / dist) * stepDist;
          const vy = (dy / dist) * stepDist;

          const next = resolveMove(curPos, vx, vy, doorsRef.current);

          if (dx < 0) facingLeftRef.current = true;
          else if (dx > 0) facingLeftRef.current = false;

          if (next.x === curPos.x && next.y === curPos.y) {
            if (routeRef.current.length > 0) {
              playerTargetRef.current = routeRef.current.shift();
            } else {
              playerTargetRef.current = null;
              isWalkingRef.current = false;
              if (destinationMarkerRef.current) {
                destinationMarkerRef.current.active = false;
              }
            }
          } else {
            playerPosRef.current = next;
            isWalkingRef.current = true;
            walkCycleRef.current += Math.PI * 2 * 2.0 * dt;
          }
        }
      } else {
        isWalkingRef.current = false;
      }

      // 2.5 STARDEW PROXIMITY DISCOVERY (Throttled to 180ms to avoid React re-render thrashing!)
      if (time - lastProximityTime > 180) {
        lastProximityTime = time;
        const px = playerPosRef.current.x;
        const py = playerPosRef.current.y;
        let closestNear = null;
        let minD = 65;

        for (const [roomId, pos] of Object.entries(WALL_PHOTO_POSITIONS)) {
          const d = Math.hypot(px - pos.x, py - (pos.y + 60));
          if (d < minD) {
            minD = d;
            closestNear = `photo_${roomId}`;
          }
        }

        if (closestNear !== nearObjectIdRef.current) {
          nearObjectIdRef.current = closestNear;
          setNearObjectId(closestNear);
        }
      }

      // 3. CANVAS DRAWING (Guaranteed single draw per frame, zero ghosts)
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // A. Draw Destination Marker
        const marker = destinationMarkerRef.current;
        if (marker && marker.active) {
          const elapsed = (time - marker.createdAt) / 1000;
          if (elapsed < 2.0) {
            const alpha = Math.max(0, 1 - elapsed / 2.0);
            const pulse = Math.sin(elapsed * 9) * 2.5;
            ctx.save();
            ctx.translate(marker.x, marker.y);

            // Pulsing golden ring
            ctx.beginPath();
            ctx.ellipse(0, 0, 18 + pulse, 9 + pulse * 0.5, 0, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.85})`;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([4, 3]);
            ctx.lineDashOffset = -elapsed * 18;
            ctx.stroke();

            // Inner soft glow
            ctx.beginPath();
            ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(253, 224, 71, ${alpha * 0.3})`;
            ctx.fill();

            // Center spark
            ctx.beginPath();
            ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
            ctx.fill();

            ctx.restore();
          } else {
            marker.active = false;
          }
        }

        // B. Draw Player Character (Normal Villager)
        const p = playerPosRef.current;
        const currentChamber = getChamberForPosition(p.x, p.y)?.id || 'entry_foyer';

        // Character movement tracking
        if (prevChamberRef.current !== currentChamber) {
          prevChamberRef.current = currentChamber;
        }

        // Draw Standard Villager (No metamorphosis, no trail)
        drawCompleteVillager(ctx, {
          cx: p.x,
          cy: p.y,
          scale: 1.72,
          outfit: currentOutfitRef.current,
          facingLeft: facingLeftRef.current,
          isWalking: isWalkingRef.current,
          walkCycle: walkCycleRef.current % (Math.PI * 2),
          look: villagerLookRef.current,
          timestamp: time,
          onRug: false
        });
      }

      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      isCancelled = true;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [onClose]);

  // Physical stations / loci inside the 4 chambers
  const STATIONS = {
    shop_counter: { x: 140, y: 340, name: 'דלפק החנות', locusKey: 'shop_counter' },
    shelf_top: { x: 250, y: 220, name: 'מדף עליון בחנות', locusKey: 'shelf_top' },
    shelf_bottom: { x: 250, y: 320, name: 'מדף תחתון בחנות', locusKey: 'shelf_bottom' },
    produce_bin: { x: 100, y: 520, name: 'ארגז תוצרת', locusKey: 'produce_bin' },
    notice_board: { x: 340, y: 200, name: 'לוח מודעות ורשימות', locusKey: 'notice_board' },
    grand_hearth: { x: 630, y: 110, name: 'אח האבן המרכזית', locusKey: 'grand_hearth' },
    community_carpet: { x: 630, y: 240, name: 'השטיח העגול בסלון', locusKey: 'community_carpet' },
    tea_table: { x: 630, y: 310, name: 'שולחן המפגש', locusKey: 'tea_table' },
    golden_altar: { x: 1000, y: 200, name: 'מזבח הזהב והקריסטל', locusKey: 'golden_altar' },
    shrine_benches: { x: 1000, y: 420, name: 'ספסלי הקטיפה בהיכל', locusKey: 'shrine_benches' },
    exit_door: { x: 630, y: 615, name: 'יציאה לכפר', locusKey: null }
  };

  const getNearestStation = () => {
    let nearest = null;
    let minDist = 75;
    const p = playerPosRef.current;

    Object.entries(STATIONS).forEach(([key, loc]) => {
      const dist = Math.hypot(p.x - loc.x, p.y - loc.y);
      if (dist < minDist) {
        minDist = dist;
        nearest = { key, ...loc, dist };
      }
    });

    return nearest;
  };

  const checkProximityInteraction = () => {
    const near = nearObjectIdRef.current;
    if (near) {
      if (near.startsWith('locker_')) {
        const roomId = near.replace('locker_', '');
        const pos = LOCKER_POSITIONS[roomId];
        const roomDeposits = storedDeposits.filter(d => d.roomId === roomId && d.type !== 'photo');
        sounds.playTap?.();
        if (roomDeposits.length > 0) {
          setInspectingLockerData({
            roomId,
            roomName: pos?.name || 'ארונית רשימות',
            deposits: roomDeposits
          });
        } else {
          setModalTargetRoom({ id: roomId, name: pos?.name || 'ארונית רשימות' });
          setIsDepositModalOpen(true);
        }
        return;
      }

      if (near.startsWith('photo_')) {
        const roomId = near.replace('photo_', '');
        const lociItem = activePracticeStations.find(item => item.roomId === roomId) || LOCI_WORK_PRACTICE_ITEMS.find(item => item.roomId === roomId);
        const photoDeposit = storedDeposits.find(d => d.roomId === roomId && d.type === 'photo');
        const activeItem = lociItem || photoDeposit;
        sounds.playTap?.();
        setSelectedLociItem(activeItem);
        return;
      }

      if (near.startsWith('chest_')) {
        const roomId = near.replace('chest_', '');
        const pos = CHEST_POSITIONS[roomId];
        const chestDeposit = storedDeposits.find(d => d.roomId === roomId && d.type === 'chest');
        sounds.playTap?.();
        if (chestDeposit) {
          setInspectingChestData({
            roomId,
            roomName: pos?.name || 'תיבת ראשי תיבות',
            deposit: chestDeposit
          });
        } else {
          setModalTargetRoom({ id: roomId, name: pos?.name || 'תיבת ראשי תיבות' });
          setIsDepositModalOpen(true);
        }
        return;
      }

      if (near.startsWith('radio_')) {
        const roomId = near.replace('radio_', '');
        const pos = RADIO_POSITIONS[roomId];
        sounds.playTap?.();
        setSelectedRadioRoom({ id: roomId, name: pos?.name || 'רדיו וינטג\'' });
        setIsRadioModalOpen(true);
        return;
      }
    }

    const nearest = getNearestStation();
    if (!nearest) return;
    if (nearest.key === 'exit_door') {
      onClose();
    } else {
      openLocusEditor(nearest.locusKey);
    }
  };

  const openLocusEditor = (locusKey) => {
    sounds.playTap?.();
    const current = lociData.fixedLoci[locusKey];
    if (current) {
      setLocusFormIcon(current.icon || 'key');
      setLocusFormTitle(current.title || '');
      setLocusFormNote(current.note || '');
      setLocusFormUrgency(current.urgency || (locusKey === 'shelf_top' || locusKey === 'shop_counter' ? 'red' : (locusKey === 'grand_hearth' || locusKey === 'community_carpet' ? 'yellow' : 'green')));
      setLocusFormBizarreStory(current.bizarreStory || (locusKey === 'shelf_top' ? (lociData.bizarreStory || 'משקפי השמש נפלו לתוך האבק ופתאום הטלפון צעק מתוך המגף...') : ''));
      setEditingLocusKey(locusKey);
    }
  };

  const handleSaveLocus = (e) => {
    e?.preventDefault();
    if (!editingLocusKey) return;
    sounds.playTap?.();

    setLociData(prev => ({
      ...prev,
      bizarreStory: (editingLocusKey === 'shelf_top' && locusFormBizarreStory.trim()) ? locusFormBizarreStory.trim() : (prev.bizarreStory || ''),
      fixedLoci: {
        ...prev.fixedLoci,
        [editingLocusKey]: {
          ...prev.fixedLoci[editingLocusKey],
          icon: locusFormIcon,
          title: locusFormTitle.trim(),
          note: locusFormNote.trim(),
          urgency: locusFormUrgency,
          bizarreStory: locusFormBizarreStory.trim(),
          lastCultivated: new Date().toISOString().split('T')[0]
        }
      }
    }));

    setEditingLocusKey(null);
    showToast('עוגן ויזואלי וסיפור עודכנו בהצלחה ✓');
  };

  const handleCultivateLocus = () => {
    if (!editingLocusKey) return;
    sounds.playTap?.();
    const today = new Date().toISOString().split('T')[0];
    setLociData(prev => ({
      ...prev,
      fixedLoci: {
        ...prev.fixedLoci,
        [editingLocusKey]: {
          ...prev.fixedLoci[editingLocusKey],
          lastCultivated: today
        }
      }
    }));
    showToast('עוגן זה רוענן בזיכרון (חזרתיות פעילה) 🧠✨');
  };

  const handleClearLocus = () => {
    if (!editingLocusKey) return;
    sounds.playTap?.();
    setLociData(prev => ({
      ...prev,
      fixedLoci: {
        ...prev.fixedLoci,
        [editingLocusKey]: {
          ...prev.fixedLoci[editingLocusKey],
          title: '',
          note: '',
          lastCultivated: null
        }
      }
    }));
    setEditingLocusKey(null);
    showToast('העוגן פונה מהמיקום ✓');
  };

  const handleToggleBoardItem = (idx) => {
    sounds.playTap?.();
    setLociData(prev => {
      const items = [...(prev.fixedLoci.notice_board?.items || [])];
      if (items[idx]) {
        items[idx].completed = !items[idx].completed;
      }
      return {
        ...prev,
        fixedLoci: {
          ...prev.fixedLoci,
          notice_board: {
            ...prev.fixedLoci.notice_board,
            items
          }
        }
      };
    });
  };

  const handleAddBoardItem = (e) => {
    e?.preventDefault();
    if (!newBoardItem.trim()) return;
    sounds.playTap?.();
    setLociData(prev => {
      const items = [...(prev.fixedLoci.notice_board?.items || [])];
      items.push({ id: Date.now().toString(), text: newBoardItem.trim(), completed: false });
      return {
        ...prev,
        fixedLoci: {
          ...prev.fixedLoci,
          notice_board: {
            ...prev.fixedLoci.notice_board,
            items
          }
        }
      };
    });
    setNewBoardItem('');
  };

  const handleRemoveBoardItem = (idx) => {
    sounds.playTap?.();
    setLociData(prev => {
      const items = (prev.fixedLoci.notice_board?.items || []).filter((_, i) => i !== idx);
      return {
        ...prev,
        fixedLoci: {
          ...prev.fixedLoci,
          notice_board: {
            ...prev.fixedLoci.notice_board,
            items
          }
        }
      };
    });
  };

  const handleClearBoardItems = () => {
    sounds.playTap?.();
    setLociData(prev => ({
      ...prev,
      fixedLoci: {
        ...prev.fixedLoci,
        notice_board: {
          ...prev.fixedLoci.notice_board,
          items: []
        }
      }
    }));
    showToast('לוח הפריטים נוקה ✓');
  };

  const handleLoadGymPreset = () => {
    sounds.playTap?.();
    setLociData(prev => ({
      ...prev,
      fixedLoci: {
        ...prev.fixedLoci,
        notice_board: {
          ...prev.fixedLoci.notice_board,
          title: 'רשימת אימון (כושר)',
          items: [
            { id: '1', text: 'טלפון', completed: false },
            { id: '2', text: 'משקפי שמש', completed: false },
            { id: '3', text: 'חולצה להחלפה', completed: false },
            { id: '4', text: 'בקבוק מים', completed: false }
          ]
        }
      }
    }));
    showToast('רשימת האימון נטענה אל מגדל הזיכרון! 🏋️');
  };

  const handleAddCustomAnchor = (e) => {
    e?.preventDefault();
    if (!customFormTitle.trim()) return;
    sounds.playTap?.();
    const newA = {
      id: Date.now().toString(),
      x: Math.round(playerPosRef.current.x),
      y: Math.round(playerPosRef.current.y),
      icon: customFormIcon,
      title: customFormTitle.trim(),
      note: customFormNote.trim(),
      lastCultivated: new Date().toISOString().split('T')[0]
    };
    setLociData(prev => ({
      ...prev,
      customAnchors: [...prev.customAnchors, newA]
    }));
    setCustomFormTitle('');
    setCustomFormNote('');
    setIsAddingCustomAnchor(false);
    showToast('עוגן ויזואלי חדש הוצב ברצפה 📌');
  };

  const handleRemoveCustomAnchor = (id) => {
    sounds.playTap?.();
    setLociData(prev => ({
      ...prev,
      customAnchors: prev.customAnchors.filter(a => a.id !== id)
    }));
    showToast('העוגן הוסר ✓');
  };

  // Active anchors count
  const activeCount = Object.values(lociData.fixedLoci).filter(l => l.title?.trim()).length + lociData.customAnchors.length;

  const activeStackItems = (lociData.bizarreStackConfig?.items || []).filter(item => !item.completed);
  const activePeg = generatePegKeyword(activeStackItems);



  return (
    <div className="stardew-void-viewport" onClick={() => {
      setEditingLocusKey(null);
      setIsAddingCustomAnchor(false);
    }}>
      {/* 1. Minimal Stardew Top HUD Bar — Zero Gratuitous Stimuli */}
      <header className="stardew-top-hud" onClick={e => e.stopPropagation()}>
        <div className="stardew-hud-left" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button 
            className="stardew-exit-pill-btn" 
            onClick={onClose}
            title="יציאה חזרה לחצר הכפר (Esc)"
          >
            <DoorOpen size={16} />
            <span>יציאה אל הכפר 🍃</span>
          </button>
          
          <div className="stardew-room-indicator">
            <span className="room-cottage-icon">{isGym ? '🏋️' : '🏛️'}</span>
            <span className="room-indicator-title">
              {isGym ? 'היכל הכושר והאימון' : (building?.customName || catalogItem?.name || 'מתחם הבית')}
            </span>
          </div>

          {/* Controlled Cognitive Interior Progression HUD badge */}
          <div className="interior-mastery-hud-pill" title="התקדמות קוגניטיבית מבוקרת בחלל הבית">
            <Lock size={13} className="text-amber" />
            <span>חדרים מוארים: {interiorMastery.unlockedRooms.length}/5</span>
          </div>

          {/* Sync Version Badge in Bold Black */}
          <div 
            title="מספר גרסה לתיאום וסנכרון בין המחשבים"
            style={{
              backgroundColor: '#ffffff',
              border: '2px solid #000000',
              color: '#000000',
              fontWeight: 900,
              fontSize: '0.86rem',
              padding: '3px 10px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              fontFamily: 'Rubik, sans-serif'
            }}
          >
            <span style={{ color: '#000000' }}>גרסה:</span>
            <strong style={{ color: '#000000', fontSize: '0.92rem' }}>{APP_VERSION}</strong>
          </div>

          <button
            onClick={handleResetLociProgress}
            title="נעילת החדרים מחדש לתרגול חוזר של שיטת Loci עם אבא"
            style={{
              background: 'rgba(245, 158, 11, 0.18)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#fef08a',
              borderRadius: '10px',
              padding: '4px 10px',
              fontSize: '0.78rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontWeight: 'bold',
              transition: 'all 0.15s ease'
            }}
          >
            <RotateCcw size={13} />
            <span>נעל חדרים לתרגול חוזר 🔒</span>
          </button>

          {grandPalaceStory && activePracticeStations.length > 0 && discoveredPhotoRooms.length >= activePracticeStations.length && (
            <button
              onClick={() => {
                const last = activePracticeStations[activePracticeStations.length - 1];
                if (last) setCelebrationData({ ...last, isLastStation: true });
              }}
              title="פתח שוב את סיפור הדרך של הרשימה"
              style={{
                background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
                border: '1.5px solid #a78bfa',
                color: '#ffffff',
                borderRadius: '10px',
                padding: '4px 14px',
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 800,
                boxShadow: '0 2px 10px rgba(124, 58, 237, 0.4)',
                transition: 'all 0.15s ease'
              }}
            >
              <span>📜 סיפור הדרך</span>
            </button>
          )}

          <button
            onClick={() => {
              setActiveQuizDoor({
                id: 'vault_master',
                name: 'מבחן אמן ארמון הזיכרון',
                fromRoomName: 'כל 5 החדרים',
                toRoomName: 'הסיפור המושלם'
              });
            }}
            title="בחינה מסכמת על כל התמונות בסדר מבולבל — בדוק שסיפור הדרך נחרט בזיכרון"
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: '1.5px solid #34d399',
              color: '#ffffff',
              borderRadius: '10px',
              padding: '4px 14px',
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 800,
              boxShadow: '0 2px 10px rgba(16, 185, 129, 0.4)',
              transition: 'all 0.15s ease'
            }}
          >
            <Brain size={15} />
            <span>מבחן זיכרון מסכם 🧠🏆</span>
          </button>

          <button
            onClick={() => setIsQuickListModalOpen(true)}
            title="הזן רשימה אישית — המערכת תשבץ אותה אוטומטית בחדרים"
            style={{
              background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.4), rgba(180, 83, 9, 0.6))',
              border: '1.5px solid #f59e0b',
              color: '#fef08a',
              borderRadius: '10px',
              padding: '4px 14px',
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 800,
              boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
              transition: 'all 0.15s ease'
            }}
          >
            <Sparkles size={14} className="text-amber-400" />
            <span>הזן רשימה לשינון 📝</span>
          </button>
        </div>
      </header>


      {/* 3. Floating Notification Toast */}
      {toastMessage && (
        <div className="stardew-toast-banner animate-bounce-gentle" onClick={e => e.stopPropagation()}>
          <Sparkles size={16} className="text-amber" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 3. The Grand Multi-Chamber Burrow Complex Stage (Vector-Crafted!) */}
      <div 
        ref={stageRef}
        className="stardew-complex-stage"
        onClick={e => {
          e.stopPropagation();
          handleFloorClick(e);
        }}
      >
        <div 
          ref={worldRef} 
          className="complex-structure-frame"
          style={{ transform: `scale(${fitScale})` }}
        >
          <ComplexArchitectureSVG />


        {/* --- PLACED CUSTOM USER ANCHORS --- */}
        {lociData.customAnchors.map((anchor) => (
          <div 
            key={anchor.id}
            className="complex-placed-anchor"
            style={{ left: `${anchor.x - 16}px`, top: `${anchor.y - 16}px` }}
            onClick={(e) => {
              e.stopPropagation();
              handleRemoveCustomAnchor(anchor.id);
            }}
            title={`${anchor.title}: ${anchor.note} (לחץ להסרה)`}
          >
            <div className="anchor-icon-circle">
              <VectorAnchorToken icon={anchor.icon} size={20} />
            </div>
            <span className="anchor-title-chip">{anchor.title}</span>
          </div>
        ))}

        {/* --- IN-ROOM AUTHENTIC WALL PICTURE FRAMES (EMBEDDED COTTAGE DECOR) --- */}
        {Object.entries(WALL_PHOTO_POSITIONS).map(([roomId, pos]) => {
          const lociItem = activePracticeStations.find(item => item.roomId === roomId);
          const photoDeposit = storedDeposits.find(d => d.roomId === roomId && d.type === 'photo');
          // Always guarantee the exact 5 items requested for Loci Memory Palace practice
          const activeItem = lociItem || photoDeposit;
          const isNear = nearObjectId === `photo_${roomId}` || hoveredObjectId === `photo_${roomId}`;
          const isStationLoading = Boolean(activeItem?.isLoading);
          const isDiscovered = !isStationLoading && (discoveredPhotoRooms.includes(roomId) || nearObjectId === `photo_${roomId}`);
          const stationImageUrl = activeItem?.imageUrl || activeItem?.celebrationImage || activeItem?.candidates?.[0]?.imageUrl || '';
          const isDraftStation = Boolean(activeItem?.isDraftAnchor || activeItem?.imageStatus === 'placeholder_spec_only' || !stationImageUrl || stationImageUrl.startsWith('data:image/svg') || /placeholder/i.test(stationImageUrl));
          const srsBadge = (activeItem && isDiscovered) ? getRetentionVisualBadge(activeItem) : null;

          return (
            <div
              key={`wall-photo-${roomId}`}
              className="in-room-wall-picture-frame"
              style={{
                position: 'absolute',
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                zIndex: 18,
                transform: 'translate(-50%, -50%)',
                cursor: isStationLoading ? 'wait' : 'pointer',
                transition: 'transform 0.18s ease'
              }}
              onMouseEnter={() => setHoveredObjectId(`photo_${roomId}`)}
              onMouseLeave={() => setHoveredObjectId(null)}
              onClick={(e) => {
                e.stopPropagation();
                sounds.playTap?.();
                if (isStationLoading) {
                  showToast('העוגן לחדר זה נטען כעת ברקע... בעוד רגע מוכן! ⏳');
                  return;
                }
                markPhotoDiscovered(roomId);
                setSelectedLociItem(activeItem);
              }}
              title={isStationLoading
                ? `טוען עוגן זיכרון לחדר ברקע... ⏳`
                : isDiscovered 
                  ? `תמונת ארמון הזיכרון: ${activeItem?.order ? `${activeItem.order}. ` : ''}${activeItem?.title} ${activeItem?.emoji || ''} ${srsBadge?.label ? `[${srsBadge.label}]` : ''} — לחץ לצפייה מוגדלת ולמידה`
                  : `תמונה מוסתרת — התקרב עם הדמות כדי לחשוף את העוגן! ❓`}
            >
              {/* Authentic 2.5D Wooden Beveled Picture Frame (original 84x60 — לירי: הגודל היה טוב) */}
              <div
                style={{
                  width: '84px',
                  height: '60px',
                  backgroundColor: isDiscovered ? '#3b1c09' : '#27272a',
                  border: isNear 
                    ? '2.5px solid #fbbf24' 
                    : (srsBadge?.borderColor ? `2px solid ${srsBadge.borderColor}` : (isDiscovered ? '2px solid #d97706' : '2px solid #71717a')),
                  borderRadius: '6px',
                  boxShadow: isNear 
                    ? '0 4px 14px rgba(0, 0, 0, 0.8), 0 0 16px rgba(245, 158, 11, 0.6)' 
                    : (srsBadge?.glow || '0 3px 8px rgba(0, 0, 0, 0.55)'),
                  padding: '3px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'all 0.18s ease'
                }}
              >
                {/* SRS Status Indicator Badge */}
                {srsBadge?.status === 'due' && (
                  <div style={{
                    position: 'absolute',
                    top: '2px',
                    right: '3px',
                    fontSize: '11px',
                    zIndex: 25,
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.9))'
                  }} title="מועד לשליפה פעילה!">🔔</div>
                )}
                {srsBadge?.status === 'mastered' && (
                  <div style={{
                    position: 'absolute',
                    top: '2px',
                    right: '3px',
                    fontSize: '10px',
                    zIndex: 25,
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.9))'
                  }} title="מקובע היטב בזיכרון">🌟</div>
                )}
                {/* Inner Frame */}
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    border: isDiscovered ? '1px solid #b45309' : '1px solid #52525b',
                    borderRadius: '3px',
                    overflow: 'hidden',
                    position: 'relative',
                    backgroundColor: isDiscovered ? '#0f172a' : '#3f3f46',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {isDiscovered && isDraftStation ? (
                    <div style={{
                      width: '100%', height: '100%', backgroundColor: '#451a03',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      gap: '2px', color: '#fef3c7', userSelect: 'none', padding: '3px', textAlign: 'center'
                    }}>
                      <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>{activeItem?.emoji || '📌'}</span>
                      <span style={{ fontSize: '0.62rem', fontWeight: 900, lineHeight: 1.15 }}>{activeItem?.associationWord || activeItem?.title}</span>
                      <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#fbbf24', border: '1px solid #f59e0b', borderRadius: '6px', padding: '1px 4px' }}>טיוטה — תמונה ממתינה</span>
                    </div>
                  ) : isDiscovered ? (
                    <>
                      <img
                        src={resolveImageUrl(stationImageUrl)}
                        alt={activeItem?.title}
                        referrerPolicy="no-referrer"
                        loading="eager"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: activeItem?.objectPosition || 'center center',
                          display: 'block'
                        }}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = generateDynamicFallbackCard(activeItem?.title || 'עוגן זיכרון');
                        }}
                      />
                      {/* Gentle Oil-Painting Glaze */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(135deg, rgba(255,255,255,0.15) 0%, rgba(0,0,0,0.1) 100%)',
                          pointerEvents: 'none'
                        }}
                      />
                    </>
                  ) : (
                    /* Gray Mystery Placeholder with Question Mark */
                    <div style={{
                      width: '100%',
                      height: '100%',
                      backgroundColor: '#27272a',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#a1a1aa',
                      userSelect: 'none'
                    }}>
                      <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#e4e4e7', textShadow: '0 2px 4px rgba(0,0,0,0.6)' }}>❓</span>
                      <span style={{ fontSize: '0.55rem', fontWeight: 700, color: '#a1a1aa', marginTop: '-2px' }}>לחץ לגילוי</span>
                    </div>
                  )}
                </div>
              </div>
              {isDiscovered && activeItem && (
                <div style={{
                  marginTop: '3px', width: '84px', backgroundColor: 'rgba(15,23,42,0.94)',
                  border: '1.5px solid #d97706', borderRadius: '6px', padding: '2px 3px',
                  color: '#fef3c7', textAlign: 'center', boxShadow: '0 3px 10px rgba(0,0,0,0.6)'
                }}>
                  <div style={{ fontSize: '0.62rem', fontWeight: 900, lineHeight: 1.2, overflowWrap: 'break-word' }}>
                    {activeItem.order ? `${activeItem.order}. ` : ''}{activeItem.title}
                  </div>
                  {activeItem.associationWord && (
                    <div style={{ fontSize: '0.58rem', fontWeight: 700, color: '#fde047', lineHeight: 1.2, overflowWrap: 'break-word' }}>
                      עוגן: {activeItem.associationWord}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}



        {/* Canvas for Character Motion (Player + Villager NPCs!) */}
        <canvas 
          ref={canvasRef} 
          width={COMPLEX_WORLD_W} 
          height={COMPLEX_WORLD_H} 
          className="complex-player-canvas"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 30
          }}
        />

        {/* Dynamic 2.5D Physical Wooden Doors installed at every interior corridor */}
        <StardewDoorsLayer 
          doorsState={interiorMastery.doors} 
          onDoorClick={handleDoorClick} 
        />

        {/* Dynamic Warm Ambient Lamplight Pools with 65% Darkness Veil over locked chambers */}
        <ComplexLightingSVG unlockedRooms={interiorMastery.unlockedRooms} />

        {/* Bottom Exit Doorway Notch */}
        <div 
          className="complex-doorway-notch"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          title="מפתן היציאה לחצר הכפר"
        >
          <div className="doorway-welcome-mat">
            <span>יציאה לכפר 🍃</span>
          </div>
        </div>
        </div>
      </div>

      {/* 4. Controls Footer Bar */}
      <footer className="stardew-controls-hint">
        <span>🎮 תנועה: חיצים / WASD / לחיצה בעכבר</span>
        <span>• עריכת עוגן: לחץ על כל חפץ או מקש רווח בקרבתו</span>
        <span>• הוספת עוגן ברצפה: סמל מצפן בסרגל העליון</span>
      </footer>

      {/* =========================================================
          CLEAN VECTOR LOCUS EDITOR MODAL (NO EMOJIS, NO PREACHING)
          ========================================================= */}
      {editingLocusKey && (
        <div className="anchor-modal-backdrop" onClick={() => setEditingLocusKey(null)}>
          <div className="anchor-dialog-card glass-card" onClick={e => e.stopPropagation()}>
            <div className="dialog-header">
              <div className="dialog-title-wrap">
                <div className="dialog-vector-icon-badge">
                  <VectorAnchorToken icon={locusFormIcon} size={28} />
                </div>
                <div>
                  <h3>{lociData.fixedLoci[editingLocusKey]?.name}</h3>
                  <span className="dialog-sub">משבצת עוגן ויזואלי במרחב הזיכרון</span>
                </div>
              </div>
              <button className="close-mini-btn" onClick={() => setEditingLocusKey(null)}>
                <X size={18} />
              </button>
            </div>

            {/* If Notice Board: Clean Pinboard with items */}
            {editingLocusKey === 'notice_board' ? (
              <div className="notice-board-clean-editor">
                {/* Mnemonic Engine Banner */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.7), rgba(67, 56, 202, 0.35))',
                  border: '1px solid rgba(129, 140, 248, 0.45)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.82rem',
                  color: '#e0e7ff'
                }}>
                  <Sparkles size={16} style={{ color: '#fbbf24', flexShrink: 0 }} />
                  <span>
                    <strong>מנוע השרשרת האסוציאטיבית פעיל!</strong> הפריטים נערמים עקום זה על גבי זה כמגדל ביזארי מעל מדף החנות כדי לחקוק אותם בזיכרון.
                  </span>
                </div>

                <div className="clean-items-list">
                  {(lociData.fixedLoci.notice_board?.items || []).map((item, idx) => (
                    <div 
                      key={item.id || idx}
                      className={`clean-item-row ${item.completed ? 'is-done' : ''}`}
                      onClick={() => handleToggleBoardItem(idx)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                        <div className="item-chk">
                          {item.completed && <Check size={14} className="text-emerald" />}
                        </div>
                        <span className="item-txt">{item.text}</span>
                      </div>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveBoardItem(idx);
                        }}
                        style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                        title="מחק פריט"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  {(lociData.fixedLoci.notice_board?.items || []).length === 0 && (
                    <p className="empty-sub">הלוח ריק. הוסף רשומות, מטרות או דברים לזכור למטה.</p>
                  )}
                </div>

                <form onSubmit={handleAddBoardItem} className="add-board-form">
                  <input 
                    type="text" 
                    value={newBoardItem}
                    onChange={e => setNewBoardItem(e.target.value)}
                    placeholder="הוסף פריט / משימה ללוח..."
                    autoFocus
                  />
                  <button type="submit" className="add-sub-btn">
                    <Plus size={16} />
                    <span>הוסף</span>
                  </button>
                </form>

                {/* Preset Actions */}
                <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleLoadGymPreset}
                    style={{
                      background: 'rgba(245, 158, 11, 0.18)',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                      color: '#fef3c7',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <span>🏋️ טען אימון כושר של אבא</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearBoardItems}
                    style={{
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      color: '#fca5a5',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '0.78rem',
                      cursor: 'pointer'
                    }}
                  >
                    נקה הכל
                  </button>
                </div>
              </div>
            ) : (
              /* Standard Clean Vector Locus Form */
              <form onSubmit={handleSaveLocus} className="clean-locus-form">
                <label>בחר סמל ויזואלי ייעודי:</label>
                <div className="vector-token-picker-strip">
                  {VECTOR_ANCHOR_TOKENS.map(token => (
                    <button 
                      key={token.id} 
                      type="button" 
                      className={`token-btn ${locusFormIcon === token.id ? 'selected' : ''}`}
                      onClick={() => setLocusFormIcon(token.id)}
                      title={token.label}
                    >
                      <VectorAnchorToken icon={token.id} size={24} />
                      <span className="token-label">{token.label}</span>
                    </button>
                  ))}
                </div>

                <label>שם הפריט / הדבר שתרצה לזכור במיקום זה:</label>
                <input 
                  type="text" 
                  value={locusFormTitle}
                  onChange={e => setLocusFormTitle(e.target.value)}
                  placeholder="הקלד כאן..."
                  autoFocus
                />

                <label>הערת זיכרון / אסוציאציה (אופציונלי):</label>
                <textarea 
                  value={locusFormNote}
                  onChange={e => setLocusFormNote(e.target.value)}
                  rows={2}
                  placeholder="פירוט חופשי..."
                />

                <label>דחיפות המשימה / העוגן (רמזור צבעים):</label>
                <div className="urgency-selector-row">
                  <button
                    type="button"
                    className={`urgency-choice-btn red-btn ${locusFormUrgency === 'red' ? 'selected' : ''}`}
                    onClick={() => setLocusFormUrgency('red')}
                  >
                    🔴 דחוף / מיידי
                  </button>
                  <button
                    type="button"
                    className={`urgency-choice-btn yellow-btn ${locusFormUrgency === 'yellow' ? 'selected' : ''}`}
                    onClick={() => setLocusFormUrgency('yellow')}
                  >
                    🟡 בטיפול / פעיל
                  </button>
                  <button
                    type="button"
                    className={`urgency-choice-btn green-btn ${locusFormUrgency === 'green' ? 'selected' : ''}`}
                    onClick={() => setLocusFormUrgency('green')}
                  >
                    🟢 שגרה / רגוע
                  </button>
                </div>

                <label>הסיפור ההזוי שמקשר בין הפריטים על המדף (נחשף בהתקרבות):</label>
                <textarea 
                  value={locusFormBizarreStory}
                  onChange={e => setLocusFormBizarreStory(e.target.value)}
                  rows={3}
                  placeholder="כתוב סיפור מצחיק, מוגזם או הזוי שמקשר בין החפצים (נחשף אוטומטית כשהדמות מתקרבת למדף)..."
                />

                <div className="form-action-row">
                  <button type="submit" className="save-locus-btn">
                    <span>שמור עוגן ויזואלי 📌</span>
                  </button>

                  {lociData.fixedLoci[editingLocusKey]?.title && (
                    <button 
                      type="button" 
                      className="cultivate-locus-btn"
                      onClick={handleCultivateLocus}
                      title="רענן עוגן זה בזיכרון (חזרתיות)"
                    >
                      <Brain size={15} />
                      <span>רענן בזיכרון 🧠</span>
                    </button>
                  )}

                  {lociData.fixedLoci[editingLocusKey]?.title && (
                    <button type="button" className="clear-locus-btn" onClick={handleClearLocus}>
                      <Trash2 size={15} />
                      <span>נקה מיקום זה</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 5. Add Custom Floor Anchor Modal */}
      {isAddingCustomAnchor && (
        <div className="anchor-modal-backdrop" onClick={() => setIsAddingCustomAnchor(false)}>
          <div className="anchor-dialog-card glass-card" onClick={e => e.stopPropagation()}>
            <div className="dialog-header">
              <div className="dialog-title-wrap">
                <div className="dialog-vector-icon-badge">
                  <VectorAnchorToken icon={customFormIcon} size={28} />
                </div>
                <div>
                  <h3>הצבת עוגן ויזואלי ברצפת החדר</h3>
                  <span className="dialog-sub">מיקום הדמות: ({Math.round(playerPosRef.current.x)}, {Math.round(playerPosRef.current.y)})</span>
                </div>
              </div>
              <button className="close-mini-btn" onClick={() => setIsAddingCustomAnchor(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddCustomAnchor} className="clean-locus-form">
              <label>בחר סמל ויזואלי:</label>
              <div className="vector-token-picker-strip">
                {VECTOR_ANCHOR_TOKENS.map(token => (
                  <button 
                    key={token.id} 
                    type="button" 
                    className={`token-btn ${customFormIcon === token.id ? 'selected' : ''}`}
                    onClick={() => setCustomFormIcon(token.id)}
                    title={token.label}
                  >
                    <VectorAnchorToken icon={token.id} size={24} />
                    <span className="token-label">{token.label}</span>
                  </button>
                ))}
              </div>

              <label>שם הפריט / העוגן:</label>
              <input 
                type="text" 
                value={customFormTitle}
                onChange={e => setCustomFormTitle(e.target.value)}
                placeholder="הקלד כאן..."
                required
                autoFocus
              />

              <label>הערת זיכרון / אסוציאציה:</label>
              <textarea 
                value={customFormNote}
                onChange={e => setCustomFormNote(e.target.value)}
                rows={2}
                placeholder="פירוט חופשי..."
              />

              <button type="submit" className="save-locus-btn">
                <span>הצב עוגן ברצפה 📌</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5.5 PHYSICAL LOCKER & DRAWERS INSPECTION MODAL */}
      {inspectingLockerData && (
        <div 
          className="journal-backdrop physical-locker-backdrop animate-fade-in" 
          onClick={() => setInspectingLockerData(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="physical-locker-inspection-modal glass-card" onClick={e => e.stopPropagation()}>
            <div className="inspection-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <div className="inspection-header-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.6rem' }}>
                  {inspectingLockerData.deposits[inspectingLockerData.deposits.length - 1]?.visualAnchor?.emoji || '🗄️'}
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#fef08a', fontWeight: 800 }}>
                    {inspectingLockerData.roomName || 'ארונית הזיכרון'}
                  </h3>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button 
                  type="button"
                  style={{
                    background: 'rgba(245, 158, 11, 0.2)',
                    border: '1px solid rgba(245, 158, 11, 0.5)',
                    color: '#fef08a',
                    padding: '6px 14px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  onClick={() => {
                    sounds.playTap?.();
                    setModalTargetRoom({ id: inspectingLockerData.roomId, name: inspectingLockerData.roomName });
                    setIsDepositModalOpen(true);
                  }}
                  title="הוסף פריט או רשימה חדשה"
                >
                  <Plus size={15} />
                  <span>הוסף פריט</span>
                </button>
                <button 
                  type="button"
                  className="key-modal-close" 
                  onClick={() => setInspectingLockerData(null)}
                  title="סגור (Esc)"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    color: '#94a3b8',
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="inspection-modal-body" style={{ padding: '20px' }}>
              {inspectingLockerData.deposits.map(dep => (
                dep.type === 'list' ? (
                  <ActiveRecallLocker
                    key={dep.id}
                    depositId={dep.id}
                    items={dep.items || []}
                    criterion={dep.criterion}
                    associationWord={dep.associationWord}
                    visualAnchor={dep.visualAnchor}
                  />
                ) : (
                  <ActiveRecallSingle
                    key={dep.id}
                    itemName={dep.itemName}
                    associationWord={dep.associationWord}
                    visualAnchor={dep.visualAnchor}
                  />
                )
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. Custom Lists & Bizarre Stacking Engine Manager Modal */}
      <BizarreStackingModal
        isOpen={isStackingModalOpen}
        onClose={() => setIsStackingModalOpen(false)}
        stackConfig={lociData.bizarreStackConfig}
        onUpdateStackConfig={handleUpdateStackConfig}
        isGym={isGym}
      />

      {/* 7. The Key Method: Deposit Modal ("מה אתה מפקיד היום?") */}
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
        villageCipher="יער"
        villageName="כפר יער הצבא והביטחון"
        houseCipher="אבק"
        houseName={isGym ? "היכל הכושר והאימון" : (building?.customName || "מחלקת לוגיסטיקה וציוד")}
        room={modalTargetRoom || getChamberForPosition(playerPosRef.current.x, playerPosRef.current.y) || HOUSE_CHAMBERS[0]}
        onDepositSaved={(newDeposit) => {
          setStoredDeposits(getStoredDeposits());
          showToast(
            newDeposit.type === 'chest' 
              ? `תיבת ראשי תיבות נוצרה: ${newDeposit.acronym || ''}! 🧰`
              : (newDeposit.type === 'single' ? 'פריט הופקד בהצלחה! 🗝️' : 'ארונית רשימות נוצרה! 🗄️')
          );
        }}
      />

      {/* 7.1 Real User Photo Wall Frame Modal */}
      <PhotoFrameModal
        isOpen={isPhotoModalOpen}
        onClose={() => setIsPhotoModalOpen(false)}
        roomId={selectedWallPhotoRoom?.id}
        roomName={selectedWallPhotoRoom?.name}
        existingPhoto={storedDeposits.find(d => d.roomId === selectedWallPhotoRoom?.id && d.type === 'photo')}
        villageCipher="יער"
        houseCipher="אבק"
        onPhotoSaved={(saved) => {
          setStoredDeposits(getStoredDeposits());
          showToast(saved ? 'התמונה נתלתה על הקיר בהצלחה! 🖼️' : 'התמונה הוסרה מהקיר');
        }}
      />

      {/* 7.2 Acronym Chest (תיבת ראשי תיבות) Modal */}
      <AcronymChestModal
        isOpen={!!inspectingChestData}
        onClose={() => setInspectingChestData(null)}
        chestData={inspectingChestData}
        onDepositUpdated={(updated) => {
          setStoredDeposits(getStoredDeposits());
          if (updated) {
            setInspectingChestData(prev => prev ? { ...prev, deposit: updated } : null);
            showToast('תיבת ראשי התיבות עודכנה בהצלחה! 🧰');
          } else {
            showToast('התיבה פונתה בהצלחה');
          }
        }}
      />

      {/* 7.3 Vintage Retro Radio (Auditory Echoic Memory) Modal */}
      <VintageRadioModal
        isOpen={isRadioModalOpen}
        onClose={() => setIsRadioModalOpen(false)}
        roomId={selectedRadioRoom?.id}
        roomName={selectedRadioRoom?.name}
        existingRadio={storedDeposits.find(d => d.roomId === selectedRadioRoom?.id && d.type === 'radio')}
        villageCipher="יער"
        houseCipher="אבק"
        onRadioSaved={(saved) => {
          setStoredDeposits(getStoredDeposits());
          showToast(saved ? 'ההקלטה נשמרה ברדיו בהצלחה! 📻🎙️' : 'ההקלטה הוסרה מהרדיו');
        }}
      />

      {/* 8. Binary / Multi-Branch Memory Hierarchy Tree Explorer */}
      <MemoryHierarchyTreeModal
        isOpen={isHierarchyTreeOpen}
        onClose={() => setIsHierarchyTreeOpen(false)}
        onOpenDepositForRoom={(roomMeta) => {
          setIsHierarchyTreeOpen(false);
          setModalTargetRoom(roomMeta.room);
          setIsDepositModalOpen(true);
        }}
      />
      {/* 9. Bizarre Sort Active Recall Challenge Modal */}
      <BizarreSortChallengeModal
        isOpen={isRoomChallengeOpen}
        onClose={() => setIsRoomChallengeOpen(false)}
        items={roomItemsForChallenge}
        depositTitle={`ארונית: ${inspectingLockerData?.roomName || 'חדר'}`}
      />

      {/* 10. Loci Cumulative Active Recall Door Unlock Modal */}
      {activeQuizDoor && (
        <LociCumulativeQuizModal
          isOpen={!!activeQuizDoor}
          door={activeQuizDoor}
          onClose={() => setActiveQuizDoor(null)}
          onUnlockDoor={(door) => handlePassDoorQuiz(door)}
          practiceItems={activePracticeStations}
        />
      )}

      {/* Persistent Bottom Bar with Version Tag and Mnemonic Studio Trigger */}
      <div 
        style={{
          position: 'fixed',
          bottom: '12px',
          left: '12px',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <div 
          style={{
            backgroundColor: '#ffffff',
            border: '2.5px solid #000000',
            color: '#000000',
            fontWeight: 900,
            fontSize: '0.9rem',
            padding: '5px 12px',
            borderRadius: '8px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
            fontFamily: 'Rubik, sans-serif',
            pointerEvents: 'none'
          }}
        >
          גרסה: {APP_VERSION}
        </div>

        {/* 🌟 Mnemonic Image & Association Studio Quick-Launcher Button */}
        <button
          onClick={() => setIsMnemonicStudioOpen(true)}
          style={{
            backgroundColor: '#10b981',
            border: '2px solid #047857',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '0.88rem',
            padding: '6px 14px',
            borderRadius: '8px',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.45)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: 'Rubik, sans-serif',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#059669'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#10b981'}
          title="פתח את סטודיו העלאת התמונות וניהול האסוציאציות"
        >
          <span>🧠 העלאת תמונות ואסוציאציות</span>
        </button>
      </div>

      {/* 11. Full-Screen High Definition Loci Item Inspection Modal */}
      {selectedLociItem && (
        <LociItemInspectionModal
          isOpen={!!selectedLociItem}
          item={selectedLociItem}
          grandFinaleStory={grandPalaceStory}
          onClose={() => {
            const current = selectedLociItem;
            setSelectedLociItem(null);
            if (current && (current.isLastStation
              || (current.totalStations && current.order === current.totalStations)
              || current.order === activePracticeStations.length)) {
              setCelebrationData(current);
            }
          }}
          onUpdateImage={(newImg, newAnchor) => handleUpdateStationImage(selectedLociItem, newImg, newAnchor)}
        />
      )}

      {/* 12. Hilarious Surprise Celebration Pop-Up for Dad! */}
      {celebrationData && (
        <LociSurpriseCelebrationModal
          isOpen={!!celebrationData}
          data={celebrationData}
          totalStations={activePracticeStations.length}
          grandFinaleStory={grandPalaceStory}
          onClose={() => setCelebrationData(null)}
          onUpdateImage={(newImg, newAnchor) => handleUpdateStationImage(celebrationData, newImg, newAnchor)}
        />
      )}

      {/* 13. Quick List Input Modal (Autonomous Behind-the-Scenes Engine) */}
      <QuickListInputModal
        isOpen={isQuickListModalOpen}
        onClose={() => setIsQuickListModalOpen(false)}
        onGenerateList={handleGenerateQuickList}
        onStreamStationUpdate={handleStreamStationUpdate}
        onAllStationsReady={handleAllStationsReady}
      />

      {/* 14. Mnemonic Quality Studio & Visual Inspector */}
      <MnemonicStudioModal
        isOpen={isMnemonicStudioOpen}
        onClose={() => setIsMnemonicStudioOpen(false)}
      />
    </div>
  );
}
