import * as presentationService from '../services/presentation.service.js';

export async function initiatePresentationUpload(req, res) {
  try {
    const result = await presentationService.initiatePresentationUpload(
      req.params.id,
      req.body,
    );
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_INITIATE_ERROR',
        message: err.message,
      },
    });
  }
}

export async function completePresentationUpload(req, res) {
  try {
    const presentation = await presentationService.completePresentationUpload(
      req.params.id,
      req.user?.userId || req.user?.id,
      req.body,
    );
    return res.status(200).json({ success: true, data: { presentation } });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_COMPLETE_ERROR',
        message: err.message,
      },
    });
  }
}

export async function getAdminPresentationMetadata(req, res) {
  try {
    const presentation = await presentationService.getPresentationMetadata(
      req.params.id,
      { teacherOnly: false },
    );
    return res.status(200).json({ success: true, data: { presentation } });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

export async function getAdminPresentationSignedUrl(req, res) {
  try {
    const result = await presentationService.getPresentationSignedUrl(
      req.params.id,
      { teacherOnly: false },
    );
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_SIGNED_URL_ERROR',
        message: err.message,
      },
    });
  }
}

export async function deleteAdminPresentation(req, res) {
  try {
    const result = await presentationService.deletePresentation(req.params.id);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

export async function getTeacherPresentationSignedUrl(req, res) {
  try {
    const result = await presentationService.getPresentationSignedUrl(
      req.params.id,
      { teacherOnly: true },
    );
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code || 'PRESENTATION_SIGNED_URL_ERROR',
        message: err.message,
      },
    });
  }
}
