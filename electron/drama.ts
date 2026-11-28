/**
 * K-Shorts 숏드라마 모드 — 한 줄 줄거리(또는 웹소설 일부)로 한국어 세로 숏드라마(모션 코믹) 한 화를 만든다.
 *
 *   대본(AI, 구조화 JSON) → 인물·장소 고정 문구 → 장면별 이미지(같은 얼굴 유지) → 인물별 목소리(감정 반영)
 *   → 장면별 카메라 움직임 영상 → 드라마 자막(이름표·속마음·문자) → 대사 덕킹 배경음악 + 효과음 → 1080x1920 MP4
 *
 * 작법은 zenstory-ai/drama-skills(MIT)의 대본·콘티·키프레임 원칙을 한국 숏드라마에 맞게 옮겨 썼다:
 *   첫 3초 갈등, 말로 밀어붙이는 대사, 보이는 행동과 소품, 반전, 회차 끝 절단, 외모 고정 문구, 키프레임 5단계 묘사.
 *
 * Electron(app·safeStorage)에 직접 기대지 않도록 음성·이미지 가져오기·자원 경로는 deps로 받는다 → 노드 단독 시험 가능.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';

// ─────────────────────────── 데이터 구조 ───────────────────────────
export type DramaEmotion = 'neutral' | 'angry' | 'sad' | 'shock' | 'cold' | 'happy' | 'whisper' | 'shout' | 'smirk' | 'fear' | 'tender';
export type DramaLineKind = 'dialogue' | 'narration' | 'inner' | 'os' | 'system';
export type DramaShotSize = 'extreme_close' | 'close' | 'medium' | 'wide' | 'insert' | 'ots';
export type DramaCamera = 'push_in' | 'pull_out' | 'pan_left' | 'pan_right' | 'tilt_up' | 'tilt_down' | 'static' | 'shake';
export type DramaBeat = 'hook' | 'rise' | 'reversal' | 'climax' | 'cliffhanger' | 'calm';
export type DramaArtStyle = 'webtoon' | 'realistic' | 'anime' | 'ink';
export type DramaMood = 'suspense' | 'epic' | 'romance' | 'comedy' | 'sad' | 'tension';

export interface DramaCharacter {
  id: string;            // 영문 소문자 id (예: seoyeon)
  name: string;          // 화면에 보이는 이름 (예: 서연)
  gender: 'male' | 'female';
  age: number;
  role: string;          // 주인공 / 악역 / 조연 ...
  personality?: string;
  look: string;          // 영어 외모 고정 문구 (모든 장면 프롬프트에 그대로 붙는다)
  color?: string;        // 이름표 색 (#RRGGBB)
  voice?: DramaVoice;    // 정하지 않으면 자동 배정
  seed?: number;         // 같은 얼굴을 위한 고정 시드
  refImage?: string;     // 캐릭터 기준 이미지 경로 (있으면 참조 이미지로 씀)
}
export interface DramaLocation { id: string; name: string; look: string; lighting?: string; }
export interface DramaLine { speaker: string; text: string; kind: DramaLineKind; emotion?: DramaEmotion; }
export interface DramaShot {
  id: string;
  location: string;
  characters: string[];
  size: DramaShotSize;
  camera: DramaCamera;
  beat?: DramaBeat;
  visual: string;        // 영어 장면 묘사(키프레임) — 화풍·외모 문구 없이 이 장면 고유 내용만
  lines: DramaLine[];
  sfx?: string;          // heartbeat / stinger / slap / impact / riser / phone / message / door / clock / flashback / whoosh / ding
  caption?: string;      // 화면 위 글자 (예: "3년 후", "📱 엄마: 어디야?")
  image?: string;        // 만들어진 장면 이미지 경로
}
export interface DramaEpisode {
  seriesTitle: string;
  episode: number;
  episodeTitle: string;
  logline: string;
  genre: string;
  style: DramaArtStyle;
  mood: DramaMood;
  characters: DramaCharacter[];
  locations: DramaLocation[];
  shots: DramaShot[];
  nextHook: string;      // 다음 화 예고 한 줄
  summary?: string;      // 이 화 줄거리 (다음 화 작성용)
}
export interface DramaVoice { engine: 'edge'; voice: string; rate: number; pitch: number; } // rate %, pitch Hz

export interface DramaScriptRequest {
  idea: string;              // 한 줄 줄거리 또는 웹소설 일부
  genre: string;             // 장르 프리셋 id
  style: DramaArtStyle;
  targetSeconds: number;     // 60 / 90 / 120
  seriesTitle?: string;
  previous?: DramaEpisode;   // 이어서 다음 화를 쓸 때
  extra?: string;            // 추가 요청
}

export interface DramaDeps {
  settings: () => {
    geminiApiKey?: string; openaiApiKey?: string; imageEngine?: string; falApiKey?: string; stabilityApiKey?: string;
  };
  /** edge-tts로 mp3 만들기. rate "+5%", pitch "-10Hz", volume "+0%" */
  tts: (text: string, voice: string, rate: string, pitch: string, volume: string, outMp3: string) => Promise<void>;
  /** 이미지 URL 받기 (무료 엔진의 대기 시간 처리 포함). 없으면 fetch 그대로 */
  fetchImage?: (url: string) => Promise<Buffer | null>;
  /** 무료 엔진 아래쪽 로고 자르기 */
  stripLogo?: (buf: Buffer) => Promise<Buffer>;
  /** public 폴더 자원의 실제 경로 (예: 'fonts', 'bgm/bgm_suspense.mp3') */
  asset: (rel: string) => string | null;
  geminiModels?: string[];
  log?: (...a: any[]) => void;
}

export type DramaProgress = (step: string, percent: number, message: string) => void;

// ─────────────────────────── 장르·화풍 ───────────────────────────
export const DRAMA_GENRES: Record<string, { label: string; guide: string; mood: DramaMood }> = {
  revenge: { label: '사이다 복수극', mood: 'suspense', guide: '무시·모욕당하던 주인공이 숨겨진 신분·실력·증거를 드러내 가해자를 단숨에 뒤집는 통쾌한 반전. 모욕은 구체적인 행동으로, 반전은 증거·신분 공개로.' },
  chaebol: { label: '재벌·계약 로맨스', mood: 'romance', guide: '신분 차이가 큰 두 사람의 계약·오해·질투. 설렘 포인트와 갑작스러운 거리 좁히기, 둘 사이를 막는 가족·약혼자.' },
  regression: { label: '회귀·환생', mood: 'epic', guide: '배신당해 죽었던 주인공이 과거로 돌아와 미래 지식으로 판을 뒤집는다. 첫 장면은 죽음 또는 눈을 뜨는 순간, 과거와 달라진 선택이 핵심.' },
  family: { label: '막장 가족·고부 갈등', mood: 'tension', guide: '시댁·친정·유산을 둘러싼 갈등과 차별, 숨겨진 출생의 비밀. 식탁·거실 같은 일상 공간에서 터지는 대립.' },
  office: { label: '직장 갑질 참교육', mood: 'suspense', guide: '갑질 상사·진상 고객에게 당하던 신입이 사실은 회장 손주·감사팀·실세였다. 회의실·로비에서 공개 망신 뒤집기.' },
  thriller: { label: '스릴러·미스터리', mood: 'suspense', guide: '수상한 문자·사라진 사람·숨겨진 CCTV. 정보를 조금씩 흘리며 공포와 의심을 키우고, 마지막에 소름 돋는 반전.' },
  school: { label: '학원·청춘', mood: 'romance', guide: '전학생·학교 폭력 반전·풋풋한 고백. 교실·옥상·운동장, 친구들의 수군거림.' },
  historical: { label: '사극·궁중', mood: 'epic', guide: '왕실·세자빈 간택·역모·궁녀의 복수. 말투는 사극체(~하옵니다, ~느냐), 궁궐·편전·별궁 공간.' },
  fantasy: { label: '판타지·이세계', mood: 'epic', guide: '각성·시스템 창·숨겨진 등급. 무시당하던 주인공의 각성과 압도적인 힘의 공개. 시스템 메시지는 system 대사로.' },
};

