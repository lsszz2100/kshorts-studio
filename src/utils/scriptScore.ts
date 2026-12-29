export interface ScriptCheck {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  tip: string;
}

export interface ScriptScore {
  score: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  checks: ScriptCheck[];
  topTip: string;
  charCount: number;
  sentenceCount: number;
}

const INPUT_LIMIT = 20_000;
const MIN_SENTENCE = 2;
const HOOK_LIMIT = 25;
const BREATH_LIMIT = 40;
const MIN_LENGTH = 120;
const MAX_LENGTH = 350;

function clean(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.slice(0, INPUT_LIMIT).replace(/\r\n?/g, '\n').replace(/\t/g, ' ')
    .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, '').trim();
}

function countChars(text: string): number {
  return Array.from(text).length;
}

function splitSentences(text: string) {
  const sentences = [];
  for (const [, body, ending] of text.matchAll(/([^\n.!?。！？]+)([.!?。！？]*)/g)) {
    const content = body.trim().replace(/\s+/g, ' ');
    const length = countChars(content);
    if (length >= MIN_SENTENCE) sentences.push({ content, length, ending });
  }
  return sentences;
}

function isQuestion(text: string): boolean {
  return /[?？]|(?:까|나요|죠|는데|지|니)[.!。！]*$/.test(text);
}

function gradeFor(score: number): ScriptScore['grade'] {
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  return score >= 40 ? 'C' : 'D';
}

export function analyzeScript(script: string, title?: string): ScriptScore {
  const text = clean(script);
  const charCount = countChars(text.replace(/\s/g, ''));
  const sentences = splitSentences(text);
  const first = sentences[0];
  const last = sentences[sentences.length - 1];
  const rules: [string, string, number, boolean, string][] = [
    ['first-hook', '첫 문장', 20, !!first && first.length <= HOOK_LIMIT,
      `첫 문장을 ${MIN_SENTENCE}~${HOOK_LIMIT}자로 써 보세요.`],
    ['curiosity', '호기심', 20, (!!first && isQuestion(first.content + first.ending)) || isQuestion(clean(title)),
      '첫 문장이나 제목에 질문을 넣어 보세요.'],
    ['specific', '구체성', 15, /[0-9%]|초|개|가지|원|분/.test(text),
      '시간이나 개수를 숫자로 밝혀 보세요.'],
    ['length', '분량', 15, charCount >= MIN_LENGTH && charCount <= MAX_LENGTH,
      `공백을 제외하고 ${MIN_LENGTH}~${MAX_LENGTH}자로 맞춰 보세요.`],
    ['breath', '호흡', 15, sentences.length > 0 && sentences.every(s => s.length <= BREATH_LIMIT),
      `한 문장을 ${BREATH_LIMIT}자 이내로 나눠 보세요.`],
    ['cta', '행동 유도', 15, !!last && /구독|좋아요|댓글|저장|공유|팔로우|알림/.test(last.content),
      '마지막 문장에 댓글이나 저장을 요청해 보세요.'],
  ];
  const checks = rules.map(([id, label, maxPoints, matches, advice]) => {
    const passed = !!text && matches;
    return { id, label, maxPoints, passed, points: passed ? maxPoints : 0, tip: passed ? '' : advice };
  });
  const score = checks.reduce((sum, check) => sum + check.points, 0);
  const priority = checks.filter(check => !check.passed).sort((a, b) => b.maxPoints - a.maxPoints)[0];
  const topTip = !text ? '대본을 입력하면 훅 점수를 진단합니다.'
    : priority?.tip ?? '완벽한 훅입니다. 바로 렌더링하세요!';
  return { score, grade: gradeFor(score), checks, topTip, charCount, sentenceCount: sentences.length };
}
