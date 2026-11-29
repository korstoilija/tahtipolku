import React, { useState } from 'react';
import { Clock, FlaskConical, Play, Plus, RotateCcw, Unlock, UserPlus, Volume2, X, Zap } from 'lucide-react';
import { speakText, unlockAudio } from '../audio/soundEngine';
import { SKILL_MAP, SKILLS } from '../engine/curriculum';
import {
  computeRetrievability,
  createEmptySkillProgress,
  createLearnerProfile,
  getEffectiveNow,
  getSkillStatus,
} from '../engine/fireEngine';
import type { LearnerProfile } from '../engine/types';

interface ScienceLabModalProps {
  profiles: LearnerProfile[];
  activeProfile: LearnerProfile;
  onSelectProfile: (id: string) => void;
  onAddProfile: (profile: LearnerProfile) => void;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onQuickStartAdvanced?: () => void;
  onStartSkill?: (skillId: string) => void;
  onClose: () => void;
}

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

export const ScienceLabModal: React.FC<ScienceLabModalProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onAddProfile,
  onUpdateProfile,
  onQuickStartAdvanced,
  onStartSkill,
  onClose,
}) => {
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('🦉');
  const [tab, setTab] = useState<'overview' | 'skills' | 'profiles'>('overview');

  const nowMs = getEffectiveNow(activeProfile);
  const statuses = SKILLS.map((s) => ({
    skill: s,
    status: getSkillStatus(s.id, activeProfile, nowMs),
    prog: activeProfile.skills[s.id],
    r: computeRetrievability(activeProfile.skills[s.id], nowMs),
  }));

  const masteredCount = statuses.filter(
    (s) => s.status === 'mastered' || s.status === 'due'
  ).length;
  const dueCount = statuses.filter((s) => s.status === 'due').length;
  const frontierCount = statuses.filter((s) => s.status === 'frontier').length;
  const preventedReviews = activeProfile.fireLog.filter((e) => e.preventedExplicitReview).length;

  const shiftDays = (days: number) => {
    onUpdateProfile({
      ...activeProfile,
      simulatedDaysOffset: Math.max(0, activeProfile.simulatedDaysOffset + days),
    });
  };

  const toggleMasterSkill = (skillId: string) => {
    const existing = activeProfile.skills[skillId];
    const nextSkills = { ...activeProfile.skills };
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
    }
    onUpdateProfile({ ...activeProfile, skills: nextSkills });
  };

  const applyFoundationPresetAndStart = () => {
    const nextSkills = { ...activeProfile.skills };
    for (const id of FOUNDATION_SKILL_IDS) {
      const existing = nextSkills[id];
      if (!existing || existing.mastery < 0.88 || !existing.inferredFromDiagnostic) {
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
    if (onQuickStartAdvanced) {
      onQuickStartAdvanced();
    } else {
      onClose();
    }
  };

  const unlockAllTasksForDebug = () => {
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

  const resetActiveProfile = () => {
    onUpdateProfile({
      ...activeProfile,
      skills: {},
      fireLog: [],
      confusions: [],
      recentSessions: [],
      totalStars: 0,
      simulatedDaysOffset: 0,
    });
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const p = createLearnerProfile(trimmed, newAvatar);
    onAddProfile(p);
    setNewName('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="science-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div className="modal-title-group">
            <FlaskConical size={22} className="cyan-text" />
            <div>
              <h2>Aikuisten alue · Oppimistiede</h2>
              <p>Osaamisraja, muistikäyrät, FIRe-kertaukset & pelaajat</p>
            </div>
          </div>
          <button type="button" className="btn-ghost icon-only" onClick={onClose}>
            <X size={22} />
          </button>
        </header>

        <div className="modal-tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            Yhteenveto
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'skills' ? 'active' : ''}`}
            onClick={() => setTab('skills')}
          >
            Kaikki 44 taitoa
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'profiles' ? 'active' : ''}`}
            onClick={() => setTab('profiles')}
          >
            Pelaajat ({profiles.length})
          </button>
        </div>

        <div className="modal-body">
          {tab === 'overview' && (
            <>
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
                  <span>FIRe-kertaukset</span>
                  <strong className="violet-text">
                    {activeProfile.fireLog.length} ({preventedReviews} säästetty)
                  </strong>
                </div>
              </div>

              <div className="sim-box">
                <div className="sim-head">
                  <Zap size={18} className="emerald-text" />
                  <div>
                    <strong>Vahvistettu osaaminen & Nopea hyppy</strong>
                    <p>
                      Nopea vahvistus nostaa lapsen 2 sujuvalla vastauksella tuttujen taitojen ohi — tai voit merkitä kirjaimet, numerot ja peruslaskut heti hallituiksi ja siirtyä suoraan tavuihin, kirjoittamiseen ja kertolaskuun!
                    </p>
                  </div>
                </div>
                <div className="control-row">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={applyFoundationPresetAndStart}
                  >
                    <Zap size={16} /> Aloita suoraan: Tavut &amp; Kertolasku
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      unlockAllTasksForDebug();
                      onClose();
                    }}
                  >
                    <Unlock size={16} /> Avaa kaikki tehtävät
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={resetActiveProfile}
                  >
                    <RotateCcw size={15} /> Nollaa edistyminen
                  </button>
                </div>
                {(activeProfile.confusions?.length ?? 0) > 0 ? (
                  <div className="fire-log-list">
                    {(activeProfile.confusions ?? []).slice(0, 6).map((c, i) => (
                      <div key={i} className="fire-log-row">
                        <span>
                          {SKILL_MAP[c.skillId]?.shortTitle}: <strong>{c.expected}</strong> ↔ {c.chosen}
                        </span>
                        <span className="fire-credit-tag">{c.count}×</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-note">Ei vielä toistuvia sekaannuspareja!</p>
                )}
              </div>

              <div className="sim-box">
                <div className="sim-head">
                  <Volume2 size={18} className="cyan-text" />
                  <div>
                    <strong>Suomenkielinen puheääni (Offline MP3)</strong>
                    <p>Puheklipit on pakattu suoraan sovellukseen — toimii heti ilman viivettä ja ilman nettiä!</p>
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

              <div className="sim-box">
                <div className="sim-head">
                  <Clock size={18} className="gold-text" />
                  <div>
                    <strong>Aikakone (testaa kertausta & FIRe-mallia)</strong>
                    <p>
                      Aikasiirtymä: <strong>+{activeProfile.simulatedDaysOffset} pv</strong>.
                      Hyppää eteenpäin nähdäksesi unohtamiskäyrän ja automaattisen FIRe-kertauksen.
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

              <div className="fire-log-section">
                <h3>
                  <Zap size={16} className="gold-text" /> Viimeisimmät FIRe-kertaukset
                </h3>
                {activeProfile.fireLog.length === 0 ? (
                  <p className="muted-note">
                    Kun lapsi ratkaisee ylemmän tason tehtäviä, alemmat perustaidot kertaantuvat automaattisesti tänne.
                  </p>
                ) : (
                  <div className="fire-log-list">
                    {activeProfile.fireLog.slice(0, 12).map((ev, i) => (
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
            </>
          )}

          {tab === 'skills' && (
            <div className="skills-table">
              <div className="debug-toolbar">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={unlockAllTasksForDebug}
                >
                  <Unlock size={15} /> Avaa kaikki 44
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={resetActiveProfile}
                >
                  <RotateCcw size={15} /> Nollaa kaikki
                </button>
              </div>
              <p className="muted-note">
                Paina ▶ testataksesi mitä tahansa tehtävää suoraan, tai merkitse taito hallituksi.
              </p>
              {statuses.map(({ skill, status, prog, r }) => (
                <div key={skill.id} className="skill-row">
                  <div className="skill-row-info">
                    <span className="row-icon">{skill.icon}</span>
                    <div>
                      <strong>
                        T{skill.tier} · {skill.title}
                      </strong>
                      <div className="row-sub">
                        {skill.domain === 'math' ? 'Matematiikka' : 'Lukeminen'} · Osaaminen{' '}
                        {Math.round((prog?.mastery ?? 0) * 100)}%
                        {prog ? ` · Muisti ${Math.round(r * 100)}%` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="skill-row-actions">
                    {onStartSkill && (
                      <button
                        type="button"
                        className="mini-play-btn"
                        aria-label={`Testaa ${skill.title}`}
                        title={`Testaa ${skill.title}`}
                        onClick={() => onStartSkill(skill.id)}
                      >
                        <Play size={14} fill="currentColor" />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`mini-toggle status-${status}`}
                      onClick={() => toggleMasterSkill(skill.id)}
                    >
                      {status === 'mastered' || status === 'due' ? 'Hallussa ✓' : 'Merkitse'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'profiles' && (
            <div className="profiles-panel">
              <div className="profile-list">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`profile-row ${p.id === activeProfile.id ? 'active' : ''}`}
                    onClick={() => onSelectProfile(p.id)}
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

              <div className="danger-zone">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={resetActiveProfile}
                >
                  <RotateCcw size={15} /> Nollaa pelaajan {activeProfile.name} edistyminen
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
