import React from 'react';
import { Code2, Compass, KeyRound, MapPin, Play, RotateCcw, Settings } from 'lucide-react';
import type { CollabSessionInfo } from '../types/collab';
import { SaveData } from '../types/game';
import { LANDMARKS } from '../world/cityData';

interface MainMenuProps {
  existingSave: SaveData | null;
  collabSession: CollabSessionInfo | null;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenPrivateMap: () => void;
  onOpenDeveloperStudio: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  existingSave,
  collabSession,
  onContinue,
  onNewGame,
  onOpenPrivateMap,
  onOpenDeveloperStudio,
  onOpenSettings,
}) => {
  const formatPlayTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins} د ${rem} ث` : `${rem} ث`;
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-20 flex items-center justify-start px-6 md:px-16 py-10 pointer-events-none bg-gradient-to-l from-[#0e0c0a]/90 via-[#0e0c0a]/50 to-transparent overflow-y-auto"
    >
      <div className="max-w-lg w-full pointer-events-auto flex flex-col gap-6 my-auto">
        {/* Title & Regional Setting */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs text-[#d4a359] font-semibold">
            <span>دمشق</span>
            <span aria-hidden="true">·</span>
            <span>حلب</span>
            <span aria-hidden="true">·</span>
            <span>حماة</span>
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight text-[#f5f0e8] leading-tight">
            المدينة الخام
          </h1>
          <span className="text-xs font-mono-tabular tracking-widest text-[#b8ae9e]">
            RAW CITY
          </span>
          <p className="text-sm md:text-base text-[#d5ccbe] leading-relaxed max-w-md">
            استكشف مدينة سورية مفتوحة مبنية من الحجر الأبلق الدمشقي، الأسواق المسقوفة،
            نواعير حماة، مرتفعات قلعة حلب، والجادة الحديثة مع نظام قتال بالسيوف وحقيبة عتاد كاملة.
          </p>
        </div>

        {/* Saved Progress Summary */}
        {existingSave && (
          <div className="border-y border-[#f5f0e8]/15 py-3.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-[#b8ae9e]">
              <span>الموقع المحفوظ (فردي محلي)</span>
              <span className="font-mono-tabular">
                {existingSave.discoveredLandmarks.length}/{LANDMARKS.length} معالم مكتشفة
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#f5f0e8] flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#d4a359]" />
                {existingSave.currentDistrict}
              </span>
              <span className="text-xs text-[#9e9484] font-mono-tabular">
                {formatPlayTime(existingSave.playTimeSeconds)}
              </span>
            </div>
          </div>
        )}

        {/* Primary Menu Actions */}
        <div className="flex flex-col gap-2.5 max-w-xs">
          {existingSave ? (
            <>
              <button
                onClick={onContinue}
                className="flex items-center justify-between px-5 py-3.5 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-sm rounded-lg transition-colors cursor-pointer"
              >
                <span>متابعة الاستكشاف</span>
                <Play className="w-4 h-4 fill-current" />
              </button>
              <button
                onClick={onNewGame}
                className="flex items-center justify-between px-5 py-3 bg-[#1a1714]/92 hover:bg-[#25211c] text-[#f5f0e8] border border-[#f5f0e8]/15 text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <span>بداية جديدة من ساحة الياسمين</span>
                <RotateCcw className="w-4 h-4 text-[#b8ae9e]" />
              </button>
            </>
          ) : (
            <button
              onClick={onNewGame}
              className="flex items-center justify-between px-5 py-3.5 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-sm rounded-lg transition-colors cursor-pointer"
            >
              <span>دخول المدينة</span>
              <Compass className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onOpenPrivateMap}
            className="flex items-center justify-between px-5 py-3 bg-[#142029]/95 hover:bg-[#1a2b37] text-[#e6f6ff] border border-[#38bdf8]/35 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <span>دخول خريطة خاصة بكود</span>
            <KeyRound className="w-4 h-4 text-[#38bdf8]" />
          </button>

          <button
            onClick={onOpenDeveloperStudio}
            className="flex items-center justify-between px-5 py-3 bg-[#1b1724]/95 hover:bg-[#251f33] text-[#f3ebff] border border-[#a855f7]/35 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span>استوديو المالك والمطورين</span>
              {collabSession && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#a855f7]/25 text-[#e9d5ff]">
                  {collabSession.user.role === 'OWNER' ? 'مالك' : 'مطور'}
                </span>
              )}
            </span>
            <Code2 className="w-4 h-4 text-[#c084fc]" />
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center justify-between px-5 py-3 bg-[#1a1714]/92 hover:bg-[#25211c] text-[#f5f0e8] border border-[#f5f0e8]/15 text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            <span>الإعدادات</span>
            <Settings className="w-4 h-4 text-[#b8ae9e]" />
          </button>
        </div>

        {/* Clean Controls Reference */}
        <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#a89e8e]">
          <span>
            <strong className="text-[#f5f0e8] font-medium">WASD</strong> حركة
          </span>
          <span>
            <strong className="text-[#f5f0e8] font-medium">Shift</strong> ركض
          </span>
          <span>
            <strong className="text-[#f5f0e8] font-medium">Space</strong> قفز
          </span>
          <span>
            <strong className="text-[#f5f0e8] font-medium">F</strong> تفاعل
          </span>
          <span>
            <strong className="text-[#f5f0e8] font-medium">R</strong> قدرة خاصة
          </span>
          <span>
            <strong className="text-[#f5f0e8] font-medium">C</strong> مراوغة
          </span>
        </div>
      </div>
    </div>
  );
};
