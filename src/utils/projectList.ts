export type ProjectStatusFilter = 'all' | 'done' | 'progress' | 'scheduled' | 'published';
export type ProjectDurationFilter = 'all' | 'short' | 'medium' | 'long';
export type ProjectSortKey = 'newest' | 'oldest' | 'title' | 'duration';

export interface ProjectListOptions {
  query?: string;
  status?: ProjectStatusFilter;
  duration?: ProjectDurationFilter;
  sort?: ProjectSortKey;
}

interface ProjectFields {
  id?: string;
  title?: string;
  prompt?: string;
  script?: string;
  status?: string;
  createdAt?: string;
  durationSeconds?: number;
  isScheduled?: boolean;
  scheduledPublishAt?: string;
  publishedAt?: string;
  videoPath?: string;
}

export interface ProjectSummary {
  total: number;
  done: number;
  progress: number;
  scheduled: number;
  published: number;
  totalSeconds: number;
}

const FALLBACK_SECONDS = 30;

function asText(value: unknown): string {
  return String(value ?? '');
}

function parseDate(value?: string): number {
  return typeof value === 'string' ? Date.parse(value) : NaN;
}

export function formatProjectDate(value?: string): string {
  const time = parseDate(value);
  if (Number.isNaN(time)) return '-';
  return new Date(time).toLocaleString('ko-KR', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function duration(value?: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

// 화면에 보여 주는 길이(카드의 "약 30초")와 같은 기준: 값이 없거나 0 이하이면 30초로 본다.
function effectiveSeconds(value?: number): number {
  const seconds = duration(value);
  return seconds > 0 ? seconds : FALLBACK_SECONDS;
}

function matchesStatus(project: ProjectFields, status?: ProjectStatusFilter): boolean {
  switch (status) {
    case 'done':
      return project?.status === 'done';
    case 'progress':
      return project?.status !== 'done';
    case 'scheduled':
      return project?.isScheduled === true;
    case 'published':
      return Boolean(project?.publishedAt);
    default:
      return true;
  }
}

function matchesDuration(project: ProjectFields, filter?: ProjectDurationFilter): boolean {
  if (!filter || filter === 'all') return true;
  const seconds = effectiveSeconds(project?.durationSeconds);
  if (filter === 'short') return seconds < 30;
  if (filter === 'medium') return seconds >= 30 && seconds < 60;
  if (filter === 'long') return seconds >= 60;
  return true;
}

function compare(a: ProjectFields, b: ProjectFields, sort?: ProjectSortKey): number {
  switch (sort) {
    case 'title':
      return asText(a?.title).localeCompare(asText(b?.title), 'ko', { numeric: true });
    case 'duration':
      return duration(b?.durationSeconds) - duration(a?.durationSeconds);
    case 'oldest':
      return (parseDate(a?.createdAt) || 0) - (parseDate(b?.createdAt) || 0);
    default:
      return (parseDate(b?.createdAt) || 0) - (parseDate(a?.createdAt) || 0);
  }
}

export function filterSortProjects<T extends ProjectFields>(projects: T[], options?: ProjectListOptions): T[] {
  try {
    if (!Array.isArray(projects)) return [];
    const { query, status, duration: durationFilter, sort } = options ?? {};
    const tokens = asText(query).trim().slice(0, 200).toLowerCase().split(/\s+/).filter(Boolean);
    return projects.filter(project => {
      if (!matchesStatus(project, status)) return false;
      if (!matchesDuration(project, durationFilter)) return false;
      if (!tokens.length) return true;
      const fields = [project?.title, project?.prompt, project?.script].map(value => asText(value).toLowerCase());
      return tokens.every(token => fields.some(field => field.includes(token)));
    }).sort((a, b) => compare(a, b, sort));
  } catch {
    return [];
  }
}

export function summarizeProjects(projects: ProjectFields[]): ProjectSummary {
  const summary: ProjectSummary = { total: 0, done: 0, progress: 0, scheduled: 0, published: 0, totalSeconds: 0 };
  if (!Array.isArray(projects)) return summary;
  for (const project of projects) {
    if (!project || typeof project !== 'object') continue;
    summary.total += 1;
    if (project.status === 'done') summary.done += 1;
    else summary.progress += 1;
    if (project.isScheduled === true) summary.scheduled += 1;
    if (project.publishedAt) summary.published += 1;
    summary.totalSeconds += effectiveSeconds(project.durationSeconds);
  }
  return summary;
}

export function formatTotalDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (hours > 0) return `${hours}시간 ${minutes}분`;
  if (minutes > 0) return rest > 0 ? `${minutes}분 ${rest}초` : `${minutes}분`;
  return `${rest}초`;
}

function csvCell(value: unknown): string {
  let text = asText(value).replace(/\r\n|\r|\n/g, '\n');
  // 스프레드시트 수식 주입(=, +, -, @) 방지
  if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toLibraryCsv(projects: ProjectFields[]): string {
  const header = ['제목', '상태', '길이(초)', '예약', '예약 시각', '발행 시각', '생성일', '영상 경로', '대본'];
  const rows = (Array.isArray(projects) ? projects : [])
    .filter(project => project && typeof project === 'object')
    .map(project => [
      project.title,
      project.status === 'done' ? '완료' : '진행중',
      String(effectiveSeconds(project.durationSeconds)),
      project.isScheduled === true ? '예약됨' : (project.publishedAt ? '발행됨' : ''),
      project.scheduledPublishAt,
      project.publishedAt,
      project.createdAt,
      project.videoPath,
      project.script,
    ].map(csvCell).join(','));
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}\r\n`;
}

export function libraryCsvFilename(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `kshorts-library-${date.getFullYear()}${month}${day}.csv`;
}
