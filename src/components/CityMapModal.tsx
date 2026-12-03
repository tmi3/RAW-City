import React from 'react';
import { MapPin, Navigation, Store, X } from 'lucide-react';
import { HudSnapshot, LandmarkInfo } from '../types/game';
import { BUILDING_MAP_MARKERS, BuildingMapMarker } from '../world/buildings';
import { DISTRICTS, LANDMARKS } from '../world/cityData';

interface CityMapModalProps {
  hud: HudSnapshot;
  onTeleport: (landmark: LandmarkInfo) => void;
  onTeleportBuilding: (building: BuildingMapMarker) => void;
  onClose: () => void;
}

export const CityMapModal: React.FC<CityMapModalProps> = ({
  hud,
  onTeleport,
  onTeleportBuilding,
  onClose,
}) => {
  const toSvgX = (val: number) => val + 88;
  const toSvgY = (val: number) => val + 78;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b0a08]/88"
    >
      <div className="w-full max-w-4xl bg-[#161310] border border-[#f5f0e8]/15 rounded-xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[92vh]">
        {/* Map SVG */}
        <div className="p-6 flex-1 flex flex-col gap-3 border-b md:border-b-0 md:border-l border-[#f5f0e8]/10">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f0e8]">خريطة المدينة الخام</h2>
              <p className="text-xs text-[#9e9484]">انقر على أي معلم أو متجر للانتقال إليه مباشرة</p>
            </div>
            <span className="text-xs font-mono-tabular text-[#d4a359]">
              {hud.discoveredCount}/{hud.totalLandmarks} مكتشف
            </span>
          </div>

          <div className="relative aspect-[180/150] w-full max-w-[440px] mx-auto bg-[#1e1a15] rounded-lg border border-[#f5f0e8]/10 overflow-hidden">
            <svg viewBox="0 0 180 150" className="w-full h-full">
              {DISTRICTS.map((d) => (
                <rect
                  key={d.id}
                  x={toSvgX(d.minX)}
                  y={toSvgY(d.minZ)}
                  width={d.maxX - d.minX}
                  height={d.maxZ - d.minZ}
                  fill={d.accentColor}
                  fillOpacity={0.12}
                  stroke={d.accentColor}
                  strokeOpacity={0.32}
                  strokeWidth={0.7}
                />
              ))}

              {/* Hama River Channel (x = 56..68) & Bridges (z = -28, +26) */}
              <rect x={toSvgX(56)} y={0} width={12} height={150} fill="#255d6e" fillOpacity={0.85} />
              <rect x={toSvgX(54)} y={toSvgY(-31)} width={16} height={6} fill="#cbb999" />
              <rect x={toSvgX(54)} y={toSvgY(23)} width={16} height={6} fill="#cbb999" />

              {/* Main Roads */}
              <line x1={toSvgX(0)} y1={toSvgY(-72)} x2={toSvgX(0)} y2={toSvgY(20)} stroke="#49453e" strokeWidth={8} />
              <line x1={toSvgX(-34)} y1={toSvgY(-28)} x2={toSvgX(54)} y2={toSvgY(-28)} stroke="#49453e" strokeWidth={7} />

              {/* Aleppo Citadel Plateau */}
              <rect
                x={toSvgX(-76)}
                y={toSvgY(-64)}
                width={28}
                height={28}
                fill="#c2a97e"
                fillOpacity={0.38}
                stroke="#d9c08c"
                strokeWidth={1.1}
              />

              {/* Enterable Shops & Home */}
              {BUILDING_MAP_MARKERS.map((bm) => (
                <g
                  key={bm.id}
                  className="cursor-pointer"
                  onClick={() => onTeleportBuilding(bm)}
                >
                  <rect
                    x={toSvgX(bm.x) - 3.6}
                    y={toSvgY(bm.z) - 3.6}
                    width={7.2}
                    height={7.2}
                    rx={1.5}
                    fill={
                      bm.kind === 'home'
                        ? '#41a66a'
                        : bm.kind === 'shadow_evolution'
                          ? '#a855f7'
                          : bm.kind === 'war_commander'
                            ? '#facc15'
                            : '#69c6e8'
                    }
                    stroke="#161310"
                    strokeWidth={0.9}
                  />
                </g>
              ))}

              {LANDMARKS.map((lm) => {
                const discovered = hud.discoveredIds.includes(lm.id);
                const isBossGate = lm.id === 'boss-arena-gate';
                return (
                  <g
                    key={lm.id}
                    className="cursor-pointer"
                    onClick={() => onTeleport(lm)}
                  >
                    <circle
                      cx={toSvgX(lm.position.x)}
                      cy={toSvgY(lm.position.z)}
                      r={isBossGate ? 5.2 : 4.5}
                      fill={isBossGate ? '#38d9ff' : discovered ? '#d4a359' : '#575046'}
                      stroke="#161310"
                      strokeWidth={1.1}
                    />
                    <text
                      x={toSvgX(lm.position.x)}
                      y={toSvgY(lm.position.z) - 6.5}
                      textAnchor="middle"
                      fontSize="5.2"
                      fill={isBossGate ? '#7ef3ff' : '#f5f0e8'}
                      fontWeight="600"
                    >
                      {lm.arabicName.split(' ').slice(0, 2).join(' ')}
                    </text>
                  </g>
                );
              })}

              <g
                transform={`translate(${toSvgX(hud.playerX)}, ${toSvgY(hud.playerZ)}) rotate(${hud.headingDeg})`}
              >
                <polygon points="0,-5.5 3.6,4 0,2 -3.6,4" fill="#ffffff" stroke="#14110d" strokeWidth={0.9} />
              </g>
            </svg>
          </div>
        </div>

        {/* Landmarks & Shops Directory */}
        <div className="w-full md:w-80 flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#f5f0e8]/10">
            <span className="text-xs font-bold text-[#b8ae9e]">المتاجر والمعالم</span>
            <button
              onClick={onClose}
              aria-label="إغلاق الخريطة"
              className="p-1 text-[#a89e8e] hover:text-[#f5f0e8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2 max-h-[450px]">
            <span className="text-[11px] font-bold text-[#69c6e8] px-1">المتاجر والمنزل</span>
            {BUILDING_MAP_MARKERS.map((bm) => (
              <button
                key={bm.id}
                onClick={() => onTeleportBuilding(bm)}
                className="text-right p-2.5 rounded-lg bg-[#191612] hover:bg-[#241f19] border border-[#f5f0e8]/10 transition-colors cursor-pointer flex items-center justify-between gap-2"
              >
                <span className="text-xs font-semibold text-[#f5f0e8] flex items-center gap-1.5">
                  <Store
                    className={`w-3.5 h-3.5 ${
                      bm.kind === 'home'
                        ? 'text-[#6bd498]'
                        : bm.kind === 'shadow_evolution'
                          ? 'text-[#c084fc]'
                          : bm.kind === 'war_commander'
                            ? 'text-[#facc15]'
                            : 'text-[#69c6e8]'
                    }`}
                  />
                  {bm.nameAr}
                </span>
                <Navigation className="w-3 h-3 text-[#9e9484] shrink-0" />
              </button>
            ))}

            <span className="text-[11px] font-bold text-[#d4a359] px-1 pt-2">المعالم والأحياء</span>
            {LANDMARKS.map((lm) => {
              const discovered = hud.discoveredIds.includes(lm.id);
              return (
                <button
                  key={lm.id}
                  onClick={() => onTeleport(lm)}
                  className="text-right p-3 rounded-lg bg-[#1d1915] hover:bg-[#26211c] border border-[#f5f0e8]/10 transition-colors cursor-pointer flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#f5f0e8] flex items-center gap-1.5">
                      <MapPin className={`w-3.5 h-3.5 ${discovered ? 'text-[#d4a359]' : 'text-[#6e665b]'}`} />
                      {lm.arabicName}
                    </span>
                    <Navigation className="w-3 h-3 text-[#9e9484] shrink-0" />
                  </div>
                  <span className="text-[11px] text-[#9e9484] leading-snug">
                    {lm.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
