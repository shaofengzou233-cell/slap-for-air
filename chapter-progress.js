export const CHAPTER_KEY = 'air-chapter-one-v1';
const LEGACY_KEY = 'air-level-two-short-bench-v4';

function parse(value) {
  try { return JSON.parse(value); } catch { return null; }
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function readChapter() {
  const fallback = {unlocked:2, recent:1, records:{}, gloves:0, bonusClaimed:false};
  try {
    const chapter = parse(localStorage.getItem(CHAPTER_KEY));
    const legacy = parse(localStorage.getItem(LEGACY_KEY));
    const unlocked = Math.min(5, Math.max(legacy?.stars > 0 ? 3 : 2, count(chapter?.unlocked)));
    return {
      unlocked, recent:Math.max(1, Math.min(unlocked, count(chapter?.recent) || 1)),
      records:chapter?.records && typeof chapter.records === 'object' ? chapter.records : {},
      gloves:count(chapter?.gloves), bonusClaimed:chapter?.bonusClaimed === true,
    };
  } catch { return fallback; }
}

function changeChapter(update) {
  const change = () => {
    const chapter = readChapter();
    if (!update(chapter)) return false;
    try {
      localStorage.setItem(CHAPTER_KEY, JSON.stringify(chapter));
      return true;
    } catch { return false; }
  };
  return navigator.locks?.request ? navigator.locks.request(CHAPTER_KEY, change).catch(change) : Promise.resolve(change());
}

export function beginChapterLevel(level, use, test) {
  return changeChapter(chapter => {
    if (!test) chapter.recent = level;
    if (use) {
      if (chapter.gloves < 1) return false;
      chapter.gloves--;
    }
    return true;
  });
}

export function saveChapterResult(level, score, test) {
  if (test) return Promise.resolve(false);
  return changeChapter(chapter => {
    if (score.stars > 0) chapter.unlocked = Math.max(chapter.unlocked, Math.min(5, level + 1));
    for (const [key, value] of Object.entries(chapter.records)) {
      if (+key < 3 || +key > 5 || !value || typeof value !== 'object') delete chapter.records[key];
    }
    if (level > 2) {
      const previous = chapter.records[level];
      if (!previous || score.hits > previous.hits) chapter.records[level] = score;
    }
    return true;
  });
}

export function hasBonus(chapter = readChapter()) {
  return chapter.records[5]?.stars > 0 && !chapter.bonusClaimed;
}

export function claimBonus() {
  return changeChapter(chapter => {
    if (!hasBonus(chapter)) return false;
    chapter.bonusClaimed = true;
    chapter.gloves++;
    return true;
  });
}
