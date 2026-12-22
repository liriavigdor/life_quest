/**
 * LifeQuest Autonomous AI Mnemonic Curator & Self-Improving Quality Feedback Engine
 * 
 * מספק למערכת יכולות שיפוט קוגניטיבי, שליפת תמונות חיות ואוטונומיות (Wikimedia Commons API),
 * אריגת סיפורים קוהרנטיים ולולאת משוב ולימוד עצמי (👍 / 👎) לשיפור איכות האסוציאציות בזמן אמת.
 */

import { isAssociationDisliked } from './userImageRepository.js';
import { generateDynamicFallbackCard } from './fallbackCard.js';
import { STAGED_IMAGES_POOL } from '../data/stagedImagesPool.js';
import { isRejectedImageUrl } from '../data/rejectedImages.js';
import { searchPopularWebImages } from './webImageSearch.js';
import { ingestImagePermanently } from './geminiVisionAuditor.js';
import { processTaskListWithSynergy } from './mnemonicPipelineOrchestrator.js';

const FEEDBACK_STORAGE_KEY = 'lifequest_mnemonic_feedback_records_v1';
const RATINGS_MAP_KEY = 'lifequest_mnemonic_ratings_map_v1';

// Comprehensive Hebrew to high-yield English search terms for Commons API
export const HEBREW_TO_COMMONS_QUERY_MAP = {
  // Office, Tasks & Writing
  'סקר': { primary: 'clipboard survey questionnaire pen photography', secondary: 'survey questionnaire clipboard checklist' },
  'שאלון': { primary: 'clipboard questionnaire checklist pen', secondary: 'survey questionnaire clipboard' },
  'מאמר': { primary: 'fountain pen writing notebook desk', secondary: 'typewriter vintage paper writing' },
  'כתבה': { primary: 'newspaper morning coffee reading desk', secondary: 'journalist typing laptop writing' },
  'דלת': { primary: 'vintage wooden front door house', secondary: 'rustic antique door entrance' },
  'דלתות': { primary: 'vintage wooden front door house', secondary: 'rustic antique door entrance' },

  // Food & Dining
  'איטריות': { primary: 'asian noodles bowl ramen photography', secondary: 'pasta spaghetti noodles plate' },
  'אטריות': { primary: 'asian noodles bowl ramen photography', secondary: 'pasta spaghetti noodles plate' },
  'נודלס': { primary: 'asian noodles bowl ramen photography', secondary: 'pasta spaghetti noodles plate' },
  'בייקון': { primary: 'crispy bacon strips breakfast photography', secondary: 'farm pig cute photography' },
  'כדרור': { primary: 'basketball court wooden floor ball photography', secondary: 'basketball player dunking photography' },
  'שניצל': { primary: 'schnitzel cutlet', secondary: 'fried chicken cutlet plate' },
  'שניצלים': { primary: 'schnitzel cutlet', secondary: 'fried chicken cutlet plate' },
  'פיצה': { primary: 'pizza slice hot cheese', secondary: 'italian pizza oven' },
  'המבורגר': { primary: 'burger fries beef', secondary: 'cheeseburger sesame bun' },
  'פסטה': { primary: 'pasta spaghetti plate', secondary: 'italian pasta bolognese' },
  'סושי': { primary: 'sushi roll salmon', secondary: 'japanese sushi platter' },
  'מרק': { primary: 'hot soup bowl vegetable', secondary: 'chicken soup broth bowl' },
  'סלט': { primary: 'fresh vegetable salad bowl', secondary: 'green salad plate' },
  'לחם': { primary: 'fresh bread loaf bakery', secondary: 'sourdough bread crust' },
  'חלב': { primary: 'fresh milk glass jug', secondary: 'milk carton pour' },
  'ביצים': { primary: 'chicken eggs carton', secondary: 'farm fresh eggs brown' },
  'קפה': { primary: 'hot espresso coffee cup latte', secondary: 'coffee cup beans saucer' },
  'תה': { primary: 'hot tea cup herbal lemon', secondary: 'tea cup teapot ceramic' },
  'עוגה': { primary: 'chocolate cake slice dessert', secondary: 'birthday cake frosted' },
  'גלידה': { primary: 'ice cream cone colorful scoops', secondary: 'gelato ice cream bowl' },
  'שוקולד': { primary: 'chocolate bar broken pieces', secondary: 'dark chocolate squares' },
  'פחית': { primary: 'soda drink can cold', secondary: 'aluminum beverage can' },
  'קולה': { primary: 'cola soda glass ice lemon', secondary: 'soda can cold' },
  'בירה': { primary: 'beer mug foam cold', secondary: 'draft beer pint glass' },
  'יין': { primary: 'red wine glass bottle', secondary: 'white wine goblet vineyard' },
  'תפוח': { primary: 'fresh red apple fruit', secondary: 'green apple fresh leaf' },
  'בננה': { primary: 'ripe yellow banana bunch', secondary: 'single yellow banana' },
  'תפוז': { primary: 'fresh orange citrus fruit', secondary: 'orange slice juice' },
  'ענבים': { primary: 'fresh grapes bunch vine', secondary: 'purple grapes bowl' },
  'אבטיח': { primary: 'watermelon slice red fresh', secondary: 'whole watermelon fruit' },
  'סטייק': { primary: 'grilled beef steak plate', secondary: 'barbecue meat steak' },
  'בשר': { primary: 'grilled meat platter steak', secondary: 'roasted barbecue beef' },
  'דג': { primary: 'grilled fish salmon plate', secondary: 'fresh salmon fillet lemon' },

  // Media, TV & Pop Culture
  'סדרת אנימציה': { primary: 'animated cartoon characters', secondary: 'animation cel drawing colorful' },
  'אנימציה': { primary: 'animated cartoon illustration', secondary: 'classic cartoon character drawing' },
  'סדרה': { primary: 'television broadcast screen vintage', secondary: 'classic tv retro set' },
  'סרט': { primary: 'cinema film projector theater', secondary: 'movie clapperboard film reel' },
  'טלוויזיה': { primary: 'vintage retro television set', secondary: 'modern living room tv screen' },
  'בובספוג': { primary: 'spongebob squarepants character', secondary: 'yellow sea sponge cartoon' },
  'פיקאצ': { primary: 'pikachu electric mouse pokemon', secondary: 'pokemon character yellow' },
  'פיקאצ\'ו': { primary: 'pikachu electric mouse pokemon', secondary: 'pokemon character yellow' },
  'מריו': { primary: 'super mario bros character figure', secondary: 'super mario plumber hat' },
  'סוניק': { primary: 'sonic the hedgehog hedgehog figure', secondary: 'sonic speed blue hedgehog' },
  'דרקולה': { primary: 'bela lugosi count dracula vampire', secondary: 'vampire cloak fangs castle' },

  // Fantasy, Heroes & Professions
  'דרקון': { primary: 'fire breathing dragon sculpture statue', secondary: 'dragon statue Wawel Krakow' },
  'דרקונים': { primary: 'dragon statue sculpture fire', secondary: 'medieval dragon carving' },
  'לוחם': { primary: 'medieval knight warrior armor sword', secondary: 'samurai warrior armor suit' },
  'לוחמים': { primary: 'medieval knight warriors armor', secondary: 'ancient roman legionary soldier' },
  'אביר': { primary: 'medieval knight plate armor horse', secondary: 'gothic knight armor helmet' },
  'חייל': { primary: 'soldier military uniform helmet', secondary: 'infantry guard soldier watch' },
  'קוסם': { primary: 'magician top hat magic wand rabbit', secondary: 'wizard cloak magic staff robe' },
  'נינג\'ה': { primary: 'ninja warrior martial arts black', secondary: 'samurai warrior sword mask' },
  'פיראט': { primary: 'pirate captain hat eye patch', secondary: 'pirate ship flag crossbones' },
  'רופא': { primary: 'medical doctor stethoscope hospital', secondary: 'physician medical clinic coat' },
  'רופאה': { primary: 'female doctor stethoscope clinic', secondary: 'healthcare physician scrubs' },
  'שוטר': { primary: 'police officer uniform badge vehicle', secondary: 'police patrol officer cap' },
  'שוטרת': { primary: 'police officer uniform patrol', secondary: 'law enforcement officer badge' },
  'כבאי': { primary: 'firefighter helmet uniform fire truck', secondary: 'firefighter hose rescue' },
  'טבח': { primary: 'chef cooking uniform white hat', secondary: 'culinary master chef kitchen' },
  'שף': { primary: 'professional chef toque hat plate', secondary: 'restaurant chef cooking gourmet' },
  'תינוק': { primary: 'cute baby infant smiling cute', secondary: 'baby stroller infant carriage' },
  'אסקימואי': { primary: 'inuit hunter arctic parka snow', secondary: 'eskimo inuit igloo arctic' },

  // Errands & Cognitive Concepts
  'פגישה': { primary: 'business handshake deal meeting', secondary: 'executives handshake conference' },
  'מפגש': { primary: 'handshake agreement business deal', secondary: 'two people shaking hands contract' },
  'לחיצת ידיים': { primary: 'handshake business partnership deal', secondary: 'close up handshake agreement' },
  'שיחה': { primary: 'vintage rotary telephone call conversation', secondary: 'antique candlestick telephone brass' },
  'טלפון': { primary: 'vintage retro rotary telephone', secondary: 'classic red telephone booth' },
  'קרח': { primary: 'inuit igloo snow arctic tundra', secondary: 'blue ice glacier iceberg arctic' },
  'שלג': { primary: 'fresh snowy winter landscape trees', secondary: 'snowy mountain winter blizzard' },
  'איגלו': { primary: 'inuit snow igloo arctic dome', secondary: 'arctic igloo snow winter' },
  'טיפול שיניים': { primary: 'bela lugosi dracula vampire teeth', secondary: 'dental clinic hygiene dentist chair' },
  'רופא שיניים': { primary: 'bela lugosi dracula vampire fangs', secondary: 'dentist examination teeth clinic' },
  'שיניים': { primary: 'vampire fangs dracula teeth model', secondary: 'human teeth model dental' },
  'משקפיים': { primary: 'nerd geek thick horn rimmed eyeglasses', secondary: 'vintage round horn spectacles' },
  'משקפי ראייה': { primary: 'nerd thick eyeglasses frame', secondary: 'classic reading glasses book' },
  'עבדים': { primary: 'ancient egyptian pyramids giza monument', secondary: 'pyramids of giza sphinx egypt' },
  'פירמידות': { primary: 'ancient egyptian pyramids giza monument', secondary: 'great pyramid of giza desert' },
  'פירמידה': { primary: 'great pyramid giza egypt desert', secondary: 'ancient pyramids monuments stone' },
  'תחמושת': { primary: 'military artillery ammunition brass shells', secondary: 'ammo shells vintage military cannon' },
  'טעינה': { primary: 'artillery cannon ammunition reload', secondary: 'smartphone fast charger plugged cable' },
  'מטען': { primary: 'smartphone usb cable charger wall plug', secondary: 'charging cable modern electronic' },
  'סוללה': { primary: 'alkaline batteries pack aa power', secondary: 'rechargeable battery power energy' },
  'סוללות': { primary: 'alkaline batteries pack aa cylinder', secondary: 'lithium battery power pack' },
  'כושר': { primary: 'arnold schwarzenegger bodybuilding weights', secondary: 'heavy gym dumbbells barbells workout' },
  'אימון': { primary: 'gym dumbbells barbells workout fitness', secondary: 'fitness weightlifting gym barbell' },
  'סתימה': { primary: 'super mario pipe wrench plumber', secondary: 'plumbing pipe wrench tool brass' },
  'אינסטלטור': { primary: 'super mario plumber wrench overalls', secondary: 'plumber tools pipe repair wrench' },
  'תספורת': { primary: 'sonic the hedgehog hair spikes blue', secondary: 'barber scissors comb haircut salon' },
  'חשמל': { primary: 'electric lightning bolt spark blue', secondary: 'high voltage electric spark tesla' },
  'חשבון': { primary: 'money bag bank gold coins cash', secondary: 'leather wallet dollar bills cash' },
  'כסף': { primary: 'golden treasure chest coins wealth', secondary: 'bank money bills banknotes cash' },
  'בית חולים': { primary: 'medical doctor stethoscope clinic hospital', secondary: 'hospital building medical ambulance' },
  'בדיקת דם': { primary: 'medical laboratory test tube blood sample', secondary: 'medical syringe clinical laboratory' },
  'תרופה': { primary: 'medicine pills blister pack pharmacy', secondary: 'capsules tablets medicine bottle' },
  'תרופות': { primary: 'pharmacy pills medicine blister capsules', secondary: 'apothecary medicine bottles vintage' },

  // Everyday Objects & Tools
  'מפתח': { primary: 'vintage ornate brass skeleton key', secondary: 'antique iron key castle gate' },
  'מפתחות': { primary: 'bunch of antique brass skeleton keys', secondary: 'vintage key ring brass keys' },
  'מנעול': { primary: 'heavy brass antique padlock lock', secondary: 'iron padlock vintage security' },
  'חרב': { primary: 'medieval steel broadsword blade ornate', secondary: 'crusader knight sword hilt steel' },
  'מגן': { primary: 'medieval knight heraldic steel shield', secondary: 'bronze round shield warrior crest' },
  'ספר': { primary: 'ancient leather bound book open pages', secondary: 'vintage library stack of books' },
  'שעון': { primary: 'vintage brass pocket watch chain', secondary: 'classic mechanical wrist watch dials' },
  'מחשב': { primary: 'modern laptop computer glowing screen', secondary: 'workspace desktop monitor keyboard' },
  'אוזניות': { primary: 'modern studio over ear headphones music', secondary: 'vintage audio headphones retro' },
  'גיטרה': { primary: 'wooden acoustic guitar strings musical', secondary: 'classic electric rock guitar instrument' },
  'מצלמה': { primary: 'vintage analog film camera vintage lens', secondary: 'classic rangefinder camera leather strap' },
  'רכב': { primary: 'modern red sports car coupe', secondary: 'classic vintage automobile road' },
  'מכונית': { primary: 'modern automobile sports car drive', secondary: 'classic retro convertible car' },
  'אופניים': { primary: 'vintage city bicycle basket road', secondary: 'modern road racing bicycle cycle' },
  'אופנוע': { primary: 'classic motorcycle cruiser speed road', secondary: 'vintage cafe racer motorbike' },
  'מטוס': { primary: 'commercial passenger jet airplane sky clouds', secondary: 'vintage propeller airplane biplane flying' },
  'ספינה': { primary: 'tall wooden sailing ship ocean sails', secondary: 'galleon pirate sailing vessel sea' },
  'נר': { primary: 'burning wax candle warm flame glow', secondary: 'candelabra candles glowing dark' },
  'פרח': { primary: 'blooming red rose blossom fresh petal', secondary: 'colorful botanical flower bouquet' },
  'עץ': { primary: 'ancient giant oak tree green leaves', secondary: 'lush green forest woodland sunlight' },
  'זהב': { primary: 'golden bars bullion treasure vault', secondary: 'pirate treasure chest gold coins glittering' },
  'יהלום': { primary: 'sparkling cut diamond gemstone facet', secondary: 'brilliant clear diamond crystal jewelry' }
};

