/*
 * Wording that advertising law restricts (ADR-037): superlatives without supporting documents,
 * promised results, and absolute guarantees (Luật Quảng cáo, Điều 8). The publish checks warn about
 * them; they never block, since a business may hold the documents that allow a claim.
 *
 * Phrases are matched as whole words, ignoring case, with their diacritics: "nhất" alone would also
 * match "nhất định" or "thống nhất", so only the praising forms are listed, and not "lớn nhất",
 * which section defaults use for "the biggest benefit".
 */

const PRAISE = [
  'tốt',
  'rẻ',
  'đẹp',
  'uy tín',
  'hiệu quả',
  'chất lượng',
  'an toàn',
  'nhanh',
  'chuyên nghiệp',
  'hiện đại',
  'cao cấp',
  'giỏi',
  'nổi tiếng',
  'chuẩn',
];

const SOURCES = [
  `(?:${PRAISE.join('|')}) nhất`,
  'duy nhất',
  'số (?:1|một)',
  'top (?:1|một)',
  'no\\.? ?1',
  // Not "khách hàng đầu tiên" (the first customers).
  'hàng đầu(?! tiên)',
  '100 ?%',
  'cam kết',
  'đảm bảo',
  'bảo đảm',
  'vĩnh viễn',
  'tuyệt đối',
  'khỏi hẳn',
  'khỏi hoàn toàn',
  'dứt điểm',
  'tận gốc',
  'không đau',
  'chữa khỏi',
];

/** Letters and digits of any script: a phrase must not sit inside a longer word. */
const PATTERNS: readonly RegExp[] = SOURCES.map(
  (source) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'gu'),
);

/** The restricted phrases a text contains, lower-cased, in order of appearance, each once. */
export function riskyClaimsIn(text: string): string[] {
  const normalized = text.normalize('NFC').toLocaleLowerCase('vi');
  const found: { index: number; phrase: string }[] = [];
  for (const pattern of PATTERNS) {
    for (const match of normalized.matchAll(pattern)) {
      found.push({ index: match.index, phrase: match[0] });
    }
  }
  found.sort((a, b) => a.index - b.index);
  return [...new Set(found.map((item) => item.phrase))];
}
