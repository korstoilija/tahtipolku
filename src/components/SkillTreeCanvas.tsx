import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Lock, Play, Volume2 } from 'lucide-react';
import { playTap, PRAISE_PHRASES, prefetchSpeech, speakText, unlockAudio } from '../audio/soundEngine';
import { getSkillsByDomain, SKILL_MAP } from '../engine/curriculum';
import { getEffectiveNow, getSkillStatus } from '../engine/fireEngine';
import type { Domain, LearnerProfile, SkillNode, SkillStatus } from '../engine/types';

interface SkillTreeCanvasProps {
  domain: Domain;
  profile: LearnerProfile;
  recommendedSkillId: string;
  selectedSkillId: string | null;
  onSelectSkill: (skillId: string) => void;
  onStartSkill: (skillId: string) => void;
  onStartDiagnostic: () => void;
}

const TIER_HEIGHT = 148;
const TOP_PAD = 72;
const BOTTOM_PAD = 230;
const MAX_TIER = 6;
const CANVAS_HEIGHT = TOP_PAD + MAX_TIER * TIER_HEIGHT + BOTTOM_PAD;

function getNodeCoords(node: SkillNode, canvasWidth: number): { x: number; y: number } {
  const y = TOP_PAD + (MAX_TIER - node.tier) * TIER_HEIGHT + 52;
  const padX = canvasWidth < 480 ? 44 : 96;
  const x = padX + (node.col / 4.2) * (canvasWidth - padX * 2);
  return { x, y };
}

export const SkillTreeCanvas: React.FC<SkillTreeCanvasProps> = ({
  domain,
  profile,
  recommendedSkillId,
  selectedSkillId,
  onSelectSkill,
  onStartSkill,
  onStartDiagnostic,
}) => {
  const nowMs = getEffectiveNow(profile);
  const skills = useMemo(() => getSkillsByDomain(domain), [domain]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(820, Math.max(340, window.innerWidth - 24)) : 760
  );

  useEffect(() => {
    const updateWidth = () => {
      const w = scrollRef.current?.clientWidth ?? window.innerWidth;
      setCanvasWidth(Math.min(820, Math.max(340, w - 16)));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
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
    const target = coordsMap[recommendedSkillId];
    if (!el || !target) return;
    const top = Math.max(0, target.y - el.clientHeight * 0.55);
    el.scrollTo({ top, behavior: 'smooth' });
  }, [domain, recommendedSkillId, coordsMap]);

  // Pre-warm audio for visible unlocked/frontier stars & common praises so taps are 0ms instant!
  useEffect(() => {
    if (!profile.voiceEnabled) return;
    const unlockedTitles = skills
      .filter((s) => statusMap[s.id] !== 'locked')
      .map((s) => s.title);
    prefetchSpeech(
      ['Matematiikka', 'Lukeminen', ...unlockedTitles, ...PRAISE_PHRASES],
      true
    );
  }, [domain, skills, statusMap, profile.voiceEnabled]);

  const selectedNode = selectedSkillId ? SKILL_MAP[selectedSkillId] : null;

  return (
    <div className="tree-shell">
      <div className="tree-scroll-area" ref={scrollRef}>
        <div
          className="tree-stage"
          style={{ width: canvasWidth, height: CANVAS_HEIGHT }}
        >
          {/* Delicate Constellation Threads */}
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
                  selectedSkillId === skill.id || selectedSkillId === prereq.id;

                const midY = (from.y + to.y) / 2;
                const d = `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;

                return (
                  <path
                    key={`${prereq.id}->${skill.id}`}
                    d={d}
                    className={`tree-edge ${lit ? 'is-lit' : ''} ${highlighted ? 'is-highlighted' : ''}`}
                    strokeWidth={highlighted ? 3 : lit ? 2.2 : 1.4}
                    fill="none"
                  />
                );
              })
            )}
          </svg>

          {/* Clean Luminous Star Nodes */}
          {skills.map((skill) => {
            const { x, y } = coordsMap[skill.id];
            const status = statusMap[skill.id];
            const prog = profile.skills[skill.id];
            const masteryPct = Math.round((prog?.mastery ?? 0) * 100);
            const isRecommended = skill.id === recommendedSkillId;
            const isSelected = skill.id === selectedSkillId;

            return (
              <button
                key={skill.id}
                type="button"
                className={`star-node status-${status} ${isRecommended ? 'is-recommended' : ''} ${
                  isSelected ? 'is-selected' : ''
                }`}
                style={{ left: x, top: y }}
                onClick={() => {
                  unlockAudio();
                  playTap(profile.soundEnabled);
                  speakText(skill.title, profile.voiceEnabled, 0.92);
                  onSelectSkill(skill.id);
                }}
                aria-label={skill.title}
              >
                <div className="star-orb">
                  {masteryPct > 0 && (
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
                  <span className="star-icon">
                    {status === 'locked' ? <Lock size={15} /> : skill.icon}
                  </span>
                </div>
                {status !== 'locked' && (
                  <span className="star-label">{skill.shortTitle}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal Floating Action Dock */}
      {selectedNode ? (
        <div className="floating-dock selected-dock">
          <button
            type="button"
            className="dock-speak"
            onClick={() => speakText(selectedNode.title, profile.voiceEnabled, 0.9)}
            aria-label="Kuuntele nimi"
          >
            <span className="dock-emoji">{selectedNode.icon}</span>
            <span className="dock-title">{selectedNode.title}</span>
            <Volume2 size={18} className="cyan-text" />
          </button>

          <button
            type="button"
            className="btn-play-pill"
            onClick={() => {
              unlockAudio();
              onStartSkill(selectedNode.id);
            }}
            aria-label="Pelaa"
          >
            <Play size={22} fill="currentColor" />
          </button>
        </div>
      ) : (
        <div className="floating-dock home-dock">
          <button
            type="button"
            className="btn-quiet-orb"
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              onStartDiagnostic();
            }}
            title="Etsi taso"
            aria-label="Etsi taso"
          >
            <Compass size={22} />
          </button>

          <button
            type="button"
            className="btn-play-orb"
            onClick={() => {
              unlockAudio();
              onStartSkill(recommendedSkillId);
            }}
            aria-label="Aloita peli"
          >
            <Play size={34} fill="currentColor" />
          </button>
        </div>
      )}
    </div>
  );
};
