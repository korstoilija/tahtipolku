import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2 } from 'lucide-react';
import {
  playComboSuccess,
  playMasteryFanfare,
  playSuccess,
  playTap,
  prefetchSpeech,
  speakText,
  stopSpeaking,
  unlockAudio,
} from '../audio/soundEngine';
import { generateChallenge, getChallengeTargetKey } from '../challenges';
import { SKILL_MAP } from '../engine/curriculum';
import { recordAttempt } from '../engine/fireEngine';
import { type FlowContext, pickNextFlowItem } from '../engine/flowEngine';
import type {
  Challenge,
  DomainFilter,
  LearnerProfile,
  Modality,
  QuestItem,
} from '../engine/types';
import { RuleMachineView, WordSpinnerView } from './manipulatives/CausalToys';
import {
  PhonemeStretchView,
  SentenceDecodeView,
  SyllableDrumView,
  SyllableSliceView,
} from './manipulatives/LiteracyToys';
import {
  ArrayBuilderView,
  BalanceScaleView,
  CompareView,
  CuisenaireBarView,
  DotSubitizeView,
  FractionBarView,
  NumberLineView,
  PlaceValueView,
  type SolveMeta,
  TenFrameView,
} from './manipulatives/MathManipulatives';
import { DivisionDealerView, SkipJumpView } from './manipulatives/MathToys';
import {
  ChoiceView,
  MorphemeSnapView,
  PhonicsBlendView,
  PhonicsBuildView,
} from './manipulatives/ReadingManipulatives';
import { StarlightParticles } from './manipulatives/StarlightParticles';
import { WritingCanvasView } from './manipulatives/WritingCanvasView';
import { animalFromAvatar, AnimalSprite } from './animals/AnimalCast';

const CHALLENGE_DIAL_OPTIONS: ReadonlyArray<{
  value: -1 | 0 | 1;
  icon: string;
  label: string;
  cls: string;
}> = [
  { value: -1, icon: '🌱', label: 'Helpompi', cls: 'bias-easy' },
  { value: 0, icon: '⭐', label: 'Sopiva', cls: 'bias-auto' },
  { value: 1, icon: '🔥', label: 'Haaste', cls: 'bias-hard' },
];

interface FlowViewProps {
  domainFilter: DomainFilter;
  initialFocusSkillId: string | null;
  profile: LearnerProfile;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onExit: () => void;
}

function collectChallengeAudio(ch: Challenge): Array<string | undefined> {
  const list: Array<string | undefined> = [
    ch.spokenPrompt ?? ch.prompt,
    ch.explanation,
    ch.hint,
  ];
  if (ch.kind === 'choice') {
    list.push(ch.audioWord);
    for (const c of ch.choices) list.push(c.speakText);
  } else if (ch.kind === 'phonics-blend') {
    for (const tile of ch.tiles) list.push(tile.phonemeSpeak);
    list.push(ch.targetWord);
    for (const c of ch.choices) list.push(c.word);
  } else if (ch.kind === 'phonics-build') {
    list.push(ch.speakWord, ch.targetWord);
    for (const tile of ch.bankTiles) list.push(tile.phonemeSpeak);
  } else if (ch.kind === 'writing') {
    list.push(ch.speakAudio, ch.contextWord, ch.targetWord?.toLowerCase());
  } else if (ch.kind === 'morpheme-snap') {
    list.push(ch.resultingWord);
  } else if (ch.kind === 'phoneme-stretch') {
    list.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
  } else if (ch.kind === 'syllable-drum' || ch.kind === 'syllable-slice') {
    list.push(ch.word, ...ch.syllables);
  } else if (ch.kind === 'sentence-decode') {
    list.push(ch.fullSentence, ...ch.words.map((w) => w.toLowerCase()));
  } else if (ch.kind === 'word-spinner') {
    list.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
  } else if (ch.kind === 'rule-machine') {
    list.push(ch.spokenPrompt, ch.hint, ch.explanation);
  }
  return list;
}

