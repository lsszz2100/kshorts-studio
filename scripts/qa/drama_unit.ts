import { normalizeEpisode, assignVoices, shotPrompt } from '../../electron/drama';
let fail = 0;
const ok = (n: string, c: boolean, info = '') => { console.log((c ? '  ✅ ' : '  ❌ ') + n + (info ? `  (${info})` : '')); if (!c) fail++; };
const raw = {
  seriesTitle: '시험 드라마', mood: 'weird', characters: [
    { id: 'Seo Yeon!', name: '서연', gender: 'female', age: 28, look: 'Korean woman in her late 20s, long black hair' },
    { id: 'minho', name: '민호', gender: 'male', age: 62, look: 'Korean man in his 60s, gray hair' },
    { id: 'minho', name: '중복', gender: 'male', age: 30, look: 'dup' },
    { id: 'jia', name: '지아', gender: 'female', age: 16, look: 'Korean girl, school uniform' },
  ],
  locations: [{ id: 'lobby', name: '로비', look: 'hotel lobby', lighting: 'cold light' }],
  shots: [
    { location: 'nowhere', characters: ['seoyeon', 'ghost'], size: 'huge', camera: 'fly', visual: 'seoyeon stands', lines: [{ speaker: 'ghost', text: '누구야', kind: 'dialogue' }, { speaker: 'seoyeon', text: '', kind: 'dialogue' }] },
    { location: 'lobby', characters: ['minho'], size: 'close', camera: 'push_in', visual: "minho's hands shake", lines: [{ speaker: 'minho', text: '{\\an8}해킹', kind: 'inner', emotion: 'rage' }] },
    { location: 'lobby', characters: [], size: 'insert', camera: 'static', visual: 'a ring on the table', lines: [] },
  ],
};
const ep = normalizeEpisode(raw, { genre: 'revenge', style: 'webtoon' });
ok('id 정리 (영문 소문자)', ep.characters[0].id === 'seoyeon', ep.characters[0].id);
ok('중복 인물 제거', ep.characters.length === 3);
ok('모르는 인물 대사 → 해설', ep.shots[0].lines[0].speaker === 'NARR' && ep.shots[0].lines[0].kind === 'narration');
ok('빈 대사 제거', ep.shots[0].lines.length === 1);
ok('모르는 장소 → 첫 장소', ep.shots[0].location === 'lobby');
ok('모르는 인물 장면에서 제외', ep.shots[0].characters.join() === 'seoyeon');
ok('잘못된 값은 기본값', ep.shots[0].size === 'medium' && ep.shots[0].camera === 'static' && ep.mood === 'suspense' && ep.shots[1].lines[0].emotion === 'neutral');
ok('첫 장면 hook, 끝 cliffhanger', ep.shots[0].beat === 'hook' && ep.shots[2].beat === 'cliffhanger');
ok('이름표 색 배정', ep.characters.every((c) => /^#[0-9A-F]{6}$/i.test(c.color || '')));
assignVoices(ep);
const keys = ep.characters.map((c) => `${c.voice!.voice}${c.voice!.rate}${c.voice!.pitch}`);
ok('인물마다 다른 목소리', new Set(keys).size === keys.length, keys.join(' / '));
ok('60대는 낮은 목소리', (ep.characters[1].voice!.pitch) < 0, String(ep.characters[1].voice!.pitch));
ok('10대는 높은 목소리', (ep.characters[2].voice!.pitch) > 0, String(ep.characters[2].voice!.pitch));
const p = shotPrompt(ep, ep.shots[1]);
ok('그림 설명에 영문 id 대신 외모', !/\bminho\b/i.test(p) && p.includes('Korean man in his 60s'), p.slice(0, 120));
ok('그림 설명에 인물 외모 먼저', p.indexOf('One person') < p.indexOf('Setting'));
let threw = false; try { normalizeEpisode({ characters: raw.characters, shots: raw.shots.slice(0, 2) }, { genre: 'x', style: 'webtoon' }); } catch { threw = true; }
ok('장면 3개 미만이면 거부', threw);
const ep2 = normalizeEpisode({ ...raw, characters: [{ id: 'seoyeon', name: '서연', look: 'CHANGED LOOK' }, ...raw.characters.slice(1)] }, { genre: 'revenge', style: 'webtoon', previous: ep });
ok('다음 화: 외모·목소리 유지', ep2.characters[0].look === ep.characters[0].look && ep2.episode === 2 && ep2.characters[0].voice?.voice === ep.characters[0].voice?.voice);
console.log(fail ? `실패 ${fail}건` : '모두 통과');
process.exit(fail ? 1 : 0);
