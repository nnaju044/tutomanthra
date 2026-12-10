/**
 * History API URL router for Tutomanthra.
 * Single source of truth: window.location.pathname + window.location.search.
 */

function parseQuery(search = '') {
  const params = {};
  const sp = new URLSearchParams(search);
  for (const [key, value] of sp.entries()) {
    if (value !== '') {
      params[key] = value;
    }
  }
  return params;
}

function buildQuery(params = {}, keys = []) {
  const sp = new URLSearchParams();
  for (const key of keys) {
    if (
      params[key] !== undefined &&
      params[key] !== null &&
      params[key] !== ''
    ) {
      sp.set(key, String(params[key]));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

const ADMIN_TABS = new Set([
  'dashboard',
  'boards',
  'classes',
  'subjects',
  'chapters',
  'textbooks',
  'sessions',
  'resources',
  'games',
  'teachers',
  'settings',
]);

export function parseRoute(pathname = '/', search = '', role = 'admin') {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const query = parseQuery(search);

  if (role === 'teacher') {
    if (
      cleanPath === '/' ||
      cleanPath === '/teacher' ||
      cleanPath === '/teacher/dashboard'
    ) {
      return { tab: 'dashboard', params: query };
    }

    if (cleanPath === '/teacher/curriculum') {
      return { tab: 'curriculum', params: query };
    }

    if (cleanPath === '/teacher/classroom') {
      return { tab: 'classroom', params: query };
    }

    const classesMatch = cleanPath.match(
      /^\/teacher\/boards\/([^/]+)\/classes$/,
    );
    if (classesMatch) {
      return {
        tab: 'classes',
        params: { ...query, boardId: decodeURIComponent(classesMatch[1]) },
      };
    }

    const subjectsMatch = cleanPath.match(
      /^\/teacher\/classes\/([^/]+)\/subjects$/,
    );
    if (subjectsMatch) {
      return {
        tab: 'subjects',
        params: { ...query, classId: decodeURIComponent(subjectsMatch[1]) },
      };
    }

    const chaptersMatch = cleanPath.match(
      /^\/teacher\/subjects\/([^/]+)\/chapters$/,
    );
    if (chaptersMatch) {
      return {
        tab: 'chapters',
        params: { ...query, subjectId: decodeURIComponent(chaptersMatch[1]) },
      };
    }

    const sessionsMatch = cleanPath.match(
      /^\/teacher\/chapters\/([^/]+)\/sessions$/,
    );
    if (sessionsMatch) {
      return {
        tab: 'sessions',
        params: { ...query, chapterId: decodeURIComponent(sessionsMatch[1]) },
      };
    }

    const sessionDetailsMatch = cleanPath.match(
      /^\/teacher\/sessions\/([^/]+)$/,
    );
    if (sessionDetailsMatch) {
      return {
        tab: 'session-details',
        params: {
          ...query,
          sessionId: decodeURIComponent(sessionDetailsMatch[1]),
        },
      };
    }

    return { tab: 'dashboard', params: {} };
  }

  // Admin routes
  if (
    cleanPath === '/' ||
    cleanPath === '/admin' ||
    cleanPath === '/admin/dashboard'
  ) {
    return { tab: 'dashboard', params: query };
  }

  const adminMatch = cleanPath.match(/^\/admin\/([^/]+)$/);
  if (adminMatch && ADMIN_TABS.has(adminMatch[1])) {
    return { tab: adminMatch[1], params: query };
  }

  return { tab: 'dashboard', params: {} };
}

export function buildPath(tab, params = {}, role = 'admin') {
  if (role === 'teacher') {
    switch (tab) {
      case 'dashboard':
        return '/teacher';
      case 'curriculum':
        return `/teacher/curriculum${buildQuery(params, ['boardId', 'classId', 'subjectId', 'chapterId'])}`;
      case 'classes':
        if (params.boardId) {
          return `/teacher/boards/${encodeURIComponent(params.boardId)}/classes${buildQuery(params, ['boardName'])}`;
        }
        return '/teacher';
      case 'subjects':
        if (params.classId) {
          return `/teacher/classes/${encodeURIComponent(params.classId)}/subjects${buildQuery(params, ['boardId', 'boardName', 'className'])}`;
        }
        return '/teacher';
      case 'chapters':
        if (params.subjectId) {
          return `/teacher/subjects/${encodeURIComponent(params.subjectId)}/chapters${buildQuery(params, ['boardId', 'boardName', 'classId', 'className', 'subjectName'])}`;
        }
        return '/teacher';
      case 'sessions':
        if (params.chapterId) {
          return `/teacher/chapters/${encodeURIComponent(params.chapterId)}/sessions${buildQuery(params, ['boardId', 'boardName', 'classId', 'className', 'subjectId', 'subjectName', 'chapterName'])}`;
        }
        return '/teacher';
      case 'session-details':
        if (params.sessionId) {
          return `/teacher/sessions/${encodeURIComponent(params.sessionId)}${buildQuery(params, ['boardId', 'boardName', 'classId', 'className', 'subjectId', 'subjectName', 'chapterId', 'chapterName'])}`;
        }
        return '/teacher';
      case 'classroom':
        return '/teacher/classroom';
      default:
        return '/teacher';
    }
  }

  // Admin routes
  if (!ADMIN_TABS.has(tab) || tab === 'dashboard') {
    return '/admin';
  }

  const adminQueryKeys = {
    classes: ['boardId'],
    subjects: ['classId'],
    chapters: ['subjectId'],
    textbooks: ['subjectId'],
    sessions: ['chapterId'],
    resources: ['sessionId'],
  };

  const qs = buildQuery(params, adminQueryKeys[tab] || []);
  return `/admin/${tab}${qs}`;
}
