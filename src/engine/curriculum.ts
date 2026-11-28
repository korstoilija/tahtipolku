import type { Domain, SkillNode } from './types';

/**
 * Universaali taitopuu (DAG) ilman ikärajoja:
 * - Matematiikka & Lukutaju (24 taitoa, tasot 1–6)
 * - Lukeminen & Äänteet suomeksi (20 taitoa, tasot 1–6 — Ekapeli-tyylinen äänne- ja tavupolku!)
 */
export const SKILLS: SkillNode[] = [
  // =========================================================================
  // MATEMATIIKKA & LUKUTAJU (Tasot 1 -> 6)
  // =========================================================================
  {
    id: 'm-subitize',
    domain: 'math',
    title: 'Tähtien tunnistus',
    shortTitle: 'Tunnista',
    tier: 1,
    col: 0.8,
    icon: '✦',
    tagline: 'Näe 1–5 tähteä yhdellä silmäyksellä laskematta yksi kerrallaan.',
    scienceNote: 'Subitisaatio rakentaa aivojen lukutajun ennen symbolista laskemista.',
    prerequisites: [],
    masteryTarget: 4,
  },
  {
    id: 'm-count-10',
    domain: 'math',
    title: 'Laske kymmeneen',
    shortTitle: '1–10',
    tier: 1,
    col: 2.0,
    icon: '①',
    tagline: 'Aseta oikea määrä tähtiä ruudukkoon.',
    scienceNote: 'Yksi-yhteen-vastaavuus ja lukumäärän pysyvyys luovat pohjan laskemiselle.',
    prerequisites: [],
    masteryTarget: 4,
  },
  {
    id: 'm-compare-10',
    domain: 'math',
    title: 'Enemmän vai vähemmän',
    shortTitle: 'Vertaa',
    tier: 1,
    col: 3.2,
    icon: '⚖',
    tagline: 'Vertaa kahta ryhmää merkeillä <, = ja >.',
    scienceNote: 'Suuruusluokkien vertailu ennustaa vahvasti myöhempää matematiikan sujuvuutta.',
    prerequisites: [{ id: 'm-count-10', weight: 0.45 }],
    masteryTarget: 4,
  },

  // Taso 2: Hajotelmat & Kymppiruudukko
  {
    id: 'm-make-5',
    domain: 'math',
    title: 'Tee viisi',
    shortTitle: 'Tee 5',
    tier: 2,
    col: 0.5,
    icon: '🖐',
    tagline: 'Löydä parit, joista tulee yhdessä viisi.',
    scienceNote: 'Viiden ankkuri antaa lapselle nopean visuaalisen kiintopisteen.',
    prerequisites: [
      { id: 'm-subitize', weight: 0.45 },
      { id: 'm-count-10', weight: 0.35 },
    ],
    masteryTarget: 4,
  },
  {
    id: 'm-make-10',
    domain: 'math',
    title: 'Kymppiparit',
    shortTitle: 'Kymppipari',
    tier: 2,
    col: 1.5,
    icon: '🔟',
    tagline: 'Täytä kymppiruudukko täyteen kymmeneen.',
    scienceNote: 'Kymppiparit ovat tehokkain yksittäinen päässälaskutaito.',
    prerequisites: [
      { id: 'm-make-5', weight: 0.5 },
      { id: 'm-count-10', weight: 0.4 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-add-10',
    domain: 'math',
    title: 'Yhteenlasku 10 sisällä',
    shortTitle: 'Plus ≤10',
    tier: 2,
    col: 2.5,
    icon: '＋',
    tagline: 'Yhdistä kaksi tähtiryhmää kymppiruudukossa.',
    scienceNote: 'Siirtää lapsen luettelemisesta sujuvaan yhteenlaskuun.',
    prerequisites: [
      { id: 'm-make-5', weight: 0.4 },
      { id: 'm-count-10', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-sub-10',
    domain: 'math',
    title: 'Vähennyslasku 10 sisällä',
    shortTitle: 'Miinus ≤10',
    tier: 2,
    col: 3.5,
    icon: '－',
    tagline: 'Hyppää lukusuoralla taaksepäin.',
    scienceNote: 'Yhdistää vähennyslaskun etäisyyteen ja käänteiseen yhteenlaskuun.',
    prerequisites: [
      { id: 'm-add-10', weight: 0.45 },
      { id: 'm-compare-10', weight: 0.35 },
    ],
    masteryTarget: 5,
  },

  // Taso 3: Kymmenjärjestelmä & Päässälasku
  {
    id: 'm-place-value',
    domain: 'math',
    title: 'Kymmenet ja ykköset',
    shortTitle: 'Paikka-arvo',
    tier: 3,
    col: 0.4,
    icon: '▦',
    tagline: 'Rakenna lukuja kymppisauvoilla ja ykköskuutioilla.',
    scienceNote: 'Visuaalinen niputtaminen tekee kymmenjärjestelmästä ymmärrettävän.',
    prerequisites: [{ id: 'm-make-10', weight: 0.55 }],
    masteryTarget: 5,
  },
  {
    id: 'm-add-20',
    domain: 'math',
    title: 'Kymmenylitys',
    shortTitle: 'Plus ≤20',
    tier: 3,
    col: 1.4,
    icon: '🌉',
    tagline: 'Täytä ensin kymmenen ja lisää loput toiseen ruudukkoon.',
    scienceNote: 'Kymmenen kautta laskeminen korvaa sormilla laskemisen.',
    prerequisites: [
      { id: 'm-make-10', weight: 0.6 },
      { id: 'm-add-10', weight: 0.5 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-sub-20',
    domain: 'math',
    title: 'Vähennys 20 sisällä',
    shortTitle: 'Miinus ≤20',
    tier: 3,
    col: 2.4,
    icon: '↩',
    tagline: 'Hyppää kymmenen yli taaksepäin lukusuoralla.',
    scienceNote: 'Vahvistaa käänteislaskua ja päässälaskustrategioita.',
    prerequisites: [
      { id: 'm-add-20', weight: 0.45 },
      { id: 'm-sub-10', weight: 0.5 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-missing-addend',
    domain: 'math',
    title: 'Puuttuva luku',
    shortTitle: 'Mikä luku?',
    tier: 3,
    col: 3.4,
    icon: '❓',
    tagline: 'Etsi piilossa oleva luku, joka tekee yhtälöstä toden.',
    scienceNote: 'Yhtäsuuruusmerkin ymmärtäminen luo pohjan algebralle.',
    prerequisites: [
      { id: 'm-add-20', weight: 0.45 },
      { id: 'm-sub-10', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-add-100',
    domain: 'math',
    title: 'Kaksinumeroiset summat',
    shortTitle: 'Plus ≤100',
    tier: 3,
    col: 4.1,
    icon: '⚡',
    tagline: 'Laske kymmenet ja ykköset yhteen sataan asti.',
    scienceNote: 'Kertaa samalla paikka-arvoa ja kymmenylitystä FIRe-mallin kautta.',
    prerequisites: [
      { id: 'm-place-value', weight: 0.55 },
      { id: 'm-add-20', weight: 0.5 },
    ],
    masteryTarget: 5,
  },

  // Taso 4: Kertolasku & Jakolasku
  {
    id: 'm-skip-count',
    domain: 'math',
    title: 'Lukujonot & hypyt',
    shortTitle: 'Hypyt',
    tier: 4,
    col: 0.6,
    icon: '🦘',
    tagline: 'Hyppää tasaisin askelin kahden, kolmen, viiden tai kymmenen välein.',
    scienceNote: 'Yhdistää yhteenlaskun kertolaskun rytmiin.',
    prerequisites: [
      { id: 'm-add-20', weight: 0.45 },
      { id: 'm-place-value', weight: 0.35 },
    ],
    masteryTarget: 4,
  },
  {
    id: 'm-arrays',
    domain: 'math',
    title: 'Rivit ja ryhmät',
    shortTitle: 'Ruudukko',
    tier: 4,
    col: 1.6,
    icon: '⊞',
    tagline: 'Rakenna tähtiruudukoita ja näe kertolasku silmillä.',
    scienceNote: 'Ruudukkomalli tekee vaihdannaisuuden (3×4 = 4×3) näkyväksi.',
    prerequisites: [{ id: 'm-skip-count', weight: 0.55 }],
    masteryTarget: 5,
  },
  {
    id: 'm-mult-core',
    domain: 'math',
    title: 'Kertotaulut',
    shortTitle: 'Kertolasku',
    tier: 4,
    col: 2.6,
    icon: '×',
    tagline: 'Harjoittele sujuvat kertolaskut lukuun 9 × 9 asti.',
    scienceNote: 'Automaattinen kertotaulu vapauttaa työmuistia murtoluvuille ja algebralle.',
    prerequisites: [
      { id: 'm-arrays', weight: 0.6 },
      { id: 'm-add-100', weight: 0.3 },
    ],
    masteryTarget: 6,
  },
  {
    id: 'm-div-share',
    domain: 'math',
    title: 'Tasajako',
    shortTitle: 'Jakolasku',
    tier: 4,
    col: 3.6,
    icon: '÷',
    tagline: 'Jaa tähdet tasan ryhmiin.',
    scienceNote: 'Kytkee jakolaskun suoraan kertolaskun käänteistoimitukseksi.',
    prerequisites: [
      { id: 'm-mult-core', weight: 0.6 },
      { id: 'm-missing-addend', weight: 0.35 },
    ],
    masteryTarget: 5,
  },

  // Taso 5: Murtoluvut, Negatiiviset & Laskujärjestys
  {
    id: 'm-frac-visual',
    domain: 'math',
    title: 'Murtoluvut',
    shortTitle: 'Murtoluvut',
    tier: 5,
    col: 0.6,
    icon: '◔',
    tagline: 'Väritä oikea osuus kristallipalkista.',
    scienceNote: 'Palkkimalli opettaa murtolukujen suuruuden ympyrämallia tarkemmin.',
    prerequisites: [{ id: 'm-div-share', weight: 0.55 }],
    masteryTarget: 5,
  },
  {
    id: 'm-frac-equiv',
    domain: 'math',
    title: 'Yhtä suuret murtoluvut',
    shortTitle: 'Laventaminen',
    tier: 5,
    col: 1.6,
    icon: '≋',
    tagline: 'Näe miksi 1/2 on samanpituinen kuin 2/4.',
    scienceNote: 'Visuaalinen yhtäsuuruus luo ymmärryksen laventamisesta ja supistamisesta.',
    prerequisites: [
      { id: 'm-frac-visual', weight: 0.6 },
      { id: 'm-mult-core', weight: 0.4 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-negatives',
    domain: 'math',
    title: 'Nollan alapuolella',
    shortTitle: 'Negatiiviset',
    tier: 5,
    col: 2.7,
    icon: '❄',
    tagline: 'Seikkaile lukusuoralla nollan vasemmalle puolelle.',
    scienceNote: 'Suunnatut hypyt lukusuoralla ehkäisevät merkkivirheitä.',
    prerequisites: [{ id: 'm-sub-20', weight: 0.55 }],
    masteryTarget: 5,
  },
  {
    id: 'm-order-ops',
    domain: 'math',
    title: 'Laskujärjestys',
    shortTitle: 'Järjestys',
    tier: 5,
    col: 3.7,
    icon: '()',
    tagline: 'Laske sulut ja kertolaskut oikeassa järjestyksessä.',
    scienceNote: 'Valmistaa lausekkeiden rakenteelliseen lukemiseen algebrassa.',
    prerequisites: [
      { id: 'm-mult-core', weight: 0.5 },
      { id: 'm-div-share', weight: 0.4 },
      { id: 'm-sub-20', weight: 0.35 },
    ],
    masteryTarget: 5,
  },

  // Taso 6: Algebra (DragonBox-henkinen vaaka!)
  {
    id: 'm-balance-add',
    domain: 'math',
    title: 'Tasapainovaaka: x + a = b',
    shortTitle: 'Vaaka +',
    tier: 6,
    col: 0.7,
    icon: '⚖',
    tagline: 'Pidä vaaka tasapainossa ja selvitä salainen kristalli x.',
    scienceNote: 'Saman toimenpiteen tekeminen molemmille puolille tekee algebrasta pelin.',
    prerequisites: [
      { id: 'm-missing-addend', weight: 0.55 },
      { id: 'm-negatives', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-balance-mult',
    domain: 'math',
    title: 'Tasapainovaaka: a·x = b',
    shortTitle: 'Vaaka ×',
    tier: 6,
    col: 1.7,
    icon: '💎',
    tagline: 'Jaa molemmat vaakakupit tasan löytääksesi x:n.',
    scienceNote: 'Yhdistää jakolaskun visuaaliseen yhtälönratkaisuun.',
    prerequisites: [
      { id: 'm-balance-add', weight: 0.45 },
      { id: 'm-div-share', weight: 0.55 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'm-two-step-eq',
    domain: 'math',
    title: 'Kaksivaiheinen yhtälö',
    shortTitle: 'Yhtälö',
    tier: 6,
    col: 2.7,
    icon: '★',
    tagline: 'Ratkaise a·x + b = c kuorimalla kerrokset yksi kerrallaan.',
    scienceNote: 'Korkein FIRe-vaikutus: kertaa aritmetiikkaa ja yhtälöitä yhdellä kertaa.',
    prerequisites: [
      { id: 'm-balance-mult', weight: 0.6 },
      { id: 'm-order-ops', weight: 0.45 },
    ],
    masteryTarget: 6,
  },
  {
    id: 'm-patterns-func',
    domain: 'math',
    title: 'Sääntökone',
    shortTitle: 'Funktiot',
    tier: 6,
    col: 3.7,
    icon: '⚙',
    tagline: 'Arvaa koneen salainen sääntö.',
    scienceNote: 'Yhdistää lukujonot ja yhtälöt funktiokäsitteeseen.',
    prerequisites: [
      { id: 'm-order-ops', weight: 0.5 },
      { id: 'm-frac-equiv', weight: 0.35 },
    ],
    masteryTarget: 5,
  },

  // =========================================================================
  // LUKEMINEN & ÄÄNTEET SUOMEKSI (Tasot 1 -> 6)
  // =========================================================================
  {
    id: 'r-rhymes',
    domain: 'reading',
    title: 'Riimit',
    shortTitle: 'Riimit',
    tier: 1,
    col: 0.8,
    icon: '🔔',
    tagline: 'Kuuntele ja löydä sanat, jotka kuulostavat lopusta samalta.',
    scienceNote: 'Fonologinen tietoisuus valmistaa korvaa lukemaan oppimiseen.',
    prerequisites: [],
    masteryTarget: 4,
  },
  {
    id: 'r-first-sound',
    domain: 'reading',
    title: 'Alkuäänne',
    shortTitle: 'Alkuäänne',
    tier: 1,
    col: 2.0,
    icon: '👂',
    tagline: 'Kuuntele, millä äänteellä sana alkaa.',
    scienceNote: 'Alkuäänteen tunnistaminen on vahvin lukemaan oppimisen ennustaja.',
    prerequisites: [],
    masteryTarget: 4,
  },
  {
    id: 'r-syllables',
    domain: 'reading',
    title: 'Tavujen taputus',
    shortTitle: 'Tavut',
    tier: 1,
    col: 3.2,
    icon: '🥁',
    tagline: 'Taputa ja laske, montako tavua sanassa on.',
    scienceNote: 'Tavurytmi on suomen kielen lukemaan oppimisen selkäranka.',
    prerequisites: [{ id: 'r-rhymes', weight: 0.3 }],
    masteryTarget: 4,
  },

  // Taso 2: Kirjain–äännevastaavuus (suomalainen Ekapeli-järjestys!)
  {
    id: 'r-satpin',
    domain: 'reading',
    title: 'Vokaalit: A I O U E',
    shortTitle: 'A I O U E',
    tier: 2,
    col: 0.6,
    icon: '🅰',
    tagline: 'Opi tärkeimmät suomen vokaalit korvalla ja silmällä.',
    scienceNote: 'Vokaalit kantavat jokaista suomen kielen tavua.',
    prerequisites: [{ id: 'r-first-sound', weight: 0.5 }],
    masteryTarget: 5,
  },
  {
    id: 'r-mdgock',
    domain: 'reading',
    title: 'Kirjaimet: S N T L M K',
    shortTitle: 'S N T L M K',
    tier: 2,
    col: 1.6,
    icon: '🆂',
    tagline: 'Yleisimmät konsonantit, joilla pääset heti lukemaan tavuja!',
    scienceNote: 'A–I–O–U–E + S–N–T–L–M–K avaavat heti kymmeniä suomen sanoja.',
    prerequisites: [{ id: 'r-satpin', weight: 0.45 }],
    masteryTarget: 5,
  },
  {
    id: 'r-eurhb',
    domain: 'reading',
    title: 'Kirjaimet: P R V H J Ä Ö Y',
    shortTitle: 'P R V H Ä Ö',
    tier: 2,
    col: 2.6,
    icon: '🅿',
    tagline: 'Loput arkisanaston kirjaimet ja ääkköset.',
    scienceNote: 'Täydentää koko suomen kielen ydinäännevaraston.',
    prerequisites: [{ id: 'r-mdgock', weight: 0.45 }],
    masteryTarget: 5,
  },
  {
    id: 'r-vwxyz',
    domain: 'reading',
    title: 'Kirjaimet: D G B F C W',
    shortTitle: 'D G B F',
    tier: 2,
    col: 3.6,
    icon: '🅳',
    tagline: 'Harvinaisemmat kirjaimet haltuun.',
    scienceNote: 'Viimeistelee koko aakkosten kirjain–äännevastaavuuden.',
    prerequisites: [{ id: 'r-eurhb', weight: 0.45 }],
    masteryTarget: 4,
  },

  // Taso 3: Liukuminen, Tavuista sanoiksi & Kesto
  {
    id: 'r-cvc-blend',
    domain: 'reading',
    title: 'Lue sanoja (2 tavua)',
    shortTitle: 'Lue sana',
    tier: 3,
    col: 0.8,
    icon: '✨',
    tagline: 'Paina tavupaloja, liu’uta yhteen ja löydä kuva!',
    scienceNote: 'Tavuliukuminen on nopein tie itsenäiseen lukemiseen suomessa.',
    prerequisites: [
      { id: 'r-satpin', weight: 0.55 },
      { id: 'r-mdgock', weight: 0.5 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-cvc-spell',
    domain: 'reading',
    title: 'Rakenna sana',
    shortTitle: 'Kirjoita',
    tier: 3,
    col: 2.0,
    icon: '🧱',
    tagline: 'Kuuntele sana ja kokoa se palikoista.',
    scienceNote: 'Sanojen rakentaminen juurruttaa lukutaidon tehokkaammin kuin pelkkä tunnistus.',
    prerequisites: [
      { id: 'r-cvc-blend', weight: 0.6 },
      { id: 'r-eurhb', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-short-vowels',
    domain: 'reading',
    title: 'Lyhyt vai pitkä?',
    shortTitle: 'Tuli / Tuuli',
    tier: 3,
    col: 3.2,
    icon: '🎯',
    tagline: 'Erota tarkasti tuli ja tuuli, mato ja matto.',
    scienceNote: 'Äänteiden keston erottaminen on suomen oikeinkirjoituksen tärkein taito.',
    prerequisites: [
      { id: 'r-cvc-blend', weight: 0.5 },
      { id: 'r-eurhb', weight: 0.5 },
    ],
    masteryTarget: 5,
  },

  // Taso 4: Diftongit, Kaksoiskonsonantit & Pitkät vokaalit
  {
    id: 'r-digraphs',
    domain: 'reading',
    title: 'Vokaaliparit (Diftongit)',
    shortTitle: 'au oi ie',
    tier: 4,
    col: 0.6,
    icon: '🔗',
    tagline: 'Lue vokaalipareja kuten auto, koira ja tuoli.',
    scienceNote: 'Harjoittaa liukuvaa vokaalien yhdistämistä tavun sisällä.',
    prerequisites: [
      { id: 'r-cvc-spell', weight: 0.55 },
      { id: 'r-vwxyz', weight: 0.3 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-blends',
    domain: 'reading',
    title: 'Kaksoiskonsonantit',
    shortTitle: 'kk tt ss',
    tier: 4,
    col: 1.6,
    icon: '🌊',
    tagline: 'Lue ja rakenna sanoja kuten kissa, kukka ja pallo.',
    scienceNote: 'Vahvistaa geminaattojen kuulemista ja kirjoittamista.',
    prerequisites: [
      { id: 'r-cvc-spell', weight: 0.55 },
      { id: 'r-short-vowels', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-magic-e',
    domain: 'reading',
    title: 'Pitkät vokaalit',
    shortTitle: 'aa ii uu',
    tier: 4,
    col: 2.6,
    icon: '🪄',
    tagline: 'Venytä vokaalia sanoissa kuu, hiiri ja saari.',
    scienceNote: 'Tekee vokaalin pituuden näkemisestä automaattista.',
    prerequisites: [
      { id: 'r-short-vowels', weight: 0.55 },
      { id: 'r-cvc-spell', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-vowel-teams',
    domain: 'reading',
    title: 'Kolmitavuiset sanat',
    shortTitle: '3 tavua',
    tier: 4,
    col: 3.6,
    icon: '🦋',
    tagline: 'Lue pidempiä sanoja kuten aurinko, mansikka ja perhonen.',
    scienceNote: 'Kasvattaa lukemisen työmuistikapasiteettia kolmeen tavuun.',
    prerequisites: [
      { id: 'r-magic-e', weight: 0.5 },
      { id: 'r-digraphs', weight: 0.45 },
    ],
    masteryTarget: 5,
  },

  // Taso 5: Yhdyssanat & Tavutus
  {
    id: 'r-r-controlled',
    domain: 'reading',
    title: 'Konsonanttiyhtymät',
    shortTitle: 'st tr nk',
    tier: 5,
    col: 0.8,
    icon: '🦁',
    tagline: 'Lue sujuvasti sanoja kuten tähti, mansikka ja lamppu.',
    scienceNote: 'Avaa loput suomen yleisimmistä konsonanttiyhdistelmistä.',
    prerequisites: [
      { id: 'r-digraphs', weight: 0.45 },
      { id: 'r-vowel-teams', weight: 0.45 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-compounds',
    domain: 'reading',
    title: 'Yhdyssanat',
    shortTitle: 'Yhdyssanat',
    tier: 5,
    col: 2.0,
    icon: '🧩',
    tagline: 'Yhdistä kaksi sanaa: lumi + ukko = lumiukko!',
    scienceNote: 'Opettaa tunnistamaan sanan osia ja ymmärtämään pitkiä sanoja.',
    prerequisites: [
      { id: 'r-blends', weight: 0.45 },
      { id: 'r-magic-e', weight: 0.45 },
      { id: 'r-syllables', weight: 0.35 },
    ],
    masteryTarget: 4,
  },
  {
    id: 'r-syllable-split',
    domain: 'reading',
    title: 'Tavutus',
    shortTitle: 'Tavutus',
    tier: 5,
    col: 3.2,
    icon: '✂',
    tagline: 'Jaa sanat siististi tavuihin.',
    scienceNote: 'Tavurajojen hahmottaminen nopeuttaa pitkien sanojen lukemista.',
    prerequisites: [
      { id: 'r-compounds', weight: 0.5 },
      { id: 'r-vowel-teams', weight: 0.45 },
    ],
    masteryTarget: 5,
  },

  // Taso 6: Suomen kielen rakenne & Taivutus
  {
    id: 'r-prefixes',
    domain: 'reading',
    title: 'Paikkasijat (-ssa, -sta)',
    shortTitle: 'Missä?',
    tier: 6,
    col: 0.9,
    icon: '🚀',
    tagline: 'Rakenna muotoja kuten talossa, talosta ja pöydällä.',
    scienceNote: 'Suomen sijapäätteet ovat kielen ymmärtämisen ydin.',
    prerequisites: [{ id: 'r-syllable-split', weight: 0.55 }],
    masteryTarget: 5,
  },
  {
    id: 'r-suffixes',
    domain: 'reading',
    title: 'Johdokset (-inen, -sto)',
    shortTitle: 'Johdokset',
    tier: 6,
    col: 2.1,
    icon: '🏷',
    tagline: 'Luo uusia sanoja: kirja + sto = kirjasto, ilo + inen = iloinen.',
    scienceNote: 'Morfologinen tietoisuus laajentaa sanavarastoa räjähdysmäisesti.',
    prerequisites: [
      { id: 'r-syllable-split', weight: 0.5 },
      { id: 'r-r-controlled', weight: 0.35 },
    ],
    masteryTarget: 5,
  },
  {
    id: 'r-roots',
    domain: 'reading',
    title: 'Sanamestarit',
    shortTitle: 'Sanamestari',
    tier: 6,
    col: 3.3,
    icon: '🏛',
    tagline: 'Rakenna pitkiä merkityksellisiä sanoja osista.',
    scienceNote: 'Korkein lukutaidon synteesi — kertaa FIRe:n kautta koko lukupuun.',
    prerequisites: [
      { id: 'r-prefixes', weight: 0.6 },
      { id: 'r-suffixes', weight: 0.6 },
    ],
    masteryTarget: 5,
  },
];

export const SKILL_MAP: Record<string, SkillNode> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s])
);

export function getSkillsByDomain(domain: Domain): SkillNode[] {
  return SKILLS.filter((s) => s.domain === domain);
}

export function getDependents(skillId: string): SkillNode[] {
  return SKILLS.filter((s) => s.prerequisites.some((p) => p.id === skillId));
}

export function getAncestorWeights(skillId: string, minWeight = 0.12): Map<string, number> {
  const weights = new Map<string, number>();
  const queue: Array<{ id: string; weight: number }> = [{ id: skillId, weight: 1 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = SKILL_MAP[current.id];
    if (!node) continue;

    for (const prereq of node.prerequisites) {
      const propagated = current.weight * prereq.weight;
      if (propagated < minWeight) continue;
      const existing = weights.get(prereq.id) ?? 0;
      if (propagated > existing) {
        weights.set(prereq.id, propagated);
        queue.push({ id: prereq.id, weight: propagated });
      }
    }
  }

  return weights;
}

export function getAllDescendants(skillId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [skillId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const dep of getDependents(current)) {
      if (!visited.has(dep.id)) {
        visited.add(dep.id);
        queue.push(dep.id);
      }
    }
  }
  return visited;
}

export function getAllAncestors(skillId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [skillId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = SKILL_MAP[current];
    if (!node) continue;
    for (const p of node.prerequisites) {
      if (!visited.has(p.id)) {
        visited.add(p.id);
        queue.push(p.id);
      }
    }
  }
  return visited;
}
