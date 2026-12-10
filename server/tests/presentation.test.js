import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePresentationObjectKey,
  getPresentationsBucketName,
  validatePresentationFile,
} from '../src/services/presentation-storage.service.js';

describe('Presentation storage validation & key generation', () => {
  it('uses tutomanthra-presentations bucket by default', () => {
    assert.equal(getPresentationsBucketName(), 'tutomanthra-presentations');
  });

  it('accepts valid .ppt, .pptx, and .pdf files within size limit', () => {
    assert.doesNotThrow(() =>
      validatePresentationFile({
        fileName: 'lesson.pptx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        fileSize: 1024 * 1024,
      }),
    );
    assert.doesNotThrow(() =>
      validatePresentationFile({
        fileName: 'slides.ppt',
        mimeType: 'application/vnd.ms-powerpoint',
        fileSize: 512 * 1024,
      }),
    );
    assert.doesNotThrow(() =>
      validatePresentationFile({
        fileName: 'deck.pdf',
        mimeType: 'application/pdf',
        fileSize: 2 * 1024 * 1024,
      }),
    );
  });

  it('rejects invalid extensions, invalid MIME types, and oversized files', () => {
    assert.throws(
      () =>
        validatePresentationFile({
          fileName: 'malware.exe',
          mimeType: 'application/octet-stream',
          fileSize: 1024,
        }),
      /Invalid presentation file type/,
    );

    assert.throws(
      () =>
        validatePresentationFile({
          fileName: 'lesson.pptx',
          mimeType: 'text/plain',
          fileSize: 1024,
        }),
      /Invalid MIME type/,
    );

    assert.throws(
      () =>
        validatePresentationFile({
          fileName: 'huge.pptx',
          mimeType:
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          fileSize: 60 * 1024 * 1024,
        }),
      /Presentation file size/,
    );
  });

  it('sanitizes filenames and scopes keys under presentations/{sessionId}/', () => {
    const key = generatePresentationObjectKey(
      '674f1c2a9b8e4d1234567890',
      '../../secret deck (v1).pptx',
    );
    assert.ok(key.startsWith('presentations/674f1c2a9b8e4d1234567890/'));
    assert.ok(!key.includes('..'));
    assert.ok(key.endsWith('.pptx'));
  });
});
