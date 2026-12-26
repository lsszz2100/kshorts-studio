import React, { useMemo, useState } from 'react';
import { FolderOpen, Play, Folder, Trash2, Calendar, Search, Video, Download } from 'lucide-react';
import type { ShortsProject } from '../types';
import { PORTAL_KO } from '../constants/portal';
import {
  filterSortProjects,
  formatProjectDate,
  formatTotalDuration,
  libraryCsvFilename,
  summarizeProjects,
  toLibraryCsv,
  type ProjectDurationFilter,
  type ProjectSortKey,
  type ProjectStatusFilter,
} from '../utils/projectList';

const statuses: Array<[ProjectStatusFilter, string]> = [
  ['all', '전체'],
  ['done', '완료'],
  ['progress', '진행중'],
  ['scheduled', '예약'],
  ['published', '발행'],
];

const durationFilters: Array<[ProjectDurationFilter, string]> = [
  ['all', '전체 길이'],
  ['short', '30초 미만'],
  ['medium', '30~60초'],
  ['long', '60초 이상'],
];

interface ProjectManagementPageProps {
  projects: ShortsProject[];
  onSelectProject: (p: ShortsProject) => void;
  onDeleteProject: (id: string) => void;
  onShowInFolder: (path: string) => void;
  onOpenVideoFile: (path: string) => void;
  onNavigateToCreate: () => void;
}

