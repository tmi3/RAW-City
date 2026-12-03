import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Layers,
  Lock,
  Play,
  Shield,
  User,
  X,
} from 'lucide-react';
import { ApiError, enterPrivateMap, validatePrivateMapCode } from '../systems/collabApi';
import { getOrCreateVisitorClientId } from '../systems/storage';
import type { PrivateMapEntrySession, PrivateMapPreview } from '../types/collab';

interface PrivateMapModalProps {
  onEnterPrivateMap: (session: PrivateMapEntrySession) => void;
  onClose: () => void;
}

export const PrivateMapModal: React.FC<PrivateMapModalProps> = ({
  onEnterPrivateMap,
  onClose,
}) => {
  const [code, setCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PrivateMapPreview | null>(null);
  const [codeLabel, setCodeLabel] = useState<string | null>(null);

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await validatePrivateMapCode(code);
      setPreview(res.preview);
      setCodeLabel(res.codeLabel);
    } catch (err) {
      setPreview(null);
      setCodeLabel(null);
      setError(
        err instanceof ApiError
          ? err.message
          : 'تعذر التحقق من الكود. تأكد من الاتصال بالخادم.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEnter = async () => {
    if (!preview) return;
    setError(null);
    setLoading(true);
    try {
      const clientId = getOrCreateVisitorClientId();
      const chosenName = playerName.trim() || 'زائر المدينة';
      const playerKey = `${clientId}_${chosenName.replace(/\s+/g, '_').slice(0, 16)}`;
      const session = await enterPrivateMap(code, chosenName, playerKey);
      onEnterPrivateMap(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر الدخول إلى الخريطة الخاصة');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0a08]/88"
    >
      <div className="w-full max-w-lg bg-[#161310] border border-[#f5f0e8]/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#12100d] border-b border-[#f5f0e8]/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#241e17] border border-[#d4a359]/40 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-[#d4a359]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f0e8]">
                الدخول إلى خريطة خاصة
              </h2>
              <p className="text-xs text-[#9e9484]">
                أدخل كود الدعوة الممنوح من مالك الخريطة للعب نسخته المنشورة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-5">
          <form onSubmit={handleValidate} className="flex flex-col gap-3">
            <label className="text-xs font-semibold text-[#c5bba9]">
              كود الوصول الخاص (مثال: RAW-XXXX-XXXX)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="RAW-XXXX-XXXX"
                className="flex-1 px-4 py-2.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm font-mono-tabular text-[#f5f0e8] outline-none tracking-wider uppercase"
              />
              <button
                type="submit"
                disabled={loading || !code.trim()}
                className="px-4 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-50 text-[#14110d] font-bold text-xs rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {loading && !preview ? 'جاري التحقق...' : 'تحقق من الكود'}
              </button>
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#2a1513] border border-[#e05244]/40 text-xs text-[#ff9f94]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {preview && (
            <div className="flex flex-col gap-4 p-4 rounded-xl bg-[#12100d] border border-[#d4a359]/35">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6bd498]">
                  <CheckCircle2 className="w-4 h-4" />
                  كود صالح ({codeLabel})
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#241e17] border border-[#d4a359]/30 text-[11px] font-mono-tabular text-[#e8be74]">
                  v{preview.publishedVersion} · rev {preview.publishedRevision}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h3 className="font-display text-base font-bold text-[#f5f0e8]">
                  {preview.projectNameAr}
                </h3>
                <p className="text-xs text-[#b8ae9e] leading-relaxed">
                  {preview.descriptionAr}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#191612] border border-[#f5f0e8]/10 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#d4a359]" />
                  <div className="flex flex-col">
                    <span className="text-[10px] text-[#9e9484]">مالك الخريطة</span>
                    <span className="font-bold text-[#f5f0e8]">{preview.ownerName}</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#191612] border border-[#f5f0e8]/10 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#69c6e8]" />
                  <div className="flex flex-col">
                    <span className="text-[10px] text-[#9e9484]">الإصدار المنشور</span>
                    <span className="font-mono-tabular font-bold text-[#f5f0e8]">
                      {preview.publishedVersion}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] text-[#b8ae9e]">
                <span className="px-2 py-1 rounded bg-[#1b1814] border border-[#f5f0e8]/10">
                  مبانٍ/متاجر: {preview.counts.buildings}
                </span>
                <span className="px-2 py-1 rounded bg-[#1b1814] border border-[#f5f0e8]/10">
                  شخصيات: {preview.counts.npcs}
                </span>
                <span className="px-2 py-1 rounded bg-[#1b1814] border border-[#f5f0e8]/10">
                  أعداء: {preview.counts.enemies}
                </span>
                <span className="px-2 py-1 rounded bg-[#1b1814] border border-[#f5f0e8]/10">
                  مهمات: {preview.counts.quests}
                </span>
                <span className="px-2 py-1 rounded bg-[#1b1814] border border-[#f5f0e8]/10">
                  عناصر بيئة: {preview.counts.assets}
                </span>
              </div>

              <div className="flex flex-col gap-1.5 pt-1 border-t border-[#f5f0e8]/10">
                <label className="text-xs font-medium text-[#c5bba9]">
                  اسمك في هذه الخريطة (لحفظ حقيبتك وعملاتك ومستواك بشكل مستقل)
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="مثال: خالد، سارة..."
                  maxLength={32}
                  className="px-3.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm text-[#f5f0e8] outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#9e9484]">
                <Shield className="w-3.5 h-3.5 text-[#69c6e8] shrink-0" />
                <span>
                  دورك: زائر (Visitor) · تقدمك محفوظ بشكل منفصل تماماً ولا يؤثر على ملفك الفردي أو اللاعبين الآخرين.
                </span>
              </div>

              <button
                type="button"
                onClick={handleEnter}
                disabled={loading}
                className="flex items-center justify-center gap-2 px-5 py-3 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-50 text-[#14110d] font-bold text-sm rounded-xl transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{loading ? 'جاري تحميل الخريطة...' : 'دخول الخريطة الخاصة الآن'}</span>
              </button>
            </div>
          )}

          {!preview && (
            <div className="flex items-center gap-2 text-[11px] text-[#8f8576]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                يتم التحقق من الكود على الخادم، والزوار لا يحصلون على أي صلاحيات تعديل أو ملكية.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
