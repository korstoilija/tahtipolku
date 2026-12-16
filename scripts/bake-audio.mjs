#!/usr/bin/env node
/**
 * Pre-bakes 100% of Tähtipolku's Finnish spoken audio into crisp, silence-trimmed MP3s
 * in public/audio/*.mp3 + manifest.json so iPhone & iPad work 100% offline at 0ms latency!
 *
 * Includes explicit Finnish syllable fixes (e.g., "ka" -> sped-up "kaa" and "ko" -> sped-up "koo")
 * so TTS never expands Finnish syllables into abbreviations like "keskiarvo" or "kyseessä oleva"!
 */
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const OUT_DIR = path.resolve(process.cwd(), 'public/audio');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');

// Syllables that Finnish TTS expands as abbreviations — synthesize from clean long vowel + atempo!
const PRONUNCIATION_OVERRIDES = {
  ka: { query: 'kaa', atempo: 1.45 },
  ko: { query: 'koo', atempo: 1.45 },
};

const fiStars = (n) => (n === 1 ? '1 tähti' : `${n} tähteä`);
const fiSteps = (n) => (n === 1 ? '1 askel' : `${n} askelta`);
const fiPieces = (n) => (n === 1 ? '1 pala' : `${n} palaa`);

const ALL_WORDS = [
  'kukka', 'sukka', 'koira', 'omena', 'juna', 'talo', 'valo', 'kissa', 'kala', 'puu',
  'pala', 'tähti', 'auto', 'nalle', 'muna', 'sieni', 'lintu', 'pallo', 'kettu', 'lettu',
  'vene', 'kuu', 'pieni', 'kakku', 'aurinko', 'mansikka', 'hiiri', 'lumi', 'perhonen',
  'banaani', 'dinosaurus', 'ilmapallo', 'uimapuku', 'elefantti', 'raketti', 'ämpäri',
  'ötökkä', 'yö', 'gorilla', 'flamingo', 'croissant', 'wokkipannu',
  'kana', 'mato', 'poro', 'nenä', 'sika',
  'leipä', 'tuoli', 'maito', 'hattu', 'tuuli', 'saari', 'kaali', 'uuni', 'ruusu',
  'kameli', 'lamppu', 'karhu', 'pilvi', 'sormi', 'tuli',
  'matto', 'kisa', 'palo', 'takka', 'katto', 'sataa', 'muta',
  'tulli', 'kuka', 'kukko', 'siika', 'siipi', 'maata', 'kassa', 'paalu', 'taka', 'taakka', 'kato', 'kaato', 'sata', 'saata', 'mutta', 'muuta',
  'lumiukko', 'sateenkaari', 'jääkarhu', 'auringonkukka', 'puutarha',
  'talossa', 'metsästä', 'metsässä', 'koulussa', 'pihalla', 'kirjasto', 'iloinen', 'valoisa',
  'ystävällinen', 'kotitalo', 'lumihiutale',
  'syö', 'kalaa', 'paistaa', 'omenaa', 'lentää', 'kukkaan', 'juoksee', 'näkee',
  'kukan', 'nukkuu', 'iso', 'menee', 'seisoo', 'kelluu', 'vedessä', 'munii', 'munan',
];

const ALL_SYLLABLES = [
  'ka', 'la', 'ta', 'lo', 'ju', 'na', 'mu', 'ma', 'to', 've', 'ne', 'po', 'ro', 'nä', 'si',
  'sa', 'mi', 'ko', 'pu', 'li', 'no', 'au', 'koi', 'ra', 'lei', 'pä', 'tuo', 'sie', 'ni', 'mai',
  'kis', 'kuk', 'pal', 'ket', 'tu', 'nal', 'le', 'hat', 'kak', 'ku',
  'hii', 'ri', 'tuu', 'saa', 'kaa', 'uu', 'ruu', 'su',
  'rin', 'man', 'sik', 'per', 'ho', 'nen', 'ba', 'naa', 'o', 'me',
  'täh', 'ti', 'lin', 'lamp', 'kar', 'hu', 'pil', 'vi', 'sor',
  'oi', 'ei', 'uo', 'pe',
  'di', 'sau', 'rus',
];