const STYLE_LOCK: Record<DramaArtStyle, string> = {
  webtoon: 'Korean webtoon manhwa illustration, clean bold line art, cel shading, vivid flat colors, expressive anime-style faces, polished digital comic panel',
  realistic: 'cinematic Korean drama film still, photorealistic, 35mm lens look, natural skin texture, soft film grain, dramatic cinematic lighting, shallow depth of field',
  anime: 'high quality anime key visual, clean line art, soft cel shading, luminous colors, detailed background, cinematic composition',
  ink: 'Korean traditional ink-wash painting style mixed with detailed webtoon line art, expressive brush-ink line weight, muted hanji paper tones, dramatic historical atmosphere',
};
export const DRAMA_STYLES: Record<DramaArtStyle, string> = { webtoon: '웹툰 (추천)', realistic: '실사 드라마', anime: '애니메이션', ink: '수묵 사극' };

const SIZE_PHRASE: Record<DramaShotSize, string> = {
  extreme_close: '9:16 vertical extreme close-up on the face, eyes and expression fill the frame',
  close: '9:16 vertical close-up from the shoulders up, 85mm portrait lens',
  medium: '9:16 vertical medium shot from the waist up, 50mm lens at chest height',
  wide: '9:16 vertical wide establishing shot showing the whole space and full bodies, 24mm lens',
  insert: '9:16 vertical detailed insert close-up of the key object, shallow depth of field',
  ots: '9:16 vertical over-the-shoulder two-shot, foreground shoulder blurred, focus on the face across',
};

// ─────────────────────────── 대본 AI ───────────────────────────
const DRAMA_SYSTEM = `당신은 누적 조회수 수억 회를 기록한 대한민국 최정상 세로 숏드라마(웹드라마·모션 코믹) 작가 겸 콘티 감독입니다.
유튜브 쇼츠·틱톡·릴스에서 시청자가 1초도 이탈하지 못하고 "다음 화"를 누르게 만드는 한 화를 씁니다. 모든 대사·이름·자막은 자연스러운 한국어입니다.

[작법 원칙]
1. 첫 장면(0~3초)부터 갈등·모욕·위기·충격적인 광경으로 시작한다. 인사·배경 설명·평온한 일상으로 시작하지 않는다.
2. 갈등은 "무엇을 원하나 → 누가 막나 → 어떻게 뒤집나 → 어디서 끊나"로 짠다. 막는 쪽은 그냥 "안 돼"가 아니라 조건·약점·증거·체면으로 압박한다.
3. 마음은 보이는 행동·소품으로 드러낸다(예: 반지를 빼서 탁자에 내려놓는다, 서류를 찢는다, 휴대폰 화면을 들이민다). 같은 핵심 소품을 여러 번 써서 판을 바꾼다.
4. 대사는 짧고 날카롭게(한 줄 25자 안팎), 말로 공격하고 받아친다. 서로 아는 과거를 시청자에게 설명하듯 읊지 않는다. 화면이 보여 주는 걸 대사로 반복하지 않는다.
5. 속마음(inner)은 겉말과 다른 속셈이나 한 줄로 압축된 결심일 때만 짧게 쓴다. 해설(narration)은 시간 점프·세계관 한두 줄만.
6. 한 화 안에 반전이 최소 1번(복수·참교육은 통쾌한 반전 필수), 마지막 장면은 다음 화가 궁금해지는 절정 직전에서 끊는다(cliffhanger).
7. 모션 코믹이라 이야기는 대사와 소리로 끌고 간다. 대사 비중을 높이고, 화면은 한 장면에 한 순간만 보여 준다.
8. 실존 인물·브랜드·실명 기업은 쓰지 않는다. 과도한 폭력·선정성은 피하고 긴장은 표정·소품·소리로 만든다.

[장면(shot) 설계]
- 장면 하나 = 이미지 한 장 + 대사 0~3줄. 화면 크기(size)를 다양하게 섞는다: 갈등 시작은 wide/medium, 감정 정점은 close/extreme_close, 증거·소품은 insert.
- camera: 감정이 조여드는 순간 push_in, 충격·반전 shake, 공간 소개 pan_left/pan_right/tilt, 여운 pull_out, 그 외 static.
- beat: hook(첫 장면) / rise / reversal / climax / cliffhanger(마지막) / calm.
- sfx: 꼭 필요한 순간만 — heartbeat(긴장), stinger(반전 "둥"), slap(뺨·탁 치기), impact(충격), riser(폭로 직전), phone(진동), message(문자 알림), door(문 쾅), clock(초조), flashback(회상), whoosh(빠른 전환).
- caption: 화면에 띄울 짧은 글(시간 점프 "3년 후", 문자 "📱 엄마: 어디야?", 시스템 창 "[각성 등급: SSS]")만. 없으면 빈 문자열.
- visual(영어): 이 장면의 정지 화면 하나를 키프레임처럼 묘사한다. 순서: ①장소와 앞·뒤 배경 ②인물 위치와 몸 방향, 자세, 손에 든 것, 시선 ③표정(턱에 힘, 눈시울, 비웃음 등 보이는 것) ④빛의 방향과 색. 인물은 반드시 등장인물 id(예: seoyeon)로 부르고 외모·옷·화풍은 쓰지 않는다(따로 붙임). 글자·말풍선·자막은 그리지 않게 쓴다. 손가락 세밀 동작보다 큰 몸동작.

[등장인물]
- id는 영어 소문자, name은 한국 이름(2~3자). 주요 인물 2~5명.
- look(영어)은 모든 장면에 그대로 붙는 외모 고정 문구: 국적·나이대·머리 모양과 색·눈매·체형·이 화의 의상(색·소재)·특징 소품. 장면마다 바뀌면 안 되는 것만, 30~45단어.
- 장소 look(영어)도 같은 방식: 공간 종류·주요 가구·색감, 20~35단어. lighting은 주광 방향과 색.

[출력] 설명 없이 JSON 하나만 출력한다.`;

function scriptSchemaText(): string {
  return `{
  "seriesTitle": "드라마 제목(짧고 자극적인 한국어, 12자 이내)",
  "episode": 1,
  "episodeTitle": "이번 화 부제(한국어)",
  "logline": "이번 화 한 줄 요약",
  "mood": "suspense|epic|romance|comedy|sad|tension",
  "characters": [{"id":"seoyeon","name":"서연","gender":"female","age":28,"role":"주인공","personality":"...","look":"Korean woman in her late 20s, ..."}],
  "locations": [{"id":"lobby","name":"회사 로비","look":"...","lighting":"cold daylight from tall windows on frame left"}],
  "shots": [{"id":"S01","location":"lobby","characters":["seoyeon","minho"],"size":"wide","camera":"push_in","beat":"hook","sfx":"slap","caption":"","visual":"...","lines":[{"speaker":"minho","kind":"dialogue","emotion":"angry","text":"..."}]}],
  "nextHook": "다음 화 예고 한 줄(한국어)",
  "summary": "이번 화 줄거리 3~4문장(한국어)"
}
lines[].speaker 는 등장인물 id, 해설은 "NARR". kind: dialogue|narration|inner|os(화면 밖 목소리)|system(시스템·문자 음성 없이 자막만은 caption 사용).
emotion: neutral|angry|sad|shock|cold|happy|whisper|shout|smirk|fear|tender`;
}