/**
 * AI Cognitive Derivation:
 * Given any freeform user text, resolves the most salient visual feature
 * and finds/fetches a verified associative image.
 */

/**
 * Curate and elevate an entire list with autonomous AI verification
 */
export async function curateListWithAi(itemsList = []) {
  if (!Array.isArray(itemsList) || itemsList.length === 0) return [];
  const textItems = itemsList.map(item => (typeof item === 'string' ? item : (item.title || item.name || ''))).filter(Boolean);
  const synergy = await processTaskListWithSynergy(textItems);
  return synergy?.stations || [];
}

const memStorage = new Map();
function safeGetItem(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    return memStorage.get(key) || null;
  } catch (_) {
    return memStorage.get(key) || null;
  }
}
function safeSetItem(key, val) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
    memStorage.set(key, val);
  } catch (_) {
    memStorage.set(key, val);
  }
}

/**
 * Record Like/Dislike Feedback on an association shown to the client
 */
export function recordMnemonicFeedback({
  itemTitle = '',
  associationWord = '',
  imageUrl = '',
  isLiked = true,
  reason = ''
}) {
  const record = {
    id: `fb_${Date.now()}`,
    itemTitle: String(itemTitle).trim(),
    associationWord: String(associationWord).trim(),
    imageUrl,
    isLiked: Boolean(isLiked),
    reason: String(reason || ''),
    timestamp: new Date().toISOString()
  };

  try {
    const raw = safeGetItem(FEEDBACK_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(record);
    safeSetItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));

    // Update aggregated rating map
    const ratingsRaw = safeGetItem(RATINGS_MAP_KEY);
    const ratings = ratingsRaw ? JSON.parse(ratingsRaw) : {};
    const key = `${record.itemTitle}__${record.associationWord}`;
    
    if (!ratings[key]) {
      ratings[key] = { likes: 0, dislikes: 0 };
    }
    if (record.isLiked) {
      ratings[key].likes += 1;
    } else {
      ratings[key].dislikes += 1;
    }
    safeSetItem(RATINGS_MAP_KEY, JSON.stringify(ratings));
  } catch (e) {
    console.warn('Failed to record feedback:', e);
  }

  return record;
}

