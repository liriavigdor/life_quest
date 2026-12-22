import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, X, ListPlus, Loader2, Key, Check, ExternalLink, ShieldCheck, RefreshCw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds } from '../utils/sound';
import { processTaskListChronologically } from '../utils/mnemonicPipelineOrchestrator';
import { parseTaskList } from '../utils/parseTaskList.js';
import { startSessionLog } from '../utils/sessionLogger';
import { curateListWithAi } from '../utils/aiMnemonicCurator';
import { setGeminiApiKey, hasGeminiApiKey } from '../utils/geminiLiveEngine';

export function QuickListInputModal({
  isOpen,
  onClose,
  onGenerateList,
  onStreamStationUpdate,
  onAllStationsReady
}) {
  const EXAMPLE_LIST = 'לסדר את החדר\nלקנות שוקולית\nשיעור נהיגה מחר ב־10:00';
  const [textInput, setTextInput] = useState('');
  const [isCurating, setIsCurating] = useState(false);
  const [curationStatus, setCurationStatus] = useState('');
  const [formError, setFormError] = useState('');
  const itemCount = parseTaskList(textInput).length;
  const canSubmit = itemCount >= 2 && !isCurating;
  // טוקן־דור: כל שליחה היא דור חדש. עדכוני Pass1/Pass2 של דור ישן
  // (רשימה שהוחלפה באמצע streaming) נזרקים ולא דורסים את החדשה.
  const generationRef = useRef(0);
  

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isCurating) return;

    const parsedItems = parseTaskList(textInput);

    if (parsedItems.length < 2) {
      setFormError('צריך לפחות 2 פריטים כדי לבנות מסע — פריט אחד בכל שורה.');
      return;
    }
    setFormError('');

    setIsCurating(true);
    sounds?.playTap?.();
    const generationId = ++generationRef.current;
    const isCurrentGeneration = () => generationRef.current === generationId;

    try {
      // עיבוד כרונולוגי מהיר: מכינים את תחנה #1 ראשונה ומשחררים מיד את השחקן לטיול!
      setCurationStatus('מכין את תחנה #1 כדי שתוכל לצאת מיד לדרך... 🏰✨');
      let firstReleased = false;

      const streamPromise = processTaskListChronologically(parsedItems, {
        generationId,
        onFirstReady: (initialPayload) => {
          if (!isCurrentGeneration()) return;
          firstReleased = true;
          try {
            confetti({
              particleCount: 45,
              spread: 60,
              origin: { y: 0.7 }
            });
          } catch (_) {}
          sounds?.playLevelUp?.();
          onGenerateList(initialPayload, generationId);
          setIsCurating(false);
          setCurationStatus('');
          onClose();
        },
        onStationReady: (station, idx, allStations) => {
          if (!isCurrentGeneration()) return;
          if (typeof onStreamStationUpdate === 'function') {
            onStreamStationUpdate(station, idx, allStations, generationId);
          }
        },
        onAllDone: (finalPayload) => {
          if (!isCurrentGeneration()) return;
          startSessionLog({
            rawItems: parsedItems,
            stations: finalPayload?.stations || [],
            grandFinaleStory: finalPayload?.grandFinaleStory || ''
          }).catch(() => {});
          if (typeof onAllStationsReady === 'function') {
            onAllStationsReady(finalPayload, generationId);
          }
        }
      });

      // לא חוסמים את סגירת המודאל אחרי שתחנה #1 כבר שוחררה — תחנות 2..5 ממשיכות ברקע
      streamPromise.catch((err) => {
        console.error('Background chronological stream error:', err);
        if (!firstReleased && isCurrentGeneration()) {
          setIsCurating(false);
          setCurationStatus('');
          setFormError('משהו נתקע בהכנת התחנה הראשונה. הרשימה שלך נשמרה כאן — נסה שוב.');
        }
      });
    } catch (err) {
      console.error('Synergy Curation error:', err);
      if (!isCurrentGeneration()) return;
      try {
        const fallbackCurated = await curateListWithAi(parsedItems);
        if (isCurrentGeneration()) onGenerateList(fallbackCurated, generationId);
      } catch (_) {
        if (isCurrentGeneration()) onGenerateList(parsedItems, generationId);
      }
      setIsCurating(false);
      setCurationStatus('');
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in font-sans"
      onClick={() => { if (!isCurating) onClose(); }}
    >
      <div 
        className="relative w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl shadow-2xl border-2 p-6 text-right"
        style={{
          backgroundColor: '#181512',
          borderColor: '#f59e0b',
          color: '#fef3c7'
        }}
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="הזנת רשימה לשינון"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-amber-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ListPlus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-amber-300">
                הזן רשימה לשינון בארמון 📝
              </h3>
              <p className="text-xs text-amber-200/70">
                הקלד משימות או פריטים שתרצה לזכור (כל פריט בשורה חדשה)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isCurating}
            aria-label="סגור"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-amber-300/70 hover:text-amber-100 hover:bg-amber-950/60 transition disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guided flow: where am I, what happens next */}
        <ol className="mb-4 flex items-center gap-1.5 text-[11px] sm:text-xs font-bold" aria-label="שלבי המסע">
          <li className="px-2.5 py-1.5 rounded-full bg-amber-500 text-stone-950">1 · הרשימה שלך</li>
          <li aria-hidden="true" className="text-amber-500">←</li>
          <li className="px-2.5 py-1.5 rounded-full bg-amber-950/60 border border-amber-800/50 text-amber-200/80">2 · עוגן ותמונה לכל תחנה</li>
          <li aria-hidden="true" className="text-amber-500">←</li>
          <li className="px-2.5 py-1.5 rounded-full bg-amber-950/60 border border-amber-800/50 text-amber-200/80">3 · סיפור המסע ושליפה</li>
        </ol>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="quick-list-input" className="block text-xs font-bold text-amber-200">
                רשימת המשימות / הפריטים שלך:
              </label>
              <span aria-live="polite" className={`text-[11px] font-bold ${itemCount >= 2 ? 'text-emerald-400' : 'text-amber-200/60'}`}>
                {itemCount === 0 ? 'פריט אחד בכל שורה' : itemCount === 1 ? 'פריט אחד — הוסף עוד אחד לפחות' : `${itemCount} פריטים · מוכן למסע ✓`}
              </span>
            </div>
            <textarea
              id="quick-list-input"
              rows={6}
              value={textInput}
              disabled={isCurating}
              onChange={(e) => { setTextInput(e.target.value); if (formError) setFormError(''); }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text/plain');
                if (pasted && /[\r\n\u2028\u2029;•·|]/.test(pasted)) {
                  e.preventDefault();
                  const el = e.target;
                  const start = el.selectionStart ?? textInput.length;
                  const end = el.selectionEnd ?? textInput.length;
                  const normalized = pasted.replace(/[\u2028\u2029\r]+/g, '\n');
                  setTextInput(textInput.slice(0, start) + normalized + textInput.slice(end));
                  if (formError) setFormError('');
                }
              }}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canSubmit) handleSubmit(e); }}
              placeholder="הקלד פריט בכל שורה...&#10;למשל:&#10;לסדר את החדר&#10;לקנות שוקולית&#10;שיעור נהיגה מחר ב10"
              className="w-full p-3.5 rounded-xl bg-black/60 border border-amber-700/60 text-amber-100 placeholder-stone-500 text-sm font-bold focus:outline-none focus:border-amber-400 leading-relaxed font-sans"
              autoFocus
            />
          </div>

          {formError && (
            <p role="alert" className="p-3 rounded-xl bg-red-950/50 border border-red-500/50 text-xs font-bold text-red-200 leading-relaxed">
              ⚠️ {formError}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200/60">
            <span>כל פריט הופך לתחנה עם תמונה וסיפור. שליחה מהירה: Ctrl+Enter</span>
            {itemCount === 0 && (
              <button
                type="button"
                onClick={() => setTextInput(EXAMPLE_LIST)}
                className="shrink-0 min-h-[36px] px-3 rounded-full border border-amber-700/60 text-amber-200 font-bold hover:bg-amber-950/60 transition"
              >
                נסה רשימת דוגמה
              </button>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isCurating}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-amber-300/80 hover:text-amber-100 transition disabled:opacity-40"
            >
              ביטול
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              aria-describedby={!canSubmit && !isCurating ? 'quick-list-need-two' : undefined}
              className="flex items-center justify-center gap-2 min-h-[52px] px-6 py-2.5 rounded-xl font-black text-base bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-stone-950 hover:brightness-110 shadow-lg transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCurating ? (
                <>
                  <Loader2 className="w-4 h-4 text-stone-950 animate-spin" />
                  <span>{curationStatus || 'מכין תחנות... ✨'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-stone-950" />
                  <span>{itemCount >= 2 ? `בנה לי מסע מ־${itemCount} פריטים 🚀` : 'בנה לי מסע בארמון 🚀'}</span>
                </>
              )}
            </button>
          </div>
          {itemCount < 2 && !isCurating && (
            <p id="quick-list-need-two" className="text-center sm:text-left text-[11px] text-amber-200/50">
              הכפתור ייפתח אחרי שתזין לפחות 2 פריטים.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
export default QuickListInputModal;
