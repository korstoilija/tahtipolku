import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapIcon, Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  playCompanionChirp,
  playDomainChime,
  playPop,
  playTap,
  playWoodTap,
  setAmbientMusicEnabled,
  unlockAudio,
} from '../audio/soundEngine';
import { getSkillsByDomain, SKILL_MAP } from '../engine/curriculum';
import { getEffectiveNow, getSkillStatus } from '../engine/fireEngine';
import { type ChildFrontierStone, getChildFrontierStones } from '../engine/scheduler';
import type { Domain, DomainFilter, LearnerProfile, SkillNode, SkillStatus } from '../engine/types';

export interface ChildHomeViewProps {
  domain: Domain;
  profile: LearnerProfile;
  onChangeDomain: (domain: Domain) => void;
  onStartSkill: (skillId: string, domainFilter?: DomainFilter) => void;
  onStartMixedFlow: () => void;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onOpenParentGate: () => void;
}

const COMPANION_AVATARS = ['🦊', '🦉', '🚀', '🐼', '🦁', '🐙', '🦄', '🌟'];

const HOME_DIFFICULTY_OPTIONS: ReadonlyArray<{
  value: -1 | 0 | 1;
  icon: string;
  label: string;
  cls: string;
}> = [
  { value: -1, icon: '🌱', label: 'Helpompi', cls: 'bias-easy' },
  { value: 0, icon: '⭐', label: 'Sopiva', cls: 'bias-auto' },
  { value: 1, icon: '🔥', label: 'Haaste', cls: 'bias-hard' },
];

const SKY_W = 600;
const SKY_H = 180;

const AMBIENT_STARS = [
  { x: 42, y: 122, r: 1.5 },
  { x: 96, y: 68, r: 2 },
  { x: 155, y: 42, r: 1.4 },
  { x: 224, y: 30, r: 1.8 },
  { x: 300, y: 22, r: 2.1 },
  { x: 376, y: 31, r: 1.5 },
  { x: 446, y: 44, r: 1.9 },
  { x: 508, y: 70, r: 1.6 },
  { x: 558, y: 120, r: 1.5 },
  { x: 132, y: 118, r: 1.3 },
  { x: 256, y: 88, r: 1.4 },
  { x: 352, y: 84, r: 1.3 },
  { x: 468, y: 114, r: 1.5 },
  { x: 302, y: 124, r: 1.2 },
];

const HOLD_OPEN_MS = 1200;
const MINIMAP_STORAGE_KEY = 'tahtipolku-show-minimap';

const MAP_W = 640;
const MAP_H = 210;

function computeMinimapPositions(skills: SkillNode[]): Record<string, { x: number; y: number }> {
  const map: Record<string, { x: number; y: number }> = {};
  if (skills.length === 0) return map;

  // Group by tier (1..6 left-to-right) and evenly distribute vertically within each tier
  const byTier: Record<number, SkillNode[]> = {};
  let maxTier = 1;
  for (const s of skills) {
    if (!byTier[s.tier]) byTier[s.tier] = [];
    byTier[s.tier].push(s);
    if (s.tier > maxTier) maxTier = s.tier;
  }

  const padX = 48;
  const padY = 28;
  const tierSpan = Math.max(1, maxTier - 1);

  for (const tierKey of Object.keys(byTier)) {
    const tier = Number(tierKey);
    const colNodes = [...byTier[tier]].sort((a, b) => a.col - b.col);
    const x = padX + ((tier - 1) / tierSpan) * (MAP_W - padX * 2);
    const count = colNodes.length;
    colNodes.forEach((node, idx) => {
      const y =
        count === 1
          ? MAP_H / 2
          : padY + (idx / (count - 1)) * (MAP_H - padY * 2);
      map[node.id] = { x, y };
    });
  }

  return map;
}

