import * as textbookService from '../services/textbook.service.js';

function handleError(res, err, defaultCode) {
  const status = err.statusCode || 500;
  return res.status(status).json({
    success: false,
    error: {
      code: err.code || defaultCode,
      message: err.message,
    },
  });
}

export async function initiateUpload(req, res) {
  try {
    const result = await textbookService.initiateTextbookUpload(req.body);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_UPLOAD_INIT_ERROR');
  }
}

export async function completeUpload(req, res) {
  try {
    const textbook = await textbookService.completeTextbookUpload(
      req.body,
      req.user.id,
    );
    return res.status(201).json({ success: true, data: { textbook } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_UPLOAD_COMPLETE_ERROR');
  }
}

export async function initiateReplace(req, res) {
  try {
    const result = await textbookService.initiateTextbookReplace(
      req.params.id,
      req.body,
    );
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_REPLACE_INIT_ERROR');
  }
}

export async function completeReplace(req, res) {
  try {
    const textbook = await textbookService.completeTextbookReplace(
      req.params.id,
      req.body,
    );
    return res.status(200).json({ success: true, data: { textbook } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_REPLACE_COMPLETE_ERROR');
  }
}

export async function getAdminTextbooks(req, res) {
  try {
    const result = await textbookService.getAdminTextbooks(req.query);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_FETCH_ERROR');
  }
}

export async function updateTextbook(req, res) {
  try {
    const textbook = await textbookService.updateTextbook(
      req.params.id,
      req.body,
    );
    return res.status(200).json({ success: true, data: { textbook } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_UPDATE_ERROR');
  }
}

export async function updateTextbookStatus(req, res) {
  try {
    const textbook = await textbookService.updateTextbookStatus(
      req.params.id,
      req.body.status,
    );
    return res.status(200).json({ success: true, data: { textbook } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_STATUS_ERROR');
  }
}

export async function deleteTextbook(req, res) {
  try {
    const result = await textbookService.deleteTextbook(req.params.id);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_DELETE_ERROR');
  }
}

export async function getAdminTextbookAccessUrl(req, res) {
  try {
    const download = req.query.download === 'true';
    const result = await textbookService.getTextbookAccessUrl(req.params.id, {
      download,
      requirePublished: false,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_ACCESS_ERROR');
  }
}

export async function getTeacherSubjectTextbooks(req, res) {
  try {
    const textbooks = await textbookService.getTeacherSubjectTextbooks(
      req.params.subjectId,
    );
    return res.status(200).json({ success: true, data: { textbooks } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_FETCH_ERROR');
  }
}

export async function getTeacherChapterTextbooks(req, res) {
  try {
    const textbooks = await textbookService.getTeacherChapterTextbooks(
      req.params.chapterId,
    );
    return res.status(200).json({ success: true, data: { textbooks } });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_FETCH_ERROR');
  }
}

export async function getTeacherTextbookAccessUrl(req, res) {
  try {
    const download = req.query.download === 'true';
    const result = await textbookService.getTextbookAccessUrl(req.params.id, {
      download,
      requirePublished: true,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err, 'TEXTBOOK_ACCESS_ERROR');
  }
}