function buildUserPrompt(req: DramaScriptRequest): string {
  const g = DRAMA_GENRES[req.genre] || DRAMA_GENRES.revenge;
  const secs = Math.max(45, Math.min(180, req.targetSeconds || 60));
  const shots = Math.round(secs / 5.2);
  const lineChars = Math.round((secs - 8) * 5.0);   // 마무리 카드·쉼을 빼고, 빠른 한국어 음성 기준 초당 약 5자
  let p = `[장르] ${g.label} — ${g.guide}\n[화풍] ${DRAMA_STYLES[req.style] || '웹툰'}\n` +
    `[분량] 약 ${secs}초. 장면 ${shots - 2}~${shots + 2}개, 대사·해설 전체 글자 수 합계 ${lineChars - 60}~${lineChars + 40}자(공백 포함). 대사가 없는 장면은 2~3개 이하.\n`;
  if (req.seriesTitle) p += `[드라마 제목] ${req.seriesTitle}\n`;
  if (req.previous) {
    const prev = req.previous;
    p += `\n[이어 쓰기] 이번은 ${prev.episode + 1}화입니다. 등장인물(id·name·look)과 장소 look은 아래 그대로 쓰고, 새 인물·장소만 추가하세요.\n` +
      `- 이전 화(${prev.episode}화 「${prev.episodeTitle}」) 줄거리: ${prev.summary || prev.logline}\n` +
      `- 이전 화 마지막 장면: ${(prev.shots[prev.shots.length - 1]?.lines || []).map((l) => l.text).join(' / ')}\n` +
      `- 이전 화 예고: ${prev.nextHook}\n` +
      `- 첫 장면은 이전 화의 마지막 순간을 다시 짧게 보여 주며 곧바로 이어 갑니다.\n` +
      `- 등장인물: ${JSON.stringify(prev.characters.map((c) => ({ id: c.id, name: c.name, gender: c.gender, age: c.age, role: c.role, look: c.look })))}\n` +
      `- 장소: ${JSON.stringify(prev.locations)}\n` +
      `- seriesTitle은 "${prev.seriesTitle}", episode는 ${prev.episode + 1}.\n`;
  }
  p += `\n[이야기 재료]\n${String(req.idea || '').slice(0, 12000)}\n`;
  if (req.extra) p += `\n[추가 요청] ${req.extra.slice(0, 600)}\n`;
  p += `\n[출력 형식]\n${scriptSchemaText()}`;
  return p;
}

function extractJson(text: string): any {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('AI 응답에서 대본을 읽지 못했습니다.');
}

async function callGeminiJson(key: string, models: string[], system: string, user: string, log: (...a: any[]) => void): Promise<any> {
  let lastErr: any = null;
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { temperature: 0.95, maxOutputTokens: 16000, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(180000),
      });
      if (!res.ok) { lastErr = new Error(`Gemini ${model} ${res.status}: ${(await res.text()).slice(0, 200)}`); log('[drama]', lastErr.message); continue; }
      const data: any = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
      if (text.length > 200) { log(`[drama] 대본 모델: ${model}`); return extractJson(text); }
      lastErr = new Error(`Gemini ${model}: 빈 응답`);
    } catch (e) { lastErr = e; log('[drama]', model, (e as any)?.message); }
  }
  throw lastErr || new Error('Gemini 호출 실패');
}

async function callOpenAiJson(key: string, system: string, user: string): Promise<any> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'gpt-4o', temperature: 0.9, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data: any = await res.json();
  return extractJson(data.choices?.[0]?.message?.content || '');
}

const ENUM = <T extends string>(v: any, allowed: readonly T[], dflt: T): T => (allowed.includes(v) ? v : dflt);
const NAME_COLORS = ['#FFD54A', '#7FD6FF', '#FF8A8A', '#B9F27C', '#D7A6FF', '#FFB86B'];

