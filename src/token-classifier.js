const DIGIT = '[0-9０-９]';
const NUMBER = `${DIGIT}+(?:[,，]${DIGIT}{3})*(?:[.．]${DIGIT}+)?`;
const TOKEN = new RegExp(`([+＋−▲▼-]?)([¥￥$＄]?)(?:(${NUMBER}))(億円|万円|千円|円|%|％)?`, 'gu');
const EXCLUDED = /https?:\/\/[^\s。、！？「」『』（）［］【】<>]+|(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?::\d+)?(?:[/?#][^\s。、！？「」『』（）［］【】<>]*)?|[A-Za-z][\w.\-]*\d[\w.\-]*/g;
const IDENTIFIER_CHARACTER = /[A-Za-z0-9Ａ-Ｚａ-ｚ_]/u;
const KEYWORD_GROUPS = Object.freeze({
  'positive-keyword': ['上昇', '増加', 'プラス', '改善', '回復', '増益'],
  'negative-keyword': ['下落', '減少', 'マイナス', '悪化', '低下', '減益'],
  'attention-keyword': ['重要', '警戒', '注目', '注意', 'リスク'],
});

export function classifyKeywords(input) {
  if (typeof input !== 'string' || input.length === 0) return [];
  const matches = [];
  for (const [category, words] of Object.entries(KEYWORD_GROUPS)) {
    for (const word of words) {
      let start = input.indexOf(word);
      while (start !== -1) {
        matches.push({ text: word, category, start, end: start + word.length });
        start = input.indexOf(word, start + word.length);
      }
    }
  }
  return matches.sort((a, b) => a.start - b.start || b.end - a.end);
}

export function classifyNumbers(input) {
  if (typeof input !== 'string' || input.length === 0) return [];
  const excluded = [...input.matchAll(EXCLUDED)].map((match) => [match.index, match.index + match[0].length]);
  const results = [];
  for (const match of input.matchAll(TOKEN)) {
    const start = match.index;
    const end = start + match[0].length;
    if (excluded.some(([from, to]) => start < to && end > from)) continue;
    if (start && IDENTIFIER_CHARACTER.test(input[start - 1])) continue;
    if (end < input.length && IDENTIFIER_CHARACTER.test(input[end])) continue;
    const sign = match[1];
    const currency = match[2];
    const unit = match[4] || '';
    let category = 'number';
    if (sign) category = sign === '-' || sign === '−' || sign === '▼' ? 'negative' : 'positive';
    else if (currency || unit.endsWith('円')) category = 'money';
    else if (unit === '%' || unit === '％') category = 'percent';
    results.push({ text: match[0], category, start, end });
  }
  return results;
}
