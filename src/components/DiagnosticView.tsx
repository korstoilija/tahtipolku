import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, SkipForward, Volume2 } from 'lucide-react';
import {
  playMasteryFanfare,
  playSuccess,
  playTap,
  speakText,
  stopSpeaking,
  unlockAudio,
} from '../audio/soundEngine';
import { generateChallenge } from '../challenges';
import {
  advanceDiagnostic,
  applyDiagnosticToProfile,
  startDiagnostic,
} from '../engine/scheduler';
import type { Challenge, DiagnosticState, Domain, LearnerProfile } from '../engine/types';
import {
  ArrayBuilderView,
  BalanceScaleView,
  CompareView,
  DotSubitizeView,
  FractionBarView,
  NumberLineView,
  PlaceValueView,
  TenFrameView,
} from './manipulatives/MathManipulatives';
import {
  ChoiceView,
  MorphemeSnapView,
  PhonicsBlendView,
  PhonicsBuildView,
} from './manipulatives/ReadingManipulatives';

interface DiagnosticViewProps {
  domain: Domain;
  profile: LearnerProfile;
  onComplete: (updatedProfile: LearnerProfile) => void;
  onCancel: () => void;
}

export const DiagnosticView: React.FC<DiagnosticViewProps> = ({
  domain,
  profile,
  onComplete,
  onCancel,
}) => {
  const [diag, setDiag] = useState<DiagnosticState>(() => startDiagnostic(domain));
  const [challenge, setChallenge] = useState<Challenge | null>(() => {
    const init = startDiagnostic(domain);
    return init.currentSkillId ? generateChallenge(init.currentSkillId, 2) : null;
  });

  useEffect(() => {
    if (diag.currentSkillId) {
      const nextCh = generateChallenge(diag.currentSkillId, 2);
      setChallenge(nextCh);
      if (profile.voiceEnabled) {
        const t = window.setTimeout(() => {
          speakText(nextCh.spokenPrompt ?? nextCh.prompt, true, 0.88);
        }, 240);
        return () => {
          window.clearTimeout(t);
          stopSpeaking();
        };
      }
    } else {
      setChallenge(null);
    }
    return () => stopSpeaking();
  }, [diag.currentSkillId]);

  const handleAnswer = (correct: boolean) => {
    stopSpeaking();
    if (correct) playSuccess(profile.soundEnabled);
    else playTap(profile.soundEnabled);
    const next = advanceDiagnostic(diag, correct, 7);
    setDiag(next);
    if (next.done) {
      playMasteryFanfare(profile.soundEnabled);
      speakText('Valmis! Tähtikarttasi on nyt säädetty sinulle sopivaksi!', profile.voiceEnabled, 0.9);
    }
  };

  if (diag.done) {
    return (
      <div className="quest-summary-screen">
        <div className="summary-card">
          <div className="summary-star-burst">🧭</div>
          <h2>Tähtikartta valmis!</h2>
          <p className="summary-sub">
            {diag.confirmedMastered.length} taitoa asetettu hallituksi.
          </p>
          <button
            type="button"
            className="btn-check"
            onClick={() => {
              stopSpeaking();
              onComplete(applyDiagnosticToProfile(profile, diag));
            }}
            aria-label="Jatka"
          >
            <Check size={28} strokeWidth={3} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="quest-container">
      <header className="quest-header">
        <button
          type="button"
          className="btn-ghost icon-only"
          onClick={() => {
            stopSpeaking();
            onCancel();
          }}
          aria-label="Takaisin"
        >
          <ArrowLeft size={22} />
        </button>

        <div className="quest-dots">
          {Array.from({ length: 7 }, (_, i) => (
            <span
              key={i}
              className={`q-dot ${i < diag.history.length ? 'done' : i === diag.history.length ? 'current' : ''}`}
            />
          ))}
        </div>

        <div className="quest-voice-tools">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => handleAnswer(false)}
          >
            <SkipForward size={16} /> Ohita
          </button>

          {challenge && (
            <button
              type="button"
              className="btn-speak-orb"
              onClick={() => {
                unlockAudio();
                speakText(challenge.spokenPrompt ?? challenge.prompt, true, 0.86);
              }}
              aria-label="Kuuntele uudelleen"
            >
              <Volume2 size={22} />
            </button>
          )}
        </div>
      </header>

      {challenge && (
        <main className="quest-stage">
          <h2 className="quest-prompt">{challenge.prompt}</h2>

          <div className="manipulative-host">
            {challenge.kind === 'ten-frame' && (
              <TenFrameView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'dot-subitize' && (
              <DotSubitizeView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'compare' && (
              <CompareView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'number-line' && (
              <NumberLineView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'place-value' && (
              <PlaceValueView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'array-builder' && (
              <ArrayBuilderView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'fraction-bar' && (
              <FractionBarView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'balance-scale' && (
              <BalanceScaleView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'phonics-blend' && (
              <PhonicsBlendView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'phonics-build' && (
              <PhonicsBuildView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'morpheme-snap' && (
              <MorphemeSnapView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
            {challenge.kind === 'choice' && (
              <ChoiceView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSubmit={handleAnswer}
              />
            )}
          </div>
        </main>
      )}
    </div>
  );
};