const PHRASES = [
  // Core UI & Praise
  'Matematiikka',
  'Lukeminen',
  'Hienoa!',
  'Loistavaa!',
  'Taitavaa!',
  'Mahtavaa!',
  'Oikein meni!',
  'Upeaa!',
  'Sait sen kiinni!',
  'Tarkkaa työtä!',
  'Juuri niin!',
  'Keksit sen!',
  'Vau, hienosti!',
  'Kauniisti tehty!',
  'Aivan oikein!',
  'Hyvä oivallus!',
  'Katsotaan yhdessä.',
  'Opit uuden tähden!',
  'Hienosti pelattu! Sait uusia tähtiä!',
  'Valmis! Tähtikarttasi on nyt säädetty sinulle sopivaksi!',
  'Hei! Lähdetään yhdessä tähtipolulle!',

  // All 44 Skill Titles
  'Tähtien tunnistus', 'Laske kymmeneen', 'Enemmän vai vähemmän',
  'Tee viisi', 'Kymppiparit', 'Yhteenlasku 10 sisällä', 'Vähennyslasku 10 sisällä',
  'Kymmenet ja ykköset', 'Kymmenylitys', 'Vähennys 20 sisällä', 'Puuttuva luku', 'Kaksinumeroiset summat',
  'Lukujonot & hypyt', 'Rivit ja ryhmät', 'Kertotaulut', 'Tasajako',
  'Murtoluvut', 'Yhtä suuret murtoluvut', 'Nollan alapuolella', 'Laskujärjestys',
  'Tasapainovaaka: x + a = b', 'Tasapainovaaka: a·x = b', 'Kaksivaiheinen yhtälö', 'Sääntökone',
  'Riimit', 'Alkuäänne', 'Tavujen taputus',
  'Vokaalit: A I O U E', 'Kirjaimet: S N T L M K', 'Kirjaimet: P R V H J Ä Ö Y', 'Kirjaimet: D G B F C W',
  'Lue sanoja (2 tavua)', 'Rakenna sana', 'Lyhyt vai pitkä?',
  'Vokaaliparit (Diftongit)', 'Kaksoiskonsonantit', 'Pitkät vokaalit', 'Kolmitavuiset sanat',
  'Konsonanttiyhtymät', 'Yhdyssanat', 'Tavutus',
  'Paikkasijat (-ssa, -sta)', 'Johdokset (-inen, -sto)', 'Sanamestarit',

  // Universal Math Explanations: "Vastaus on -10!" .. "Vastaus on 100!"
  ...Array.from({ length: 111 }, (_, i) => `Vastaus on ${i - 10}!`),

  // Math Tier 1-2 Exact Prompts, Hints, Explanations
  'Montako tähteä näet?',
  'Yksi tähti!',
  ...[2, 3, 4, 5, 6].map((n) => `Siinä on ${n} tähteä!`),
  'Katso tarkasti, siellä loistaa yksi tähti!',
  ...[2, 3, 4, 5, 6].map((n) => `Laske rauhassa, niitä on ${n}.`),

  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `Laita ruudukkoon ${n} tähteä.`),
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `Paina ${n} ruutua.`),
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `${n} tähteä!`),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Piirrä numero ${n}!`),
  ...['A', 'I', 'O', 'U', 'E', 'S', 'N', 'T', 'L', 'M', 'K', 'P', 'R', 'V', 'H', 'J', 'Ä', 'Ö', 'Y', 'D', 'G', 'B', 'F', 'C', 'W'].map(
    (ch) => `Piirrä kirjain ${ch}!`
  ),
  ...[
    'aurinko', 'ilmapallo', 'omena', 'uuni', 'elefantti', 'sieni', 'nalle', 'talo',
    'lintu', 'mansikka', 'kissa', 'pallo', 'raketti', 'vene', 'hiiri', 'juna',
    'ämpäri', 'ötökkä', 'yö', 'kala', 'mato',
  ].map((w) => `Piirrä puuttuva kirjain: ${w}!`),
  'Valitse sopiva palikka, jotta palkki täyttyy!',
  'Valitse palikka, joka täyttää tyhjän kohdan!',
  'Rakenna palkki samanlaisista paloista!',
  'Valitse samanpituisia palikoita peräkkäin!',
  'Liu’uta sormea palojen yli ja löydä oikea kuva!',

  'Kummalla puolella on enemmän tähtiä, vai onko yhtä paljon?',
  'Kumpi luku on suurempi, vai ovatko ne yhtä suuret?',
  'Molemmilla puolilla on yhtä paljon!',
  'Paina suurempaa puolta!',
  'Krokotiilin suu aukeaa aina isompaan päin!',
  'Ne ovat yhtä suuret!',
  'Vasen puoli on suurempi!',
  'Oikea puoli on suurempi!',

  ...[1, 2, 3, 4].map((n) => `Sinulla on ${n}. Lisää tähtiä niin että saat yhteensä viisi.`),
  ...[1, 2, 3, 4].map((n) => `${n} plus ${5 - n} on 5!`),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Sinulla on ${n}. Täytä koko ruudukko kymmeneen.`),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${n} ja ${10 - n} ovat kymppipari!`),
  'Täytä kaikki tyhjät ruudut!',

  // m-add-10 (a in 2..6, b in 1..10-a)
  ...[2, 3, 4, 5, 6].flatMap((a) =>
    Array.from({ length: 10 - a }, (_, idx) => {
      const b = idx + 1;
      return `Sinulla on ${a}. Lisää vielä ${fiStars(b)}.`;
    })
  ),
  'Paina 1 tyhjä ruutu lisää.',
  ...[2, 3, 4, 5, 6, 7, 8].map((b) => `Paina ${b} tyhjää ruutua lisää.`),

  // m-sub-10 (start in 4..10, take in 1..start-1)
  ...[4, 5, 6, 7, 8, 9, 10].flatMap((start) =>
    Array.from({ length: start - 1 }, (_, idx) => {
      const take = idx + 1;
      return `Aloita luvusta ${start} ja hyppää ${fiSteps(take)} taaksepäin.`;
    })
  ),
  'Hyppää lukusuoralla vasemmalle!',

  // Math Tier 3-6 Prompts & Hints
  'Rakenna tämä luku kymppisauvoilla ja ykköskuutioilla.',
  'Ensimmäinen numero kertoo kympit ja toinen ykköset.',
  'Täytä ensin kymmenen ja laita loput toiseen ruudukkoon.',
  'Täytä ensin ylärivi ja alarivi kymmeneen, sitten loput!',
  'Hyppää lukusuoralla vasemmalle oikeaan kohtaan.',
  'Hyppää lukusuoralla oikealle oikeaan kohtaan.',
  'Hyppää ensin kymmeneen ja sitten loput askeleet vasemmalle.',
  'Mikä luku puuttuu yhtälöstä?',
  'Laske kuinka monta puuttuu, jotta molemmat puolet ovat yhtä suuret.',
  'Laske summa ja rakenna vastaus kympeillä ja ykkösillä.',
  'Lisää ensin kympit ja sitten ykköset.',
  ...['kahden', 'kolmen', 'neljän', 'viiden', 'kymmenen'].map((w) => `Lasketaan ${w} välein. Mikä luku puuttuu?`),
  'Katso paljonko edellinen luku kasvaa joka askeleella.',
  'Rakenna tähtiruudukko painamalla kulmaruutua.',
  'Laske rivit alaspäin ja sarakkeet oikealle.',
  'Montako tähteä on ruudukossa?',
  'Laske yhden rivin tähdet ja kerro rivien määrällä.',
  'Paljonko on tämä kertolasku?',
  'Ajattele rivejä ja tähtiä ruudukossa.',
  'Jaa tähdet tasan. Paljonko tulee yhteen ryhmään?',
  'Jaa yksi tähti jokaiseen koriin vuorotellen!',
  'Mieti kertolasku takaperin!',
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `Väritä palkista ${fiPieces(n)}!`),
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `${fiPieces(n)}!`),
  'Ylempi luku kertoo, montako palaa väritetään.',
  'Väritä alapalkista täsmälleen yhtä pitkä pala kuin yläpalkissa.',
  'Katso mihin yläpalkin väri loppuu ja pysähdy samaan kohtaan!',
  'Nollan vasemmalla puolella ovat miinusluvut.',
  'Laske oikeassa järjestyksessä!',
  'Laske ensin kertolasku, vasta sitten yhteenlasku.',
  'Laske ensin sulkujen sisus, sitten kertolasku.',
  'Laske ensin kertolasku, sitten vähennyslasku.',
  'Pidä vaaka tasapainossa ja selvitä, kuinka monta timanttia salainen kristalli painaa!',
  'Poista timantteja molemmilta puolilta, kunnes salainen kristalli jää yksin.',
  'Jaa molemmat puolet tasan, niin löydät yhden kristallin arvon!',
  'Paina jakonappia jakaaksesi molemmat vaakakupit tasan.',
  'Ota ensin timantit pois molemmilta puolilta ja jaa sitten tasan!',
  'Poista ensin ylimääräiset timantit ja jaa lopuksi tasan.',
  'Arvaa koneen salainen sääntö! Mikä luku tulee ulos?',
  'Katso kuinka paljon tulos kasvaa, kun sisään menevä luku kasvaa yhdellä.',

  // ALL Reading Words & Exclamations
  ...ALL_WORDS.flatMap((w) => [w, `${w}!`]),

  // Rhymes
  'Mikä rimmaa sanan kukka kanssa?',
  'Mikä rimmaa sanan talo kanssa?',
  'Mikä rimmaa sanan kala kanssa?',
  'Mikä rimmaa sanan juna kanssa?',
  'Mikä rimmaa sanan kettu kanssa?',
  'Mikä rimmaa sanan sieni kanssa?',
  'kukka ja sukka!',
  'talo ja valo!',
  'kala ja pala!',
  'juna ja muna!',
  'kettu ja lettu!',
  'sieni ja pieni!',

  // First Sound
  'Mikä kuva alkaa samalla äänteellä kuin auto?',
  'Mikä kuva alkaa samalla äänteellä kuin koira?',
  'Mikä kuva alkaa samalla äänteellä kuin sukka?',
  'Mikä kuva alkaa samalla äänteellä kuin muna?',
  'Mikä kuva alkaa samalla äänteellä kuin puu?',
  'Mikä kuva alkaa samalla äänteellä kuin lumi?',
  'auto ja aurinko!',
  'koira ja kissa!',
  'sukka ja sieni!',
  'muna ja mansikka!',
  'puu ja pallo!',
  'lumi ja lintu!',

  // Syllables
  ...['puu', 'kuu', 'talo', 'kissa', 'kala', 'aurinko', 'perhonen', 'mansikka', 'banaani', 'dinosaurus'].map(
    (w) => `Taputa sana ${w}. Montako tavua siinä on?`
  ),
  '1 tavu!', '2 tavua!', '3 tavua!', '4 tavua!',

  // Letters
  ...['A', 'I', 'O', 'U', 'E', 'S', 'N', 'T', 'L', 'M', 'K', 'P', 'R', 'V', 'H', 'J', 'Ä', 'Ö', 'Y', 'D', 'G', 'B', 'F', 'C', 'W'].map(
    (ch) => `Kirjain ${ch}`
  ),
  ...[
    'aurinko', 'ilmapallo', 'omena', 'uimapuku', 'elefantti', 'sieni', 'nalle', 'tähti', 'lintu',
    'mansikka', 'kissa', 'pallo', 'raketti', 'vene', 'hiiri', 'juna', 'ämpäri', 'ötökkä', 'yö',
    'dinosaurus', 'gorilla', 'banaani', 'flamingo', 'croissant', 'wokkipannu',
  ].map((w) => `Millä kirjaimella alkaa sana ${w}?`),

  // Blending & Word Building
  'Paina paloja yksi kerrallaan ja löydä oikea kuva!',
  ...[
    'kala', 'talo', 'juna', 'muna', 'kana', 'mato', 'vene', 'poro', 'nenä', 'sika',
    'auto', 'koira', 'leipä', 'tuoli', 'sieni', 'maito',
    'kissa', 'kukka', 'pallo', 'kettu', 'nalle', 'hattu', 'kakku',
    'hiiri', 'tuuli', 'saari', 'kaali', 'uuni', 'ruusu',
    'aurinko', 'mansikka', 'perhonen', 'banaani', 'omena', 'kameli',
    'tähti', 'lintu', 'lamppu', 'karhu', 'pilvi', 'sormi',
  ].map((w) => `Rakenna sana ${w}!`),

  // Short vs long vowel (12 Finnish phonemic quantity contrast items)
  ...['tuli', 'tuuli', 'mato', 'matto', 'kukka', 'sika', 'kissa', 'pallo', 'takka', 'katto', 'sataa', 'muta'].map(
    (w) => `Etsi sana ${w}!`
  ),

  // Compounds, Syllable Split, Prefixes, Suffixes, Roots
  'Rakenna yhdyssana lumiukko',
  'Rakenna yhdyssana sateenkaari',
  'Rakenna yhdyssana jääkarhu',
  'Rakenna yhdyssana auringonkukka',
  'Rakenna yhdyssana puutarha',
  ...['kissa', 'talo', 'aurinko', 'mansikka', 'koira'].map((w) => `Miten sana ${w} tavutetaan?`),
  'Sano sana hitaasti tavuittain.',
  'Olet talon sisällä. Miten sanotaan?',
  'Tulet pois metsän sisältä. Miten sanotaan?',
  'Olet metsän sisällä. Miten sanotaan?',
  'Olet koulun sisällä. Miten sanotaan?',
  'Kissa on pihan puolella. Miten sanotaan?',
  'Mikä on paikka, jossa on paljon kirjoja?',
  'Mikä sana tarkoittaa täynnä iloa?',
  'Mikä sana tarkoittaa täynnä valoa?',
  'Rakenna sana ystävällinen',
  'Rakenna sana kotitalo',
  'Rakenna sana lumihiutale',

  // All Syllables
  ...ALL_SYLLABLES,

  // Phase 2 Pedagogical Super-Toys: Phoneme Stretch, Rhythm Drum, Syllable Slice, Decodable Sentences, Lowercase & Word Writing
  'Lue lause ja valitse oikea kuva!',
  'Kissa syö kalaa',
  'Aurinko paistaa',
  'Pieni hiiri syö omenaa',
  'Perhonen lentää kukkaan',
  'Koira juoksee',
  'Lintu lentää',
  'Kettu näkee kukan',
  'Karhu nukkuu metsässä',
  'Iso juna menee',
  'Lumiukko seisoo pihalla',
  'Vene kelluu vedessä',
  'Kana munii munan',
  ...['tuli', 'tuuli', 'mato', 'matto', 'kukka', 'sika', 'siika', 'kissa', 'pallo', 'takka', 'katto', 'sataa', 'muta'].map(
    (w) => `Tee sana ${w}!`
  ),
  ...['puu', 'kuu', 'talo', 'kissa', 'kala', 'aurinko', 'perhonen', 'mansikka', 'banaani', 'dinosaurus'].map(
    (w) => `Rumpauta sana ${w}!`
  ),
  ...['kissa', 'talo', 'aurinko', 'mansikka', 'koira', 'perhonen', 'banaani', 'pallo', 'kukka', 'lintu'].map(
    (w) => `Katkaise sana ${w} tavuihin!`
  ),
  ...['A', 'I', 'O', 'U', 'E', 'S', 'N', 'T', 'L', 'M', 'K', 'P', 'R', 'V', 'H', 'J', 'Ä', 'Ö', 'Y', 'D', 'G', 'B', 'F', 'C', 'W'].map(
    (ch) => `Piirrä pieni kirjain ${ch}!`
  ),
  ...['kala', 'talo', 'juna', 'kissa', 'pallo', 'tuuli', 'uuni', 'saari', 'hiiri'].map(
    (w) => `Kirjoita sana ${w}!`
  ),

  // Causal Discovery Toys: Word Spinner & Rule Machine
  ...[
    'talo', 'valo', 'palo', 'kala', 'pala', 'juna', 'muna',
    'kukka', 'sukka', 'kettu', 'lettu', 'mato', 'kato',
  ].map((w) => `Pyöritä kirjainkiekkoa ja tee sana ${w}!`),
  'Pudota lukuja koneeseen ja arvaa salainen sääntö!',
  'Paina vasemman puolen lukuja ja katso mitä kone tekee niille!',
];

function keyFor(text) {
  const override = PRONUNCIATION_OVERRIDES[text.trim()];
  const tag = override ? `fi-ov2-${override.query}-${override.atempo}` : 'fi-g1';
  return crypto.createHash('sha256').update(`${tag}|${text.trim()}`).digest('hex').slice(0, 16);
}

async function synthToMp3(text, outMp3) {
  const clean = text.trim();
  const override = PRONUNCIATION_OVERRIDES[clean];
  const ttsQuery = override ? override.query : clean;

  const url =
    'https://translate.google.com/translate_tts?ie=UTF-8&tl=fi&client=tw-ob&q=' +
    encodeURIComponent(ttsQuery);

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const raw = Buffer.from(await res.arrayBuffer());
  const tmpIn = `${outMp3}.raw.mp3`;
  await fs.writeFile(tmpIn, raw);

  const silenceFilter =
    'silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB:detection=peak,areverse';
  const af = override ? `${silenceFilter},atempo=${override.atempo}` : silenceFilter;

  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-loglevel', 'error',
      '-i', tmpIn,
      '-af', af,
      '-codec:a', 'libmp3lame',
      '-b:a', '48k',
      outMp3,
    ]);
  } catch {
    await fs.writeFile(outMp3, raw);
  } finally {
    await fs.unlink(tmpIn).catch(() => {});
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const unique = Array.from(new Set(PHRASES.map((p) => p.trim())));
  const nextManifest = {};
  const todo = [];

  for (const text of unique) {
    const id = keyFor(text);
    const file = `${id}.mp3`;
    nextManifest[text] = `/audio/${file}`;
    try {
      await fs.access(path.join(OUT_DIR, file));
    } catch {
      todo.push({ text, file });
    }
  }

  console.log(`Total phrases: ${unique.length} | Reusing: ${unique.length - todo.length} | Baking new: ${todo.length}`);

  let done = 0;
  let failed = 0;
  let cursor = 0;
  const CONCURRENCY = 6;

  async function worker() {
    while (cursor < todo.length) {
      const item = todo[cursor++];
      try {
        await synthToMp3(item.text, path.join(OUT_DIR, item.file));
        done++;
        if (done % 40 === 0 || done === todo.length) {
          console.log(`Baked ${done}/${todo.length}...`);
        }
      } catch (err) {
        failed++;
        delete nextManifest[item.text];
        console.warn(`Failed "${item.text}":`, err.message);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Clean up orphaned MP3 files not referenced by nextManifest
  const keepFiles = new Set(['manifest.json', ...Object.values(nextManifest).map((u) => path.basename(u))]);
  const existingFiles = await fs.readdir(OUT_DIR);
  for (const f of existingFiles) {
    if (!keepFiles.has(f)) {
      await fs.unlink(path.join(OUT_DIR, f)).catch(() => {});
    }
  }

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(nextManifest, null, 2));
  console.log(`Complete! Baked ${done} new clips (${failed} failed). Total in manifest: ${Object.keys(nextManifest).length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
