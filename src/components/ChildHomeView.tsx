import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapIcon, Settings, Volume2, VolumeX } from 'lucide-react';
import { playTap, unlockAudio } from '../audio/soundEngine';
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

const HOLD_OPEN_MS = 1200;
const MINIMAP_STORAGE_KEY = 'tahtipolku-show-minimap-v2';

const MAP_W = 640;
const MAP_H = 190;

const DIFFICULTY_OPTIONS: Array<{
  value: -1 | 0 | 1;
  icon: string;
  label: string;
}> = [
  { value: -1, icon: '🌱', label: 'Helppo' },
  { value: 0, icon: '⭐', label: 'Sopiva' },
  { value: 1, icon: '🔥', label: 'Haaste' },
];

function computeMinimapPositions(skills: SkillNode[]): Record<string, { x: number; y: number }> {
  const map: Record<string, { x: number; y: number }> = {};
  if (skills.length === 0) return map;

  const byTier: Record<number, SkillNode[]> = {};
  let maxTier = 1;
  for (const s of skills) {
    if (!byTier[s.tier]) byTier[s.tier] = [];
    byTier[s.tier].push(s);
    if (s.tier > maxTier) maxTier = s.tier;
  }

  const padX = 44;
  const padY = 26;
  const tierSpan = Math.max(1, maxTier - 1);

  for (const tierKey of Object.keys(byTier)) {
    const tier = Number(tierKey);
    const colNodes = [...byTier[tier]].sort((a, b) => a.col - b.col);
    const x = padX + ((tier - 1) / tierSpan) * (MAP_W - padX * 2);
    const count = colNodes.length;
    colNodes.forEach((node, idx) => {
      const y = count === 1 ? MAP_H / 2 : padY + (idx / (count - 1)) * (MAP_H - padY * 2);
      map[node.id] = { x, y };
    });
  }

  return map;
}

/**
 * Clean, calm, distraction-free Home screen (Dieter Rams "Less, but better"):
 * - Top bar: ABC / 123 switcher + 3 quiet utility icons (Map, Sound, Adult)
 * - Center: 3 large, inviting tactile cards straight into play (1 tap)
 * - Optional toggleable DAG minimap (OFF by default)
 * - Bottom: quiet 🌱 | ⭐ | 🔥 difficulty selector + star total
 */
