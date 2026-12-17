import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BASE_UPGRADE_SPECS, getBaseUpgradeCost } from '../game/config';
import { getDict } from '../game/i18n';
import { BaseUpgradeKey, LeaderboardEntry, PlayerProfile, SettingsState } from '../game/types';
import { CreditsStarSvg, RoyalCrownSvg } from './TacticalIcons';

export type ActiveMenuModal =
  | null
  | 'base'
  | 'history'
  | 'guide'
  | 'settings'
  | 'rankings'
  | 'callsign';

interface MenuModalsProps {
  modal: ActiveMenuModal;
  profile: PlayerProfile;
  leaderboard: LeaderboardEntry[];
  onClose: () => void;
  onOpenCallsign: () => void;
  onBuyUpgrade: (key: BaseUpgradeKey) => void;
  onUpdateSettings: (patch: Partial<SettingsState>) => void;
  onUpdateCallsign: (name: string) => void;
}

export const MenuModals: React.FC<MenuModalsProps> = ({
  modal,
  profile,
  leaderboard,
  onClose,
  onOpenCallsign,
  onBuyUpgrade,
  onUpdateSettings,
  onUpdateCallsign,
}) => {
  const dict = getDict(profile.settings.language);
  const [draftName, setDraftName] = useState(profile.callsign);

  useEffect(() => {
    setDraftName(profile.callsign);
  }, [profile.callsign, modal]);

  if (!modal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 bg-[#040c22]/84 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] max-h-[86vh] flex flex-col rounded-3xl royal-panel-gold overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-b from-[#2b62cb] to-[#1a3f8c] border-b-[3px] border-[#061026]">
          <div className="flex items-center gap-2.5 min-w-0">
            <RoyalCrownSvg className="w-6 h-5 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-black text-xl text-white royal-text-stroke-sm truncate">
                {modal === 'base'
                  ? dict.baseTitle
                  : modal === 'history'
                    ? dict.historyTitle
                    : modal === 'guide'
                      ? dict.guideTitle
                      : modal === 'rankings'
                        ? `${dict.rankings} · ${dict.localHall}`
                        : modal === 'callsign'
                          ? dict.callsignTitle
                          : dict.settingsTitle}
              </h2>
              {modal === 'base' && (
                <div className="text-xs font-bold text-amber-200 mt-0.5">{dict.baseSubtitle}</div>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label={dict.close}
            onClick={onClose}
            className="w-9 h-9 rounded-xl royal-btn-slate flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {modal === 'base' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-4 py-3 rounded-2xl royal-slot">
                <div className="flex items-center gap-2 font-mono-num font-black text-lg text-amber-300 royal-text-stroke-sm">
                  <CreditsStarSvg className="w-5 h-5" />
                  <span>
                    {profile.credits.toLocaleString()} {dict.credits}
                  </span>
                </div>
                <span className="text-xs font-mono-num font-bold text-sky-200">
                  {profile.settings.language === 'zh'
                    ? `${profile.runsCompleted} 场出击 · 累计 ${profile.totalCreditsEarned}`
                    : `${profile.runsCompleted} runs · Total ${profile.totalCreditsEarned}`}
                </span>
              </div>

              {BASE_UPGRADE_SPECS.map((spec) => {
                const lvl = profile.baseUpgrades[spec.key];
                const isMax = lvl >= spec.maxLevel;
                const cost = getBaseUpgradeCost(spec.key, lvl);
                const canAfford = !isMax && profile.credits >= cost;
                const meta = dict.baseUpgrades[spec.key];

                return (
                  <div
                    key={spec.key}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#102658] border-2 border-[#061026] shadow-[0_3px_0_#061026]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white royal-text-stroke-sm">
                          {meta.name}
                        </span>
                        <span className="text-xs font-mono-num font-bold text-cyan-300">
                          Lv.{lvl}/{spec.maxLevel}
                        </span>
                      </div>
                      <div className="text-xs text-sky-100/85 mt-0.5">
                        {isMax
                          ? spec.formatValue(lvl)
                          : `${spec.formatValue(lvl)} → ${spec.formatValue(lvl + 1)} · ${meta.desc}`}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(spec.key)}
                      className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-mono-num font-black whitespace-nowrap ${
                        isMax
                          ? 'bg-[#081636] text-emerald-400 border-2 border-emerald-500/50 cursor-default'
                          : canAfford
                            ? 'royal-btn-gold text-[#061026] cursor-pointer'
                            : 'bg-[#081636] text-slate-400 border-2 border-[#061026] cursor-not-allowed'
                      }`}
                    >
                      {isMax ? dict.maxed : `${cost} ${dict.upgrade}`}
                    </button>
                  </div>
                );
              })}

              <p className="text-xs text-sky-200/85 leading-relaxed pt-1">{dict.baseFooter}</p>
            </div>
          )}

          {modal === 'guide' && (
            <div className="flex flex-col gap-3">
              {dict.guideSections.map((sec) => (
                <div key={sec.title} className="p-3.5 rounded-2xl royal-slot">
                  <div className="text-sm font-black text-amber-300 royal-text-stroke-sm">
                    {sec.title}
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm text-sky-100 leading-relaxed">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>
          )}

          {modal === 'rankings' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl royal-slot">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-sky-300">{dict.yourRank}</div>
                  <div className="text-sm font-mono-num font-black text-amber-300 mt-0.5">
                    {profile.personalBest > 0
                      ? profile.personalBest.toLocaleString()
                      : dict.notRankedYet}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono-num font-bold text-sky-200">
                    {profile.settings.language === 'zh'
                      ? `${profile.runsCompleted} 场出击`
                      : `${profile.runsCompleted} runs`}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCallsign}
                    className="px-2.5 py-1 rounded-lg royal-btn-slate text-[11px] font-black text-sky-100 cursor-pointer"
                  >
                    {profile.settings.language === 'zh' ? '改代号' : 'Name'}
                  </button>
                </div>
              </div>

              {leaderboard.length === 0 ? (
                <div className="py-10 px-4 rounded-2xl royal-slot text-center flex flex-col items-center gap-3">
                  <RoyalCrownSvg className="w-12 h-11" />
                  <div className="font-display font-black text-lg text-amber-300 royal-text-stroke-sm">
                    {dict.emptyBoardTitle}
                  </div>
                  <p className="text-xs sm:text-sm text-sky-100/90 max-w-[340px] leading-relaxed">
                    {dict.emptyBoardHint}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm border-2 ${
                        idx === 0
                          ? 'bg-[#1d4ed8]/60 border-amber-400 text-amber-200 font-black'
                          : 'bg-[#081636]/92 border-[#1b3a78] text-white font-bold'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 flex items-center justify-center font-mono-num font-black shrink-0">
                          {idx === 0 ? (
                            <RoyalCrownSvg color="#FACC15" className="w-6 h-5" />
                          ) : idx === 1 ? (
                            <RoyalCrownSvg color="#E2E8F0" className="w-5 h-4" />
                          ) : idx === 2 ? (
                            <RoyalCrownSvg color="#FB923C" className="w-5 h-4" />
                          ) : (
                            <span className="text-sky-300">{idx + 1}</span>
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate">{entry.name}</div>
                          <div className="text-[11px] font-mono-num text-sky-300/85 truncate">
                            {entry.biome ? `${dict.biomes[entry.biome]} · ` : ''}
                            Boss ×{entry.bosses} · {entry.distance}m
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num font-black text-amber-300 shrink-0 pl-2">
                        {entry.score.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {modal === 'history' && (
            <div className="flex flex-col gap-2.5">
              {profile.history.length === 0 ? (
                <div className="py-10 text-center text-sm font-bold text-sky-200">
                  {dict.noHistory}
                </div>
              ) : (
                profile.history.map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between px-4 py-3 rounded-2xl royal-slot"
                  >
                    <div>
                      <div className="font-mono-num font-black text-base text-amber-300">
                        {run.score.toLocaleString()}
                      </div>
                      <div className="text-xs text-sky-100/85 mt-0.5 font-mono-num">
                        {dict.biomes[run.biome]} · {run.distance}m · Boss ×{run.bosses} ·{' '}
                        {dict.weapons[run.weaponId].name}
                      </div>
                    </div>
                    <div className="text-right text-xs font-mono-num">
                      <div className="font-black text-amber-300">+{run.creditsEarned} ★</div>
                      <div className="text-sky-300/75 mt-0.5">
                        {new Date(run.timestamp).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {modal === 'settings' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between px-4 py-3 rounded-2xl royal-slot">
                <span className="text-sm font-black text-white">{dict.languageLabel}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ language: 'zh' })}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      profile.settings.language === 'zh'
                        ? 'royal-btn-cobalt text-white'
                        : 'royal-btn-slate text-sky-200'
                    }`}
                  >
                    简体中文
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ language: 'en' })}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      profile.settings.language === 'en'
                        ? 'royal-btn-cobalt text-white'
                        : 'royal-btn-slate text-sky-200'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="px-4 py-3 rounded-2xl royal-slot">
                <div className="flex items-center justify-between text-sm font-black text-white mb-2">
                  <label htmlFor="volume-slider">{dict.volumeLabel}</label>
                  <span className="font-mono-num text-amber-300">
                    {Math.round(profile.settings.volume * 100)}%
                  </span>
                </div>
                <input
                  id="volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={profile.settings.volume}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value), muted: false })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between px-4 py-3 rounded-2xl royal-slot">
                <span className="text-sm font-black text-white">{dict.shakeLabel}</span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ screenShake: !profile.settings.screenShake })}
                  className={`px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                    profile.settings.screenShake
                      ? 'royal-btn-emerald text-[#061026]'
                      : 'royal-btn-slate text-sky-200'
                  }`}
                >
                  {profile.settings.screenShake ? dict.on : dict.off}
                </button>
              </div>
            </div>
          )}

          {modal === 'callsign' && (
            <div className="flex flex-col gap-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateCallsign(draftName.trim().slice(0, 12));
                  onClose();
                }}
                className="flex flex-col gap-3"
              >
                <label htmlFor="callsign-input" className="text-xs font-black text-sky-200">
                  {dict.callsignPlaceholder}
                </label>
                <input
                  id="callsign-input"
                  type="text"
                  maxLength={12}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder={dict.callsignPlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl royal-slot text-white text-sm font-black focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="h-12 rounded-2xl royal-btn-gold royal-gloss-strip text-white font-display font-black text-base royal-text-stroke cursor-pointer"
                >
                  {dict.save}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