/**
 * Autonomous AI Alternative Image Regenerator:
 * Triggered when the client clicks "לא אהבתי 👎 / החלף עוגן".
 * Instead of asking the client to manually pick or upload from a gallery,
 * the AI immediately derives an elevated, ultra-vivid visual concept and fetches a stunning new image.
 */
export async function regenerateAlternativeMnemonicImage(itemTitle = '', currentImageUrl = '', itemObject = null) {
  let clean = String(itemTitle || '').trim();
  clean = clean.replace(/עוגן\s*מומלץ:?/g, '').split(/[—–-]/)[0].trim();
  clean = clean.replace(/\([^)]*\)/g, '').trim();
  if (!clean) return null;

  // 1. מעבר נקי ומדויק בין המועמדים ברשימת האסוציאציות המוכנה (Rotation) + יצירת גל חדש כשנגמרות החלופות
  if (itemObject) {
    if (!Array.isArray(itemObject.candidates)) {
      itemObject.candidates = [];
    }

    // סינון מוחלט של מועמדים שסומנו בדיסלייק כדי שלא יופיעו שוב לעולם!
    let eligibleCandidates = itemObject.candidates.filter(c => 
      c && c.imageUrl && !c.imageUrl.startsWith('data:image/svg') && !isRejectedImageUrl(c.imageUrl) && !isAssociationDisliked(clean, c.imageUrl) && c.imageUrl !== currentImageUrl
    );

    // אם המשתמש מיצה או פסל את כל המועמדים הקיימים — מפיקים מיידית גל חלופות חדש ומדויק מ-AI + Vision!
    if (eligibleCandidates.length === 0) {
      try {
        const { generateFreshSwapCandidates } = await import('./mnemonicPipelineOrchestrator.js');
        const existingNames = Array.from(new Set([
          ...itemObject.candidates.map(c => c?.anchorName).filter(Boolean),
          itemObject.associationWord
        ].filter(Boolean)));
        const freshWave = await generateFreshSwapCandidates(clean, existingNames, 3);
        if (Array.isArray(freshWave) && freshWave.length > 0) {
          const seen = new Set(itemObject.candidates.map(c => c?.imageUrl).filter(Boolean));
          const added = [];
          for (const fw of freshWave) {
            if (fw?.imageUrl && !isRejectedImageUrl(fw.imageUrl) && !seen.has(fw.imageUrl) && !isAssociationDisliked(clean, fw.imageUrl)) {
              seen.add(fw.imageUrl);
              itemObject.candidates.push(fw);
              added.push(fw);
            }
          }
          if (added.length > 0) {
            eligibleCandidates = added;
          }
        }
      } catch (err) {
        console.warn('Fresh swap wave failed:', err);
      }
    }

    if (eligibleCandidates.length > 0 || itemObject.candidates.length > 0) {
      const poolToUse = eligibleCandidates.length > 0 ? eligibleCandidates : itemObject.candidates.filter(c => c && !isRejectedImageUrl(c.imageUrl));
      let nextIdx = 0;
      if (eligibleCandidates.length > 0) {
        // בוחרים את החלופה הראשונה הזמינה שלא נצפתה/נפסלה
        nextIdx = 0;
      } else if (typeof itemObject.currentCandidateIndex === 'number') {
        nextIdx = (itemObject.currentCandidateIndex + 1) % poolToUse.length;
      } else {
        const currIdx = poolToUse.findIndex(c => c.imageUrl === currentImageUrl);
        nextIdx = currIdx >= 0 ? (currIdx + 1) % poolToUse.length : 0;
      }
      const cand = poolToUse[nextIdx] || poolToUse[0];
      const realIdx = itemObject.candidates.findIndex(c => c === cand);
      itemObject.currentCandidateIndex = realIdx >= 0 ? realIdx : nextIdx;
      let resolvedImg = cand.imageUrl;

      // פתרון עצל (Lazy Resolution) של עוגנים חלופיים:
      if (!resolvedImg || resolvedImg.startsWith('data:image/svg')) {
        // 1. בדיקת מאגר מקומי מדויק לפי שורש
        const anchorClean = (cand.anchorName || '').trim().toLowerCase();
        const poolMatch = STAGED_IMAGES_POOL.find(p => {
          if (isRejectedImageUrl(p.imageUrl)) return false; // שער איכות
          if (p.theme === 'fictional_pop' || p.category?.includes('בדיוניות') || p.category?.includes('1. דמויות')) {
            return false;
          }
          const pName = (p.name_he || p.name || p.suggestedName || '').trim().toLowerCase();
          return pName && (pName === anchorClean || anchorClean === pName);
        });
        if (poolMatch && poolMatch.imageUrl) {
          resolvedImg = poolMatch.imageUrl;
          cand.imageUrl = resolvedImg;
        }

        // 2. פנייה לרשת אך ורק אם קיימת שאילתת צילום מאומתת באנגלית!
        if ((!resolvedImg || resolvedImg.startsWith('data:image/svg')) && cand.englishQuery && !/[\u0590-\u05FF]/.test(cand.englishQuery)) {
          const fetched = await searchPopularWebImages(cand.anchorName, 4, cand.englishQuery);
          for (const candidateUrlRaw of (fetched || []).filter(u => !isRejectedImageUrl(u))) {
            let candidateUrl = candidateUrlRaw;
            let visionOk = true;
            if (candidateUrl.startsWith('http') && !candidateUrl.includes('/staged_images/pool/')) {
              try {
                const ingestRes = await ingestImagePermanently({
                  imageUrl: candidateUrl,
                  anchorName: cand.anchorName,
                  coreConcept: clean,
                  explanation: cand.explanation || ''
                });
                if (ingestRes?.rejected) {
                  visionOk = false;
                } else if (ingestRes && ingestRes.ok && ingestRes.localImageUrl) {
                  candidateUrl = ingestRes.localImageUrl;
                }
              } catch (_) {}
            }
            if (visionOk) {
              resolvedImg = candidateUrl;
              cand.imageUrl = resolvedImg;
              break;
            }
          }
        }
      }

      const finalImg = resolvedImg || generateDynamicFallbackCard(cand.anchorName || clean);

      return {
        imageUrl: finalImg,
        associationWord: cand.anchorName || clean,
        story: cand.explanation || '',
        explanation: cand.explanation || '',
        fromPool: Boolean(finalImg && finalImg.includes('/staged_images/pool/')),
        updatedCandidates: [...itemObject.candidates]
      };
    }
  }

  // 2. שער ברזל: אסור בתוקף לחפש את מילת המשימה הגולמית של המשתמש ברשת!
  // סוכן 2/3 לא יפנה לרשת אם אין עוגן חוקי מסוכן 1 (מונע שליפת מודעות או כרזות סרטים מקריות).
  const finalUrl = generateDynamicFallbackCard(clean);

  return {
    imageUrl: finalUrl,
    associationWord: clean,
    source: 'clean_fallback_card',
    confidenceScore: 70
  };
}

export default {
  curateListWithAi,
  regenerateAlternativeMnemonicImage,
  recordMnemonicFeedback
};
