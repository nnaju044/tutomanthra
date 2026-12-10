import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPath, parseRoute } from '../../client/src/utils/router.js';
import {
  createDefaultTimerState,
  formatRemainingTime,
} from '../../client/src/services/lesson-timer.service.js';

describe('URL router persistence & round-trip', () => {
  it('parses nested teacher session route on refresh with curriculum context', () => {
    const url = buildPath(
      'session-details',
      {
        sessionId: 'sess123',
        chapterId: 'chap456',
        chapterName: 'Light & Optics',
        subjectId: 'subj789',
        subjectName: 'Physics',
        classId: 'cls1',
        className: 'Class 8',
        boardId: 'brd1',
        boardName: 'CBSE',
      },
      'teacher',
    );
    const [pathname, search = ''] = url.split('?');
    const parsed = parseRoute(pathname, search ? `?${search}` : '', 'teacher');

    assert.equal(parsed.tab, 'session-details');
    assert.equal(parsed.params.sessionId, 'sess123');
    assert.equal(parsed.params.chapterId, 'chap456');
    assert.equal(parsed.params.chapterName, 'Light & Optics');
    assert.equal(parsed.params.boardId, 'brd1');
  });

  it('parses all nested teacher curriculum routes', () => {
    const classes = parseRoute(
      '/teacher/boards/b1/classes',
      '?boardName=CBSE',
      'teacher',
    );
    assert.equal(classes.tab, 'classes');
    assert.equal(classes.params.boardId, 'b1');
    assert.equal(classes.params.boardName, 'CBSE');

    const subjects = parseRoute('/teacher/classes/c1/subjects', '', 'teacher');
    assert.equal(subjects.tab, 'subjects');
    assert.equal(subjects.params.classId, 'c1');

    const chapters = parseRoute('/teacher/subjects/s1/chapters', '', 'teacher');
    assert.equal(chapters.tab, 'chapters');
    assert.equal(chapters.params.subjectId, 's1');

    const sessions = parseRoute(
      '/teacher/chapters/ch1/sessions',
      '',
      'teacher',
    );
    assert.equal(sessions.tab, 'sessions');
    assert.equal(sessions.params.chapterId, 'ch1');
  });

  it('parses admin routes and query params on refresh', () => {
    const url = buildPath('sessions', { chapterId: 'ch99' }, 'admin');
    const [pathname, search = ''] = url.split('?');
    const parsed = parseRoute(pathname, search ? `?${search}` : '', 'admin');

    assert.equal(parsed.tab, 'sessions');
    assert.equal(parsed.params.chapterId, 'ch99');

    for (const tab of [
      'boards',
      'classes',
      'subjects',
      'chapters',
      'textbooks',
      'resources',
      'games',
      'teachers',
      'settings',
    ]) {
      const p = parseRoute(`/admin/${tab}`, '', 'admin');
      assert.equal(p.tab, tab);
    }
  });

  it('falls back safely to dashboard for unknown routes', () => {
    assert.equal(parseRoute('/unknown/path', '', 'teacher').tab, 'dashboard');
    assert.equal(
      parseRoute('/admin/nonexistent', '', 'admin').tab,
      'dashboard',
    );
  });

  it('resolves root / by role and isolates cross-role routes', () => {
    assert.equal(parseRoute('/', '', 'admin').tab, 'dashboard');
    assert.equal(parseRoute('/', '', 'teacher').tab, 'dashboard');
    assert.equal(buildPath('dashboard', {}, 'admin'), '/admin');
    assert.equal(buildPath('dashboard', {}, 'teacher'), '/teacher');

    assert.equal(parseRoute('/admin/boards', '', 'teacher').tab, 'dashboard');
    assert.equal(
      parseRoute('/teacher/curriculum', '', 'admin').tab,
      'dashboard',
    );
  });
});

describe('Lesson timer defaults & formatting', () => {
  it('initializes 45:00 idle timer per sessionId', () => {
    const state = createDefaultTimerState('sess123');
    assert.equal(state.sessionId, 'sess123');
    assert.equal(state.status, 'idle');
    assert.equal(formatRemainingTime(state.remainingMs), '45:00');
  });
});