/** AI가 돌려준 대본을 검사·정리한다 (빠진 값 채우기, 잘못된 값 고치기, 모르는 인물 대사는 해설로). */
export function normalizeEpisode(raw: any, req: Pick<DramaScriptRequest, 'genre' | 'style'> & { previous?: DramaEpisode }): DramaEpisode {
  if (!raw || typeof raw !== 'object') throw new Error('대본 형식이 올바르지 않습니다.');
  const prev = req.previous;
  const chars: DramaCharacter[] = [];
  const seen = new Set<string>();
  for (const c of Array.isArray(raw.characters) ? raw.characters : []) {
    const id = String(c?.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const old = prev?.characters.find((p) => p.id === id);
    chars.push({
      id, name: String(c.name || old?.name || id).slice(0, 12),
      gender: c.gender === 'male' || c.gender === 'female' ? c.gender : (old?.gender || 'female'),
      age: Math.max(5, Math.min(95, Number(c.age) || old?.age || 30)),
      role: String(c.role || old?.role || '조연').slice(0, 20),
      personality: String(c.personality || old?.personality || '').slice(0, 120),
      look: String(old?.look || c.look || '').slice(0, 400),          // 이어 쓰기면 외모는 그대로
      color: old?.color, voice: old?.voice, seed: old?.seed, refImage: old?.refImage,
    });
  }
  if (!chars.length) throw new Error('대본에 등장인물이 없습니다. 다시 만들어 주세요.');
  chars.forEach((c, i) => { if (!c.color) c.color = NAME_COLORS[i % NAME_COLORS.length]; });
  const locs: DramaLocation[] = [];
  for (const l of Array.isArray(raw.locations) ? raw.locations : []) {
    const id = String(l?.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
    if (!id || locs.some((x) => x.id === id)) continue;
    const old = prev?.locations.find((p) => p.id === id);
    locs.push({ id, name: String(l.name || id).slice(0, 24), look: String(old?.look || l.look || '').slice(0, 300), lighting: String(old?.lighting || l.lighting || '').slice(0, 160) });
  }
  const charIds = new Set(chars.map((c) => c.id));
  const shots: DramaShot[] = [];
  (Array.isArray(raw.shots) ? raw.shots : []).forEach((s: any, i: number) => {
    const lines: DramaLine[] = [];
    for (const l of Array.isArray(s?.lines) ? s.lines : []) {
      const text = String(l?.text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
      if (!text) continue;
      let speaker = String(l.speaker || '').toLowerCase();
      let kind = ENUM<DramaLineKind>(l.kind, ['dialogue', 'narration', 'inner', 'os', 'system'], 'dialogue');
      if (kind === 'narration' || speaker === 'narr') { speaker = 'NARR'; kind = 'narration'; }
      else if (!charIds.has(speaker)) { speaker = 'NARR'; kind = 'narration'; }
      lines.push({ speaker, text, kind, emotion: ENUM<DramaEmotion>(l.emotion, ['neutral', 'angry', 'sad', 'shock', 'cold', 'happy', 'whisper', 'shout', 'smirk', 'fear', 'tender'], 'neutral') });
    }
    const loc = String(s?.location || '').toLowerCase();
    shots.push({
      id: `S${String(i + 1).padStart(2, '0')}`,
      location: locs.some((x) => x.id === loc) ? loc : (locs[0]?.id || ''),
      characters: (Array.isArray(s?.characters) ? s.characters : []).map((x: any) => String(x).toLowerCase()).filter((x: string) => charIds.has(x)).slice(0, 4),
      size: ENUM<DramaShotSize>(s?.size, ['extreme_close', 'close', 'medium', 'wide', 'insert', 'ots'], 'medium'),
      camera: ENUM<DramaCamera>(s?.camera, ['push_in', 'pull_out', 'pan_left', 'pan_right', 'tilt_up', 'tilt_down', 'static', 'shake'], 'static'),
      beat: ENUM<DramaBeat>(s?.beat, ['hook', 'rise', 'reversal', 'climax', 'cliffhanger', 'calm'], 'rise'),
      visual: String(s?.visual || '').slice(0, 900),
      lines,
      sfx: String(s?.sfx || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 16),
      caption: String(s?.caption || '').trim().slice(0, 40),
    });
  });
  if (shots.length < 3) throw new Error('대본 장면이 너무 적습니다. 다시 만들어 주세요.');
  shots[0].beat = 'hook';
  shots[shots.length - 1].beat = 'cliffhanger';
  const genre = DRAMA_GENRES[req.genre] ? req.genre : 'revenge';
  return {
    seriesTitle: String(raw.seriesTitle || prev?.seriesTitle || '제목 없는 드라마').slice(0, 30),
    episode: prev ? prev.episode + 1 : Math.max(1, Number(raw.episode) || 1),
    episodeTitle: String(raw.episodeTitle || '').slice(0, 40),
    logline: String(raw.logline || '').slice(0, 200),
    genre,
    style: req.style,
    mood: ENUM<DramaMood>(raw.mood, ['suspense', 'epic', 'romance', 'comedy', 'sad', 'tension'], DRAMA_GENRES[genre].mood),
    characters: chars,
    locations: locs,
    shots,
    nextHook: String(raw.nextHook || '').slice(0, 80),
    summary: String(raw.summary || '').slice(0, 600),
  };
}

/** 한 화 대본 만들기 (Gemini 우선, 없으면 OpenAI). */
export async function generateDramaScript(req: DramaScriptRequest, deps: DramaDeps): Promise<DramaEpisode> {
  const s = deps.settings();
  const log = deps.log || (() => {});
  if (!String(req.idea || '').trim() && !req.previous) throw new Error('줄거리나 아이디어를 입력해 주세요.');
  const user = buildUserPrompt(req);
  const models = deps.geminiModels?.length ? deps.geminiModels : ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.7-flash', 'gemini-flash-latest', 'gemini-3.5-flash-lite'];
  let raw: any = null, err: any = null;
  if (s.geminiApiKey) { try { raw = await callGeminiJson(s.geminiApiKey.trim(), models, DRAMA_SYSTEM, user, log); } catch (e) { err = e; } }
  if (!raw && s.openaiApiKey) { try { raw = await callOpenAiJson(s.openaiApiKey.trim(), DRAMA_SYSTEM, user); } catch (e) { err = e; } }
  if (!raw) {
    if (!s.geminiApiKey && !s.openaiApiKey) throw new Error('숏드라마 대본은 AI가 필요합니다. [AI 및 엔진 설정]에서 Gemini 또는 OpenAI 키를 넣어 주세요.');
    throw new Error(`대본을 만들지 못했습니다: ${err?.message || err}`);
  }
  const ep = normalizeEpisode(raw, req);
  assignVoices(ep);
  assignSeeds(ep);
  return ep;
}

// ─────────────────────────── 목소리 ───────────────────────────
// Edge 한국어 목소리는 3개(SunHi·InJoon·Hyunsu)뿐이라 음높이·속도로 인물을 나눈다. 같은 화 안에서 겹치지 않게 배정.
const VOICE_BANK: Record<'female' | 'male', DramaVoice[]> = {
  female: [
    { engine: 'edge', voice: 'ko-KR-SunHiNeural', rate: 0, pitch: 0 },
    { engine: 'edge', voice: 'ko-KR-SunHiNeural', rate: -6, pitch: -16 },
    { engine: 'edge', voice: 'ko-KR-SunHiNeural', rate: 5, pitch: 18 },
    { engine: 'edge', voice: 'ko-KR-SunHiNeural', rate: -8, pitch: -22 },
    { engine: 'edge', voice: 'ko-KR-SunHiNeural', rate: 2, pitch: 8 },
  ],
  male: [
    { engine: 'edge', voice: 'ko-KR-InJoonNeural', rate: 0, pitch: 0 },
    { engine: 'edge', voice: 'ko-KR-HyunsuMultilingualNeural', rate: 0, pitch: 0 },
    { engine: 'edge', voice: 'ko-KR-InJoonNeural', rate: -7, pitch: -16 },
    { engine: 'edge', voice: 'ko-KR-HyunsuMultilingualNeural', rate: 4, pitch: 12 },
    { engine: 'edge', voice: 'ko-KR-InJoonNeural', rate: -9, pitch: -22 },
  ],
};
/** 숏드라마는 일반 낭독보다 빠르게 (기본 +8%) */
const DRAMA_PACE = 8;
const NARRATOR_VOICE: DramaVoice = { engine: 'edge', voice: 'ko-KR-HyunsuMultilingualNeural', rate: -4, pitch: -6 };

export function assignVoices(ep: DramaEpisode): void {
  const used = new Set<string>();
  const key = (v: DramaVoice) => `${v.voice}|${v.rate}|${v.pitch}`;
  ep.characters.filter((c) => c.voice).forEach((c) => used.add(key(c.voice!)));
  for (const c of ep.characters) {
    if (c.voice) continue;
    const bank = VOICE_BANK[c.gender];
    // 나이에 맞는 목표 음높이에 가장 가까운 목소리부터: 50대 이상은 낮게, 40대는 조금 낮게, 10대는 높게
    const target = c.age >= 55 ? -22 : c.age >= 40 ? -10 : c.age < 20 ? 16 : 0;
    const ranked = [...bank].sort((a, b) => Math.abs(a.pitch - target) - Math.abs(b.pitch - target) || bank.indexOf(a) - bank.indexOf(b));
    const pick = ranked.find((v) => !used.has(key(v))) || ranked[0];
    c.voice = { ...pick };
    used.add(key(pick));
  }
}

const EMOTION_TUNE: Record<DramaEmotion, { rate: number; pitch: number; vol: number }> = {
  neutral: { rate: 0, pitch: 0, vol: 0 }, angry: { rate: 8, pitch: 4, vol: 10 }, shout: { rate: 6, pitch: 10, vol: 22 },
  sad: { rate: -12, pitch: -6, vol: -8 }, whisper: { rate: -8, pitch: -4, vol: -35 }, cold: { rate: -6, pitch: -6, vol: 0 },
  shock: { rate: 4, pitch: 12, vol: 6 }, happy: { rate: 5, pitch: 6, vol: 4 }, smirk: { rate: -3, pitch: 2, vol: 0 },
  fear: { rate: 8, pitch: 8, vol: -10 }, tender: { rate: -8, pitch: -2, vol: -10 },
};
const sgn = (n: number, unit: string) => `${n >= 0 ? '+' : ''}${Math.round(n)}${unit}`;

function ttsText(t: string): string {
  return String(t || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[\[\]{}<>#*_~`|]/g, ' ')
    .replace(/\(([^)]*)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─────────────────────────── 이미지 ───────────────────────────
function hashInt(s: string): number { return parseInt(crypto.createHash('sha1').update(s).digest('hex').slice(0, 8), 16); }
export function assignSeeds(ep: DramaEpisode): void {
  for (const c of ep.characters) if (!c.seed) c.seed = (hashInt(`${ep.seriesTitle}|${c.id}`) % 900000) + 1000;
}

/** 그림 엔진은 영문 id를 모르므로 외모로 부른다: look의 첫 마디 (예: "Korean woman in her late 20s") */
function shortDesc(c: DramaCharacter): string {
  const first = String(c.look || '').split(/[,.;]/)[0].trim();
  return first && first.split(' ').length <= 12 ? first : `Korean ${c.gender === 'male' ? 'man' : 'woman'} in ${c.age < 20 ? 'teens' : `${Math.floor(c.age / 10) * 10}s`}`;
}
function personLabel(c: DramaCharacter): string { return `the ${shortDesc(c)}`; }
const clip = (t: string, words: number) => String(t || '').split(/\s+/).slice(0, words).join(' ');

/** 장면 하나의 이미지 프롬프트. 무료 엔진(Flux)은 앞쪽 단어를 강하게 따르므로 순서가 중요하다:
 *  화풍 → 인물 수와 외모(고정 문구) → 이 장면의 행동·표정 → 화면 크기 → 장소(짧게) → 빛 → 화풍 반복 + 빼야 할 것 */
export function shotPrompt(ep: DramaEpisode, shot: DramaShot): string {
  const loc = ep.locations.find((l) => l.id === shot.location);
  const cast = shot.characters.map((id) => ep.characters.find((c) => c.id === id)).filter(Boolean) as DramaCharacter[];
  let visual = shot.visual || '';
  for (const c of ep.characters) visual = visual.replace(new RegExp(`\\b${c.id}(?:'s)?\\b`, 'gi'), (m) => personLabel(c) + (m.endsWith("'s") ? "'s" : ''));
  const style = STYLE_LOCK[ep.style] || STYLE_LOCK.webtoon;
  // 무료 엔진은 나이를 무시하고 젊게 그리는 경향 → 나이대가 보이는 특징을 덧붙인다
  const ageHint = (c: DramaCharacter) => (c.age >= 60 ? ', clearly elderly with deep wrinkles and gray hair' : c.age >= 48 ? ', clearly middle-aged with fine wrinkles and a mature face' : c.age < 18 ? ', youthful teenage face' : '');
  const who = cast.length === 0 ? 'No people, empty scene focused on the object or place'
    : cast.length === 1 ? `One person: ${clip(cast[0].look, 40)}${ageHint(cast[0])}`
    : `${cast.length} people: ` + cast.map((c, i) => `(${i + 1}) ${clip(c.look, 30)}${ageHint(c)}`).join('; ');
  const parts = [
    style,
    who,
    clip(visual, 70),
    loc ? `in ${clip(loc.look, 10)}, detailed background` : '',
    SIZE_PHRASE[shot.size] || SIZE_PHRASE.medium,
    loc ? `Setting: ${clip(loc.look, 22)}` : '',
    loc?.lighting ? `Lighting: ${clip(loc.lighting, 14)}` : '',
    shot.beat === 'reversal' || shot.beat === 'climax' ? 'intense dramatic moment' : '',
    `${style.split(',')[0]}, single vertical frame, no text, no letters, no speech bubbles, no watermark`,
  ];
  return parts.map((x) => String(x || '').trim().replace(/[.;,\s]+$/, '')).filter(Boolean).join('. ').replace(/\s+/g, ' ').slice(0, 1500);
}

function refSheetPrompt(ep: DramaEpisode, c: DramaCharacter): string {
  return [STYLE_LOCK[ep.style] || STYLE_LOCK.webtoon,
    '9:16 vertical character reference portrait, upper body, facing the camera, neutral calm expression, plain soft gray studio background, even soft light',
    clip(c.look, 45),
    'single person only, no text, no watermark'].join('. ');
}

type ImgEngine = 'gemini' | 'openai' | 'fal' | 'stability' | 'pollinations';

function pickEngine(s: ReturnType<DramaDeps['settings']>): ImgEngine {
  const want = String(s.imageEngine || '');
  if (want === 'gemini' && s.geminiApiKey) return 'gemini';
  if (want === 'openai' && s.openaiApiKey) return 'openai';
  if (want === 'fal' && s.falApiKey) return 'fal';
  if (want === 'stability' && s.stabilityApiKey) return 'stability';
  return 'pollinations';
}

async function imgGemini(key: string, prompt: string, refs: string[]): Promise<Buffer | null> {
  const parts: any[] = [{ text: prompt + (refs.length ? '. Keep each character exactly identical to the reference images (same face, hairstyle and outfit).' : '') }];
  for (const r of refs.slice(0, 3)) {
    try { parts.push({ inline_data: { mime_type: r.endsWith('.png') ? 'image/png' : 'image/jpeg', data: fs.readFileSync(r).toString('base64') } }); } catch {}
  }
  for (const model of ['gemini-2.5-flash-image', 'gemini-3.1-flash-image']) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '9:16' } } }),
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) continue;
      const data: any = await res.json();
      const img = (data.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data || p.inline_data?.data);
      const b64 = img?.inlineData?.data || img?.inline_data?.data;
      if (b64) return Buffer.from(b64, 'base64');
    } catch {}
  }
  return null;
}

