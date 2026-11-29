import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, RotateCw, Star } from 'lucide-react';
import { playTap, unlockAudio } from '../audio/soundEngine';
import { getSkillsByDomain } from '../engine/curriculum';
import {
  computeRetrievability,
  getEffectiveNow,
  getSkillStatus,
} from '../engine/fireEngine';
import type { Domain, LearnerProfile, SkillNode, SkillStatus } from '../engine/types';

export interface SkillTreeCanvasProps {
  domain: Domain;
  profile: LearnerProfile;
  recommendedSkillId: string;
  selectedSkillId?: string | null;
  pinnedSkillId?: string | null;
  onSelectSkill: (skillId: string) => void;
}

const TIER_HEIGHT = 148;
const TOP_PAD = 64;
const BOTTOM_PAD = 96;
const MAX_TIER = 6;
const CANVAS_HEIGHT = TOP_PAD + MAX_TIER * TIER_HEIGHT + BOTTOM_PAD;

function getNodeCoords(node: SkillNode, canvasWidth: number): { x: number; y: number } {
  const y = TOP_PAD + (MAX_TIER - node.tier) * TIER_HEIGHT + 52;
  const padX = canvasWidth < 480 ? 44 : 84;
  const x = padX + (node.col / 4.2) * (canvasWidth - padX * 2);
  return { x, y };
}

export const SkillTreeCanvas: React.FC<SkillTreeCanvasProps> = ({
  domain,
  profile,
  recommendedSkillId,
  selectedSkillId = null,
  pinnedSkillId = null,
  onSelectSkill,
}) => {
  const nowMs = getEffectiveNow(profile);
  const skills = useMemo(() => getSkillsByDomain(domain), [domain]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(780, Math.max(330, window.innerWidth - 32)) : 720
  );

  useEffect(() => {
    const el = scrollRef.current;
    const updateWidth = () => {
      const w = el?.clientWidth ?? window.innerWidth;
      setCanvasWidth(Math.min(780, Math.max(330, w - 20)));
    };
    updateWidth();

    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateWidth());
      ro.observe(el);
    }
    window.addEventListener('resize', updateWidth);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  const coordsMap = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    for (const s of skills) {
      map[s.id] = getNodeCoords(s, canvasWidth);
    }
    return map;
  }, [skills, canvasWidth]);

  const statusMap = useMemo(() => {
    const map: Record<string, SkillStatus> = {};
    for (const s of skills) {
      map[s.id] = getSkillStatus(s.id, profile, nowMs);
    }
    return map;
  }, [skills, profile, nowMs]);

  useEffect(() => {
    const el = scrollRef.current;
    const focusId = selectedSkillId && coordsMap[selectedSkillId] ? selectedSkillId : recommendedSkillId;
    const target = coordsMap[focusId];
    if (!el || !target) return;
    const top = Math.max(0, target.y - el.clientHeight * 0.5);
    el.scrollTo({ top, behavior: 'smooth' });
  }, [domain]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="tree-shell adult-dag-shell">
      <div className="tree-scroll-area" ref={scrollRef}>
        <div
          className="tree-stage"
          style={{ width: canvasWidth, height: CANVAS_HEIGHT }}
        >
          {/* Constellation Dependency Edges */}
          <svg
            className="tree-edges-svg"
            width={canvasWidth}
            height={CANVAS_HEIGHT}
            viewBox={`0 0 ${canvasWidth} ${CANVAS_HEIGHT}`}
          >
            {skills.map((skill) =>
              skill.prerequisites.map((prereq) => {
                const from = coordsMap[prereq.id];
                const to = coordsMap[skill.id];
                if (!from || !to) return null;

                const fromStatus = statusMap[prereq.id];
                const toStatus = statusMap[skill.id];
                const lit =
                  (fromStatus === 'mastered' || fromStatus === 'due') &&
                  toStatus !== 'locked';
                const highlighted =
                  selectedSkillId !== null &&
                  (skill.id === selectedSkillId || prereq.id === selectedSkillId);

                const midY = (from.y + to.y) / 2;
                const d = `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;

                return (
                  <path
                    key={`${prereq.id}->${skill.id}`}
                    d={d}
                    className={`tree-edge ${lit ? 'is-lit' : ''} ${
                      highlighted ? 'is-highlighted' : ''
                    }`}
                    strokeWidth={highlighted ? 2.8 : lit ? 2.1 : 1.3}
                    fill="none"
                  />
                );
              })
            )}
          </svg>

          {/* All 44 Interactive Adult DAG Nodes (including locked!) */}
          {skills.map((skill) => {
            const { x, y } = coordsMap[skill.id];
            const status = statusMap[skill.id];
            const prog = profile.skills[skill.id];
            const masteryPct = Math.round((prog?.mastery ?? 0) * 100);
            const isRecommended = skill.id === recommendedSkillId;
            const isSelected = skill.id === selectedSkillId;
            const isPinned = skill.id === pinnedSkillId;
            const showRetrievability =
              (status === 'mastered' || status === 'due') && Boolean(prog);
            const rPct = showRetrievability
              ? Math.round(computeRetrievability(prog, nowMs) * 100)
              : null;
            const rClass =
              rPct === null ? '' : rPct >= 80 ? 'is-high' : rPct >= 60 ? 'is-mid' : 'is-low';

            return (
              <button
                key={skill.id}
                type="button"
                className={`star-node adult-dag-node status-${status} ${
                  isRecommended ? 'is-recommended' : ''
                } ${isSelected ? 'is-selected' : ''} ${isPinned ? 'is-pinned' : ''}`}
                style={{ left: x, top: y }}
                onClick={() => {
                  unlockAudio();
                  playTap(profile.soundEnabled);
                  onSelectSkill(skill.id);
                }}
                aria-label={`${skill.title} (${status})`}
                aria-pressed={isSelected}
              >
                <div className="star-orb">
                  {isRecommended && <span className="star-pulse-ring" aria-hidden="true" />}
                  {isRecommended && !isPinned && (
                    <span className="star-next-pill" aria-hidden="true">
                      ★ Seuraavaksi
                    </span>
                  )}
                  {isPinned && (
                    <span className="dag-pin-badge" title="Kiinnitetty lapsen seuraavaksi">
                      <Star size={11} fill="currentColor" /> Kiinnitetty
                    </span>
                  )}
                  {masteryPct > 0 && status !== 'mastered' && (
                    <svg className="mastery-ring" viewBox="0 0 64 64">
                      <circle cx="32" cy="32" r="28" className="ring-bg" />
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        className="ring-fg"
                        strokeDasharray={176}
                        strokeDashoffset={176 - (176 * masteryPct) / 100}
                      />
                    </svg>
                  )}
                  <span className="star-icon">{skill.icon}</span>

                  {status === 'mastered' && (
                    <span className="star-status-badge is-done" aria-label="Hallussa">
                      <Check size={12} strokeWidth={3.2} />
                    </span>
                  )}
                  {status === 'due' && (
                    <span className="star-status-badge is-due" aria-label="Kerrattavana">
                      <RotateCw size={11} strokeWidth={2.8} />
                    </span>
                  )}
                  {status === 'locked' && (
                    <span className="star-status-badge is-locked" aria-label="Lukittu">
                      <Lock size={10} strokeWidth={2.6} />
                    </span>
                  )}

                  {rPct !== null && (
                    <span className={`dag-r-badge ${rClass}`} title={`FIRe-muistijälki ${rPct}%`}>
                      R {rPct}%
                    </span>
                  )}
                </div>

                <span className="star-label">{skill.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
