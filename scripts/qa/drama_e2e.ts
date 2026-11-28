// 숏드라마 1화 실제 생성 시험 (WSL 노드): 대본 AI → 그림 → 음성 → 영상
// 사용: GEMINI_KEY=... npx tsx scripts/qa/drama_e2e.ts <출력폴더> [script.json]
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { generateDramaScript, renderDramaEpisode, DramaDeps, DramaEpisode } from '../../electron/drama';

const ROOT = process.cwd();
const out = process.argv[2] || '/tmp/drama_out';
const reuse = process.argv[3];

function sh(cmd: string, args: string[]): Promise<void> {
  return new Promise((res, rej) => { const p = spawn(cmd, args); let e = ''; p.stderr.on('data', (d) => (e += d)); p.on('close', (c) => (c === 0 ? res() : rej(new Error(e.slice(-300))))); });
}
let lastPoll = 0;
const deps: DramaDeps = {
  settings: () => ({ geminiApiKey: process.env.GEMINI_KEY || '', imageEngine: process.env.IMG_ENGINE || 'pollinations' }),
  tts: (text, voice, rate, pitch, volume, outMp3) => sh('python3', ['-m', 'edge_tts', '--voice', voice, `--rate=${rate}`, `--pitch=${pitch}`, `--volume=${volume}`, `--text=${text}`, '--write-media', outMp3]),
  fetchImage: async (url) => {
    for (let k = 0; k < 4; k++) {
      const wait = lastPoll + 46000 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastPoll = Date.now();
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(150000) });
        if (r.ok) return Buffer.from(await r.arrayBuffer());
        console.log('  pollinations', r.status);
      } catch (e: any) { console.log('  pollinations err', e?.message); }
    }
    return null;
  },
  stripLogo: async (buf) => {
    const tmp = `/tmp/strip_${Date.now()}`;
    fs.writeFileSync(tmp + '.jpg', buf);
    await sh('ffmpeg', ['-v', 'error', '-y', '-i', tmp + '.jpg', '-vf', 'crop=iw:trunc(ih*0.93/2)*2:0:0', '-q:v', '2', tmp + '_o.jpg']);
    return fs.readFileSync(tmp + '_o.jpg');
  },
  asset: (rel) => { const p = path.join(ROOT, 'public', rel); return fs.existsSync(p) ? p : null; },
  log: (...a) => console.log(...a),
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  let ep: DramaEpisode;
  if (reuse && fs.existsSync(reuse)) {
    ep = JSON.parse(fs.readFileSync(reuse, 'utf8'));
    for (const sh of ep.shots) { const f = path.join(out, 'images', `${sh.id}.jpg`); if (!sh.image && fs.existsSync(f)) sh.image = f; }   // 이미 받은 그림 다시 쓰기
  }
  else {
    const t0 = Date.now();
    ep = await generateDramaScript({
      idea: '결혼식 날, 신랑 어머니가 하객들 앞에서 가난한 집 딸이라며 신부의 부케를 짓밟는다. 그런데 그 호텔의 진짜 주인은 신부였다.',
      genre: 'revenge', style: 'webtoon', targetSeconds: 60,
    }, deps);
    console.log(`대본 ${((Date.now() - t0) / 1000).toFixed(1)}초: 「${ep.seriesTitle}」 ${ep.episode}화 ${ep.episodeTitle} · 장면 ${ep.shots.length} · 인물 ${ep.characters.map((c) => c.name).join(',')}`);
    fs.writeFileSync(path.join(out, 'script.json'), JSON.stringify(ep, null, 2));
  }
  const t1 = Date.now();
  const r = await renderDramaEpisode(ep, deps, { outDir: out }, (step, pct, msg) => console.log(`[${pct}%] ${msg}`));
  console.log(`렌더 ${((Date.now() - t1) / 1000).toFixed(0)}초`, r);
})().catch((e) => { console.error('실패:', e?.message || e); process.exit(1); });