export const ProjectManagementPage: React.FC<ProjectManagementPageProps> = ({
  projects,
  onSelectProject,
  onDeleteProject,
  onShowInFolder,
  onOpenVideoFile,
  onNavigateToCreate,
}) => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ProjectStatusFilter>('all');
  const [durationFilter, setDurationFilter] = useState<ProjectDurationFilter>('all');
  const [sort, setSort] = useState<ProjectSortKey>('newest');
  const summary = useMemo(() => summarizeProjects(projects), [projects]);
  const shown = useMemo(
    () => filterSortProjects(projects, { query, status, duration: durationFilter, sort }),
    [projects, query, status, durationFilter, sort],
  );

  const countFor = (key: ProjectStatusFilter): number => {
    if (key === 'done') return summary.done;
    if (key === 'progress') return summary.progress;
    if (key === 'scheduled') return summary.scheduled;
    if (key === 'published') return summary.published;
    return summary.total;
  };

  const handleExportCsv = () => {
    try {
      const blob = new Blob([toLibraryCsv(shown)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = libraryCsvFilename();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error(e);
    }
  };

  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportedId, setExportedId] = useState<string | null>(null);

  const handleExportMultiPlatform = async (p: ShortsProject) => {
    if (!p.videoPath) return;
    setExportingId(p.id);
    try {
      if (window.electronAPI?.exportMultiPlatformBundle) {
        const res = await window.electronAPI.exportMultiPlatformBundle({
          projectId: p.id,
          videoPath: p.videoPath,
          title: p.title,
          description: p.script,
          tags: ['Shorts', '쇼츠', '릴스', '틱톡', '꿀팁'],
        });
        if (res.success && res.outputFolder) {
          setExportedId(p.id);
          setTimeout(() => setExportedId(null), 3000);
          window.electronAPI.showInFolder?.(res.outputFolder);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setExportingId(null);
    }
  };
  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-sm">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <span>작성글 및 쇼츠 영상 보관함</span>
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              로컬 PC에 생성 및 저장된 모든 쇼츠 프로젝트 ({projects.length}개)
            </p>
          </div>
        </div>

        <button
          onClick={onNavigateToCreate}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all active:scale-95 shrink-0"
        >
          <Video className="w-4 h-4" />
          <span>새 쇼츠 만들기</span>
        </button>
      </div>

      {projects.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <label className="relative flex-1 min-w-44">
            <Search aria-hidden="true" className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="search"
              aria-label="프로젝트 검색"
              placeholder="제목·대본 검색"
              maxLength={200}
              value={query}
              onChange={event => setQuery(event.target.value)}
              className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl focus:border-blue-500"
            />
          </label>
          <div role="group" aria-label="프로젝트 상태" className="flex rounded-xl bg-slate-100 p-1">
            {statuses.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
                className={`px-3 py-2 rounded-lg font-bold ${status === key ? 'bg-blue-600 text-white' : 'hover:bg-slate-200'}`}
              >
                {label} {countFor(key)}
              </button>
            ))}
          </div>
          <select
            aria-label="영상 길이"
            value={durationFilter}
            onChange={event => setDurationFilter(event.target.value as ProjectDurationFilter)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white"
          >
            {durationFilters.map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <select
            aria-label="프로젝트 정렬"
            value={sort}
            onChange={event => setSort(event.target.value as ProjectSortKey)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white"
          >
            <option value="newest">최신순</option>
            <option value="oldest">오래된순</option>
            <option value="title">제목순</option>
            <option value="duration">길이순</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={shown.length === 0}
            className="flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:text-blue-600 font-bold disabled:opacity-40"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>CSV 내보내기</span>
          </button>
          <span role="status">표시 {shown.length}개 / 전체 {projects.length}개 · 총 {formatTotalDuration(summary.totalSeconds)}</span>
        </div>
      )}

      {/* Projects List */}
      {projects.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-16 text-center space-y-3 shadow-sm">
          <FolderOpen className="w-12 h-12 mx-auto stroke-[1.5] text-slate-300" />
          <h3 className="text-sm font-extrabold text-slate-800">저장된 쇼츠 프로젝트가 없습니다.</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
            새 쇼츠 제작 탭에서 아이디어를 입력하고 첫 번째 AI 쇼츠를 제작해보세요!
          </p>
          <button
            onClick={onNavigateToCreate}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 text-xs font-bold transition-all"
          >
            지금 쇼츠 제작하기
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
          <h3 className="text-sm font-bold text-slate-800">조건에 맞는 프로젝트가 없습니다</h3>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStatus('all');
              setDurationFilter('all');
              setSort('newest');
            }}
            className="rounded-xl px-4 py-2 text-xs font-bold bg-blue-50 text-blue-600 hover:bg-blue-100"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shown.map((p) => {
            const dateStr = formatProjectDate(p.createdAt);

            return (
              <div
                key={p.id}
                className="bg-white border border-slate-200 hover:border-blue-500 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all shadow-sm hover:shadow-md"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-sm text-slate-900 line-clamp-1 flex-1">
                      {p.title}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.publishedAt ? (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">발행됨</span>
                      ) : p.isScheduled ? (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">예약</span>
                      ) : null}
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          p.status === 'done'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {p.status === 'done' ? '완료' : '진행중'}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-medium">
                    {p.script || p.prompt}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-[11px] text-slate-400 font-semibold">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {dateStr}
                    </span>
                    <span>•</span>
                    <span className="text-slate-700 font-bold">약 {p.durationSeconds || 30}초</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {p.videoPath && (
                      <>
                        {/* 추후 순차 활성화 예정: 4대 플랫폼 동시 발행 패키지
                        <button
                          onClick={() => handleExportMultiPlatform(p)}
                          disabled={exportingId === p.id}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-amber-500 hover:from-pink-600 hover:to-amber-600 text-white font-bold text-[11px] transition-all shadow-sm active:scale-95"
                          title={`인스타 릴스, 틱톡, ${PORTAL_KO} 클립, 유튜브 4대 플랫폼 동시 발행 패키지 생성`}
                        >
                          {exportedId === p.id ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Share2 className="w-3.5 h-3.5" />}
                          <span>{exportingId === p.id ? '생성 중...' : exportedId === p.id ? '완료!' : '4대 플랫폼 내보내기'}</span>
                        </button>
                        */}
                        <button
                          onClick={() => onSelectProject(p)}
                          className="p-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition-all shadow-sm"
                          title="미리보기 재생"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          onClick={() => onShowInFolder(p.videoPath!)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all shadow-sm"
                          title="폴더에서 보기"
                        >
                          <Folder className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => onDeleteProject(p.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                      title="프로젝트 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
