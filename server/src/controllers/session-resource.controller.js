import * as resourceService from '../services/session-resource.service.js';

/**
 * Controller: Create resource for a session (Admin).
 */
export async function createSessionResource(req, res) {
  try {
    const resource = await resourceService.createSessionResource(
      req.params.sessionId,
      req.body,
    );
    return res.status(201).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List resources for a session (Admin).
 */
export async function getAdminSessionResources(req, res) {
  try {
    const result = await resourceService.getAdminSessionResources(
      req.params.sessionId,
      req.query,
    );
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get individual resource by ID (Admin).
 */
export async function getAdminResourceById(req, res) {
  try {
    const resource = await resourceService.getAdminResourceById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update resource metadata (Admin).
 */
export async function updateSessionResource(req, res) {
  try {
    const resource = await resourceService.updateSessionResource(
      req.params.id,
      req.body,
    );
    return res.status(200).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_UPDATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update resource active status (Admin).
 */
export async function updateSessionResourceStatus(req, res) {
  try {
    const resource = await resourceService.updateSessionResourceStatus(
      req.params.id,
      req.body.isActiveDeck,
    );
    return res.status(200).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Reorder resources in a session (Admin).
 */
export async function reorderSessionResources(req, res) {
  try {
    const resources = await resourceService.reorderSessionResources(
      req.params.sessionId,
      req.body.resourceIds,
    );
    return res.status(200).json({
      success: true,
      data: { resources },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_REORDER_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete resource safely (Admin).
 */
export async function deleteSessionResource(req, res) {
  try {
    const result = await resourceService.deleteSessionResource(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get published active resources for a session (Teacher / Read-only).
 */
export async function getTeacherSessionResources(req, res) {
  try {
    const resources = await resourceService.getTeacherSessionResources(
      req.params.sessionId,
    );
    return res.status(200).json({
      success: true,
      data: { resources },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'RESOURCE_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}
