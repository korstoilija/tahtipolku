import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  playPop,
  playTap,
  PRAISE_PHRASES,
  prefetchSpeech,
  speakText,
  unlockAudio,
} from '../audio/soundEngine';
import { getSkillsByDomain, SKILL_MAP } from '../engine/curriculum';
import { getEffectiveNow, getSkillStatus } from '../engine/fireEngine';
import { type ChildFrontierStone, getChildFrontierStones } from '../engine/scheduler';
import type { Domain, DomainFilter, LearnerProfile, SkillNode } from '../engine/types';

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

function computeDomePositions(skills: SkillNode[]): Record<string, { x: number; y: number }> {
  const map: Record<string, { x: number; y: number }> = {};
  const count = skills.length;
  if (count === 0) return map;

  skills.forEach((skill, idx) => {
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const x = 64 + t * (SKY_W - 128);
    // Gentle dome arch: center stars rise higher, side stars curve softly down
    const archY = 126 - Math.sin(t * Math.PI) * 68;
    // Slight deterministic vertical wave by tier & index so stars form a natural constellation
    const wave = ((idx % 3) - 1) * 16 + ((skill.tier % 2) - 0.5) * 10;
    const y = Math.max(30, Math.min(SKY_H - 30, archY + wave));
    map[skill.id] = { x, y };
  });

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
  const [cornerHoldProgress, setCornerHoldProgress] = useState(0);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const triggeredByHoldRef = useRef(false);

  const nowMs = getEffectiveNow(profile);
  const domainSkills = useMemo(() => getSkillsByDomain(domain), [domain]);

  const skyStars = useMemo(() => {
    return domainSkills
      .map((skill) => ({
        skill,
        status: getSkillStatus(skill.id, profile, nowMs),
      }))
      .filter((item) => item.status === 'mastered' || item.status === 'due');
  }, [domainSkills, profile, nowMs]);

  const skyCoords = useMemo(
    () => computeDomePositions(skyStars.map((s) => s.skill)),
    [skyStars]
  );

  const skyEdges = useMemo(() => {
    const skySet = new Set(skyStars.map((s) => s.skill.id));
    const edges: Array<{ key: string; d: string }> = [];
    const connected = new Set<string>();

    for (const { skill } of skyStars) {
      const to = skyCoords[skill.id];
      if (!to) continue;
      for (const prereq of skill.prerequisites) {
        if (!skySet.has(prereq.id)) continue;
        const from = skyCoords[prereq.id];
        if (!from) continue;
        const ctrlY = Math.min(from.y, to.y) - 14;
        const ctrlX = (from.x + to.x) / 2;
        edges.push({
          key: `${prereq.id}->${skill.id}`,
          d: `M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY}, ${to.x} ${to.y}`,
        });
        connected.add(skill.id);
        connected.add(prereq.id);
      }
    }

    // Gently link adjacent sky stars if they have no prereq link in the dome yet
    for (let i = 1; i < skyStars.length; i++) {
      const prev = skyStars[i - 1].skill;
      const curr = skyStars[i].skill;
      if (connected.has(prev.id) && connected.has(curr.id)) continue;
      const from = skyCoords[prev.id];
      const to = skyCoords[curr.id];
      if (!from || !to) continue;
      const ctrlY = Math.min(from.y, to.y) - 10;
      const ctrlX = (from.x + to.x) / 2;
      edges.push({
        key: `seq-${prev.id}-${curr.id}`,
        d: `M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY}, ${to.x} ${to.y}`,
      });
    }

    return edges;
  }, [skyStars, skyCoords]);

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

  // Pre-warm audio for domain switchers, visible frontier stones & praise phrases
  useEffect(() => {
    if (!profile.voiceEnabled) return;
    const stoneTitles = rawStones
      .map((s) => SKILL_MAP[s.skillId]?.title)
      .filter((t): t is string => Boolean(t));
    prefetchSpeech(['Matematiikka', 'Lukeminen', ...stoneTitles, ...PRAISE_PHRASES], true);
  }, [rawStones, profile.voiceEnabled]);

  // Cleanup corner hold RAF on unmount
  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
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

  const handleSelectAvatar = (av: string) => {
    unlockAudio();
    playPop(profile.soundEnabled, 3);
    onUpdateProfile({ ...profile, avatar: av });
    setShowCompanionPicker(false);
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
              playTap(profile.soundEnabled);
              speakText('Lukeminen', profile.voiceEnabled, 0.92);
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
              playTap(profile.soundEnabled);
              speakText('Matematiikka', profile.voiceEnabled, 0.92);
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
              playPop(profile.soundEnabled, 4);
              onStartMixedFlow();
            }}
          >
            <Sparkles size={18} />
          </button>
        </nav>

        <div className="top-actions">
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
      <main className="child-meadow">
        {/* Living Starlight Sky Dome — zero locked nodes! */}
        <section
          className={`child-sky-dome ${skyStars.length === 0 ? 'is-empty' : ''}`}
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
            {skyEdges.map((edge) => (
              <path key={edge.key} d={edge.d} className="sky-thread" fill="none" />
            ))}
          </svg>

          {skyStars.map(({ skill, status }) => {
            const pos = skyCoords[skill.id];
            if (!pos) return null;
            const isFresh = freshSet.has(skill.id);

            return (
              <button
                key={skill.id}
                type="button"
                className={`sky-star ${status === 'due' ? 'is-due' : ''} ${
                  isFresh ? 'is-fresh-star' : ''
                }`}
                style={{
                  left: `${(pos.x / SKY_W) * 100}%`,
                  top: `${(pos.y / SKY_H) * 100}%`,
                }}
                title={skill.title}
                aria-label={skill.title}
                onClick={() => {
                  unlockAudio();
                  playPop(profile.soundEnabled, 5);
                  onStartSkill(skill.id, domain);
                }}
              >
                <span className="sky-star-glow" aria-hidden="true" />
                <span className="sky-star-icon">{skill.icon}</span>
              </button>
            );
          })}

          {skyStars.length > 0 && (
            <div className="sky-count-pill" aria-hidden="true">
              ✦ {skyStars.length}
            </div>
          )}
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
      </main>
    </div>
  );
};

function updateAudioToggle(
  profile: LearnerProfile,
  onUpdateProfile: (profile: LearnerProfile) => void
) {
  const nextEnabled = !profile.soundEnabled;
  onUpdateProfile({
    ...profile,
    soundEnabled: nextEnabled,
    voiceEnabled: nextEnabled,
  });
}
