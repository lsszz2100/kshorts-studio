import React, { useEffect, useMemo, useState } from 'react';
import { Clapperboard, Sparkles, Film, FolderOpen, ChevronDown, ChevronRight, Loader2, Plus, Trash2, Wand2, Users, Save, AlertCircle, CheckCircle2, ImageIcon } from 'lucide-react';

/* 숏드라마 모드: 줄거리 → AI 대본(인물·장면·대사) → 편집 → 모션 코믹 영상 → 다음 화 */

type Emotion = 'neutral' | 'angry' | 'sad' | 'shock' | 'cold' | 'happy' | 'whisper' | 'shout' | 'smirk' | 'fear' | 'tender';
interface Line { speaker: string; text: string; kind: 'dialogue' | 'narration' | 'inner' | 'os' | 'system'; emotion?: Emotion; }
interface Shot { id: string; location: string; characters: string[]; size: string; camera: string; beat?: string; visual: string; lines: Line[]; sfx?: string; caption?: string; image?: string; }
interface Character { id: string; name: string; gender: 'male' | 'female'; age: number; role: string; personality?: string; look: string; color?: string; voice?: { voice: string; rate: number; pitch: number }; }
interface Episode { seriesTitle: string; episode: number; episodeTitle: string; logline: string; genre: string; style: string; mood: string; characters: Character[]; locations: Array<{ id: string; name: string; look: string }>; shots: Shot[]; nextHook: string; summary?: string; }
interface SeriesItem { episode: Episode; videoPath?: string; thumbnailPath?: string; duration?: number; }
interface Series { id: string; title: string; genre: string; style: string; updatedAt: string; episodes: SeriesItem[]; }

const EMOTIONS: Array<[Emotion, string]> = [['neutral', '보통'], ['angry', '분노'], ['shout', '고함'], ['sad', '슬픔'], ['shock', '충격'], ['cold', '냉정'], ['smirk', '비웃음'], ['happy', '기쁨'], ['whisper', '속삭임'], ['fear', '두려움'], ['tender', '다정']];
const KINDS: Array<[Line['kind'], string]> = [['dialogue', '대사'], ['inner', '속마음'], ['os', '화면 밖'], ['narration', '해설']];
const SIZES: Array<[string, string]> = [['wide', '전체'], ['medium', '중간'], ['close', '가까이'], ['extreme_close', '아주 가까이'], ['ots', '어깨 너머'], ['insert', '소품']];
const CAMERAS: Array<[string, string]> = [['push_in', '다가가기'], ['pull_out', '멀어지기'], ['pan_left', '왼쪽으로'], ['pan_right', '오른쪽으로'], ['tilt_up', '위로'], ['tilt_down', '아래로'], ['shake', '흔들림'], ['static', '고정']];
const BEATS: Record<string, [string, string]> = {
  hook: ['첫 장면', 'bg-rose-500/20 text-rose-300'], rise: ['전개', 'bg-slate-700 text-slate-300'], reversal: ['반전', 'bg-amber-500/20 text-amber-300'],
  climax: ['절정', 'bg-orange-500/20 text-orange-300'], cliffhanger: ['절단', 'bg-violet-500/20 text-violet-300'], calm: ['쉼', 'bg-slate-700 text-slate-400'],
};
const SFX: Array<[string, string]> = [['', '없음'], ['heartbeat', '심장박동'], ['stinger', '반전 둥'], ['slap', '탁/뺨'], ['impact', '충격'], ['riser', '긴장 상승'], ['phone', '진동'], ['message', '문자'], ['door', '문 쾅'], ['clock', '초침'], ['flashback', '회상'], ['whoosh', '휙']];
const IDEAS = [
  '결혼식 날, 신랑 어머니가 하객들 앞에서 신부의 부케를 짓밟는다. 그런데 그 호텔의 진짜 주인은 신부였다.',
  '10년 동안 무시당하던 막내 사원이 사실은 회장의 손녀. 오늘 아침 회의에서 그 사실이 드러난다.',
  '남편과 절친의 배신으로 죽은 그녀가 눈을 떠 보니, 결혼식 한 달 전으로 돌아와 있었다.',
];
const fileUrl = (p?: string) => (p ? `file://${p.replace(/\\/g, '/')}` : '');

