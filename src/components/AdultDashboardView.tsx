import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Compass,
  FlaskConical,
  Lock,
  Network,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Star,
  Unlock,
  UserPlus,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { playSuccess, playTap, speakText, unlockAudio } from '../audio/soundEngine';
import { getSkillsByDomain, SKILL_MAP, SKILLS } from '../engine/curriculum';
import {
  computeRetrievability,
  createEmptySkillProgress,
  createLearnerProfile,
  getEffectiveNow,
  getSkillStatus,
} from '../engine/fireEngine';
import { pickNextBestSkill } from '../engine/scheduler';
import type { Domain, LearnerProfile, SkillStatus } from '../engine/types';
import { SkillTreeCanvas } from './SkillTreeCanvas';

export interface AdultDashboardViewProps {
  profiles: LearnerProfile[];
  activeProfile: LearnerProfile;
  domain: Domain;
  onChangeDomain: (domain: Domain) => void;
  onSelectProfile: (id: string) => void;
  onAddProfile: (profile: LearnerProfile) => void;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onStartSkill: (skillId: string) => void;
  onStartDiagnostic: (domain: Domain) => void;
  onExitToChild: () => void;
}

type AdultTab = 'dag' | 'science' | 'settings';

const FOUNDATION_SKILL_IDS = [
  'm-subitize',
  'm-count-10',
  'm-compare-10',
  'm-make-5',
  'm-make-10',
  'm-add-10',
  'm-sub-10',
  'm-place-value',
  'm-add-20',
  'r-rhymes',
  'r-first-sound',
  'r-syllables',
  'r-satpin',
  'r-mdgock',
  'r-eurhb',
  'r-vwxyz',
];

const AVATARS = ['🦊', '🦉', '🚀', '🐼', '🦁', '🐙', '🦄', '🌟'];

const STATUS_LABELS: Record<SkillStatus, string> = {
  mastered: 'Hallussa',
  due: 'Kerrattavana',
  learning: 'Harjoittelussa',
  frontier: 'Avoin (ZPD)',
  locked: 'Lukittu',
};

const MODALITY_LABELS: Record<string, string> = {
  recognize: 'Tunnistus',
  write: 'Kirjoitus',
  blend: 'Liu’utus',
  build: 'Rakennus',
  manipulate: 'Manipulatiivi',
};

