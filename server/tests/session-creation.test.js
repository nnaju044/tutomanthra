import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSchema } from '@tutomanthra/shared';

describe('createSessionSchema regression tests', () => {
  const validBasePayload = {
    chapterId: '674f1c2a9b8e4d1234567890',
    sessionNumber: 1,
    title: 'Introduction to Algebra',
    durationMinutes: 45,
    difficulty: 'Medium',
    status: 'draft',
    order: 0,
    learningObjectives: ['Understand variables'],
    lessonPlanContent: 'Warm up and guided practice.',
    meetingUrl: 'https://meet.google.com/abc-defg-hij',
  };

  it('accepts a valid session payload with computed timeRange and description', () => {
    const result = createSessionSchema.safeParse({
      ...validBasePayload,
      trajectoryPhases: [
        {
          phaseNumber: 1,
          timeRange: '0-15 min',
          title: 'Phase 1',
          type: 'discussion',
          durationMinutes: 15,
          description: 'Phase 1',
        },
      ],
    });

    assert.equal(result.success, true);
  });

  it('rejects a trajectory phase missing timeRange and with empty description', () => {
    const result = createSessionSchema.safeParse({
      ...validBasePayload,
      trajectoryPhases: [
        {
          phaseNumber: 1,
          title: 'Phase 1',
          type: 'discussion',
          durationMinutes: 15,
          description: '',
        },
      ],
    });

    assert.equal(result.success, false);
    const issues = result.error.issues || result.error.errors;
    const fields = issues.map((e) => e.path.join('.'));
    assert.ok(fields.includes('trajectoryPhases.0.timeRange'));
    assert.ok(fields.includes('trajectoryPhases.0.description'));
  });
});
