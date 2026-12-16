import React, { useState } from 'react';

export type AnimalId = 'fox' | 'bunny' | 'bear' | 'cat' | 'owl' | 'hedgehog' | 'frog';

export interface AnimalMeta {
  id: AnimalId;
  name: string;
  emoji: string;
  tint: string;
  unlockStars: number;
}

export const ANIMAL_ORDER: AnimalId[] = [
  'fox',
  'bunny',
  'bear',
  'cat',
  'owl',
  'hedgehog',
  'frog',
];

export const ANIMALS: Record<AnimalId, AnimalMeta> = {
  fox: { id: 'fox', name: 'Kettu', emoji: '🦊', tint: '#fff3e6', unlockStars: 0 },
  bunny: { id: 'bunny', name: 'Pupu', emoji: '🐰', tint: '#f9f2ec', unlockStars: 0 },
  bear: { id: 'bear', name: 'Karhu', emoji: '🐻', tint: '#f7efe5', unlockStars: 0 },
  cat: { id: 'cat', name: 'Kissa', emoji: '🐱', tint: '#fff5e4', unlockStars: 3 },
  owl: { id: 'owl', name: 'Pöllö', emoji: '🦉', tint: '#f4efe7', unlockStars: 6 },
  hedgehog: { id: 'hedgehog', name: 'Siili', emoji: '🦔', tint: '#f5eee6', unlockStars: 10 },
  frog: { id: 'frog', name: 'Sammakko', emoji: '🐸', tint: '#eef6ee', unlockStars: 15 },
};

const BASE = import.meta.env.BASE_URL || '/';

export function animalImageUrl(id: AnimalId): string {
  return `${BASE}animals/${id}.png`;
}

export function berryImageUrl(): string {
  return `${BASE}animals/berry.png`;
}

export function animalFromAvatar(avatar?: string): AnimalId {
  switch (avatar) {
    case '🦊':
    case 'fox':
      return 'fox';
    case '🐰':
    case '🐇':
    case 'bunny':
      return 'bunny';
    case '🐻':
    case 'bear':
      return 'bear';
    case '🐱':
    case '🐈':
    case 'cat':
      return 'cat';
    case '🦉':
    case 'owl':
      return 'owl';
    case '🦔':
    case 'hedgehog':
      return 'hedgehog';
    case '🐸':
    case 'frog':
      return 'frog';
    default:
      return 'fox';
  }
}

export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function pickAnimalForSeed(seed: string, offset = 0): AnimalId {
  const idx = (hashSeed(seed) + offset) % ANIMAL_ORDER.length;
  return ANIMAL_ORDER[idx];
}

export function pickAnimalPair(seed: string): [AnimalId, AnimalId] {
  const firstIdx = hashSeed(seed) % ANIMAL_ORDER.length;
  const secondIdx = (firstIdx + 1 + (hashSeed(seed + 'b') % (ANIMAL_ORDER.length - 1))) % ANIMAL_ORDER.length;
  return [ANIMAL_ORDER[firstIdx], ANIMAL_ORDER[secondIdx]];
}

export function pickAnimalSquad(seed: string, count: number): AnimalId[] {
  const start = hashSeed(seed) % ANIMAL_ORDER.length;
  return Array.from({ length: count }, (_, i) => ANIMAL_ORDER[(start + i) % ANIMAL_ORDER.length]);
}

export function pickOtherAnimal(exclude: AnimalId, seed: string): AnimalId {
  const pool = ANIMAL_ORDER.filter((id) => id !== exclude);
  return pool[hashSeed(seed) % pool.length];
}

export function pickAnimalSquadWithLead(
  lead: AnimalId,
  seed: string,
  count: number
): AnimalId[] {
  if (count <= 0) return [];
  const pool = ANIMAL_ORDER.filter((id) => id !== lead);
  const start = hashSeed(seed) % pool.length;
  const rest = Array.from(
    { length: count - 1 },
    (_, i) => pool[(start + i) % pool.length]
  );
  return [lead, ...rest];
}

/**
 * Matches a Finnish word or emoji to one of our illustrated woodland characters or berry,
 * so reading games upgrade from plain emojis to hand-painted picture-book illustrations.
 */
export function illustrationForWordOrEmoji(
  word?: string,
  emoji?: string
): { src: string; alt: string } | null {
  const w = (word ?? '').trim().toLowerCase();
  const e = (emoji ?? '').trim();

  if (w.includes('kettu') || e.includes('🦊')) {
    return { src: animalImageUrl('fox'), alt: 'Kettu' };
  }
  if (w.includes('pupu') || w.includes('jänis') || w.includes('kani') || e.includes('🐰') || e.includes('🐇')) {
    return { src: animalImageUrl('bunny'), alt: 'Pupu' };
  }
  if (w.includes('karhu') || w.includes('nalle') || e.includes('🐻')) {
    return { src: animalImageUrl('bear'), alt: 'Karhu' };
  }
  if (w.includes('kissa') || w.includes('katti') || e.includes('🐱') || e.includes('🐈')) {
    return { src: animalImageUrl('cat'), alt: 'Kissa' };
  }
  if (w.includes('pöllö') || e.includes('🦉')) {
    return { src: animalImageUrl('owl'), alt: 'Pöllö' };
  }
  if (w.includes('siili') || e.includes('🦔')) {
    return { src: animalImageUrl('hedgehog'), alt: 'Siili' };
  }
  if (w.includes('sammakko') || e.includes('🐸')) {
    return { src: animalImageUrl('frog'), alt: 'Sammakko' };
  }
  if (w.includes('mansikka') || w.includes('marja') || e.includes('🍓')) {
    return { src: berryImageUrl(), alt: 'Mansikka' };
  }
  return null;
}

export type AnimalMood = 'idle' | 'happy' | 'curious' | 'sleeping';

interface AnimalSpriteProps {
  id: AnimalId;
  size?: number;
  mood?: AnimalMood;
  className?: string;
  showHearts?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

export const AnimalSprite: React.FC<AnimalSpriteProps> = ({
  id,
  size = 84,
  mood = 'idle',
  className = '',
  showHearts = false,
  onClick,
  ariaLabel,
}) => {
  const [petBurst, setPetBurst] = useState(0);
  const meta = ANIMALS[id];
  const isBursting = showHearts || petBurst > 0;

  const content = (
    <span
      className={`animal-sprite mood-${mood} ${petBurst > 0 ? 'is-petted' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={animalImageUrl(id)}
        alt={ariaLabel ?? meta.name}
        className="animal-sprite-img"
        draggable={false}
      />
      {isBursting && (
        <span key={petBurst || 'win'} className="animal-hearts" aria-hidden="true">
          <span className="animal-heart h1">♥</span>
          <span className="animal-heart h2">♥</span>
        </span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className="animal-sprite-btn"
        aria-label={ariaLabel ?? meta.name}
        onClick={() => {
          setPetBurst((n) => n + 1);
          window.setTimeout(() => setPetBurst(0), 750);
          onClick();
        }}
      >
        {content}
      </button>
    );
  }

  return content;
};

export const BerryToken: React.FC<{ size?: number; className?: string }> = ({
  size = 38,
  className = '',
}) => (
  <img
    src={berryImageUrl()}
    alt=""
    aria-hidden="true"
    draggable={false}
    className={`berry-token-img ${className}`}
    style={{ width: size, height: size }}
  />
);