export const AdultDashboardView: React.FC<AdultDashboardViewProps> = ({
  profiles,
  activeProfile,
  domain,
  onChangeDomain,
  onSelectProfile,
  onAddProfile,
  onUpdateProfile,
  onStartSkill,
  onStartDiagnostic,
  onExitToChild,
}) => {
  const [tab, setTab] = useState<AdultTab>('dag');
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('🦉');
  const [confirmReset, setConfirmReset] = useState(false);

  const nowMs = getEffectiveNow(activeProfile);
  const readingCount = useMemo(() => getSkillsByDomain('reading').length, []);
  const mathCount = useMemo(() => getSkillsByDomain('math').length, []);

  const recommendedSkillId = useMemo(
    () => pickNextBestSkill(activeProfile, domain, nowMs),
    [activeProfile, domain, nowMs]
  );

  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 900) {
      return recommendedSkillId;
    }
    return null;
  });

  // Reset confirmation timeout & profile change guard
  useEffect(() => {
    setConfirmReset(false);
  }, [activeProfile.id, tab]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 6000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const statuses = useMemo(
    () =>
      SKILLS.map((s) => ({
        skill: s,
        status: getSkillStatus(s.id, activeProfile, nowMs),
        prog: activeProfile.skills[s.id],
        r: computeRetrievability(activeProfile.skills[s.id], nowMs),
      })),
    [activeProfile, nowMs]
  );

  const masteredCount = statuses.filter(
    (s) => s.status === 'mastered' || s.status === 'due'
  ).length;
  const dueCount = statuses.filter((s) => s.status === 'due').length;
  const frontierCount = statuses.filter((s) => s.status === 'frontier').length;
  const preventedReviews = activeProfile.fireLog.filter(
    (e) => e.preventedExplicitReview
  ).length;

  const activeConfusions = useMemo(
    () =>
      (activeProfile.confusions ?? [])
        .filter((c) => c.count > 0)
        .sort((a, b) => b.count - a.count || b.lastSeenAt - a.lastSeenAt),
    [activeProfile.confusions]
  );

  const selectedSkill = selectedSkillId ? SKILL_MAP[selectedSkillId] ?? null : null;
  const selectedStatus: SkillStatus | null = selectedSkill
    ? getSkillStatus(selectedSkill.id, activeProfile, nowMs)
    : null;
  const selectedProg = selectedSkill ? activeProfile.skills[selectedSkill.id] : undefined;
  const selectedR = selectedProg ? computeRetrievability(selectedProg, nowMs) : null;
  const selectedConfusions = selectedSkill
    ? activeConfusions.filter((c) => c.skillId === selectedSkill.id)
    : [];

  const shiftDays = (days: number) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    onUpdateProfile({
      ...activeProfile,
      simulatedDaysOffset: Math.max(0, activeProfile.simulatedDaysOffset + days),
    });
  };

  const toggleMasterSkill = (skillId: string) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    const existing = activeProfile.skills[skillId];
    const nextSkills = { ...activeProfile.skills };
    let nextPinned = activeProfile.pinnedNextSkillId ?? null;

    if (existing && existing.mastery >= 0.85) {
      delete nextSkills[skillId];
    } else {
      nextSkills[skillId] = {
        ...(existing ?? createEmptySkillProgress(skillId, nowMs)),
        mastery: 0.92,
        stabilityDays: 7,
        lastReviewedAt: nowMs,
        inferredFromDiagnostic: true,
      };
      if (nextPinned === skillId) {
        nextPinned = null;
      }
    }
    onUpdateProfile({
      ...activeProfile,
      skills: nextSkills,
      pinnedNextSkillId: nextPinned,
    });
  };

  const togglePinSkill = (skillId: string) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    const isCurrentlyPinned = activeProfile.pinnedNextSkillId === skillId;
    onUpdateProfile({
      ...activeProfile,
      pinnedNextSkillId: isCurrentlyPinned ? null : skillId,
    });
  };

  const applyFoundationPreset = () => {
    unlockAudio();
    playSuccess(activeProfile.soundEnabled);
    const nextSkills = { ...activeProfile.skills };
    for (const id of FOUNDATION_SKILL_IDS) {
      const existing = nextSkills[id];
      if (!existing || existing.mastery < 0.88) {
        nextSkills[id] = {
          ...(existing ?? createEmptySkillProgress(id, nowMs)),
          mastery: 0.91,
          stabilityDays: 7,
          lastReviewedAt: nowMs,
          inferredFromDiagnostic: true,
        };
      }
    }
    onUpdateProfile({ ...activeProfile, skills: nextSkills });
  };

  const unlockAllTasks = () => {
    unlockAudio();
    playSuccess(activeProfile.soundEnabled);
    const nextSkills = { ...activeProfile.skills };
    for (const skill of SKILLS) {
      const existing = nextSkills[skill.id];
      if (!existing || existing.attempts === 0) {
        nextSkills[skill.id] = {
          ...(existing ?? createEmptySkillProgress(skill.id, nowMs)),
          mastery: Math.max(existing?.mastery ?? 0, 0.25),
          attempts: Math.max(existing?.attempts ?? 0, 1),
          stabilityDays: existing?.stabilityDays ?? 3,
          lastReviewedAt: nowMs,
        };
      }
    }
    onUpdateProfile({ ...activeProfile, skills: nextSkills });
  };

  const handleResetProgressClick = () => {
    unlockAudio();
    if (!confirmReset) {
      playTap(activeProfile.soundEnabled);
      setConfirmReset(true);
      return;
    }
    playTap(activeProfile.soundEnabled);
    onUpdateProfile({
      ...activeProfile,
      skills: {},
      fireLog: [],
      confusions: [],
      recentSessions: [],
      totalStars: 0,
      simulatedDaysOffset: 0,
      pinnedNextSkillId: null,
      recentlyMasteredIds: [],
    });
    setConfirmReset(false);
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    unlockAudio();
    playSuccess(activeProfile.soundEnabled);
    const p = createLearnerProfile(trimmed, newAvatar);
    onAddProfile(p);
    setNewName('');
  };

  const handleDomainSwitch = (nextDomain: Domain) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    onChangeDomain(nextDomain);
    if (selectedSkillId && SKILL_MAP[selectedSkillId]?.domain !== nextDomain) {
      setSelectedSkillId(
        typeof window !== 'undefined' && window.innerWidth >= 900
          ? pickNextBestSkill(activeProfile, nextDomain, nowMs)
          : null
      );
    }
  };

  return (
    <div className="adult-dashboard">
      {/* Crisp Adult Header */}
      <header className="adult-header">
        <div className="adult-header-top">
          <button
            type="button"
            className="btn-primary adult-exit-btn"
            onClick={() => {
              unlockAudio();
              playTap(activeProfile.soundEnabled);
              onExitToChild();
            }}
          >
            <ArrowLeft size={18} /> Lapsen näkymään
          </button>

          <div className="adult-profile-badge" title="Aktiivinen pelaaja">
            <span className="adult-profile-avatar">{activeProfile.avatar}</span>
            <div className="adult-profile-meta">
              <div className="adult-profile-name-row">
                <strong>{activeProfile.name}</strong>
                <span className="adult-version-badge" title="Tähtipolku v13">
                  v13
                </span>
              </div>
              <span>
                {masteredCount} / {SKILLS.length} hallussa · ★ {activeProfile.totalStars}
              </span>
            </div>
          </div>
        </div>

        <nav className="adult-tabs" aria-label="Aikuisten välilehdet">
          <button
            type="button"
            className={`tab-btn ${tab === 'dag' ? 'active' : ''}`}
            onClick={() => setTab('dag')}
          >
            <Network size={15} /> Taitokartta ({SKILLS.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'science' ? 'active' : ''}`}
            onClick={() => setTab('science')}
          >
            <FlaskConical size={15} /> Oppimistiede &amp; FIRe
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Users size={15} /> Pelaajat &amp; Asetukset
          </button>
        </nav>
      </header>

      {/* TAB 1: Full Interactive 44-Skill DAG + Skill Inspector */}
      {tab === 'dag' && (
        <div className="adult-dag-section">
          <div className="adult-dag-toolbar">
            <div className="adult-domain-switch" role="tablist" aria-label="Aihealue">
              <button
                type="button"
                role="tab"
                aria-selected={domain === 'reading'}
                className={`adult-domain-btn ${domain === 'reading' ? 'active' : ''}`}
                onClick={() => handleDomainSwitch('reading')}
              >
                Lukeminen ({readingCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={domain === 'math'}
                className={`adult-domain-btn ${domain === 'math' ? 'active' : ''}`}
                onClick={() => handleDomainSwitch('math')}
              >
                Matematiikka ({mathCount})
              </button>
            </div>

            <div className="adult-quick-actions">
              <button
                type="button"
                className="btn-ghost adult-tool-btn"
                onClick={() => {
                  unlockAudio();
                  playTap(activeProfile.soundEnabled);
                  onStartDiagnostic(domain);
                }}
              >
                <Compass size={15} /> Tasokartoitus
              </button>
              <button
                type="button"
                className="btn-secondary adult-tool-btn"
                onClick={applyFoundationPreset}
              >
                <Zap size={15} /> Tavut &amp; Kertolasku
              </button>
              <button
                type="button"
                className="btn-ghost adult-tool-btn"
                onClick={unlockAllTasks}
              >
                <Unlock size={15} /> Avaa kaikki {SKILLS.length}
              </button>
            </div>
          </div>

          <div className={`adult-dag-layout ${selectedSkill ? 'has-inspector' : ''}`}>
            <div className="adult-dag-canvas-col">
              <SkillTreeCanvas
                domain={domain}
                profile={activeProfile}
                recommendedSkillId={recommendedSkillId}
                selectedSkillId={selectedSkillId}
                pinnedSkillId={activeProfile.pinnedNextSkillId ?? null}
                onSelectSkill={(id) => setSelectedSkillId(id)}
              />
            </div>

            <aside
              className={`skill-inspector ${selectedSkill ? 'is-open' : 'is-empty'}`}
              aria-label="Taidon tarkastelu"
            >
              {selectedSkill && selectedStatus ? (
                <div className="inspector-body">
                  <div className="inspector-header">
                    <div className="inspector-title-row">
                      <span className="inspector-icon">{selectedSkill.icon}</span>
                      <div>
                        <div className="inspector-badges">
                          <span className="inspector-tier">Taso {selectedSkill.tier}</span>
                          <span className={`inspector-status status-${selectedStatus}`}>
                            {STATUS_LABELS[selectedStatus]}
                          </span>
                          {activeProfile.pinnedNextSkillId === selectedSkill.id && (
                            <span className="inspector-pin-pill">★ Lapsen seuraava</span>
                          )}
                        </div>
                        <h3>{selectedSkill.title}</h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost icon-only inspector-close-btn"
                      aria-label="Sulje tarkastelu"
                      onClick={() => setSelectedSkillId(null)}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <p className="inspector-tagline">{selectedSkill.tagline}</p>

                  <div className="inspector-science-note">
                    <FlaskConical size={14} className="cyan-text" />
                    <span>{selectedSkill.scienceNote}</span>
                  </div>

                  <div className="inspector-stats">
                    <div className="inspector-stat">
                      <span>Osaaminen</span>
                      <strong>{Math.round((selectedProg?.mastery ?? 0) * 100)}%</strong>
                    </div>
                    <div className="inspector-stat">
                      <span>Vakaus</span>
                      <strong>
                        {selectedProg ? `${selectedProg.stabilityDays.toFixed(1)} pv` : '—'}
                      </strong>
                    </div>
                    <div className="inspector-stat">
                      <span>Muistijälki (R)</span>
                      <strong className="cyan-text">
                        {selectedR !== null ? `${Math.round(selectedR * 100)}%` : '—'}
                      </strong>
                    </div>
                  </div>

                  {(selectedProg?.demonstratedModalities?.length ?? 0) > 0 && (
                    <div className="inspector-modalities">
                      <span className="inspector-section-label">Osoitetut tavat:</span>
                      <div className="inspector-chip-row">
                        {selectedProg?.demonstratedModalities?.map((m) => (
                          <span key={m} className="inspector-chip">
                            {MODALITY_LABELS[m] ?? m}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="inspector-prereqs">
                    <span className="inspector-section-label">Esitiedot &amp; FIRe-painot</span>
                    {selectedSkill.prerequisites.length === 0 ? (
                      <p className="muted-note">Perustaito (ei esitietoja).</p>
                    ) : (
                      <div className="inspector-chip-row">
                        {selectedSkill.prerequisites.map((pre) => {
                          const preNode = SKILL_MAP[pre.id];
                          if (!preNode) return null;
                          const preStatus = getSkillStatus(pre.id, activeProfile, nowMs);
                          const isMet = preStatus === 'mastered' || preStatus === 'due';
                          return (
                            <button
                              key={pre.id}
                              type="button"
                              className={`inspector-prereq-chip ${isMet ? 'is-met' : ''}`}
                              onClick={() => {
                                if (preNode.domain !== domain) {
                                  onChangeDomain(preNode.domain);
                                }
                                setSelectedSkillId(pre.id);
                              }}
                            >
                              <span>{isMet ? '✓' : '○'}</span>
                              <span>{preNode.shortTitle}</span>
                              <span className="prereq-weight">
                                {Math.round(pre.weight * 100)}%
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {selectedConfusions.length > 0 && (
                    <div className="inspector-confusions">
                      <span className="inspector-section-label">Sekaannusparit</span>
                      <div className="inspector-chip-row">
                        {selectedConfusions.slice(0, 4).map((c, idx) => (
                          <span key={idx} className="inspector-chip is-warn">
                            {c.expected} ↔ {c.chosen} ({c.count}×)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="inspector-actions">
                    <button
                      type="button"
                      className="btn-primary inspector-action-btn"
                      onClick={() => {
                        unlockAudio();
                        playTap(activeProfile.soundEnabled);
                        onStartSkill(selectedSkill.id);
                      }}
                    >
                      <Play size={16} fill="currentColor" /> Kokeile tehtävää
                    </button>

                    <button
                      type="button"
                      className={`btn-secondary inspector-action-btn ${
                        selectedStatus === 'mastered' || selectedStatus === 'due'
                          ? 'is-mastered-btn'
                          : ''
                      }`}
                      onClick={() => toggleMasterSkill(selectedSkill.id)}
                    >
                      <Check size={16} />
                      {selectedStatus === 'mastered' || selectedStatus === 'due'
                        ? 'Kumoa hallinta'
                        : 'Merkitse hallituksi'}
                    </button>

                    <button
                      type="button"
                      className={`btn-ghost inspector-action-btn ${
                        activeProfile.pinnedNextSkillId === selectedSkill.id
                          ? 'is-pinned-btn'
                          : ''
                      }`}
                      onClick={() => togglePinSkill(selectedSkill.id)}
                    >
                      <Star
                        size={16}
                        fill={
                          activeProfile.pinnedNextSkillId === selectedSkill.id
                            ? 'currentColor'
                            : 'none'
                        }
                      />
                      {activeProfile.pinnedNextSkillId === selectedSkill.id
                        ? 'Poista kiinnitys seuraavaksi'
                        : 'Aseta lapsen seuraavaksi'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="inspector-empty-state">
                  <Network size={28} className="cyan-text" />
                  <p>
                    Napauta mitä tahansa taitosolmua (myös lukittua) tarkastellaksesi sen
                    muistijälkeä, kokeillaksesi tehtävää tai kiinnittääksesi sen lapsen seuraavaksi
                    askeleeksi.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* TAB 2: Oppimistiede & FIRe */}
      {tab === 'science' && (
        <div className="adult-panel-scroll">
          <div className="adult-panel-inner">
            <div className="kpi-grid">
              <div className="kpi-card">
                <span>Hallussa</span>
                <strong>
                  {masteredCount} / {SKILLS.length}
                </strong>
              </div>
              <div className="kpi-card">
                <span>Osaamisraja (ZPD)</span>
                <strong className="cyan-text">{frontierCount}</strong>
              </div>
              <div className="kpi-card">
                <span>Kerrattavana</span>
                <strong className="gold-text">{dueCount}</strong>
              </div>
              <div className="kpi-card">
                <span>FIRe-säästetyt</span>
                <strong className="violet-text">
                  {preventedReviews} ({activeProfile.fireLog.length} yht.)
                </strong>
              </div>
            </div>

            {/* Confusion Radar with 1-tap Practice */}
            <div className="sim-box">
              <div className="sim-head">
                <Zap size={18} className="gold-text" />
                <div>
                  <strong>Sekaannustutka</strong>
                  <p>
                    Kun sama äänteellinen tai laskullinen pari menee sekaisin, voit harjoitella sitä
                    suoraan yhdellä napautuksella.
                  </p>
                </div>
              </div>
              {activeConfusions.length > 0 ? (
                <div className="fire-log-list">
                  {activeConfusions.slice(0, 8).map((c, i) => (
                    <div key={`${c.skillId}-${c.expected}-${c.chosen}-${i}`} className="fire-log-row">
                      <span>
                        {SKILL_MAP[c.skillId]?.shortTitle ?? c.skillId}:{' '}
                        <strong>{c.expected}</strong> ↔ {c.chosen}{' '}
                        <span className="fire-credit-tag">({c.count}×)</span>
                      </span>
                      <button
                        type="button"
                        className="btn-secondary adult-mini-practice"
                        onClick={() => {
                          unlockAudio();
                          playTap(activeProfile.soundEnabled);
                          onStartSkill(c.skillId);
                        }}
                      >
                        <Play size={13} fill="currentColor" /> Harjoittele
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted-note">Ei vielä toistuvia sekaannuspareja!</p>
              )}
            </div>

            {/* Time Machine */}
            <div className="sim-box">
              <div className="sim-head">
                <Clock size={18} className="gold-text" />
                <div>
                  <strong>Aikakone (testaa kertausta &amp; FIRe-mallia)</strong>
                  <p>
                    Aikasiirtymä: <strong>+{activeProfile.simulatedDaysOffset} pv</strong>. Hyppää
                    eteenpäin nähdäksesi muistijälkien (`R%`) laskun ja FIRe-kertaukset.
                  </p>
                </div>
              </div>
              <div className="control-row">
                <button type="button" className="btn-secondary" onClick={() => shiftDays(2)}>
                  +2 pv
                </button>
                <button type="button" className="btn-secondary" onClick={() => shiftDays(7)}>
                  +7 pv
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    onUpdateProfile({ ...activeProfile, simulatedDaysOffset: 0 })
                  }
                >
                  <RotateCcw size={15} /> Nollaa
                </button>
              </div>
            </div>

            {/* Offline MP3 Voice Test */}
            <div className="sim-box">
              <div className="sim-head">
                <Volume2 size={18} className="cyan-text" />
                <div>
                  <strong>Suomenkielinen puheääni (Offline MP3)</strong>
                  <p>
                    Puheklipit on pakattu suoraan sovellukseen — toimii 0 ms viiveellä ja ilman
                    verkkoyhteyttä.
                  </p>
                </div>
              </div>
              <div className="control-row">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    unlockAudio();
                    speakText('Hei! Lähdetään yhdessä tähtipolulle!', true);
                  }}
                >
                  <Volume2 size={16} /> Testaa ääni
                </button>
              </div>
            </div>

            {/* FIRe Log */}
            <div className="fire-log-section">
              <h3>
                <Zap size={16} className="gold-text" /> Viimeisimmät FIRe-kertaukset
              </h3>
              {activeProfile.fireLog.length === 0 ? (
                <p className="muted-note">
                  Kun lapsi ratkaisee ylemmän tason tehtäviä, alemmat perustaidot kertaantuvat
                  automaattisesti tänne.
                </p>
              ) : (
                <div className="fire-log-list">
                  {activeProfile.fireLog.slice(0, 14).map((ev, i) => (
                    <div key={i} className="fire-log-row">
                      <span>
                        <strong>{SKILL_MAP[ev.sourceSkillId]?.shortTitle}</strong> →{' '}
                        {SKILL_MAP[ev.targetSkillId]?.shortTitle}
                      </span>
                      <span className="fire-credit-tag">
                        +{ev.credit}
                        {ev.preventedExplicitReview ? ' · Kertaus säästetty!' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Pelaajat & Asetukset */}
      {tab === 'settings' && (
        <div className="adult-panel-scroll">
          <div className="adult-panel-inner">
            <div className="profile-list">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`profile-row ${p.id === activeProfile.id ? 'active' : ''}`}
                  onClick={() => {
                    unlockAudio();
                    playTap(activeProfile.soundEnabled);
                    onSelectProfile(p.id);
                  }}
                >
                  <span className="profile-avatar">{p.avatar}</span>
                  <div>
                    <strong>{p.name}</strong>
                    <div className="row-sub">
                      {p.totalStars} ★ ·{' '}
                      {Object.values(p.skills).filter((s) => s.mastery >= 0.85).length} taitoa
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <form className="add-profile-form" onSubmit={handleCreateProfile}>
              <h4>
                <UserPlus size={16} /> Lisää pelaaja
              </h4>
              <div className="avatar-picker">
                {AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    className={`avatar-opt ${newAvatar === av ? 'selected' : ''}`}
                    onClick={() => setNewAvatar(av)}
                  >
                    {av}
                  </button>
                ))}
              </div>
              <div className="control-row">
                <input
                  type="text"
                  placeholder="Nimi..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="name-input"
                />
                <button type="submit" className="btn-primary">
                  <Plus size={16} /> Lisää
                </button>
              </div>
            </form>

            {/* Parent Gate Toggle */}
            <div className="sim-box adult-gate-setting">
              <div className="sim-head">
                {activeProfile.parentGateMathLock ? (
                  <Lock size={18} className="cyan-text" />
                ) : (
                  <Shield size={18} className="cyan-text" />
                )}
                <div>
                  <strong>Aikuisten portin suojaus</strong>
                  <p>
                    {activeProfile.parentGateMathLock
                      ? 'Käytössä: portti kysyy dynaamisen aikuistason päässälaskun numeronäppäimistöllä.'
                      : 'Pikapääsy: rauhallinen 1,2 s pitkä painallus avaa aikuisten näkymän.'}
                  </p>
                </div>
              </div>
              <label className="adult-toggle-row">
                <input
                  type="checkbox"
                  checked={Boolean(activeProfile.parentGateMathLock)}
                  onChange={(e) => {
                    unlockAudio();
                    playTap(activeProfile.soundEnabled);
                    onUpdateProfile({
                      ...activeProfile,
                      parentGateMathLock: e.target.checked,
                    });
                  }}
                />
                <span>Vaadi aikuislasku portilla</span>
              </label>
            </div>

            {/* 2-Step Confirmed Reset */}
            <div className="danger-zone adult-danger-zone">
              <button
                type="button"
                className={`btn-ghost adult-reset-btn ${confirmReset ? 'is-confirming' : ''}`}
                onClick={handleResetProgressClick}
              >
                <RotateCcw size={15} />
                {confirmReset
                  ? 'Varmista nollaus?'
                  : `Nollaa pelaajan ${activeProfile.name} edistyminen`}
              </button>
              {confirmReset && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmReset(false)}
                >
                  Peruuta
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