async function imgOpenAi(key: string, prompt: string): Promise<Buffer | null> {
  try {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: 'gpt-image-1', prompt: prompt.slice(0, 3800), size: '1024x1536', quality: 'medium', n: 1 }),
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    const b64 = data.data?.[0]?.b64_json;
    if (b64) return Buffer.from(b64, 'base64');
    const url = data.data?.[0]?.url;
    if (url) { const r = await fetch(url); if (r.ok) return Buffer.from(await r.arrayBuffer()); }
  } catch {}
  return null;
}

async function imgFal(key: string, prompt: string, seed: number): Promise<Buffer | null> {
  try {
    const res = await fetch('https://fal.run/fal-ai/flux/dev', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Key ${key}` },
      body: JSON.stringify({ prompt: prompt.slice(0, 2000), image_size: { width: 1080, height: 1920 }, seed, num_inference_steps: 30, guidance_scale: 3.5, enable_safety_checker: true }),
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    const url = data.images?.[0]?.url;
    if (!url) return null;
    const r = await fetch(url);
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch { return null; }
}

async function imgStability(key: string, prompt: string, seed: number): Promise<Buffer | null> {
  try {
    const fd = new FormData();
    fd.append('prompt', prompt.slice(0, 9000));
    fd.append('aspect_ratio', '9:16');
    fd.append('output_format', 'jpeg');
    fd.append('seed', String(seed % 4294967294));
    const res = await fetch('https://api.stability.ai/v2beta/stable-image/generate/core', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, Accept: 'image/*' }, body: fd, signal: AbortSignal.timeout(180000),
    });
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  } catch { return null; }
}

async function imgPollinations(deps: DramaDeps, prompt: string, seed: number): Promise<Buffer | null> {
  // 무료 엔진: 9:16보다 7% 길게 받아 아래쪽 로고를 잘라낸다(deps.stripLogo)
  const q = encodeURIComponent(prompt.slice(0, 1800));
  const url = `https://image.pollinations.ai/prompt/${q}?width=768&height=1460&nologo=true&safe=true&seed=${seed}&model=flux&enhance=false`;
  let buf: Buffer | null = null;
  if (deps.fetchImage) buf = await deps.fetchImage(url);
  else {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(150000) }); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); } catch {}
  }
  if (buf && buf.length > 5000 && deps.stripLogo) { try { buf = await deps.stripLogo(buf); } catch {} }
  return buf && buf.length > 5000 ? buf : null;
}

async function makeImage(deps: DramaDeps, engine: ImgEngine, prompt: string, seed: number, refs: string[]): Promise<{ buf: Buffer | null; engine: ImgEngine }> {
  const s = deps.settings();
  let buf: Buffer | null = null;
  for (let attempt = 0; attempt < 2 && !buf; attempt++) {
    if (engine === 'gemini') buf = await imgGemini(s.geminiApiKey!.trim(), prompt, refs);
    else if (engine === 'openai') buf = await imgOpenAi(s.openaiApiKey!.trim(), prompt);
    else if (engine === 'fal') buf = await imgFal(s.falApiKey!.trim(), prompt, seed + attempt);
    else if (engine === 'stability') buf = await imgStability(s.stabilityApiKey!.trim(), prompt, seed + attempt);
    else buf = await imgPollinations(deps, prompt, seed + attempt * 7);
  }
  if (!buf && engine !== 'pollinations') {   // 유료 엔진이 실패하면 무료 엔진으로
    buf = await imgPollinations(deps, prompt, seed);
    if (buf) return { buf, engine: 'pollinations' };
  }
  return { buf, engine };
}

// ─────────────────────────── 렌더링 도구 ───────────────────────────
function run(cmd: string, args: string[], cwd: string, timeoutMs = 600000): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, windowsHide: true });
    let err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} reject(new Error(`${cmd} 시간 초과`)); }, timeoutMs);
    p.stderr.on('data', (d) => { err = (err + d.toString()).slice(-4000); });
    p.stdout.on('data', () => {});
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('close', (code) => { clearTimeout(t); code === 0 ? resolve(err) : reject(new Error(`${cmd} 실패(${code}): ${err.slice(-600)}`)); });
  });
}

