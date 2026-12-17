import React, { useState } from 'react';
import { BookOpen, Compass, Globe, Settings, Trophy, Volume2, VolumeX } from 'lucide-react';
import { BIOMES, TITLE_KEY_ART_URL } from '../game/config';
import { getDict } from '../game/i18n';
import { BiomeId, LeaderboardEntry, PlayerProfile } from '../game/types';
import {
  CaptainAvatarSvg,
  CreditsStarSvg,
  GatefrontLogoSvg,
  RoyalCrownSvg,
} from './TacticalIcons';

interface TitleScreenProps {
  profile: PlayerProfile;
  leaderboard: LeaderboardEntry[];
  selectedBiome: BiomeId;
  onSelectBiome: (biome: BiomeId) => void;
  onStart: () => void;
  onOpenModal: (modal: 'base' | 'history' | 'guide' | 'settings' | 'rankings' | 'callsign') => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  leaderboard,
  selectedBiome,
  onSelectBiome,
  onStart,
  onOpenModal,
  onToggleLanguage,
  onToggleMute,
}) => {
  const dict = getDict(profile.settings.language);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: -nx * 12, y: -ny * 7 });
  };

  const activeBiomeCfg = BIOMES.find((b) => b.id === selectedBiome) ?? BIOMES[0];
  const activeRouteMeta = dict.biomeRoutes[activeBiomeCfg.id];
  const heroArtUrl =
    selectedBiome === 'harbor' ? TITLE_KEY_ART_URL : activeBiomeCfg.backdropUrl;
  const top10 = leaderboard.slice(0, 10);

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-20 overflow-hidden bg-[#0a1d4a] text-white"
    >
      {/* Full-bleed Live-Preview Biome Vista Backdrop */}
      <div
        className="absolute inset-[-18px] transition-transform duration-200 ease-out"
        style={{
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.03)`,
        }}
      >
        {!failedUrls[heroArtUrl] ? (
          <img
            key={heroArtUrl}
            src={heroArtUrl}
            alt={dict.biomes[activeBiomeCfg.id]}
            referrerPolicy="no-referrer"
            onError={() => setFailedUrls((prev) => ({ ...prev, [heroArtUrl]: true }))}
            className="w-full h-full object-cover object-center transition-opacity duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#133b8c] via-[#0c2561] to-[#061233]" />
        )}
      </div>

      {/* Measured contrast gradient framing the left controls & right Hall of Fame dock */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6, 18, 50, 0.88) 0%, rgba(8, 25, 68, 0.58) 36%, rgba(8, 25, 68, 0.08) 58%, rgba(6, 18, 50, 0.62) 100%)',
        }}
      />

      {/* TOP PERIMETER UTILITY BAR */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-7 pt-3.5 sm:pt-5 gap-2">
        {/* Top-Left: Royal Commander Plaque */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onOpenModal('callsign')}
            className="royal-panel rounded-2xl px-3 py-1.5 flex items-center gap-2.5 hover:brightness-110 transition-all cursor-pointer"
          >
            <CaptainAvatarSvg className="w-10 h-10 shrink-0" />
            <div className="text-left leading-tight min-w-0">
              <div className="text-sm font-black text-white royal-text-stroke-sm truncate max-w-[140px]">
                {profile.callsign.trim() || dict.enterName}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-300 mt-0.5">
                <CreditsStarSvg className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {profile.credits.toLocaleString()} {dict.credits}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Top-Right: Tactile Sculpted Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={dict.languageLabel}
            className="h-10 px-3 rounded-xl royal-btn-slate text-xs font-black text-white royal-text-stroke-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-300" />
            <span>{profile.settings.language === 'zh' ? '中文' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('guide')}
            className="h-10 px-3.5 rounded-xl royal-btn-slate text-xs font-black text-white royal-text-stroke-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">{dict.guide}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={profile.settings.muted ? dict.unmute : dict.mute}
            className="w-10 h-10 rounded-xl royal-btn-slate flex items-center justify-center cursor-pointer"
          >
            {profile.settings.muted ? (
              <VolumeX className="w-4 h-4 text-slate-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-300" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label={dict.settings}
            className="w-10 h-10 rounded-xl royal-btn-slate flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4 text-sky-300" />
          </button>
        </div>
      </div>

      {/* MAIN ASYMMETRIC HERO ARENA */}
      <div className="relative z-10 h-[calc(100%-122px)] flex items-center justify-between px-4 sm:px-8 lg:px-9 gap-4">
        {/* Left Third: Royal-Tech Emblem + 5-Route Selector + Chunky Crown-Gold Play CTA */}
        <div className="w-full max-w-[420px] flex flex-col items-center sm:items-start">
          <GatefrontLogoSvg className="w-[285px] sm:w-[372px] h-auto drop-shadow-[0_10px_22px_rgba(3,10,28,0.72)]" />

          <div className="mt-3 w-full flex flex-col gap-3">
            {/* Compact 5-Route Starting Biome Selector */}
            <div className="royal-panel rounded-2xl p-2.5">
              <div className="flex items-center justify-between text-[11px] font-black text-sky-200 mb-1.5 px-0.5">
                <span className="flex items-center gap-1.5 royal-text-stroke-sm">
                  <Compass className="w-3.5 h-3.5 text-amber-300" />
                  {dict.selectRouteLabel}
                </span>
                <span className="text-amber-300 royal-text-stroke-sm truncate max-w-[180px]">
                  {dict.biomes[activeBiomeCfg.id]}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={dict.selectRouteLabel}>
                {BIOMES.map((b) => {
                  const active = b.id === selectedBiome;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-biome-option={b.id}
                      onClick={() => onSelectBiome(b.id)}
                      className={`h-9 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap px-1 ${
                        active
                          ? 'royal-btn-gold text-[#061026] scale-[1.03]'
                          : 'bg-[#091a40]/90 border-2 border-[#1b3a78] text-sky-100 hover:border-amber-300/70'
                      }`}
                    >
                      {dict.biomeRoutes[b.id].short}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 px-1 flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-amber-200 truncate">{activeRouteMeta.style}</span>
                <span className="text-emerald-300 truncate">{activeRouteMeta.modifier}</span>
              </div>
            </div>

            {/* Primary Chunky 3D Battle CTA */}
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full h-[64px] rounded-2xl royal-btn-gold royal-gloss-strip text-white font-display font-black text-3xl tracking-wider cursor-pointer flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <span className="royal-text-stroke">{dict.play}</span>
              <span aria-hidden="true" className="text-2xl royal-text-stroke">
                »
              </span>
            </button>

            {/* Secondary Chunky 3D Actions: History & Base */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onOpenModal('history')}
                className="h-12 px-4 rounded-2xl royal-btn-cobalt royal-gloss-strip text-sm font-black text-white royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{dict.history}</span>
                <span className="text-xs font-mono-num text-sky-100">({profile.runsCompleted})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('base')}
                className="h-12 px-4 rounded-2xl royal-btn-emerald royal-gloss-strip text-sm font-black text-white royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{dict.base}</span>
                <span className="text-xs font-mono-num text-amber-200">★ {profile.credits}</span>
              </button>
            </div>

            {/* Mobile-only Rankings button (< 768px) */}
            <div className="flex md:hidden gap-2.5">
              <button
                type="button"
                onClick={() => onOpenModal('rankings')}
                className="flex-1 h-11 px-4 rounded-xl royal-btn-slate text-sm font-black text-amber-300 royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                <span>
                  {dict.rankings}
                  {leaderboard.length > 0 ? ` (${leaderboard.length})` : ''}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Flank: Personal Hall of Fame Card (Desktop & Tablet >= 768px) */}
        <div
          data-testid="hall-of-fame-dock"
          className="hidden md:flex flex-col w-[262px] lg:w-[294px] rounded-3xl royal-panel-gold overflow-hidden shrink-0"
        >
          <button
            type="button"
            onClick={() => onOpenModal('rankings')}
            className="w-full px-4 py-3 bg-gradient-to-b from-[#2a5ec2] to-[#193b82] border-b-[3px] border-[#061026] flex items-center justify-between cursor-pointer hover:brightness-110 transition-all"
          >
            <div className="flex items-center gap-2">
              <RoyalCrownSvg className="w-6 h-6 shrink-0" />
              <span className="font-display font-black text-lg text-white royal-text-stroke-sm">
                {dict.rankings}
              </span>
            </div>
            <span className="text-[11px] font-black tracking-wider text-amber-300 royal-text-stroke-sm">
              {dict.localHall}
            </span>
          </button>

          <div className="p-3.5 flex flex-col gap-1.5">
            {top10.length === 0 ? (
              <div className="py-6 px-3 rounded-2xl royal-slot text-center flex flex-col items-center gap-2.5">
                <RoyalCrownSvg className="w-11 h-11" />
                <div className="font-display font-black text-base text-amber-300 royal-text-stroke-sm">
                  {dict.emptyBoardTitle}
                </div>
                <p className="text-xs text-sky-100/90 leading-relaxed">{dict.emptyBoardHint}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {top10.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs border-2 ${
                      idx === 0
                        ? 'bg-[#1d4ed8]/65 border-amber-400 text-amber-200 font-black'
                        : 'bg-[#081636]/88 border-[#1b3a78] text-white font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 flex items-center justify-center font-mono-num font-black shrink-0">
                        {idx === 0 ? (
                          <RoyalCrownSvg color="#FACC15" className="w-5 h-4" />
                        ) : idx === 1 ? (
                          <RoyalCrownSvg color="#E2E8F0" className="w-4 h-3.5" />
                        ) : idx === 2 ? (
                          <RoyalCrownSvg color="#FB923C" className="w-4 h-3.5" />
                        ) : (
                          <span className="text-sky-300">{idx + 1}</span>
                        )}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="truncate max-w-[138px] text-[11px] font-black">
                          {entry.name}
                        </div>
                        <div className="truncate max-w-[138px] text-[10px] font-mono-num text-sky-300/85">
                          {entry.biome ? `${dict.biomeRoutes[entry.biome].short} · ` : ''}
                          {entry.distance}m · B×{entry.bosses}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num font-black text-amber-300 shrink-0 pl-1">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenModal('rankings')}
              className="mt-1.5 pt-2.5 border-t-2 border-sky-400/20 text-[11px] font-bold text-sky-200 hover:text-amber-300 flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>
                {profile.personalBest > 0
                  ? `${dict.yourRank} ${profile.personalBest.toLocaleString()}`
                  : dict.fullBoard}
              </span>
              <span aria-hidden="true">»</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Borderless Bottom Control Hint */}
      <div className="relative z-10 px-6 pb-4 text-center text-xs sm:text-sm font-bold text-sky-100 royal-text-stroke-sm pointer-events-none">
        {dict.controlHint}
      </div>
    </div>
  );
};