export const ChildHomeView: React.FC<ChildHomeViewProps> = ({
  domain,
  profile,
  onChangeDomain,
  onStartSkill,
  onStartMixedFlow,
  onUpdateProfile,
  onOpenParentGate,
}) => {
  const [showCompanionPicker, setShowCompanionPicker] = useState(false);
  const [showMinimap, setShowMinimap] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(MINIMAP_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [cornerHoldProgress, setCornerHoldProgress] = useState(0);
  const [companionHopping, setCompanionHopping] = useState(false);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const triggeredByHoldRef = useRef(false);
  const hopTimerRef = useRef<number | null>(null);

  const activeBias: -1 | 0 | 1 = profile.challengeBias ?? 0;
  const activeBiasOption =
    HOME_DIFFICULTY_OPTIONS.find((opt) => opt.value === activeBias) ??
    HOME_DIFFICULTY_OPTIONS[1];

  const toggleMinimap = () => {
    unlockAudio();
    playTap(profile.soundEnabled);
    setShowMinimap((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MINIMAP_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const nowMs = getEffectiveNow(profile);
  const domainSkills = useMemo(() => getSkillsByDomain(domain), [domain]);

  const statusBySkill = useMemo(() => {
    const map: Record<string, SkillStatus> = {};
    for (const s of domainSkills) {
      map[s.id] = getSkillStatus(s.id, profile, nowMs);
    }
    return map;
  }, [domainSkills, profile, nowMs]);

  const minimapCoords = useMemo(
    () => computeMinimapPositions(domainSkills),
    [domainSkills]
  );

  const minimapEdges = useMemo(() => {
    const edges: Array<{ key: string; d: string; lit: boolean }> = [];
    for (const skill of domainSkills) {
      const to = minimapCoords[skill.id];
      if (!to) continue;
      for (const prereq of skill.prerequisites) {
        const from = minimapCoords[prereq.id];
        if (!from) continue;
        const midX = (from.x + to.x) / 2;
        const fromSt = statusBySkill[prereq.id];
        const toSt = statusBySkill[skill.id];
        const lit =
          (fromSt === 'mastered' || fromSt === 'due') && toSt !== 'locked';
        edges.push({
          key: `${prereq.id}->${skill.id}`,
          d: `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`,
          lit,
        });
      }
    }
    return edges;
  }, [domainSkills, minimapCoords, statusBySkill]);

  const skyStars = useMemo(() => {
    return domainSkills
      .map((skill) => ({
        skill,
        status: statusBySkill[skill.id],
      }))
      .filter((item) => item.status === 'mastered' || item.status === 'due');
  }, [domainSkills, statusBySkill]);

  const rawStones = useMemo<ChildFrontierStone[]>(
    () => getChildFrontierStones(profile, domain, nowMs, 3),
    [profile, domain, nowMs]
  );

  // Arrange stones in a balanced arc with the recommended stone centered
  const arcStones = useMemo<ChildFrontierStone[]>(() => {
    if (rawStones.length <= 1) return rawStones;
    const rec = rawStones.find((s) => s.role === 'recommended') ?? rawStones[0];
    const sides = rawStones.filter((s) => s !== rec);
    if (sides.length >= 2) {
      return [sides[0], rec, sides[1]];
    }
    return [rec, ...sides];
  }, [rawStones]);

  const freshSet = useMemo(
    () => new Set(profile.recentlyMasteredIds ?? []),
    [profile.recentlyMasteredIds]
  );

  // Keep the whisper-quiet Scandinavian ambient lullaby in sync with sound toggle
  useEffect(() => {
    setAmbientMusicEnabled(profile.soundEnabled);
  }, [profile.soundEnabled]);

  // Cleanup corner hold RAF & companion hop timer on unmount
  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
      }
      if (hopTimerRef.current !== null) {
        window.clearTimeout(hopTimerRef.current);
      }
    };
  }, []);

  const stopCornerHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = null;
    setCornerHoldProgress(0);
  };

  const startCornerHold = () => {
    triggeredByHoldRef.current = false;
    holdStartRef.current = performance.now();
    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const pct = Math.min(1, (now - holdStartRef.current) / HOLD_OPEN_MS);
      setCornerHoldProgress(pct);
      if (pct >= 1) {
        triggeredByHoldRef.current = true;
        stopCornerHold();
        unlockAudio();
        playTap(profile.soundEnabled);
        onOpenParentGate();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const triggerCompanionHop = () => {
    if (hopTimerRef.current !== null) {
      window.clearTimeout(hopTimerRef.current);
    }
    setCompanionHopping(false);
    window.requestAnimationFrame(() => {
      setCompanionHopping(true);
      hopTimerRef.current = window.setTimeout(() => {
        setCompanionHopping(false);
        hopTimerRef.current = null;
      }, 560);
    });
  };

  const handleCompanionHeroTap = () => {
    unlockAudio();
    playCompanionChirp(profile.soundEnabled);
    triggerCompanionHop();
  };

  const handleSelectDifficulty = (nextBias: -1 | 0 | 1) => {
    unlockAudio();
    if (nextBias === 1) {
      playPop(profile.soundEnabled, 4);
    } else {
      playWoodTap(profile.soundEnabled, nextBias === -1 ? 1 : 3);
    }
    triggerCompanionHop();
    if (nextBias !== activeBias) {
      onUpdateProfile({ ...profile, challengeBias: nextBias });
    }
  };

  const handleSelectAvatar = (av: string) => {
    unlockAudio();
    playPop(profile.soundEnabled, 3);
    onUpdateProfile({ ...profile, avatar: av });
    setShowCompanionPicker(false);
    triggerCompanionHop();
  };

  return (
    <div className="child-home">
      {/* Ultra-minimal top bar */}
      <header className="top-bar child-top-bar">
        <div className="companion-picker-wrap">
          <button
            type="button"
            className="learner-pill"
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              setShowCompanionPicker((prev) => !prev);
            }}
            aria-label="Valitse kumppani"
            aria-expanded={showCompanionPicker}
          >
            <span className="learner-avatar">{profile.avatar}</span>
            <span className="star-bank">★ {profile.totalStars}</span>
          </button>

          {showCompanionPicker && (
            <>
              <div
                className="companion-backdrop"
                onClick={() => setShowCompanionPicker(false)}
                aria-hidden="true"
              />
              <div className="companion-popover" role="dialog" aria-label="Valitse kumppani">
                {COMPANION_AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    className={`companion-opt ${profile.avatar === av ? 'is-active' : ''}`}
                    onClick={() => handleSelectAvatar(av)}
                    aria-label={`Kumppani ${av}`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Clean big switcher: ABC | 123 | ✨ */}
        <nav className="domain-switch" aria-label="Aihe">
          <button
            type="button"
            className={`domain-btn ${domain === 'reading' ? 'active' : ''}`}
            onClick={() => {
              unlockAudio();
              playDomainChime(profile.soundEnabled, 'reading');
              onChangeDomain('reading');
            }}
          >
            ABC
          </button>
          <button
            type="button"
            className={`domain-btn ${domain === 'math' ? 'active' : ''}`}
            onClick={() => {
              unlockAudio();
              playDomainChime(profile.soundEnabled, 'math');
              onChangeDomain('math');
            }}
          >
            123
          </button>
          <button
            type="button"
            className="domain-btn mix-btn"
            title="Sekoita ABC + 123"
            aria-label="Sekoita lukeminen ja matematiikka"
            onClick={() => {
              unlockAudio();
              playDomainChime(profile.soundEnabled, 'all');
              onStartMixedFlow();
            }}
          >
            <Sparkles size={18} />
          </button>
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className={`btn-ghost icon-only map-toggle-btn ${showMinimap ? 'is-active' : ''}`}
            aria-label={showMinimap ? 'Piilota kartta' : 'Näytä kartta'}
            aria-pressed={showMinimap}
            title={showMinimap ? 'Piilota polkukartta' : 'Näytä polkukartta'}
            onClick={toggleMinimap}
          >
            <MapIcon size={19} />
          </button>

          <button
            type="button"
            className="btn-ghost icon-only"
            aria-label="Ääni"
            onClick={() => {
              unlockAudio();
              updateAudioToggle(profile, onUpdateProfile);
            }}
          >
            {profile.soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>

          <button
            type="button"
            className={`btn-ghost icon-only adult-corner-btn ${
              cornerHoldProgress > 0 ? 'is-holding' : ''
            }`}
            aria-label="Aikuisten alue"
            title="Aikuisten alue"
            onPointerDown={startCornerHold}
            onPointerUp={stopCornerHold}
            onPointerLeave={stopCornerHold}
            onPointerCancel={stopCornerHold}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (triggeredByHoldRef.current) {
                triggeredByHoldRef.current = false;
                return;
              }
              unlockAudio();
              playTap(profile.soundEnabled);
              onOpenParentGate();
            }}
          >
            {cornerHoldProgress > 0 && (
              <svg className="adult-corner-ring" viewBox="0 0 48 48" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r="21"
                  strokeDasharray={132}
                  strokeDashoffset={132 * (1 - cornerHoldProgress)}
                />
              </svg>
            )}
            <Settings size={19} />
          </button>
        </div>
      </header>

      {/* Main 1-screen, zero-scroll meadow */}
      <main className={`child-meadow ${showMinimap ? 'has-minimap' : 'no-minimap'}`}>
        {/* Toggleable Live DAG Minimap (same for both ABC & 123!) */}
        {showMinimap ? (
          <section className="dag-minimap-card" aria-label="Tähtipolun pienoiskartta">
            <svg
              className="dag-minimap-svg"
              viewBox={`0 0 ${MAP_W} ${MAP_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {minimapEdges.map((edge) => (
                <path
                  key={edge.key}
                  d={edge.d}
                  className={`minimap-edge ${edge.lit ? 'is-lit' : ''}`}
                  fill="none"
                />
              ))}
            </svg>

            {domainSkills.map((skill) => {
              const pos = minimapCoords[skill.id];
              if (!pos) return null;
              const status = statusBySkill[skill.id];
              const isRec = rawStones[0]?.skillId === skill.id;
              const isFresh = freshSet.has(skill.id);
              const isLocked = status === 'locked';

              return (
                <button
                  key={skill.id}
                  type="button"
                  disabled={isLocked}
                  className={`minimap-node status-${status} ${isRec ? 'is-current' : ''} ${
                    isFresh ? 'is-fresh-star' : ''
                  }`}
                  style={{
                    left: `${(pos.x / MAP_W) * 100}%`,
                    top: `${(pos.y / MAP_H) * 100}%`,
                  }}
                  title={skill.title}
                  aria-label={skill.title}
                  onClick={() => {
                    if (isLocked) return;
                    unlockAudio();
                    playPop(profile.soundEnabled, 4);
                    onStartSkill(skill.id, domain);
                  }}
                >
                  {isRec && <span className="minimap-pulse" aria-hidden="true" />}
                  <span className="minimap-dot" aria-hidden="true">
                    {status === 'mastered' ? '✓' : isRec ? '★' : ''}
                  </span>
                </button>
              );
            })}

            <div className="sky-count-pill" aria-hidden="true">
              ✦ {skyStars.length}/{domainSkills.length}
            </div>
          </section>
        ) : (
          /* Serene minimal progress sky pill when minimap is toggled OFF */
          <section
            className={`child-sky-dome is-compact ${skyStars.length === 0 ? 'is-empty' : ''}`}
            aria-label="Oma tähtitaivas"
          >
            <svg
              className="sky-dome-svg"
              viewBox={`0 0 ${SKY_W} ${SKY_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {AMBIENT_STARS.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.r}
                  className="sky-ambient-dot"
                />
              ))}
            </svg>
            <button
              type="button"
              className="sky-count-pill is-clickable"
              onClick={toggleMinimap}
              aria-label="Näytä polkukartta"
            >
              ✦ {skyStars.length}/{domainSkills.length}
            </button>
          </section>
        )}

        {/* Expressive Living Companion Hero + Live Difficulty Dial */}
        <section
          className={`meadow-hero ${showMinimap ? 'is-compact' : ''}`}
          aria-label="Kumppani ja vaikeustaso"
        >
          <button
            type="button"
            className={`companion-hero-btn ${companionHopping ? 'is-hopping' : ''}`}
            onClick={handleCompanionHeroTap}
            aria-label="Tervehdi kumppania"
          >
            <span className="companion-sunbeam" aria-hidden="true" />
            <span className="companion-hero-avatar" aria-hidden="true">
              {profile.avatar}
            </span>
            <span
              className={`companion-hero-badge ${activeBiasOption.cls}`}
              aria-hidden="true"
            >
              {activeBiasOption.icon}
            </span>
          </button>

          <div
            className="home-difficulty-dial"
            role="group"
            aria-label="Vaikeustaso"
          >
            {HOME_DIFFICULTY_OPTIONS.map((opt) => {
              const isActive = activeBias === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`home-dial-btn ${opt.cls} ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleSelectDifficulty(opt.value)}
                  aria-pressed={isActive}
                  aria-label={opt.label}
                  title={opt.label}
                >
                  <span className="home-dial-icon" aria-hidden="true">
                    {opt.icon}
                  </span>
                  <span className="home-dial-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3 Luminous Frontier Stepping Stones (1-tap straight into play!) */}
        <section
          className="child-stones-arc"
          data-stone-count={arcStones.length}
          aria-label="Seuraavat askeleet"
        >
          {arcStones.map((stone, idx) => {
            const skill = SKILL_MAP[stone.skillId];
            if (!skill) return null;
            const isRecommended = stone.role === 'recommended';
            const masteryPct = Math.round(Math.max(0, Math.min(1, stone.mastery)) * 100);
            const showProgressRing = masteryPct > 0 && masteryPct < 85;

            return (
              <button
                key={stone.skillId}
                type="button"
                className={`child-stone role-${stone.role} ${
                  isRecommended ? 'is-recommended' : ''
                } ${stone.isPinned ? 'is-pinned' : ''}`}
                aria-label={skill.title}
                onClick={() => {
                  unlockAudio();
                  playPop(profile.soundEnabled, isRecommended ? 4 : idx + 1);
                  onStartSkill(stone.skillId, domain);
                }}
              >
                <div className="child-stone-orb">
                  {isRecommended && (
                    <>
                      <span className="child-stone-halo" aria-hidden="true" />
                      <span className="child-stone-pill" aria-hidden="true">
                        ★ Seuraavaksi
                      </span>
                    </>
                  )}
                  {showProgressRing && (
                    <svg className="child-stone-ring" viewBox="0 0 88 88" aria-hidden="true">
                      <circle cx="44" cy="44" r="40" className="ring-bg" />
                      <circle
                        cx="44"
                        cy="44"
                        r="40"
                        className="ring-fg"
                        strokeDasharray={251.3}
                        strokeDashoffset={251.3 - (251.3 * masteryPct) / 100}
                      />
                    </svg>
                  )}
                  <span className="child-stone-icon">{skill.icon}</span>
                </div>
                <span className="child-stone-label">{skill.shortTitle}</span>
              </button>
            );
          })}
        </section>

        {/* 1-Tap Surprise Toy Play */}
        <div className="home-surprise-row">
          <button
            type="button"
            className="home-play-surprise-btn"
            onClick={() => {
              unlockAudio();
              playDomainChime(profile.soundEnabled, 'all');
              onStartMixedFlow();
            }}
          >
            <span className="home-surprise-spark" aria-hidden="true">
              ✨
            </span>
            <span className="home-surprise-text">Yllätysleikki</span>
          </button>
        </div>
      </main>
    </div>
  );
};

function updateAudioToggle(
  profile: LearnerProfile,
  onUpdateProfile: (profile: LearnerProfile) => void
) {
  const nextEnabled = !profile.soundEnabled;
  setAmbientMusicEnabled(nextEnabled);
  onUpdateProfile({
    ...profile,
    soundEnabled: nextEnabled,
    voiceEnabled: nextEnabled,
  });
}
