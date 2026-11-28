import React from 'react';
import { createRoot } from 'react-dom/client';
import { DramaStudioPage } from '../../../src/components/DramaStudioPage';
import ep from './episode.json';
const calls: any[] = [];
let series: any[] = [];
let listeners: any[] = [];
(window as any).__calls = calls;
(window as any).electronAPI = {
  dramaMeta: async () => ({ genres: [{ id: 'revenge', label: '사이다 복수극', guide: '' }, { id: 'chaebol', label: '재벌·계약 로맨스', guide: '' }], styles: [{ id: 'webtoon', label: '웹툰 (추천)' }, { id: 'realistic', label: '실사 드라마' }] }),
  dramaList: async () => series,
  getSettings: async () => ({ imageEngine: 'pollinations' }),
  onDramaProgress: (cb: any) => { listeners.push(cb); return () => {}; },
  dramaGenerateScript: async (req: any) => {
    calls.push(['gen', req]);
    const e = JSON.parse(JSON.stringify(ep)); if (req.continueFrom) e.episode = req.continueFrom + 1;
    const sid = req.seriesId || 'drama_test';
    const s = series.find((x) => x.id === sid) || { id: sid, title: e.seriesTitle, genre: req.genre, style: req.style, updatedAt: 'x', episodes: [] };
    s.episodes = s.episodes.filter((x: any) => x.episode.episode !== e.episode).concat([{ episode: e }]);
    series = [s, ...series.filter((x) => x.id !== sid)];
    await new Promise((r) => setTimeout(r, 300));
    return { success: true, seriesId: sid, episode: e };
  },
  dramaSaveEpisode: async (sid: string, e: any) => { calls.push(['save', e]); return { success: true, episode: e }; },
  dramaRender: async (sid: string, no: number) => {
    calls.push(['render', sid, no]);
    for (const p of [10, 50, 90]) { listeners.forEach((cb) => cb({ percent: p, message: `진행 ${p}` })); await new Promise((r) => setTimeout(r, 200)); }
    return { success: true, videoPath: 'C:\\x\\EP01.mp4', thumbnailPath: '', duration: 72.4, fallbackImages: 0 };
  },
  dramaDelete: async () => ({ success: true }),
  showInFolder: (p: string) => calls.push(['folder', p]),
};
createRoot(document.getElementById('root')!).render(<DramaStudioPage />);