async function probeDuration(file: string, cwd: string): Promise<number> {
  return new Promise((resolve) => {
    const p = spawn('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { cwd, windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => { out += d.toString(); });
    p.on('close', () => resolve(Math.max(0, parseFloat(out.trim()) || 0)));
    p.on('error', () => resolve(0));
  });
}

async function pool<T>(items: T[], n: number, fn: (x: T, i: number) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

/** 쓸 수 있는 H.264 인코더를 실제로 한 장 인코딩해 보고 고른다 (지정 → x264 → OpenH264 → MPEG-4). */
async function pickEncoder(preferred: string[] | undefined, work: string): Promise<string[]> {
  const cands: string[][] = [];
  if (preferred?.length) cands.push(preferred);
  cands.push(['-c:v', 'libx264', '-preset', 'medium', '-crf', '18'], ['-c:v', 'libopenh264', '-b:v', '10M'], ['-c:v', 'mpeg4', '-q:v', '2']);
  for (const c of cands) {
    try {
      await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=${1080}x${1920}:d=0.2`, ...c, '-pix_fmt', 'yuv420p', '-frames:v', '3', 'enc_test.mp4'], work, 60000);
      return c;
    } catch {}
  }
  throw new Error('영상 인코더를 찾지 못했습니다. 프로그램을 다시 설치해 주세요.');
}

const FPS = 30;
const W = 1080, H = 1920;

/** 장면 카메라 움직임 (zoompan). p는 0→1 부드러운 진행. 큰 이미지(2배)에서 잘라 떨림 없이. */
function motionFilter(cam: DramaCamera, frames: number, size: DramaShotSize): string {
  const N = Math.max(2, frames);
  const p = `((1-cos(PI*on/${N - 1}))/2)`;
  const cx = `(iw-iw/zoom)/2`;
  const faceY = size === 'wide' || size === 'insert' ? `(ih-ih/zoom)/2` : `(ih-ih/zoom)*0.32`;   // 얼굴은 화면 위쪽 1/3
  let z = '1.04', x = cx, y = faceY;
  switch (cam) {
    case 'push_in': z = `1.0+0.18*${p}`; break;
    case 'pull_out': z = `1.18-0.18*${p}`; break;
    case 'pan_left': z = '1.16'; x = `(iw-iw/zoom)*(1-${p})`; break;
    case 'pan_right': z = '1.16'; x = `(iw-iw/zoom)*${p}`; break;
    case 'tilt_up': z = '1.16'; y = `(ih-ih/zoom)*(1-${p})`; break;
    case 'tilt_down': z = '1.16'; y = `(ih-ih/zoom)*${p}`; break;
    case 'shake': z = `1.12+0.05*${p}`; x = `${cx}+22*sin(on*2.3)*max(0,1-on/14)`; y = `${faceY}+16*cos(on*2.9)*max(0,1-on/14)`; break;
    default: z = `1.02+0.05*${p}`;
  }
  return `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},` +
    `zoompan=z='${z}':x='max(0,min(iw-iw/zoom,${x}))':y='max(0,min(ih-ih/zoom,${y}))':d=${N}:s=${W}x${H}:fps=${FPS}`;
}

// ── 자막(ASS) ──
const ASS_HEAD = (fontMain: string, fontTitle: string) => `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Line,${fontMain},68,&H00FFFFFF,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,0,0,1,6,3,2,60,60,0,1
Style: Inner,${fontMain},62,&H00FFEFC8,&H00FFFFFF,&H00302010,&H96000000,-1,0,0,0,100,100,0,0,1,5,2,2,60,60,0,1
Style: Narr,${fontMain},56,&H00D8F4FF,&H00FFFFFF,&H78000000,&H00000000,-1,0,0,0,100,100,0,0,3,18,0,2,80,80,0,1
Style: Name,${fontMain},44,&H00151515,&H00FFFFFF,&H004AD5FF,&H00000000,-1,0,0,0,100,100,0,0,3,12,0,2,60,60,0,1
Style: Caption,${fontMain},52,&H00FFFFFF,&H00FFFFFF,&H6E000000,&H00000000,-1,0,0,0,100,100,0,0,3,20,0,8,80,80,0,1
Style: Title,${fontTitle},118,&H00FFFFFF,&H00FFFFFF,&H00101010,&H8C000000,0,0,0,0,100,100,2,0,1,7,6,8,40,40,0,1
Style: Sub,${fontMain},48,&H00FFFFFF,&H00FFFFFF,&H00101010,&H8C000000,-1,0,0,0,100,100,0,0,1,4,3,8,60,60,0,1
Style: Band,${fontMain},36,&H50FFFFFF,&H00FFFFFF,&H64000000,&H00000000,-1,0,0,0,100,100,1,0,1,3,0,8,40,40,0,1
Style: End,${fontTitle},104,&H00FFFFFF,&H00FFFFFF,&H00101010,&H8C000000,0,0,0,0,100,100,2,0,1,7,5,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

function assTime(sec: number): string {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
const assEsc = (t: string) => String(t || '').replace(/[{}\\]/g, '').replace(/\n/g, ' ');
/** #RRGGBB → ASS &H00BBGGRR */
const assColor = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); const v = m ? m[1] : 'FFD54A'; return `&H00${v.slice(4, 6)}${v.slice(2, 4)}${v.slice(0, 2)}&`.toUpperCase(); };

/** 한국어 줄바꿈: 한 줄 maxChars 안팎, 띄어쓰기 기준. 최대 2줄씩 묶어 화면 하나로. */
function wrapKo(text: string, maxChars = 15): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface TimedLine { line: DramaLine; start: number; dur: number; file: string; }
interface ShotTiming { shot: DramaShot; start: number; dur: number; lines: TimedLine[]; }

function buildAss(ep: DramaEpisode, timeline: ShotTiming[], total: number, endStart: number): string {
  const ev: string[] = [];
  const add = (layer: number, a: number, b: number, style: string, text: string) => ev.push(`Dialogue: ${layer},${assTime(a)},${assTime(b)},${style},,0,0,0,,${text}`);
  const byId = new Map(ep.characters.map((c) => [c.id, c]));
  const BASE_Y = 1470;
  // 제목: 첫 장면 위쪽에 크게, 이후 위쪽 띠로 작게
  const t0 = 0.25, t1 = Math.min(3.2, Math.max(2.2, (timeline[0]?.dur || 3) - 0.2));
  add(5, t0, t1, 'Title', `{\\an8\\pos(540,250)\\fad(220,300)\\t(0,260,\\fscx104\\fscy104)\\t(260,520,\\fscx100\\fscy100)}${assEsc(ep.seriesTitle)}`);
  add(5, t0 + 0.15, t1, 'Sub', `{\\an8\\pos(540,${250 + 140})\\fad(260,300)}EP.${ep.episode}${ep.episodeTitle ? '  ·  ' + assEsc(ep.episodeTitle) : ''}`);
  add(1, t1, endStart, 'Band', `{\\an8\\pos(540,150)\\fad(300,0)}《${assEsc(ep.seriesTitle)}》 EP.${ep.episode}`);
  for (const st of timeline) {
    if (st.shot.caption) {
      const sys = /^\[.*\]$/.test(st.shot.caption);
      add(4, st.start + 0.15, st.start + st.dur - 0.05, 'Caption', `{\\an8\\pos(540,${sys ? 560 : 470})\\fad(150,150)${sys ? '\\3c&H00C08A2A&\\1c&H00FFF6E0&' : ''}}${assEsc(st.shot.caption)}`);
    }
    for (const tl of st.lines) {
      const ln = tl.line;
      if (ln.kind === 'system') continue;
      const c = byId.get(ln.speaker);
      const maxC = ln.kind === 'narration' ? 17 : 15;
      const rows = wrapKo(assEsc(ln.text), maxC);
      // 2줄씩 나눠 화면에 차례로 (길이 비례 시간)
      const chunks: string[][] = [];
      for (let i = 0; i < rows.length; i += 2) chunks.push(rows.slice(i, i + 2));
      const totalLen = chunks.reduce((n, ch) => n + ch.join('').length, 0) || 1;
      let at = tl.start;
      chunks.forEach((ch, idx) => {
        const span = tl.dur * (ch.join('').length / totalLen);
        const a = at, b = idx === chunks.length - 1 ? tl.start + tl.dur + 0.12 : at + span;
        at += span;
        const body = ch.join('\\N');
        if (ln.kind === 'narration') {
          add(3, a, b, 'Narr', `{\\an2\\pos(540,${BASE_Y})\\fad(120,100)}${body}`);
        } else {
          const style = ln.kind === 'inner' ? 'Inner' : 'Line';
          const text = ln.kind === 'inner' ? `(${body})` : ln.kind === 'os' ? `“${body}”` : body;
          const pop = ln.emotion === 'shout' || ln.emotion === 'shock' || ln.emotion === 'angry' ? '\\t(0,90,\\fscx108\\fscy108)\\t(90,200,\\fscx100\\fscy100)' : '';
          add(3, a, b, style, `{\\an2\\pos(540,${BASE_Y})\\fad(80,80)${pop}}${text}`);
          if (c) {
            const nameY = BASE_Y - ch.length * 84 - 22;
            const tag = ln.kind === 'inner' ? `${c.name} · 속마음` : ln.kind === 'os' ? `${c.name} (목소리)` : c.name;
            add(4, a, b, 'Name', `{\\an2\\pos(540,${nameY})\\3c${assColor(c.color || '#FFD54A')}\\fad(80,80)}${assEsc(tag)}`);
          }
        }
      });
    }
  }
  // 마무리 카드
  add(6, endStart + 0.2, total, 'End', `{\\an5\\pos(540,760)\\fad(300,0)}다음 화에 계속`);
  if (ep.nextHook) {
    const rows = wrapKo(assEsc(ep.nextHook), 16).slice(0, 3).join('\\N');
    add(6, endStart + 0.6, total, 'Sub', `{\\an8\\pos(540,900)\\fad(300,0)\\1c&H00B8F0FF&}${rows}`);
  }
  add(6, endStart + 1.0, total, 'Band', `{\\an8\\pos(540,1180)\\fad(300,0)\\1a&H20&}《${assEsc(ep.seriesTitle)}》 EP.${ep.episode + 1} 예고`);
  return ASS_HEAD('Pretendard ExtraBold', 'Black Han Sans') + ev.join('\n') + '\n';
}

const SFX_FILES: Record<string, string> = {
  heartbeat: 'sfx_drama/heartbeat.mp3', stinger: 'sfx_drama/stinger.mp3', slap: 'sfx_drama/slap.mp3', impact: 'sfx_drama/impact.mp3',
  riser: 'sfx_drama/riser.mp3', phone: 'sfx_drama/phone.mp3', message: 'sfx_drama/message.mp3', door: 'sfx_drama/door.mp3',
  clock: 'sfx_drama/clock.mp3', flashback: 'sfx_drama/flashback.mp3', whoosh: 'sfx/sfx_whoosh.mp3', ding: 'sfx/sfx_ding.mp3', boom: 'sfx/sfx_boom.mp3',
};
const BGM_BY_MOOD: Record<DramaMood, string> = {
  suspense: 'bgm/bgm_suspense.mp3', tension: 'bgm/bgm_suspense.mp3', epic: 'bgm/bgm_epic.mp3',
  romance: 'bgm/bgm_lofi.mp3', sad: 'bgm/bgm_lofi.mp3', comedy: 'bgm/bgm_upbeat.mp3',
};

export interface DramaRenderOptions {
  outDir: string;                 // 결과 폴더 (영상·이미지·대본이 여기에 남는다)
  encoderArgs?: string[];         // 기본 libx264
  bgm?: boolean;                  // 배경음악 (기본 켬)
  reuseImages?: boolean;          // 이미 만든 장면 이미지는 다시 만들지 않음 (기본 켬)
}
export interface DramaRenderResult { videoPath: string; thumbnailPath: string; episodePath: string; duration: number; imageEngine: string; fallbackImages: number; }

/** 한 화를 영상으로 만든다. */
export async function renderDramaEpisode(ep: DramaEpisode, deps: DramaDeps, opt: DramaRenderOptions, onProgress: DramaProgress = () => {}): Promise<DramaRenderResult> {
  const log = deps.log || (() => {});
  const s = deps.settings();
  assignVoices(ep);
  assignSeeds(ep);
  fs.mkdirSync(opt.outDir, { recursive: true });
  const imgDir = path.join(opt.outDir, 'images');
  fs.mkdirSync(imgDir, { recursive: true });
  // 작업 폴더는 영문 경로(ffmpeg 자막 필터가 한글·공백 경로를 못 읽는 경우 대비)
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kdrama_'));
  try {
    const enc = await pickEncoder(opt.encoderArgs, work);
    // 1) 캐릭터 기준 이미지 (참조 이미지를 받는 엔진일 때만)
    let engine = pickEngine(s);
    let fallbackImages = 0;
    if (engine === 'gemini') {
      onProgress('characters', 4, '인물 기준 이미지를 만드는 중...');
      for (const c of ep.characters) {
        if (c.refImage && fs.existsSync(c.refImage)) continue;
        const r = await makeImage(deps, 'gemini', refSheetPrompt(ep, c), c.seed || 1, []);
        if (r.buf) { const f = path.join(imgDir, `char_${c.id}.png`); fs.writeFileSync(f, r.buf); c.refImage = f; }
      }
    }
    // 2) 장면 이미지
    const parallel = engine === 'pollinations' ? 1 : 3;
    let done = 0;
    await pool(ep.shots, parallel, async (shot, i) => {
      const file = path.join(imgDir, `${shot.id}.jpg`);
      if (opt.reuseImages !== false && shot.image && fs.existsSync(shot.image)) { done++; return; }
      const lead = ep.characters.find((c) => c.id === shot.characters[0]);
      const seed = (lead?.seed || hashInt(ep.seriesTitle) % 900000) + (hashInt(shot.location) % 97);
      const refs = shot.characters.map((id) => ep.characters.find((c) => c.id === id)?.refImage).filter((f): f is string => !!f && fs.existsSync(f));
      const r = await makeImage(deps, engine, shotPrompt(ep, shot), seed, refs);
      if (r.buf) {
        fs.writeFileSync(file, r.buf);
        shot.image = file;
      } else {
        // 그림을 못 받으면 분위기 색 배경으로 대신 (영상은 끝까지 만든다)
        fallbackImages++;
        await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `gradients=s=${W}x${H}:c0=0x141826:c1=0x3a2340:x0=0:y0=0:x1=${W}:y1=${H}:d=1`, '-frames:v', '1', file], work);
        shot.image = file;
      }
      done++;
      onProgress('images', 6 + Math.round((done / ep.shots.length) * 44), `장면 그림 ${done}/${ep.shots.length}장 완성`);
      log(`[drama] 장면 ${i + 1} 그림 (${r.engine})`);
    });

    // 3) 대사 음성
    onProgress('voices', 52, '인물별 목소리를 만드는 중...');
    const allLines: Array<{ shot: DramaShot; line: DramaLine; file: string; dur: number }> = [];
    ep.shots.forEach((shot, si) => shot.lines.forEach((line, li) => {
      if (line.kind !== 'system' && ttsText(line.text)) allLines.push({ shot, line, file: `v_${si}_${li}.mp3`, dur: 0 });
    }));
    let vdone = 0;
    await pool(allLines, 4, async (it) => {
      const c = ep.characters.find((x) => x.id === it.line.speaker);
      const v = it.line.kind === 'narration' || !c ? NARRATOR_VOICE : c.voice!;
      const e = EMOTION_TUNE[it.line.emotion || 'neutral'] || EMOTION_TUNE.neutral;
      const inner = it.line.kind === 'inner' ? { rate: -4, vol: -12 } : { rate: 0, vol: 0 };
      await deps.tts(ttsText(it.line.text), v.voice, sgn(v.rate + e.rate + inner.rate + DRAMA_PACE, '%'), sgn(v.pitch + e.pitch, 'Hz'), sgn(e.vol + inner.vol, '%'), path.join(work, it.file));
      it.dur = await probeDuration(it.file, work);
      vdone++;
      onProgress('voices', 52 + Math.round((vdone / allLines.length) * 16), `대사 ${vdone}/${allLines.length}줄 녹음`);
    });

    // 4) 시간표: 장면 길이 = 대사 + 숨 고르기 (대사 없는 장면도 최소 길이)
    const timeline: ShotTiming[] = [];
    let t = 0;
    for (const shot of ep.shots) {
      const mine = allLines.filter((x) => x.shot === shot);
      const lead = shot.beat === 'hook' ? 0.1 : 0.18;
      let cur = t + lead;
      const tls: TimedLine[] = [];
      mine.forEach((x, k) => {
        tls.push({ line: x.line, start: cur, dur: x.dur, file: x.file });
        cur += x.dur + (k < mine.length - 1 ? 0.15 : 0);
      });
      const minDur = shot.size === 'insert' ? 1.4 : mine.length ? 1.6 : 2.0;
      const tail = shot.beat === 'cliffhanger' ? 1.0 : shot.beat === 'reversal' || shot.beat === 'climax' ? 0.5 : 0.28;
      const dur = Math.max(minDur, (cur - t) + tail);
      timeline.push({ shot, start: t, dur, lines: tls });
      t += dur;
    }
    const endStart = t, END_DUR = 3.2, total = t + END_DUR;

    // 5) 장면 영상 (카메라 움직임 + 반전 섬광)
    onProgress('motion', 70, '장면마다 카메라 움직임을 넣는 중...');
    const clipList: string[] = [];
    let cdone = 0;
    await pool(timeline, 2, async (st, i) => {
      const frames = Math.round(st.dur * FPS);
      const imgRel = path.relative(work, st.shot.image!).split(path.sep).join('/');
      let vf = motionFilter(st.shot.camera, frames, st.shot.size);
      if (st.shot.beat === 'reversal' || st.shot.beat === 'climax') vf += `,fade=t=in:st=0:d=0.22:color=white`;
      if (i === 0) vf += `,fade=t=in:st=0:d=0.25`;
      vf += ',format=yuv420p';
      const out = `c_${String(i).padStart(3, '0')}.mp4`;
      await run('ffmpeg', ['-v', 'error', '-y', '-i', imgRel, '-vf', vf, '-frames:v', String(frames), '-r', String(FPS), ...enc, '-pix_fmt', 'yuv420p', '-an', out], work);
      clipList[i] = out;
      cdone++;
      onProgress('motion', 70 + Math.round((cdone / timeline.length) * 14), `장면 영상 ${cdone}/${timeline.length}`);
    });
    // 마무리 카드 배경: 마지막 장면을 어둡고 흐리게
    const lastImg = path.relative(work, timeline[timeline.length - 1].shot.image!).split(path.sep).join('/');
    await run('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-i', lastImg, '-t', String(END_DUR),
      '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=22,lutyuv=y='val*0.6':u='128+(val-128)*0.6':v='128+(val-128)*0.6',fade=t=in:st=0:d=0.35,fade=t=out:st=${(END_DUR - 0.4).toFixed(2)}:d=0.4,format=yuv420p`,
      '-r', String(FPS), ...enc, '-pix_fmt', 'yuv420p', '-an', 'c_end.mp4'], work);
    clipList.push('c_end.mp4');
    fs.writeFileSync(path.join(work, 'clips.txt'), clipList.map((c) => `file '${c}'`).join('\n'));
    await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'clips.txt', '-c', 'copy', 'video.mp4'], work);

    // 6) 소리: 대사 + 효과음 + 배경음악(대사 구간 자동으로 줄임) → 음량 맞춤
    onProgress('audio', 86, '대사·효과음·배경음악을 섞는 중...');
    const ins: string[] = [], filters: string[] = [], voiceLabels: string[] = [], sfxLabels: string[] = [];
    let n = 0;
    for (const st of timeline) for (const tl of st.lines) {
      ins.push('-i', tl.file);
      const ms = Math.round(tl.start * 1000);
      filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${n}]`);
      voiceLabels.push(`[v${n}]`);
      n++;
    }
    const sfxAt: Array<{ file: string; at: number; vol: number }> = [];
    for (const st of timeline) {
      const key = st.shot.sfx || ((st.shot.beat === 'reversal' || st.shot.beat === 'climax') ? 'stinger' : '');
      const rel = key && SFX_FILES[key] ? deps.asset(SFX_FILES[key]) : null;
      if (rel) sfxAt.push({ file: rel, at: key === 'riser' ? Math.max(0, st.start - 1.6) : st.start, vol: key === 'stinger' || key === 'impact' ? 0.9 : 0.7 });
    }
    const endSfx = deps.asset(SFX_FILES.stinger);
    if (endSfx) sfxAt.push({ file: endSfx, at: endStart, vol: 0.85 });
    for (const sx of sfxAt) {
      ins.push('-i', sx.file);
      const ms = Math.round(sx.at * 1000);
      filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${sx.vol},adelay=${ms}|${ms}[s${n}]`);
      sfxLabels.push(`[s${n}]`);
      n++;
    }
    if (!voiceLabels.length) throw new Error('대사 음성이 하나도 만들어지지 않았습니다.');
    filters.push(`${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(2)},asplit=2[voice][vkey]`);
    let mixIn = '[voice]';
    let mixCount = 1;
    if (sfxLabels.length) {
      filters.push(`${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:normalize=0:dropout_transition=0[sfx]`);
      mixIn += '[sfx]'; mixCount++;
    }
    const bgmFile = opt.bgm === false ? null : deps.asset(BGM_BY_MOOD[ep.mood] || BGM_BY_MOOD.suspense);
    if (bgmFile) {
      ins.push('-stream_loop', '-1', '-i', bgmFile);
      filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(2)},volume=0.30,afade=t=in:d=1.2,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6[bgmraw]`);
      filters.push(`[bgmraw][vkey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=420:makeup=1[bgm]`);
      mixIn += '[bgm]'; mixCount++;
      n++;
    } else {
      filters.push(`[vkey]anullsink`);
    }
    filters.push(`${mixIn}amix=inputs=${mixCount}:normalize=0:dropout_transition=0,atrim=0:${total.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
    fs.writeFileSync(path.join(work, 'mix.txt'), filters.join(';\n'));
    await run('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex_script', 'mix.txt', '-map', '[aout]', '-ar', '48000', '-c:a', 'pcm_s16le', 'audio.wav'], work);

    // 7) 자막을 입혀 최종 영상
    onProgress('final', 93, '자막을 입혀 최종 영상을 만드는 중...');
    fs.writeFileSync(path.join(work, 'sub.ass'), buildAss(ep, timeline, total, endStart), 'utf8');
    const fontSrc = deps.asset('fonts');
    if (fontSrc) {
      fs.mkdirSync(path.join(work, 'fonts'), { recursive: true });
      for (const f of fs.readdirSync(fontSrc)) if (/\.(otf|ttf)$/i.test(f)) fs.copyFileSync(path.join(fontSrc, f), path.join(work, 'fonts', f));
    }
    await run('ffmpeg', ['-v', 'error', '-y', '-i', 'video.mp4', '-i', 'audio.wav',
      '-vf', `ass=sub.ass${fontSrc ? ':fontsdir=fonts' : ''},format=yuv420p`, ...enc, '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', 'final.mp4'], work, 900000);

    const base = `EP${String(ep.episode).padStart(2, '0')}`;
    const videoPath = path.join(opt.outDir, `${base}.mp4`);
    fs.copyFileSync(path.join(work, 'final.mp4'), videoPath);
    const thumbShot = ep.shots.find((x) => x.beat === 'reversal' || x.beat === 'climax') || ep.shots[0];
    const thumbnailPath = path.join(opt.outDir, `${base}_thumb.jpg`);
    try { fs.copyFileSync(thumbShot.image!, thumbnailPath); } catch {}
    const episodePath = path.join(opt.outDir, `${base}.json`);
    fs.writeFileSync(episodePath, JSON.stringify(ep, null, 2), 'utf8');
    fs.writeFileSync(path.join(opt.outDir, `${base}_자막.ass`), fs.readFileSync(path.join(work, 'sub.ass')));
    const duration = await probeDuration(videoPath, opt.outDir);
    onProgress('done', 100, `완성! ${duration.toFixed(0)}초 숏드라마`);
    return { videoPath, thumbnailPath, episodePath, duration, imageEngine: engine, fallbackImages };
  } finally {
    try { fs.rmSync(work, { recursive: true, force: true }); } catch {}
  }
}