export const DramaStudioPage: React.FC = () => {
  const api: any = (window as any).electronAPI;
  const [meta, setMeta] = useState<{ genres: Array<{ id: string; label: string; guide: string }>; styles: Array<{ id: string; label: string }> }>({ genres: [], styles: [] });
  const [seriesList, setSeriesList] = useState<Series[]>([]);
  const [seriesId, setSeriesId] = useState<string>('');
  const [idea, setIdea] = useState('');
  const [genre, setGenre] = useState('revenge');
  const [style, setStyle] = useState('webtoon');
  const [seconds, setSeconds] = useState(60);
  const [extra, setExtra] = useState('');
  const [ep, setEp] = useState<Episode | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'' | 'script' | 'render' | 'save'>('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{ percent: number; message: string } | null>(null);
  const [result, setResult] = useState<SeriesItem | null>(null);
  const [openShot, setOpenShot] = useState<string>('');
  const [engine, setEngine] = useState('pollinations');

  const current = useMemo(() => seriesList.find((s) => s.id === seriesId), [seriesList, seriesId]);

  const refresh = async (keepId?: string) => {
    const list: Series[] = (await api?.dramaList?.()) || [];
    setSeriesList(list);
    if (keepId) setSeriesId(keepId);
    return list;
  };

  useEffect(() => {
    api?.dramaMeta?.().then(setMeta).catch(() => {});
    refresh();
    api?.getSettings?.().then((s: any) => setEngine(s?.imageEngine || 'pollinations')).catch(() => {});
    const off = api?.onDramaProgress?.((d: any) => setProgress({ percent: d.percent, message: d.message }));
    return () => { try { off?.(); } catch {} };
  }, []);

  const openSeries = (id: string) => {
    setSeriesId(id);
    setError(''); setProgress(null); setDirty(false);
    const s = seriesList.find((x) => x.id === id);
    const last = s?.episodes[s.episodes.length - 1];
    setEp(last?.episode || null);
    setResult(last?.videoPath ? last : null);
    if (s) { setGenre(s.genre); setStyle(s.style); }
  };

  const nextNo = current ? Math.max(...current.episodes.map((e) => e.episode.episode)) + 1 : 1;

  const makeScript = async (continueFrom?: number) => {
    setError(''); setResult(null); setProgress(null);
    if (!continueFrom && !idea.trim()) { setError('줄거리나 아이디어를 입력해 주세요.'); return; }
    setBusy('script');
    try {
      const r = await api.dramaGenerateScript({ seriesId: continueFrom ? seriesId : undefined, idea, genre, style, targetSeconds: seconds, extra, continueFrom });
      if (!r.success) { setError(r.error || '대본을 만들지 못했습니다.'); return; }
      await refresh(r.seriesId);
      setEp(r.episode); setDirty(false); setOpenShot('');
    } catch (e: any) { setError(e?.message || String(e)); } finally { setBusy(''); }
  };

  const save = async (): Promise<Episode | null> => {
    if (!ep || !seriesId) return ep;
    setBusy('save');
    try {
      const r = await api.dramaSaveEpisode(seriesId, ep);
      if (!r.success) { setError(r.error || '저장하지 못했습니다.'); return null; }
      setEp(r.episode); setDirty(false); await refresh(seriesId);
      return r.episode;
    } finally { setBusy(''); }
  };

  const render = async () => {
    if (!ep) return;
    setError(''); setResult(null);
    if (dirty && !(await save())) return;
    setBusy('render'); setProgress({ percent: 1, message: '준비 중...' });
    try {
      const r = await api.dramaRender(seriesId, ep.episode);
      if (!r.success) { setError(r.error || '영상을 만들지 못했습니다.'); return; }
      if (r.episode) setEp(r.episode);
      setResult({ episode: r.episode || ep, videoPath: r.videoPath, thumbnailPath: r.thumbnailPath, duration: r.duration });
      if (r.fallbackImages) setError(`그림 ${r.fallbackImages}장을 받지 못해 배경색으로 대신했습니다. 다시 만들면 빠진 그림만 새로 받습니다.`);
      await refresh(seriesId);
    } catch (e: any) { setError(e?.message || String(e)); } finally { setBusy(''); }
  };

  const upd = (fn: (draft: Episode) => void) => { if (!ep) return; const d: Episode = JSON.parse(JSON.stringify(ep)); fn(d); setEp(d); setDirty(true); };
  const charName = (id: string) => ep?.characters.find((c) => c.id === id)?.name || (id === 'NARR' ? '해설' : id);
  const lineChars = ep ? ep.shots.reduce((n, s) => n + s.lines.reduce((m, l) => m + l.text.length, 0), 0) : 0;
  const estSec = Math.round(lineChars / 5.4 + (ep?.shots.length || 0) * 0.45 + 3.2);
  const freeEngine = !['gemini', 'openai', 'fal', 'stability'].includes(engine);

  return (
    <div className="h-full overflow-y-auto bg-[#0b1120] text-slate-200">
      <div className="max-w-[1400px] mx-auto px-6 py-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-violet-600 flex items-center justify-center"><Clapperboard className="w-5 h-5 text-white" /></div>
          <div>
            <h1 className="text-xl font-black text-white">AI 숏드라마</h1>
            <p className="text-xs text-slate-400">줄거리 한 줄로 인물·대사·장면을 짜고, 같은 얼굴의 인물과 인물별 목소리로 세로 숏드라마 한 화를 만듭니다. 다음 화도 이어서 만듭니다.</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <select value={seriesId} onChange={(e) => (e.target.value ? openSeries(e.target.value) : (setSeriesId(''), setEp(null), setResult(null)))} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
              <option value="">＋ 새 드라마</option>
              {seriesList.map((s) => <option key={s.id} value={s.id}>《{s.title}》 {s.episodes.length}화까지</option>)}
            </select>
            {seriesId && <button onClick={async () => { if (confirm('이 드라마와 대본을 지울까요? (만든 영상 파일은 남습니다)')) { await api.dramaDelete(seriesId); setSeriesId(''); setEp(null); setResult(null); refresh(); } }} className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800" title="드라마 지우기"><Trash2 className="w-4 h-4" /></button>}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5">
          {/* 기획 */}
          <section className="col-span-12 xl:col-span-4 space-y-4">
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-4">
              {!current ? (
                <>
                  <label className="block text-sm font-bold text-white">줄거리 · 아이디어 <span className="text-slate-500 font-normal">(웹소설 일부를 붙여 넣어도 됩니다)</span></label>
                  <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={5} placeholder="예) 결혼식 날, 신랑 어머니가 신부의 부케를 짓밟는다. 그런데 그 호텔의 주인은 신부였다." className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm leading-relaxed focus:border-violet-500 outline-none" />
                  <div className="flex flex-wrap gap-1.5">{IDEAS.map((t, i) => <button key={i} onClick={() => setIdea(t)} className="text-[11px] px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300">예시 {i + 1}</button>)}</div>
                  <div>
                    <div className="text-sm font-bold text-white mb-2">장르</div>
                    <div className="grid grid-cols-3 gap-1.5">{meta.genres.map((g) => <button key={g.id} title={g.guide} onClick={() => setGenre(g.id)} className={`text-xs px-2 py-2 rounded-lg border ${genre === g.id ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-950 border-slate-700 hover:border-slate-500'}`}>{g.label}</button>)}</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white mb-2">그림체</div>
                    <div className="grid grid-cols-4 gap-1.5">{meta.styles.map((s) => <button key={s.id} onClick={() => setStyle(s.id)} className={`text-xs px-2 py-2 rounded-lg border ${style === s.id ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-950 border-slate-700 hover:border-slate-500'}`}>{s.label}</button>)}</div>
                  </div>
                </>
              ) : (
                <div className="text-sm">
                  <div className="text-white font-bold">《{current.title}》</div>
                  <div className="text-slate-400 text-xs mt-1">{meta.genres.find((g) => g.id === current.genre)?.label} · {meta.styles.find((s) => s.id === current.style)?.label} · 인물과 그림체는 앞 화와 같게 이어집니다.</div>
                  <div className="mt-3 space-y-1">{current.episodes.map((e) => (
                    <button key={e.episode.episode} onClick={() => { setEp(e.episode); setResult(e.videoPath ? e : null); setDirty(false); }} className={`w-full text-left text-xs px-3 py-2 rounded-lg border ${ep?.episode === e.episode.episode ? 'border-violet-500 bg-violet-500/10' : 'border-slate-800 hover:bg-slate-800/60'}`}>
                      {e.episode.episode}화 · {e.episode.episodeTitle || e.episode.logline.slice(0, 24)} {e.videoPath ? <span className="text-emerald-400">· 영상 있음</span> : <span className="text-slate-500">· 대본만</span>}
                    </button>))}</div>
                </div>
              )}
              <div>
                <div className="text-sm font-bold text-white mb-2">1화 길이</div>
                <div className="grid grid-cols-3 gap-1.5">{[60, 90, 120].map((s) => <button key={s} onClick={() => setSeconds(s)} className={`text-xs py-2 rounded-lg border ${seconds === s ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-950 border-slate-700'}`}>약 {s}초</button>)}</div>
              </div>
              <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="추가 요청 (예: 마지막에 남주가 등장하게 / 사투리 쓰는 할머니)" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              {!current ? (
                <button disabled={busy !== ''} onClick={() => makeScript()} className="w-full py-3 rounded-xl font-bold bg-gradient-to-r from-rose-600 to-violet-600 hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
                  {busy === 'script' ? <><Loader2 className="w-4 h-4 animate-spin" />대본을 쓰는 중... (20~60초)</> : <><Sparkles className="w-4 h-4" />1화 대본 만들기</>}
                </button>
              ) : (
                <button disabled={busy !== ''} onClick={() => makeScript(nextNo - 1)} className="w-full py-3 rounded-xl font-bold bg-gradient-to-r from-rose-600 to-violet-600 hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
                  {busy === 'script' ? <><Loader2 className="w-4 h-4 animate-spin" />{nextNo}화 대본을 쓰는 중...</> : <><Plus className="w-4 h-4" />{nextNo}화 이어서 만들기</>}
                </button>
              )}
              <p className="text-[11px] text-slate-500 leading-relaxed">
                그림 엔진: <b className="text-slate-300">{freeEngine ? '무료(Pollinations)' : engine}</b>. {freeEngine ? '무료 엔진은 한 장에 약 45초 간격이라 1화(장면 12~16장)에 10분 안팎 걸립니다.' : '유료 엔진은 몇 분이면 됩니다.'} Gemini 그림 엔진은 인물 기준 그림을 참고해 얼굴을 가장 잘 유지합니다. [AI 및 엔진 설정]에서 바꿀 수 있습니다.
              </p>
            </div>
          </section>

          {/* 대본 편집 */}
          <section className="col-span-12 xl:col-span-8 space-y-4">
            {error && <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>}
            {!ep ? (
              <div className="h-[420px] border border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
                <Film className="w-8 h-8" />왼쪽에서 줄거리와 장르를 고르고 대본을 만들어 보세요.
              </div>
            ) : (
              <>
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <input value={ep.seriesTitle} onChange={(e) => upd((d) => { d.seriesTitle = e.target.value; })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-2xl font-black text-white w-full outline-none focus:border-violet-500" />
                      <div className="flex items-center gap-2 mt-1 text-sm"><span className="px-2 py-0.5 rounded bg-violet-600/30 text-violet-200 text-xs font-bold">EP.{ep.episode}</span>
                        <input value={ep.episodeTitle} onChange={(e) => upd((d) => { d.episodeTitle = e.target.value; })} className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 flex-1 outline-none text-slate-200 focus:border-violet-500" placeholder="부제" /></div>
                      <p className="text-xs text-slate-400 mt-2">{ep.logline}</p>
                    </div>
                    <div className="text-right text-xs text-slate-400 shrink-0">장면 {ep.shots.length}개<br />예상 약 {estSec}초</div>
                  </div>
                  <div className="mt-4"><div className="flex items-center gap-1.5 text-sm font-bold text-white mb-2"><Users className="w-4 h-4" />등장인물</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">{ep.characters.map((c, ci) => (
                      <div key={c.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ background: c.color }} />
                          <input value={c.name} onChange={(e) => upd((d) => { d.characters[ci].name = e.target.value; })} className="bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 font-bold text-white w-20 outline-none focus:border-violet-500" />
                          <span className="text-xs text-slate-400">{c.role} · {c.gender === 'male' ? '남' : '여'} {c.age}세</span>
                          <span className="ml-auto text-[10px] text-slate-500">{c.voice?.voice.replace('ko-KR-', '').replace('Neural', '').replace('Multilingual', '')}{c.voice?.pitch ? ` ${c.voice.pitch > 0 ? '+' : ''}${c.voice.pitch}Hz` : ''}</span>
                        </div>
                        <textarea value={c.look} onChange={(e) => upd((d) => { d.characters[ci].look = e.target.value; })} rows={2} title="모든 장면에 그대로 붙는 외모 고정 문구(영어). 바꾸면 그림을 다시 만듭니다." className="mt-2 w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 outline-none resize-none focus:border-violet-500" />
                      </div>))}</div>
                  </div>
                </div>

                <div className="space-y-2">{ep.shots.map((sh, si) => {
                  const open = openShot === sh.id;
                  const [beatLabel, beatCls] = BEATS[sh.beat || 'rise'] || BEATS.rise;
                  return (
                    <div key={sh.id} className="bg-slate-900/70 border border-slate-800 rounded-xl">
                      <div className="flex gap-3 p-3">
                        <div className="w-14 h-24 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {sh.image ? <img src={fileUrl(sh.image)} className="w-full h-full object-cover" /> : <ImageIcon className="w-4 h-4 text-slate-600" />}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 text-xs">
                            <b className="text-white">{si + 1}</b>
                            <span className={`px-1.5 py-0.5 rounded ${beatCls}`}>{beatLabel}</span>
                            <span className="text-slate-500">{ep.locations.find((l) => l.id === sh.location)?.name} · {sh.characters.map(charName).join(', ') || '인물 없음'}</span>
                            <button onClick={() => setOpenShot(open ? '' : sh.id)} className="ml-auto text-slate-400 hover:text-white flex items-center gap-0.5">{open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}장면 설정</button>
                          </div>
                          {sh.caption ? <div className="text-[11px] inline-block px-2 py-0.5 rounded bg-black/60 text-white">{sh.caption}</div> : null}
                          {sh.lines.map((ln, li) => (
                            <div key={li} className="flex items-center gap-1.5">
                              <select value={ln.speaker} onChange={(e) => upd((d) => { const v = e.target.value; d.shots[si].lines[li].speaker = v; if (v === 'NARR') d.shots[si].lines[li].kind = 'narration'; else if (d.shots[si].lines[li].kind === 'narration') d.shots[si].lines[li].kind = 'dialogue'; })} className="bg-slate-950 border border-slate-700 rounded px-1 py-1 text-xs w-20">
                                {ep.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="NARR">해설</option>
                              </select>
                              {ln.speaker !== 'NARR' && <select value={ln.kind} onChange={(e) => upd((d) => { d.shots[si].lines[li].kind = e.target.value as any; })} className="bg-slate-950 border border-slate-700 rounded px-1 py-1 text-xs">{KINDS.filter(([k]) => k !== 'narration').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
                              <select value={ln.emotion || 'neutral'} onChange={(e) => upd((d) => { d.shots[si].lines[li].emotion = e.target.value as Emotion; })} className="bg-slate-950 border border-slate-700 rounded px-1 py-1 text-xs">{EMOTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                              <input value={ln.text} onChange={(e) => upd((d) => { d.shots[si].lines[li].text = e.target.value; })} className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-sm" />
                              <button onClick={() => upd((d) => { d.shots[si].lines.splice(li, 1); })} className="p-1 text-slate-500 hover:text-rose-400" title="대사 빼기"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>))}
                          <button onClick={() => upd((d) => { d.shots[si].lines.push({ speaker: d.shots[si].characters[0] || d.characters[0].id, text: '', kind: 'dialogue', emotion: 'neutral' }); })} className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"><Plus className="w-3 h-3" />대사 추가</button>
                          {open && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-xs">
                              <label>화면 크기<select value={sh.size} onChange={(e) => upd((d) => { d.shots[si].size = e.target.value; })} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-1 py-1">{SIZES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                              <label>카메라<select value={sh.camera} onChange={(e) => upd((d) => { d.shots[si].camera = e.target.value; })} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-1 py-1">{CAMERAS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                              <label>효과음<select value={sh.sfx || ''} onChange={(e) => upd((d) => { d.shots[si].sfx = e.target.value; })} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-1 py-1">{SFX.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                              <label>화면 글자<input value={sh.caption || ''} onChange={(e) => upd((d) => { d.shots[si].caption = e.target.value; })} placeholder="예) 3년 후" className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1" /></label>
                              <label className="col-span-2 md:col-span-4">그림 설명 (영어, 바꾸면 이 장면 그림을 다시 만듭니다)
                                <textarea value={sh.visual} onChange={(e) => upd((d) => { d.shots[si].visual = e.target.value; d.shots[si].image = undefined; })} rows={3} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]" /></label>
                            </div>)}
                        </div>
                      </div>
                    </div>);
                })}</div>

                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-400 mb-3">다음 화 예고: <span className="text-slate-200">{ep.nextHook}</span></div>
                  <div className="flex gap-2">
                    <button disabled={busy !== '' || !dirty} onClick={save} className="px-4 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2 text-sm"><Save className="w-4 h-4" />고친 내용 저장</button>
                    <button disabled={busy !== ''} onClick={render} className="flex-1 py-3 rounded-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
                      {busy === 'render' ? <><Loader2 className="w-4 h-4 animate-spin" />영상을 만드는 중...</> : <><Wand2 className="w-4 h-4" />{ep.episode}화 영상 만들기 (100토큰)</>}
                    </button>
                  </div>
                  {progress && busy === 'render' && (
                    <div className="mt-3">
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all" style={{ width: `${progress.percent}%` }} /></div>
                      <div className="text-xs text-slate-400 mt-1.5">{progress.percent}% · {progress.message}</div>
                    </div>)}
                  {result?.videoPath && busy !== 'render' && (
                    <div className="mt-4 flex gap-4 items-start">
                      <video src={fileUrl(result.videoPath)} controls className="w-56 rounded-xl border border-slate-700 bg-black" style={{ aspectRatio: '9 / 16' }} />
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-1.5 text-emerald-300 font-bold"><CheckCircle2 className="w-4 h-4" />{result.episode.episode}화 완성 · {Math.round(result.duration || 0)}초</div>
                        <button onClick={() => api.showInFolder?.(result.videoPath)} className="w-full px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 flex items-center gap-2"><FolderOpen className="w-4 h-4" />폴더 열기</button>
                        <button disabled={busy !== ''} onClick={() => makeScript(result.episode.episode)} className="w-full px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 font-bold flex items-center gap-2"><Plus className="w-4 h-4" />{result.episode.episode + 1}화 이어서 만들기</button>
                        <p className="text-[11px] text-slate-500 leading-relaxed">만든 영상은 [작성글/영상 관리]가 아니라 위 폴더에 회차별로 저장됩니다. 업로드는 [발행 및 SNS] 메뉴에서 이 파일을 고르면 됩니다.</p>
                      </div>
                    </div>)}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default DramaStudioPage;