/**
 * Zero-Extra-Click Continuous Adaptive Flow:
 * - No "✓ Check" buttons, no "→ Continue" tax, no artificial 6-question stop screens!
 * - Smoothly glides from task to task (0.85s sparkle on solve), dynamically varying
 *   modalities (Recognize -> Freehand Write -> Slide-Blend -> Drag-Build -> Cuisenaire)
 * - Fast-tracks skills she already knows and seamlessly unlocks & enters the next star!
 */
export const FlowView: React.FC<FlowViewProps> = ({
  domainFilter,
  initialFocusSkillId,
  profile,
  onUpdateProfile,
  onExit,
}) => {
  const [flowCtx, setFlowCtx] = useState<FlowContext>(() => ({
    domainFilter,
    focusSkillId: initialFocusSkillId,
    stepIndex: 0,
    recentSkillIds: [],
    recentModalities: [],
    pendingRemediationSkillId: null,
    consecutiveCleanSolves: 0,
    challengeBias: profile.challengeBias ?? 0,
    recentCleanFlags: [],
  }));

  const [currentItem, setCurrentItem] = useState<QuestItem>(() => {
    const first = pickNextFlowItem(profile, {
      domainFilter,
      focusSkillId: initialFocusSkillId,
      stepIndex: 0,
      recentSkillIds: [],
      recentModalities: [],
      pendingRemediationSkillId: null,
      consecutiveCleanSolves: 0,
      challengeBias: profile.challengeBias ?? 0,
      recentCleanFlags: [],
    });
    return first.item;
  });

  const [challenge, setChallenge] = useState<Challenge>(() =>
    generateChallenge(
      currentItem.skillId,
      currentItem.difficulty,
      currentItem.preferredModality
    )
  );

  const [transitioning, setTransitioning] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [burstMastery, setBurstMastery] = useState(false);

  const itemStartTimeRef = useRef<number>(Date.now());
  const advanceTimersRef = useRef<number[]>([]);
  const recentKeysRef = useRef<string[]>([getChallengeTargetKey(challenge)]);
  const profileRef = useRef<LearnerProfile>(profile);
  profileRef.current = profile;

  const clearAdvanceTimers = () => {
    for (const t of advanceTimersRef.current) window.clearTimeout(t);
    advanceTimersRef.current = [];
  };

  const currentSkill = SKILL_MAP[currentItem.skillId];
  const isReadingTask = currentSkill?.domain === 'reading';
  const currentMasteryPct = Math.round(
    (profile.skills[currentItem.skillId]?.mastery ?? 0) * 100
  );
  const activeBias: -1 | 0 | 1 = profile.challengeBias ?? 0;
  const companionAnimal = animalFromAvatar(profile.avatar);
  const hasStageAnimal =
    challenge.kind === 'ten-frame' ||
    challenge.kind === 'compare' ||
    challenge.kind === 'division-dealer' ||
    challenge.kind === 'skip-jump';

  const handleSelectChallengeBias = (nextBias: -1 | 0 | 1) => {
    unlockAudio();
    playTap(profileRef.current.soundEnabled);
    if (nextBias === activeBias && !transitioning) return;

    clearAdvanceTimers();
    stopSpeaking();

    const updatedProfile: LearnerProfile = {
      ...profileRef.current,
      challengeBias: nextBias,
    };
    profileRef.current = updatedProfile;
    onUpdateProfile(updatedProfile);

    const nextCtxBase: FlowContext = {
      ...flowCtx,
      stepIndex: flowCtx.stepIndex + 1,
      pendingRemediationSkillId: null,
      challengeBias: nextBias,
      recentCleanFlags: flowCtx.recentCleanFlags ?? [],
    };

    const picked = pickNextFlowItem(updatedProfile, nextCtxBase);
    const nextChallenge = generateChallenge(
      picked.item.skillId,
      picked.item.difficulty,
      picked.item.preferredModality,
      {
        avoidKeys: new Set(recentKeysRef.current),
        confusionContrast: picked.item.confusionContrast,
      }
    );
    recentKeysRef.current = [
      ...recentKeysRef.current,
      getChallengeTargetKey(nextChallenge),
    ].slice(-6);

    setTransitioning(false);
    setFlowCtx({
      ...nextCtxBase,
      focusSkillId: picked.nextFocusSkillId,
    });
    setCurrentItem(picked.item);
    setChallenge(nextChallenge);
  };

  useEffect(() => {
    itemStartTimeRef.current = Date.now();
    setTransitioning(false);

    if (isReadingTask && profileRef.current.voiceEnabled) {
      prefetchSpeech(collectChallengeAudio(challenge), true);
      // For a 4-year-old who can't read instructions, speak ONLY the single crisp target word
      // on audio-dependent word toys (never long robotic instruction essays!).
      const singleWordCue =
        challenge.kind === 'phoneme-stretch'
          ? challenge.targetWord
          : challenge.kind === 'word-spinner'
            ? challenge.targetWord
            : challenge.kind === 'phonics-build'
              ? challenge.speakWord
              : challenge.kind === 'syllable-drum' || challenge.kind === 'syllable-slice'
                ? challenge.word
                : challenge.kind === 'choice'
                  ? challenge.audioWord
                  : undefined;
      if (singleWordCue) {
        speakText(singleWordCue, true, 0.9);
      }
    }

    return () => {
      stopSpeaking();
      clearAdvanceTimers();
    };
  }, [challenge.id, isReadingTask]);

  const handleSolve = (meta: SolveMeta) => {
    if (transitioning) return;
    unlockAudio();
    setTransitioning(true);

    const responseMs = Math.max(300, Date.now() - itemStartTimeRef.current);
    const modality: Modality =
      challenge.modality ??
      (challenge.kind === 'writing'
        ? 'write'
        : challenge.kind === 'phonics-blend'
          ? 'blend'
          : challenge.kind === 'phonics-build' || challenge.kind === 'cuisenaire'
            ? 'build'
            : 'recognize');

    const result = recordAttempt(profileRef.current, currentItem.skillId, {
      correct: true,
      responseMs,
      scaffoldLevel: currentItem.scaffoldLevel,
      usedHint: false,
      mistakesBeforeSolve: meta.mistakes,
      modality,
      confusion: meta.confusion,
    });

    onUpdateProfile(result.profile);

    const wasCleanSolve = meta.mistakes === 0;
    const nextConsecutiveCleanSolves = wasCleanSolve
      ? (flowCtx.consecutiveCleanSolves ?? 0) + 1
      : 0;
    const nextRecentCleanFlags = [
      ...(flowCtx.recentCleanFlags ?? []),
      wasCleanSolve,
    ].slice(-6);

    const nextCtxBase: FlowContext = {
      domainFilter: flowCtx.domainFilter,
      focusSkillId: flowCtx.focusSkillId,
      stepIndex: flowCtx.stepIndex + 1,
      recentSkillIds: [...flowCtx.recentSkillIds, currentItem.skillId].slice(-6),
      recentModalities: [...flowCtx.recentModalities, modality].slice(-6),
      pendingRemediationSkillId: result.weakestPrereqForRemediation,
      consecutiveCleanSolves: nextConsecutiveCleanSolves,
      challengeBias: result.profile.challengeBias ?? 0,
      recentCleanFlags: nextRecentCleanFlags,
    };

    const picked = pickNextFlowItem(result.profile, nextCtxBase);
    const nextChallenge = generateChallenge(
      picked.item.skillId,
      picked.item.difficulty,
      picked.item.preferredModality,
      {
        avoidKeys: new Set(recentKeysRef.current),
        confusionContrast: picked.item.confusionContrast,
      }
    );
    recentKeysRef.current = [
      ...recentKeysRef.current,
      getChallengeTargetKey(nextChallenge),
    ].slice(-6);

    const nextIsReading = SKILL_MAP[picked.item.skillId]?.domain === 'reading';
    if (nextIsReading && result.profile.voiceEnabled) {
      prefetchSpeech(collectChallengeAudio(nextChallenge), true);
    }

    setBurstMastery(result.newlyMastered);
    setBurstKey((k) => k + 1);

    if (result.newlyMastered) {
      playMasteryFanfare(result.profile.soundEnabled);
    } else if (meta.mistakes === 0 && !result.wasSpamGuess) {
      playComboSuccess(result.profile.soundEnabled, nextConsecutiveCleanSolves);
    } else {
      playSuccess(result.profile.soundEnabled);
    }

    const advanceDelayMs = result.newlyMastered ? 1120 : 740;
    advanceTimersRef.current.push(
      window.setTimeout(() => {
        clearAdvanceTimers();
        setFlowCtx({
          ...nextCtxBase,
          focusSkillId: picked.nextFocusSkillId,
          pendingRemediationSkillId: null,
        });
        setCurrentItem(picked.item);
        setChallenge(nextChallenge);
      }, advanceDelayMs)
    );
  };

  return (
    <div className="quest-container clean-flow">
      <StarlightParticles burstKey={burstKey} isMastery={burstMastery} />

      <header className="clean-flow-header">
        <button
          type="button"
          className="clean-icon-btn"
          onClick={() => {
            clearAdvanceTimers();
            stopSpeaking();
            onExit();
          }}
          aria-label="Takaisin"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="clean-progress-track" aria-label="Edistyminen">
          <div
            className="clean-progress-fill"
            style={{ width: `${Math.max(8, currentMasteryPct)}%` }}
          />
        </div>

        <div className="clean-flow-right">
          <div className="clean-dial is-mini" role="group" aria-label="Vaikeustaso">
            {CHALLENGE_DIAL_OPTIONS.map((opt) => {
              const isActive = activeBias === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`clean-dial-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleSelectChallengeBias(opt.value)}
                  aria-label={opt.label}
                  aria-pressed={isActive}
                  title={opt.label}
                >
                  <span aria-hidden="true">{opt.icon}</span>
                </button>
              );
            })}
          </div>

          {isReadingTask && (
            <button
              type="button"
              className="clean-icon-btn"
              onClick={() => {
                unlockAudio();
                speakText(challenge.spokenPrompt ?? challenge.prompt, true, 0.88);
              }}
              aria-label="Kuuntele"
            >
              <Volume2 size={18} />
            </button>
          )}
        </div>
      </header>

      <main className={`quest-stage ${transitioning ? 'is-gliding' : ''}`}>
        <div key={challenge.id} className="flow-stage-card challenge-enter">
          <div className={`flow-prompt-row ${hasStageAnimal ? 'is-solo-prompt' : ''}`}>
            {!hasStageAnimal && (
              <AnimalSprite
                id={companionAnimal}
                size={62}
                mood={transitioning ? 'happy' : 'idle'}
                showHearts={transitioning}
                onClick={() => {
                  unlockAudio();
                  playTap(profile.soundEnabled);
                }}
              />
            )}
            <h2 className="quest-prompt">{challenge.prompt}</h2>
          </div>

          <div className="manipulative-host">
          {challenge.kind === 'writing' && (
            <WritingCanvasView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onComplete={(mistakes) => handleSolve({ mistakes })}
            />
          )}
          {challenge.kind === 'cuisenaire' && (
            <CuisenaireBarView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'ten-frame' && (
            <TenFrameView
              challenge={challenge}
              companionAnimal={companionAnimal}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'dot-subitize' && (
            <DotSubitizeView
              challenge={challenge}
              companionAnimal={companionAnimal}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'compare' && (
            <CompareView
              challenge={challenge}
              companionAnimal={companionAnimal}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'number-line' && (
            <NumberLineView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'place-value' && (
            <PlaceValueView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'array-builder' && (
            <ArrayBuilderView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'fraction-bar' && (
            <FractionBarView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'balance-scale' && (
            <BalanceScaleView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phonics-blend' && (
            <PhonicsBlendView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phonics-build' && (
            <PhonicsBuildView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'morpheme-snap' && (
            <MorphemeSnapView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phoneme-stretch' && (
            <PhonemeStretchView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'syllable-drum' && (
            <SyllableDrumView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'syllable-slice' && (
            <SyllableSliceView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'sentence-decode' && (
            <SentenceDecodeView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'division-dealer' && (
            <DivisionDealerView
              challenge={challenge}
              companionAnimal={companionAnimal}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'skip-jump' && (
            <SkipJumpView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'word-spinner' && (
            <WordSpinnerView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'rule-machine' && (
            <RuleMachineView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'choice' && (
            <ChoiceView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          </div>
        </div>
      </main>
    </div>
  );
};
