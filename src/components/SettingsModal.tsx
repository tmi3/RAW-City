import React from 'react';
import { Trash2, X } from 'lucide-react';
import { ControlMode, GameSettings, GraphicsQuality, TimeOfDay } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave?: () => void;
  hasSave?: boolean;
  onClose: () => void;
}

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string }[] = [
  { value: 'low', label: 'أداء سريع' },
  { value: 'medium', label: 'متوازن' },
  { value: 'high', label: 'جودة عالية' },
];

const TIME_OPTIONS: { value: TimeOfDay; label: string }[] = [
  { value: 'dawn', label: 'الفجر' },
  { value: 'noon', label: 'الظهيرة' },
  { value: 'golden', label: 'الغروب الذهبي' },
  { value: 'dusk', label: 'المساء' },
];

const CONTROL_OPTIONS: { value: ControlMode; label: string }[] = [
  { value: 'auto', label: 'تلقائي حسب الجهاز' },
  { value: 'pc', label: 'حاسوب (كيبورد)' },
  { value: 'mobile', label: 'هاتف (أزرار لمس)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetSave,
  hasSave,
  onClose,
}) => {
  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b0a08]/84"
    >
      <div className="w-full max-w-lg bg-[#171411] border border-[#f5f0e8]/15 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f5f0e8]/10">
          <h2 className="font-display text-lg font-bold text-[#f5f0e8]">الإعدادات</h2>
          <button
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 max-h-[75vh] overflow-y-auto">
          {/* Control Mode */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[#c5bba9]">نمط التحكم</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#100e0c] rounded-lg border border-[#f5f0e8]/10">
              {CONTROL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => update('controlMode', opt.value)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.controlMode === opt.value
                      ? 'bg-[#d4a359] text-[#14110d]'
                      : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time of Day */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[#c5bba9]">الوقت والإضاءة</label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#100e0c] rounded-lg border border-[#f5f0e8]/10">
              {TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => update('timeOfDay', opt.value)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.timeOfDay === opt.value
                      ? 'bg-[#d4a359] text-[#14110d]'
                      : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[#c5bba9]">دقة الرسومات</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#100e0c] rounded-lg border border-[#f5f0e8]/10">
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => update('graphicsQuality', opt.value)}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.graphicsQuality === opt.value
                      ? 'bg-[#f5f0e8] text-[#14110d]'
                      : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Shadows, Hints & FPS Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => update('shadowsEnabled', !settings.shadowsEnabled)}
              className="flex items-center justify-between px-3.5 py-2.5 bg-[#100e0c] border border-[#f5f0e8]/10 rounded-lg text-xs text-[#f5f0e8] cursor-pointer hover:border-[#f5f0e8]/25"
            >
              <span>الظلال الديناميكية</span>
              <span className={settings.shadowsEnabled ? 'text-[#d4a359] font-semibold' : 'text-[#7c7468]'}>
                {settings.shadowsEnabled ? 'مفعلة' : 'معطلة'}
              </span>
            </button>
            <button
              onClick={() => update('showControlHints', !settings.showControlHints)}
              className="flex items-center justify-between px-3.5 py-2.5 bg-[#100e0c] border border-[#f5f0e8]/10 rounded-lg text-xs text-[#f5f0e8] cursor-pointer hover:border-[#f5f0e8]/25"
            >
              <span>تلميحات التحكم</span>
              <span className={settings.showControlHints ? 'text-[#d4a359] font-semibold' : 'text-[#7c7468]'}>
                {settings.showControlHints ? 'ظاهرة' : 'مخفية'}
              </span>
            </button>
            <button
              onClick={() => update('showFps', !settings.showFps)}
              className="flex items-center justify-between px-3.5 py-2.5 bg-[#100e0c] border border-[#f5f0e8]/10 rounded-lg text-xs text-[#f5f0e8] cursor-pointer hover:border-[#f5f0e8]/25"
            >
              <span>معدل الإطارات (FPS)</span>
              <span className={settings.showFps ? 'text-[#74d69c] font-semibold' : 'text-[#7c7468]'}>
                {settings.showFps ? 'ظاهر' : 'مخفي'}
              </span>
            </button>
          </div>

          {/* Field of View */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#c5bba9]">مجال الرؤية</span>
              <span className="font-mono-tabular text-[#f5f0e8]">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={48}
              max={75}
              step={1}
              value={settings.fov}
              onChange={(e) => update('fov', Number(e.target.value))}
              className="raw-slider w-full"
            />
          </div>

          {/* Mouse/Touch Sensitivity */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#c5bba9]">حساسية الكاميرا</span>
              <span className="font-mono-tabular text-[#f5f0e8]">{settings.mouseSensitivity.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => update('mouseSensitivity', Number(e.target.value))}
              className="raw-slider w-full"
            />
          </div>

          {/* Audio Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#c5bba9]">الصوت العام</span>
                <span className="font-mono-tabular text-[#f5f0e8]">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => update('masterVolume', Number(e.target.value))}
                className="raw-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#c5bba9]">أصوات المدينة</span>
                <span className="font-mono-tabular text-[#f5f0e8]">{Math.round(settings.ambientVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ambientVolume}
                onChange={(e) => update('ambientVolume', Number(e.target.value))}
                className="raw-slider w-full"
              />
            </div>
          </div>

          {/* Reset Save */}
          {hasSave && onResetSave && (
            <div className="pt-2 border-t border-[#f5f0e8]/10 flex items-center justify-between">
              <span className="text-xs text-[#9e9484]">بيانات التقدم المحفوظة محلياً</span>
              <button
                onClick={onResetSave}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#e07a68] hover:bg-[#e07a68]/10 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح الحفظ</span>
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-[#12100d] border-t border-[#f5f0e8]/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            تم
          </button>
        </div>
      </div>
    </div>
  );
};