export const ChildHomeView: React.FC<ChildHomeViewProps> = ({
  domain,
  profile,
  onChangeDomain,
  onStartSkill,
  onUpdateProfile,
  onOpenParentGate,
}) => {
  const [showMinimap, setShowMinimap] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MINIMAP_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [cornerHoldProgress, setCornerHoldProgress] = useState(0);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const triggeredByHoldRef = useRef(false);

  const activeBias: -1 | 0 | 1 = profile.challengeBias ?? 0;
  const nowMs = getEffectiveNow(profile);
  const domainSkills = useMemo(() => getSkillsByDomain(domain), [domain]);

  const statusBySkill = useMemo(() => {
    const map: Record<string, SkillStatus> = {};
    for (const s of domainSkills) {
      map[s.id] = getSkillStatus(s.id, profile, nowMs);
    }
    return map;
  }, [domainSkills, profile, nowMs]);

  const masteredCount = useMemo(
    () =>
      domainSkills.filter((s) => {
        const st = statusBySkill[s.id];
        return st === 'mastered' || st === 'due';
      }).length,
    [domainSkills, statusBySkill]
  );

  const minimapCoords = useMemo(() => computeMinimapPositions(domainSkills), [domainSkills]);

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
        const lit = (fromSt === 'mastered' || fromSt === 'due') && toSt !== 'locked';
        edges.push({
          key: `${prereq.id}->${skill.id}`,
          d: `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`,
          lit,
        });
      }
    }
    return edges;
  }, [domainSkills, minimapCoords, statusBySkill]);

  const rawStones = useMemo<ChildFrontierStone[]>(
    () => getChildFrontierStones(profile, domain, nowMs, 3),
    [profile, domain, nowMs]
  );

  const arcStones = useMemo<ChildFrontierStone[]>(() => {
    if (rawStones.length <= 1) return rawStones;
    const rec = rawStones.find((s) => s.role === 'recommended') ?? rawStones[0];
    const sides = rawStones.filter((s) => s !== rec);
    if (sides.length >= 2) return [sides[0], rec, sides[1]];
    return [rec, ...sides];
  }, [rawStones]);

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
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

  const toggleMinimap = () => {
    unlockAudio();
    playTap(profile.soundEnabled);
    setShowMinimap((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MINIMAP_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="clean-home">
      <header className="clean-top-bar">
        <nav className="clean-domain-switch" aria-label="Aihe">
          <button
            type="button"
            className={`clean-domain-btn ${domain === 'reading' ? 'is-active' : ''}`}
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              onChangeDomain('reading');
            }}
          >
            ABC
          </button>
          <button
            type="button"
            className={`clean-domain-btn ${domain === 'math' ? 'is-active' : ''}`}
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              onChangeDomain('math');
            }}
          >
            123
          </button>
        </nav>

        <div className="clean-top-actions">
          <button
            type="button"
            className={`clean-icon-btn ${showMinimap ? 'is-active' : ''}`}
            aria-label={showMinimap ? 'Piilota kartta' : 'Näytä kartta'}
            aria-pressed={showMinimap}
            onClick={toggleMinimap}
          >
            <MapIcon size={18} />
          </button>

          <button
            type="button"
            className="clean-icon-btn"
            aria-label="Ääni"
            onClick={() => {
              unlockAudio();
              const nextEnabled = !profile.soundEnabled;
              onUpdateProfile({
                ...profile,
                soundEnabled: nextEnabled,
                voiceEnabled: nextEnabled,
              });
            }}
          >
            {profile.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>

          <button
            type="button"
            className={`clean-icon-btn adult-corner-btn ${
              cornerHoldProgress > 0 ? 'is-holding' : ''
            }`}
            aria-label="Aikuisten alue"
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
            <Settings size={18} />
          </button>
        </div>
      </header>

      <main className="clean-home-stage">
        {showMinimap && (
          <section className="clean-minimap" aria-label="Tähtipolun kartta">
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
              const isLocked = status === 'locked';
              return (
                <button
                  key={skill.id}
                  type="button"
                  disabled={isLocked}
                  className={`minimap-node status-${status} ${isRec ? 'is-current' : ''}`}
                  style={{
                    left: `${(pos.x / MAP_W) * 100}%`,
                    top: `${(pos.y / MAP_H) * 100}%`,
                  }}
                  title={skill.title}
                  aria-label={skill.title}
                  onClick={() => {
                    if (isLocked) return;
                    unlockAudio();
                    playTap(profile.soundEnabled);
                    onStartSkill(skill.id, domain);
                  }}
                >
                  <span className="minimap-dot" aria-hidden="true">
                    {status === 'mastered' ? '✓' : ''}
                  </span>
                </button>
              );
            })}
            <span className="clean-minimap-count">
              {masteredCount}/{domainSkills.length}
            </span>
          </section>
        )}

        <section className="clean-cards-row" aria-label="Valitse tehtävä">
          {arcStones.map((stone) => {
            const skill = SKILL_MAP[stone.skillId];
            if (!skill) return null;
            const isPrimary = stone.role === 'recommended';
            const masteryPct = Math.round(Math.max(0, Math.min(1, stone.mastery)) * 100);
            return (
              <button
                key={stone.skillId}
                type="button"
                className={`clean-skill-card ${isPrimary ? 'is-primary' : ''}`}
                aria-label={skill.title}
                onClick={() => {
                  unlockAudio();
                  playTap(profile.soundEnabled);
                  onStartSkill(stone.skillId, domain);
                }}
              >
                <span className="clean-card-icon" aria-hidden="true">
                  {skill.icon}
                </span>
                <span className="clean-card-title">{skill.shortTitle}</span>
                {masteryPct > 0 && (
                  <span className="clean-card-bar" aria-hidden="true">
                    <span
                      className="clean-card-bar-fill"
                      style={{ width: `${masteryPct}%` }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </section>
      </main>

      <footer className="clean-home-footer">
        <div className="clean-dial" role="group" aria-label="Vaikeustaso">
          {DIFFICULTY_OPTIONS.map((opt) => {
            const isActive = activeBias === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`clean-dial-btn ${isActive ? 'is-active' : ''}`}
                aria-pressed={isActive}
                aria-label={opt.label}
                title={opt.label}
                onClick={() => {
                  unlockAudio();
                  playTap(profile.soundEnabled);
                  if (opt.value !== activeBias) {
                    onUpdateProfile({ ...profile, challengeBias: opt.value });
                  }
                }}
              >
                <span>{opt.icon}</span>
              </button>
            );
          })}
        </div>

        <span className="clean-star-total" aria-label={`${profile.totalStars} tähteä`}>
          ★ {profile.totalStars}
        </span>
      </footer>
    </div>
  );
};
