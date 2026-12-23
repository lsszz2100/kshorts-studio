export type ProjectStatusFilter = 'all' | 'done' | 'progress';
export type ProjectSortKey = 'newest' | 'oldest' | 'title' | 'duration';

export interface ProjectListOptions {
  query?: string;
  status?: ProjectStatusFilter;
  sort?: ProjectSortKey;
}

interface ProjectFields {
  title?: string;
  prompt?: string;
  script?: string;
  status?: string;
  createdAt?: string;
  durationSeconds?: number;
}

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
    const { query, status, sort } = options ?? {};
    const tokens = asText(query).trim().slice(0, 200).toLowerCase().split(/\s+/).filter(Boolean);
    return projects.filter(project => {
      if (status === 'done' && project?.status !== 'done') return false;
      if (status === 'progress' && project?.status === 'done') return false;
      if (!tokens.length) return true;
      const fields = [project?.title, project?.prompt, project?.script].map(value => asText(value).toLowerCase());
      return tokens.every(token => fields.some(field => field.includes(token)));
    }).sort((a, b) => compare(a, b, sort));
  } catch {
    return [];
  }
}
