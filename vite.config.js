import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'image-search-dev-middleware',
      configureServer(server) {
        server.middlewares.use('/api/approve-image', async (req, res) => {
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
          }
          try {
            let body = '';
            for await (const chunk of req) {
              body += chunk;
            }
            const payload = JSON.parse(body || '{}');
            const {
              title,
              itemTitle = '',
              associationWord = '',
              coreConcept = '',
              imageUrl,
              keywords = [],
              associatedTask = '',
              explanation = '',
              emoji = '🧠'
            } = payload;
            const resolvedTitle = (title || associationWord || itemTitle || associatedTask || '').trim();
            const resolvedTask = (associatedTask || itemTitle || resolvedTitle || '').trim();
            if (!imageUrl) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Missing imageUrl' }));
              return;
            }

            let localImageUrl = imageUrl;
            const poolDir = path.resolve(process.cwd(), 'public', 'staged_images', 'pool');
            fs.mkdirSync(poolDir, { recursive: true });

            if (/^https?:\/\//i.test(imageUrl)) {
              try {
                const imgRes = await fetch(imageUrl, {
                  headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
                  signal: AbortSignal.timeout(8000)
                });
                if (imgRes.ok) {
                  const contentType = imgRes.headers.get('content-type') || '';
                  const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
                  const fileName = `approved_${Date.now()}.${ext}`;
                  const filePath = path.join(poolDir, fileName);
                  const arrayBuf = await imgRes.arrayBuffer();
                  fs.writeFileSync(filePath, Buffer.from(arrayBuf));
                  localImageUrl = `/staged_images/pool/${fileName}`;
                }
              } catch {
                // Keep original URL if download fails
              }
            } else if (/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/.test(imageUrl)) {
              const match = imageUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
              const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
              const fileName = `approved_${Date.now()}.${ext}`;
              const filePath = path.join(poolDir, fileName);
              fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));
              localImageUrl = `/staged_images/pool/${fileName}`;
            }

            // Append/update approved_manifest.json in public/staged_images/
            try {
              const manifestPath = path.resolve(process.cwd(), 'public', 'staged_images', 'approved_manifest.json');
              let manifest = [];
              if (fs.existsSync(manifestPath)) {
                manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8') || '[]');
              }
              const existingIdx = manifest.findIndex(item => item.imageUrl === localImageUrl || (resolvedTitle && item.title === resolvedTitle));
              const entry = {
                id: `approved_${Date.now()}`,
                title: resolvedTitle,
                name: resolvedTitle,
                imageUrl: localImageUrl,
                keywords: Array.from(new Set([...(keywords || []), coreConcept, resolvedTitle].filter(Boolean))),
                associatedTasks: Array.from(new Set([resolvedTask, resolvedTitle].filter(Boolean))),
                caption: explanation || resolvedTask,
                emoji,
                isUserApproved: true,
                source: 'user_positive_feedback',
                qualityScore: 100,
                approvedAt: new Date().toISOString()
              };
              if (existingIdx >= 0) {
                manifest[existingIdx] = {
                  ...manifest[existingIdx],
                  ...entry,
                  id: manifest[existingIdx].id || entry.id,
                  keywords: Array.from(new Set([...(manifest[existingIdx].keywords || []), ...entry.keywords])),
                  associatedTasks: Array.from(new Set([...(manifest[existingIdx].associatedTasks || []), ...entry.associatedTasks]))
                };
              } else {
                manifest.unshift(entry);
              }
              fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
            } catch {
              // Ignore manifest write errors
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, localImageUrl }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });

        // Endpoint to sync human curation decisions (discarded, flagged for replacement, edits) straight to disk
        server.middlewares.use('/api/sync-curation', async (req, res) => {
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
          }
          try {
            let body = '';
            for await (const chunk of req) {
              body += chunk;
            }
            const payload = JSON.parse(body || '{}');
            const dataDir = path.resolve(process.cwd(), 'public', 'data');
            fs.mkdirSync(dataDir, { recursive: true });
            const targetPath = path.join(dataDir, 'user_curation_state.json');
            
            fs.writeFileSync(targetPath, JSON.stringify({
              savedAt: new Date().toISOString(),
              ...payload
            }, null, 2), 'utf8');

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, savedAt: new Date().toISOString(), path: targetPath }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });

        // חילוץ מפתח ה-API של ג'מיני מקובץ .env לצורכי ביקורת ראייה בשרת
        let cachedGeminiKey = '';
        try {
          const envPath = path.resolve(process.cwd(), '.env');
          if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            const m = envContent.match(/VITE_GEMINI_API_KEY=(.+)/);
            if (m) cachedGeminiKey = m[1].trim();
          }
        } catch (_) {}

        /**
         * מנגנון "עיני ה-AI" בשרת: ביקורת ראייה על קובץ התמונה לפני אישורו
         */
        async function serverAuditBufferWithVision({ buffer, mimeType, anchorName, coreConcept, explanation = '', taskText = '', apiKey }) {
          const key = (apiKey && apiKey.trim().length > 10) ? apiKey.trim() : cachedGeminiKey;
          if (!key) {
            return { approved: true, score: 7, reason: 'ללא ביקורת ראייה (חסר מפתח API)', isRealPhoto: true };
          }

          const b64 = buffer.toString('base64');
          const bridgeContext = [
            taskText ? `משימת המשתמש המקורית: "${taskText}".` : '',
            coreConcept && coreConcept !== (anchorName || '') ? `ליבת המשימה (coreConcept): "${coreConcept}".` : '',
            explanation ? `ההסבר שיוצג מתחת לתמונה: "${explanation}".` : 'לא סופק הסבר — שפוט אם משפט חשיפה אחד יכול לחשוף את הקשר, ונסח אותו ב-revealingExplanation.',
          ].filter(Boolean).join('\n');
          const prompt = `אתה מבקר איכות צילום קוגניטיבי מחמיר של ארמון הזיכרון (LifeQuest).
העוגן החזותי המבוקש הוא: "${anchorName || coreConcept}".
${bridgeContext}
שים לב היטב: זהו ארמון זיכרון מנמוני! העוגן הוא אסוציאציה מפתיעה, לא הפריט עצמו — אל תפסול תמונה רק כי אינה מציגה את משימת המשתמש. אבל התמונה כן חייבת להתאים במדויק לעוגן החזותי "${anchorName || coreConcept}" (למשל: מצלמת פולארויד, כספת, ג'יימס בונד), וחייב להתקיים גשר בינה לבין המשימה (סעיף 3).

הבט בתמונה המצורפת ובדוק בקפדנות:
1. **התאמה מדויקת וחד-משמעית לעוגן (isAnchorMatch):**
   - האם העצם/הדמות "${anchorName || coreConcept}" הוא הנושא המרכזי, הברור והבולט ביותר בתמונה?
   - אם התמונה מציגה משהו אחר, סצנה עמוסה מדי שלא ברור מה הנושא שלה, או אובייקט רחוק/מטושטש — פסול מיד (approved: false, isAnchorMatch: false)!
2. **איכות צילום (isRealPhoto):**
   - צילום אמיתי, חד, צבעוני, מואר היטב וקומפוזיציה נקייה (או תמונה רשמית/אייקונית ברורה של דמות מוכרת).
   - פסול מיד: קולאז'ים, תרשימים, דיאגרמות, מפות, סריקות מסמכים/ספרים, שחור-לבן מטושטש, קליפארט/וקטורים זולים, טקסט שיווקי/מודעות, סימני מים או ממים.
3. **חוק הגשר והסבר חושף — שופטים תמונה+הסבר כיחידה (קודקס לירי):**
   - העוגן אסוציאטיבי ולא מילולי: תכונה חזותית קיצונית של דמות/חפץ אחר, עם מהות משותפת ישירה לליבת המשימה. תמונה שמציגה מילולית את פריט המשימה עצמו היא החלשה ביותר — סמן isLiteralAnchor: true והורד ציון, אך אל תפסול רק על כך (גיבוי אחרון מותר).
   - ההסבר מתחת לתמונה הוא חלק מאירוע הקידוד: משפט אחד ש**חושף** את המטאפורה בבת אחת (גשר ל"לחדש קשר עם חברים": "גשר מחבר שתי נקודות — כך גם חידוש קשר") הוא עוגן חזק גם בלי מובנות מיידית. הסבר ש**מתנצל** על קשר מאולץ/שרשור סביבתי מקרי (מתג תאורה לבלגן, רמזור למשאית) או מסביר בטריוויה — פסול.
   - explanationQuality: "reveals" אם ההסבר (המסופק או זה שניסחת) חושף מטאפורה במשפט אחד; "apologizes" אם הקשר מאולץ וההסבר רק מתנצל; "none" אם אין גשר בכלל.
   - revealingExplanation: משפט חשיפה חד אחד בעברית (עד 9 מילים) שיחקק את הקשר בין התמונה כפי שהיא נראית בפועל לבין המשימה, או ריק אם אין כזה. ההסבר חייב להתאים למה שרואים בתמונה — לא לטעון על תוכן שאינו בפריים.

החזר אך ורק JSON תקין:
{
  "approved": boolean,
  "score": number,
  "reason": "נימוק קצר וחד בעברית מה רואים בתמונה ולמה אושרה או נפסלה ביחס לעוגן ולגשר",
  "isRealPhoto": boolean,
  "isAnchorMatch": boolean,
  "isLiteralAnchor": boolean,
  "explanationQuality": "reveals | apologizes | none",
  "revealingExplanation": "משפט חשיפה חד אחד, עד 9 מילים, או ריק"
}`;

          const visionModels = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
          for (const model of visionModels) {
            try {
              const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
              const gRes = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{
                    parts: [
                      { text: prompt },
                      { inlineData: { mimeType: mimeType || 'image/jpeg', data: b64 } }
                    ]
                  }],
                  generationConfig: {
                    temperature: 0.1,
                    responseMimeType: 'application/json'
                  }
                }),
                signal: AbortSignal.timeout(25000)
              });

              if (gRes.ok) {
                const gData = await gRes.json();
                const text = gData.candidates?.[0]?.content?.parts?.[0]?.text;
                if (text) {
                  const parsed = JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim());
                  const isMatch = parsed.isAnchorMatch !== false;
                  const isPhoto = parsed.isRealPhoto !== false;
                  const numScore = Number(parsed.score) || 5;
                  // חוק הגשר: הסבר־משפט שסופק ומתנצל על קשר מאולץ פוסל.
                  // כותרת קצרה אינה הסבר־משפט ואינה פוסלת לבדה.
                  const explanationIsSentence = String(explanation || '').trim().split(/\s+/).filter(Boolean).length >= 4;
                  const bridgeOk = !(explanationIsSentence && parsed.explanationQuality === 'apologizes');
                  return {
                    approved: Boolean(parsed.approved && isMatch && isPhoto && bridgeOk && numScore >= 7),
                    score: numScore,
                    reason: parsed.reason || '',
                    isRealPhoto: isPhoto,
                    isAnchorMatch: isMatch,
                    isLiteralAnchor: Boolean(parsed.isLiteralAnchor),
                    explanationQuality: parsed.explanationQuality || 'none',
                    revealingExplanation: parsed.revealingExplanation || ''
                  };
                }
              }
            } catch (_) {}
          }
          return { approved: false, score: 0, reason: 'ביקורת ראייה השהתה מענה או נכשלה - נפסל למניעת שגיאות תמונה', isRealPhoto: false, isAnchorMatch: false };
        }

        /**
         * הורדה והטמעה קבועה של תמונה בשרת המקומי (Zero-CORS, Zero-403)
         */
        async function serverIngestImageBuffer({ imageUrl, anchorName = '', coreConcept = '', explanation = '', taskText = '', associatedTask = '', emoji = '⭐', apiKey = '' }) {
          if (!imageUrl || imageUrl.startsWith('data:image/svg')) {
            return { ok: false, error: 'Invalid URL' };
          }

          const poolDir = path.resolve(process.cwd(), 'public', 'staged_images', 'pool');
          fs.mkdirSync(poolDir, { recursive: true });

          let buffer = null;
          let ext = 'jpg';
          let mimeType = 'image/jpeg';

          if (/^https?:\/\//i.test(imageUrl)) {
            const dlRes = await fetch(imageUrl, {
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
              },
              signal: AbortSignal.timeout(7500)
            });
            if (!dlRes.ok) return { ok: false, error: `Download failed HTTP ${dlRes.status}` };
            const ct = (dlRes.headers.get('content-type') || '').toLowerCase();
            ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg';
            mimeType = ct.split(';')[0].trim() || 'image/jpeg';
            buffer = Buffer.from(await dlRes.arrayBuffer());
          } else if (/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/.test(imageUrl)) {
            const match = imageUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
            ext = match[1] === 'jpeg' ? 'jpg' : match[1];
            mimeType = `image/${match[1]}`;
            buffer = Buffer.from(match[2], 'base64');
          }

          if (!buffer || buffer.length < 3500) {
            return { ok: false, error: 'Image buffer too small or corrupt' };
          }

          // בדיקת ראייה (Vision Audit)
          const audit = await serverAuditBufferWithVision({
            buffer,
            mimeType,
            anchorName,
            coreConcept,
            explanation,
            taskText: taskText || associatedTask || coreConcept,
            apiKey
          });

          if (!audit.approved) {
            return { ok: false, rejected: true, audit };
          }

          // שמירה קבועה במאגר המקומי (Local Pool Ingestion)
          const cleanSlug = (anchorName || coreConcept || 'anchor')
            .replace(/[^\w\u0590-\u05FF]+/g, '_')
            .slice(0, 30);
          const fileName = `ingested_${cleanSlug}_${Date.now()}.${ext}`;
          const filePath = path.join(poolDir, fileName);
          fs.writeFileSync(filePath, buffer);
          const localImageUrl = `/staged_images/pool/${fileName}`;

          // עדכון approved_manifest.json ללא כפילויות לפי כותרת/תמונה
          try {
            const manifestPath = path.resolve(process.cwd(), 'public', 'staged_images', 'approved_manifest.json');
            let manifest = [];
            if (fs.existsSync(manifestPath)) {
              manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8') || '[]');
            }
            const resolvedTitle = (anchorName || coreConcept || '').trim();
            const existingIdx = manifest.findIndex(item =>
              item.imageUrl === localImageUrl ||
              (resolvedTitle && item.title === resolvedTitle && item.source === 'vision_ingested_permanent')
            );
            const newKeywords = Array.from(new Set([anchorName, coreConcept].filter(Boolean)));
            const newTasks = Array.from(new Set([coreConcept, anchorName].filter(Boolean)));
            const entry = {
              id: `ingested_${Date.now()}`,
              title: resolvedTitle,
              name: resolvedTitle,
              imageUrl: localImageUrl,
              keywords: newKeywords,
              associatedTasks: newTasks,
              caption: explanation || audit.reason,
              emoji,
              isUserApproved: true,
              source: 'vision_ingested_permanent',
              qualityScore: audit.score * 10,
              approvedAt: new Date().toISOString()
            };
            if (existingIdx >= 0) {
              const prev = manifest[existingIdx];
              manifest[existingIdx] = {
                ...prev,
                ...entry,
                id: prev.id || entry.id,
                keywords: Array.from(new Set([...(prev.keywords || []), ...newKeywords])),
                associatedTasks: Array.from(new Set([...(prev.associatedTasks || []), ...newTasks]))
              };
            } else {
              manifest.unshift(entry);
            }
            fs.writeFileSync(manifestPath, JSON.stringify(manifest.slice(0, 500), null, 2), 'utf8');
          } catch (_) {}

          return { ok: true, localImageUrl, audit };
        }

        // Endpoint ייעודי חדש להורדה והטמעה מיידית
        server.middlewares.use('/api/ingest-image', async (req, res) => {
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
          }
          try {
            let body = '';
            for await (const chunk of req) body += chunk;
            const payload = JSON.parse(body || '{}');
            const result = await serverIngestImageBuffer(payload);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });

        // Ephemeral Current Session Log Endpoint (שומר רק את הסשן הפעיל הנוכחי, נמחק מיד לאחר ביקורת ותיקון)
        server.middlewares.use('/api/session-log', async (req, res) => {
          const dataDir = path.resolve(process.cwd(), 'public', 'data');
          const sessionPath = path.join(dataDir, 'current_session_log.json');
          res.setHeader('Content-Type', 'application/json');

          if (req.method === 'GET') {
            try {
              if (!fs.existsSync(sessionPath)) {
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, session: null }));
                return;
              }
              const content = fs.readFileSync(sessionPath, 'utf8');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, session: JSON.parse(content || 'null') }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'DELETE') {
            try {
              if (fs.existsSync(sessionPath)) {
                fs.unlinkSync(sessionPath);
              }
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, deleted: true }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          if (req.method === 'POST') {
            try {
              let body = '';
              for await (const chunk of req) body += chunk;
              const payload = JSON.parse(body || '{}');
              fs.mkdirSync(dataDir, { recursive: true });
              fs.writeFileSync(sessionPath, JSON.stringify(payload, null, 2), 'utf8');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, path: sessionPath }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return;
          }

          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
        });

        const SERVER_IMAGE_CACHE = new Map();

        // רשימה שחורה של אתרי תמונות בתשלום עם סימני מים, חנויות, קליפארט וממים באיכות נמוכה
        const BLOCKED_IMAGE_DOMAINS = [
          'dreamstime.', 'vecteezy.', 'shutterstock.', 'alamy.', 'istockphoto.', 'gettyimages.',
          '123rf.', 'depositphotos.', 'bigstockphoto.', 'canstockphoto.', 'freepik.', 'stock.adobe.',
          'pond5.', 'agefotostock.', 'meisterdrucke.', 'fineartamerica.', 'artpal.', 'displate.',
          'aliexpress.', 'amazon.', 'ebay.', 'etsy.', 'temu.', 'walmart.', 'target.', 'redbubble.',
          'zazzle.', 'spreadshirt.', 'teepublic.', 'cafepress.', 'shein.', 'wish.',
          'youtube.com', 'ytimg.com', 'tiktok.com', 'facebook.com', 'fbsbx.com', 'instagram.com',
          'imgflip.com', '9gag.com', 'knowyourmeme.com', 'cheezburger.com', 'memedroid.com'
        ];

        const BLOCKED_TITLE_PATTERNS = /stock photo|stock image|royalty[\s-]?free|watermark|vector|clipart|clip art|illustration|cartoon|silhouette|icon|logo|diagram|chart|infographic|blueprint|worksheet|coloring page|template|mockup|book cover|page scan|barcode|djvu/i;

        function distillEnglishSearchQuery(rawEn = '') {
          return String(rawEn || '')
            .replace(/\b(photography|photograph|photo|iconic|portrait|classic|vintage|picture|image|high quality|hd|wallpaper|stock|background|isolated)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        }

        function scoreCandidatePhoto({ imageUrl = '', pageUrl = '', title = '', width = 0, height = 0, query = '' }) {
          const lowImg = String(imageUrl || '').toLowerCase();
          const lowPage = String(pageUrl || '').toLowerCase();
          const lowTitle = String(title || '').toLowerCase();

          if (!lowImg.startsWith('http')) return -999;
          if (/\.svg|\.gif|\.tif|\.pdf|\.djvu|\.webm(\?|$)/i.test(lowImg)) return -999;

          for (const dom of BLOCKED_IMAGE_DOMAINS) {
            if (lowImg.includes(dom) || lowPage.includes(dom)) return -999;
          }
          if (BLOCKED_TITLE_PATTERNS.test(lowTitle)) return -999;

          const w = Number(width) || 0;
          const h = Number(height) || 0;
          if (w > 0 && h > 0) {
            if (w < 420 || h < 260) return -999;
            const ratio = w / h;
            // סינון תמונות אנכיות (שנחתכות במסגרת 16:10) או באנרים צרים מדי
            if (ratio < 1.05 || ratio > 2.35) return -999;
          }

          let score = 100;
          if (w > 0 && h > 0) {
            const ratio = w / h;
            // בונוס לתמונות שמתאימות בול ליחס המסגרת של הקלף (16:10 = 1.6)
            if (ratio >= 1.28 && ratio <= 1.85) score += 45;
            else if (ratio >= 1.15 && ratio <= 2.05) score += 20;

            if (w >= 800 && w <= 2500) score += 25;
            else if (w >= 600) score += 15;
          }

          // בונוס התאמה סמנטית בין כותרת/URL התמונה למילות השאילתה באנגלית
          const qTokens = String(query || '').toLowerCase().split(/\s+/).filter(t => t.length >= 3);
          if (qTokens.length > 0) {
            const combinedMeta = `${lowTitle} ${lowImg} ${lowPage}`;
            const hits = qTokens.filter(t => combinedMeta.includes(t)).length;
            if (hits === qTokens.length) score += 40;
            else if (hits > 0) score += 20;
            else score -= 35;
          }

          // בונוס למקורות אנציקלופדיים וצילומיים איכותיים ונקיים מסימני מים
          if (/wikimedia\.org|wikipedia\.org|unsplash\.com|pexels\.com|pixabay\.com|britannica\.com|nationalgeographic\.com|smithsonianmag\.com|bbc\.co|nytimes\.com|seriouseats\.com|bonappetit\.com/.test(lowImg + ' ' + lowPage)) {
            score += 35;
          }

          return score;
        }

        server.middlewares.use('/api/search-image', async (req, res) => {
          try {
            const url = new URL(req.url, 'http://localhost');
            const query = (url.searchParams.get('q') || '').trim();
            const rawEnglishQuery = (url.searchParams.get('en') || '').trim();
            const englishQuery = distillEnglishSearchQuery(rawEnglishQuery) || rawEnglishQuery;

            // שער ברזל הרמטי: לעולם לא לפנות לרשת ללא שאילתת צילום מאומתת באנגלית!
            // איסור מוחלט על הרצת שאילתות עבריות גולמיות או ביטויי חלופה/עוגן.
            if (
              !englishQuery || 
              englishQuery.length < 2 || 
              /[\u0590-\u05FF]/.test(englishQuery) ||
              /חלופה|עוגן|דמות מומחה|fallback|alternative/i.test(query)
            ) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ results: [] }));
              return;
            }

            const cacheKey = `${query}__${englishQuery.toLowerCase()}`;
            if (SERVER_IMAGE_CACHE.has(cacheKey)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ results: SERVER_IMAGE_CACHE.get(cacheKey) }));
              return;
            }

            const scoredCandidates = [];
            const seenUrls = new Set();

            const pushCandidate = (cand) => {
              if (!cand || !cand.image) return;
              const dedupeKey = cand.originalImage || cand.image;
              if (seenUrls.has(dedupeKey)) return;
              seenUrls.add(dedupeKey);
              scoredCandidates.push(cand);
            };

            // Stage 1A (המנוע המרכזי והמהיר ביותר): חיפוש ישיר ב-Bing Images עם פילטר צילום + רוחב (Wide) + רזולוציה גבוהה (Large)
            const bingPromise = (async () => {
              try {
                const bingUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(englishQuery)}&qft=+filterui:photo-photo+filterui:aspect-wide+filterui:imagesize-large&form=IRFLTR`;
                const bRes = await fetch(bingUrl, {
                  headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Accept-Language': 'en-US,en;q=0.9'
                  },
                  signal: AbortSignal.timeout(3500)
                });
                if (bRes.ok) {
                  const html = await bRes.text();
                  const matches = [...html.matchAll(/m="(\{[^"]+\})"/g)];
                  let validIdx = 0;
                  for (const m of matches.slice(0, 35)) {
                    try {
                      const decoded = m[1]
                        .replace(/&quot;/g, '"')
                        .replace(/&amp;/g, '&')
                        .replace(/&#39;/g, "'");
                      const obj = JSON.parse(decoded);
                      const murl = obj.murl || '';
                      const purl = obj.purl || '';
                      const turl = obj.turl || '';
                      const cleanTitle = String(obj.t || obj.desc || englishQuery).replace(/[\uE000-\uF8FF]/g, '').trim();
                      // מאחר ש-Bing כבר סינן ל-aspect-wide ו-imagesize-large, נזין מידות 1200x750 לדירוג
                      const sc = scoreCandidatePhoto({
                        imageUrl: murl,
                        pageUrl: purl,
                        title: cleanTitle,
                        width: 1200,
                        height: 750,
                        query: englishQuery
                      });
                      if (sc > 0 && (turl.startsWith('http') || murl.startsWith('http'))) {
                        const rankBonus = Math.max(0, 42 - validIdx * 3);
                        validIdx++;
                        const highResProxy = turl.startsWith('http')
                          ? `${turl}&w=800&qlt=90`
                          : murl;
                        pushCandidate({
                          title: cleanTitle,
                          image: highResProxy,
                          originalImage: murl || highResProxy,
                          thumbnail: highResProxy,
                          width: 800,
                          height: 500,
                          score: sc + rankBonus
                        });
                      }
                    } catch (_) {}
                  }
                }
              } catch (_) {}
            })();

            // Stage 1B (במקביל): תמונות ערך ראשיות מויקיפדיה האנגלית והעברית (Wikipedia Lead Article PageImages)
            const wikiArticlePromise = (async () => {
              const fetchWikiPageImages = async (lang, searchTerm, baseBonus = 0, exactTitleOnly = false) => {
                if (!searchTerm || searchTerm.length < 2) return;
                try {
                  const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(searchTerm)}&gsrlimit=3&prop=pageimages&piprop=thumbnail&pithumbsize=960&format=json`;
                  const r = await fetch(apiUrl, {
                    headers: { 'User-Agent': 'LifeQuestMnemonicApp/2.0 (educational)' },
                    signal: AbortSignal.timeout(3000)
                  });
                  if (!r.ok) return;
                  const d = await r.json();
                  const pages = d.query?.pages ? Object.values(d.query.pages) : [];
                  pages.sort((a, b) => (a.index || 99) - (b.index || 99));
                  for (const p of pages) {
                    const thumb = p.thumbnail;
                    if (!thumb?.source) continue;
                    const pageTitle = String(p.title || '').trim();
                    if (exactTitleOnly && (p.index || 1) > 1 && pageTitle !== searchTerm) continue;
                    const src = thumb.source;
                    const tLow = `${pageTitle} ${src}`.toLowerCase();
                    if (!src.includes('/wikipedia/commons/')) continue;
                    if (/\.svg|\.gif|\.tif|\.pdf|\.djvu|disambig|question_book|icon|logo|flag_of|coat_of_arms|map_of|locator|blank|signature|stamp|book|album|band|singer|actor|politician/i.test(tLow)) continue;
                    const w = Number(thumb.width) || 0;
                    const h = Number(thumb.height) || 0;
                    if (w < 420 || h < 260) continue;
                    const ratio = w / h;
                    if (ratio < 1.08 || ratio > 2.25) continue;

                    const rankBonus = Math.max(0, 18 - ((p.index || 1) - 1) * 8);
                    const ratioBonus = (ratio >= 1.25 && ratio <= 1.85) ? 30 : 10;
                    pushCandidate({
                      title: pageTitle || englishQuery,
                      image: src,
                      originalImage: src,
                      thumbnail: src,
                      width: w,
                      height: h,
                      score: 125 + baseBonus + rankBonus + ratioBonus
                    });
                  }
                } catch (_) {}
              };

              const conciseEn = englishQuery.split(/\s+/).slice(0, 3).join(' ');
              const tasks = [fetchWikiPageImages('en', conciseEn, 10, false)];
              if (query && /[\u0590-\u05FF]/.test(query)) {
                tasks.push(fetchWikiPageImages('he', query, 15, true));
              }
              await Promise.allSettled(tasks);
            })();

            await Promise.allSettled([bingPromise, wikiArticlePromise]);

            // Stage 3: גיבוי מבוקר מ-Wikimedia Commons רק אם לא נמצאו מספיק תמונות איכותיות
            if (scoredCandidates.length < 3 && englishQuery) {
              try {
                const safeWikiQ = `${englishQuery} -filetype:djvu -filetype:pdf -filetype:tif -filetype:svg -intitle:djvu -intitle:book -intitle:volume -intitle:map -intitle:diagram`;
                const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(safeWikiQ)}&gsrnamespace=6&gsrlimit=12&prop=pageimages&pithumbsize=960&format=json`;
                const wikiRes = await fetch(wikiUrl, {
                  headers: { 'User-Agent': 'LifeQuestMnemonicApp/2.0 (educational)' },
                  signal: AbortSignal.timeout(3500)
                });
                if (wikiRes.ok) {
                  const wikiData = await wikiRes.json();
                  const pages = wikiData.query?.pages;
                  if (pages) {
                    for (const p of Object.values(pages)) {
                      const thumb = p.thumbnail;
                      const img = thumb?.source;
                      const tLow = (p.title || '').toLowerCase();
                      const imgLow = (img || '').toLowerCase();
                      const w = Number(thumb?.width) || 0;
                      const h = Number(thumb?.height) || 0;
                      const ratio = (w > 0 && h > 0) ? (w / h) : 1.4;
                      if (
                        img &&
                        ratio >= 1.05 && ratio <= 2.25 &&
                        w >= 450 &&
                        !/\.djvu|\.pdf|\.tif|\.svg|\.webm|book|volume|page_|ia_|library|archive|scan|catalog|treatise|diagram|map|plaque|sign|gravestone|herbarium|specimen/.test(tLow) &&
                        !/\.djvu|\.pdf|\.tif|\.svg|\.webm|page1-|ia_|scan|book/.test(imgLow)
                      ) {
                        pushCandidate({
                          title: p.title || englishQuery,
                          image: img,
                          originalImage: img,
                          thumbnail: img,
                          width: w,
                          height: h,
                          score: 110 + (ratio >= 1.25 && ratio <= 1.85 ? 25 : 0)
                        });
                      }
                    }
                  }
                }
              } catch (_) {}
            }

            scoredCandidates.sort((a, b) => (b.score || 0) - (a.score || 0));
            const results = scoredCandidates.slice(0, 8);

            // מנגנון ההורדה וההטמעה המיידי (Ingestion & Vision Audit Pipeline)
            // מוריד ומאמת בראייה את התמונה המובילה לשרת המקומי כדי שהדפדפן לעולם לא ייתקל ב-403 / CORS
            for (let i = 0; i < Math.min(2, results.length); i++) {
              const cand = results[i];
              if (cand && cand.image && cand.image.startsWith('http') && !cand.image.includes('/staged_images/pool/')) {
                try {
                  const ingestRes = await serverIngestImageBuffer({
                    imageUrl: cand.image,
                    anchorName: query || englishQuery,
                    coreConcept: query,
                    explanation: cand.title
                  });
                  if (ingestRes && ingestRes.ok && ingestRes.localImageUrl) {
                    cand.originalImage = cand.image;
                    cand.image = ingestRes.localImageUrl;
                    cand.thumbnail = ingestRes.localImageUrl;
                    cand.isIngested = true;
                    cand.audit = ingestRes.audit;
                    break; // התמונה המובילה אושרה והוטמעה בהצלחה
                  }
                } catch (_) {}
              }
            }

            if (results.length > 0) {
              SERVER_IMAGE_CACHE.set(cacheKey, results);
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ results }));
          } catch (err) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ results: [], error: err.message }));
          }
        });
      }
    }
  ],
  base: './',
  server: {
    port: 5175,
  },
})


