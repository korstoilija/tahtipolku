import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Lightbulb, Play, Volume2 } from 'lucide-react';
import {
  playGentleNudge,
  playMasteryFanfare,
  playSuccess,
  playTap,
  PRAISE_PHRASES,
  prefetchSpeech,
  randomFinnishPraise,
  speakSequence,
  speakText,
  stopSpeaking,
  unlockAudio,
} from '../audio/soundEngine';
import { generateChallenge } from '../challenges';
import { SKILL_MAP } from '../engine/curriculum';
import { recordAttempt } from '../engine/fireEngine';
import type {
  Challenge,
  LearnerProfile,
  QuestItem,
  QuestSession,
} from '../engine/types';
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

interface QuestViewProps {
  session: QuestSession;
  profile: LearnerProfile;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onExit: () => void;
  onStartNextQuest: () => void;
}

interface FeedbackState {
  correct: boolean;
  headline: string;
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
    list.push(ch.speakWord);
    for (const tile of ch.bankTiles) list.push(tile.phonemeSpeak);
  }
  return list;
}

export const QuestView: React.FC<QuestViewProps> = ({
  session,
  profile,
  onUpdateProfile,
  onExit,
  onStartNextQuest,
}) => {
  const [items, setItems] = useState<QuestItem[]>(session.items);
  // Pre-generate all challenges upfront so we can prefetch audio for upcoming questions in advance!
  const [challenges, setChallenges] = useState<Challenge[]>(() =>
    session.items.map((it) => generateChallenge(it.skillId, it.difficulty))
  );
  const [index, setIndex] = useState(0);
  const [usedHint, setUsedHint] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [finished, setFinished] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalFireEvents, setTotalFireEvents] = useState(0);
  const [masteredInSession, setMasteredInSession] = useState<string[]>([]);
  const [remediatedSet, setRemediatedSet] = useState<Set<string>>(() => new Set());

  const itemStartTimeRef = useRef<number>(Date.now());
  const currentItem = items[index];
  const challenge = challenges[index];

  // Immediately speak current challenge (0ms if cached!) + prefetch current choices & NEXT 2 questions!
  useEffect(() => {
    if (!challenge) return;
    itemStartTimeRef.current = Date.now();
    setUsedHint(false);
    setFeedback(null);

    if (profile.voiceEnabled) {
      const toSpeak = challenge.spokenPrompt ?? challenge.prompt;
      speakText(toSpeak, true, 0.88);

      // Prefetch current card words + explanation + next 2 questions + praise phrases!
      const upcoming: Array<string | undefined> = [
        ...collectChallengeAudio(challenge),
        ...PRAISE_PHRASES,
        'Katsotaan yhdessä.',
      ];
      if (challenges[index + 1]) {
        upcoming.push(...collectChallengeAudio(challenges[index + 1]));
      }
      if (challenges[index + 2]) {
        upcoming.push(challenges[index + 2].spokenPrompt ?? challenges[index + 2].prompt);
      }
      prefetchSpeech(upcoming, true);
    }

    return () => stopSpeaking();
  }, [challenge?.id]);

  const handleSubmit = (isCorrect: boolean) => {
    if (feedback || !currentItem || !challenge) return;
    unlockAudio();

    const responseMs = Math.max(500, Date.now() - itemStartTimeRef.current);
    const result = recordAttempt(profile, currentItem.skillId, {
      correct: isCorrect,
      responseMs,
      scaffoldLevel: currentItem.scaffoldLevel,
      usedHint,
    });

    onUpdateProfile(result.profile);

    const praise = randomFinnishPraise();
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      if (result.newlyMastered) {
        playMasteryFanfare(profile.soundEnabled);
        setMasteredInSession((prev) =>
          prev.includes(currentItem.skillId) ? prev : [...prev, currentItem.skillId]
        );
        speakSequence([praise, 'Opit uuden tähden!', challenge.explanation], profile.voiceEnabled);
      } else {
        playSuccess(profile.soundEnabled);
        // Plays cached praise at 0ms instantly, then chains the prefetched explanation!
        speakSequence([praise, challenge.explanation], profile.voiceEnabled);
      }
    } else {
      playGentleNudge(profile.soundEnabled);
      speakSequence(['Katsotaan yhdessä.', challenge.explanation], profile.voiceEnabled);
    }

    if (result.fireEvents.length > 0) {
      setTotalFireEvents((n) => n + result.fireEvents.length);
    }

    // Silent prerequisite remediation when a prerequisite is rusty
    if (
      !isCorrect &&
      result.weakestPrereqForRemediation &&
      !remediatedSet.has(result.weakestPrereqForRemediation) &&
      items.length < 8
    ) {
      const prereqId = result.weakestPrereqForRemediation;
      const warmUp: QuestItem = {
        id: `rem-${prereqId}-${Date.now()}`,
        skillId: prereqId,
        role: 'remediation',
        scaffoldLevel: 2,
        difficulty: 1,
      };
      const warmUpCh = generateChallenge(warmUp.skillId, warmUp.difficulty);
      setItems((prev) => [
        ...prev.slice(0, index + 1),
        warmUp,
        ...prev.slice(index + 1),
      ]);
      setChallenges((prev) => [
        ...prev.slice(0, index + 1),
        warmUpCh,
        ...prev.slice(index + 1),
      ]);
      prefetchSpeech(collectChallengeAudio(warmUpCh), profile.voiceEnabled);
      setRemediatedSet((prev) => new Set(prev).add(prereqId));
    }

    setFeedback({
      correct: isCorrect,
      headline: isCorrect ? praise : challenge.explanation,
    });
  };

  const handleContinue = () => {
    playTap(profile.soundEnabled);
    stopSpeaking();
    const nextIdx = index + 1;
    if (nextIdx >= items.length) {
      const summary = {
        id: session.id,
        timestamp: Date.now(),
        domain: session.domain,
        primarySkillId: session.primarySkillId,
        correctCount,
        totalCount: items.length,
        fireCreditsAwarded: totalFireEvents,
        masteredSkills: masteredInSession,
      };
      onUpdateProfile({
        ...profile,
        recentSessions: [summary, ...profile.recentSessions].slice(0, 20),
      });
      setFinished(true);
      playMasteryFanfare(profile.soundEnabled);
      speakText('Hienosti pelattu! Sait uusia tähtiä!', profile.voiceEnabled, 0.9);
      return;
    }

    setIndex(nextIdx);
  };

  if (finished) {
    return (
      <div className="quest-summary-screen">
        <div className="summary-card">
          <div className="summary-star-burst">✨</div>
          <div className="summary-stars-row">
            {Array.from({ length: Math.max(1, correctCount) }, (_, i) => (
              <span key={i} className="earned-star">
                ★
              </span>
            ))}
          </div>
          {masteredInSession.length > 0 && (
            <div className="mastered-pill">
              ★ {masteredInSession.map((id) => SKILL_MAP[id]?.title).join(', ')}
            </div>
          )}

          <div className="summary-actions">
            <button
              type="button"
              className="btn-quiet-orb"
              onClick={() => {
                stopSpeaking();
                onExit();
              }}
              aria-label="Takaisin tähtikartalle"
            >
              <ArrowLeft size={26} />
            </button>
            <button
              type="button"
              className="btn-play-orb"
              onClick={() => {
                stopSpeaking();
                onStartNextQuest();
              }}
              aria-label="Seuraava peli"
            >
              <Play size={32} fill="currentColor" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!challenge) return null;

  return (
    <div className="quest-container">
      <header className="quest-header">
        <button
          type="button"
          className="btn-ghost icon-only"
          onClick={() => {
            stopSpeaking();
            onExit();
          }}
          aria-label="Takaisin"
        >
          <ArrowLeft size={22} />
        </button>

        <div className="quest-dots">
          {items.map((it, i) => (
            <span
              key={it.id}
              className={`q-dot ${i < index ? 'done' : i === index ? 'current' : ''}`}
            />
          ))}
        </div>

        <div className="quest-voice-tools">
          <button
            type="button"
            className="btn-ghost icon-only"
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              setUsedHint(true);
              speakText(challenge.hint, true, 0.86);
            }}
            aria-label="Kuuntele vihje"
            title="Vihje"
          >
            <Lightbulb size={20} className="gold-text" />
          </button>

          <button
            type="button"
            className="btn-speak-orb"
            onClick={() => {
              unlockAudio();
              speakText(challenge.spokenPrompt ?? challenge.prompt, true, 0.86);
            }}
            aria-label="Kuuntele tehtävä uudelleen"
          >
            <Volume2 size={22} />
          </button>
        </div>
      </header>

      <main className="quest-stage">
        <h2 className="quest-prompt">{challenge.prompt}</h2>

        <div className="manipulative-host">
          {challenge.kind === 'ten-frame' && (
            <TenFrameView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'dot-subitize' && (
            <DotSubitizeView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'compare' && (
            <CompareView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'number-line' && (
            <NumberLineView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'place-value' && (
            <PlaceValueView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'array-builder' && (
            <ArrayBuilderView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'fraction-bar' && (
            <FractionBarView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'balance-scale' && (
            <BalanceScaleView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'phonics-blend' && (
            <PhonicsBlendView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'phonics-build' && (
            <PhonicsBuildView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'morpheme-snap' && (
            <MorphemeSnapView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
          {challenge.kind === 'choice' && (
            <ChoiceView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={Boolean(feedback)}
              onSubmit={handleSubmit}
            />
          )}
        </div>

        {feedback && (
          <div className={`feedback-dock ${feedback.correct ? 'is-correct' : 'is-learn'}`}>
            <span className="feedback-headline">{feedback.headline}</span>
            <button
              type="button"
              className="btn-next-pill"
              onClick={handleContinue}
              aria-label="Seuraava"
            >
              <ArrowRight size={26} strokeWidth={2.8} />
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
