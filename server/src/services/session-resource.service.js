import { SessionResourceModel } from '../models/session-resource.model.js';
import { SessionModel } from '../models/session.model.js';

/**
 * Service: Create a resource for a session (Admin only).
 * Admins can manage resources for draft, published, and archived sessions.
 * Ensures session exists.
 *
 * @param {string} sessionId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createSessionResource(sessionId, data) {
  // 1. Verify session exists
  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const error = new Error('Parent session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Determine display order if not specified
  let order = data.order;
  if (order === undefined) {
    const highestOrder = await SessionResourceModel.findOne({ sessionId })
      .sort({ order: -1 })
      .select('order');
    order = highestOrder ? (highestOrder.order ?? 0) + 1 : 0;
  }

  // 3. Create and save resource
  const resource = new SessionResourceModel({
    sessionId,
    resourceType: data.resourceType,
    title: data.title.trim(),
    description: data.description?.trim(),
    url: data.url.trim(),
    fileSizeBytes: data.fileSizeBytes,
    fileMimeType: data.fileMimeType?.trim(),
    slideCount: data.slideCount,
    content: data.content?.trim() || '',
    isActiveDeck: Boolean(data.isActiveDeck),
    order,
  });

  return await resource.save();
}

/**
 * Service: List all resources for a session (Admin).
 *
 * @param {string} sessionId
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminSessionResources(sessionId, queryParams = {}) {
  // 1. Verify session exists
  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const error = new Error('Parent session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  const filter = { sessionId };

  if (queryParams.resourceType) {
    filter.resourceType = queryParams.resourceType;
  }

  if (queryParams.isActiveDeck !== undefined) {
    filter.isActiveDeck = queryParams.isActiveDeck === 'true';
  }

  // Deterministic order: order ascending, then createdAt ascending
  const resources = await SessionResourceModel.find(filter).sort({
    order: 1,
    createdAt: 1,
  });

  return {
    resources,
    total: resources.length,
  };
}

/**
 * Service: Get single resource details by ID (Admin).
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminResourceById(id) {
  const resource = await SessionResourceModel.findById(id).populate({
    path: 'sessionId',
    select: 'sessionNumber title difficulty status chapterId',
    populate: {
      path: 'chapterId',
      select: 'chapterNumber title subjectId',
    },
  });

  if (!resource) {
    const error = new Error('Resource not found.');
    error.statusCode = 404;
    error.code = 'RESOURCE_NOT_FOUND';
    throw error;
  }

  return resource;
}

/**
 * Service: Update resource metadata (Admin).
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateSessionResource(id, updates) {
  const resource = await SessionResourceModel.findById(id);
  if (!resource) {
    const error = new Error('Resource not found.');
    error.statusCode = 404;
    error.code = 'RESOURCE_NOT_FOUND';
    throw error;
  }

  if (updates.resourceType) {
    resource.resourceType = updates.resourceType;
  }

  if (updates.title) {
    resource.title = updates.title.trim();
  }

  if (updates.description !== undefined) {
    resource.description = updates.description?.trim();
  }

  if (updates.url) {
    resource.url = updates.url.trim();
  }

  if (updates.fileSizeBytes !== undefined) {
    resource.fileSizeBytes = updates.fileSizeBytes;
  }

  if (updates.fileMimeType !== undefined) {
    resource.fileMimeType = updates.fileMimeType?.trim();
  }

  if (updates.slideCount !== undefined) {
    resource.slideCount = updates.slideCount;
  }

  if (updates.content !== undefined) {
    resource.content = updates.content?.trim() || '';
  }

  if (updates.isActiveDeck !== undefined) {
    resource.isActiveDeck = updates.isActiveDeck;
  }

  if (updates.order !== undefined) {
    resource.order = updates.order;
  }

  return await resource.save();
}

/**
 * Service: Update resource active status (Admin).
 *
 * @param {string} id
 * @param {boolean} isActiveDeck
 * @returns {Promise<Object>}
 */
export async function updateSessionResourceStatus(id, isActiveDeck) {
  const resource = await SessionResourceModel.findById(id);
  if (!resource) {
    const error = new Error('Resource not found.');
    error.statusCode = 404;
    error.code = 'RESOURCE_NOT_FOUND';
    throw error;
  }

  resource.isActiveDeck = isActiveDeck;
  return await resource.save();
}

/**
 * Service: Reorder resources within a session (Admin).
 * Verifies that all provided resource IDs belong to the specified session.
 *
 * @param {string} sessionId
 * @param {string[]} resourceIds
 * @returns {Promise<Array>}
 */
export async function reorderSessionResources(sessionId, resourceIds) {
  // 1. Verify session exists
  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const error = new Error('Parent session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Fetch all existing resources for this session
  const existingResources = await SessionResourceModel.find({
    sessionId,
  }).select('_id');

  const existingIdSet = new Set(existingResources.map((r) => r._id.toString()));

  // 3. Verify all passed resourceIds belong to this session
  for (const id of resourceIds) {
    if (!existingIdSet.has(id)) {
      const error = new Error(
        `Resource "${id}" does not belong to session "${sessionId}". Reordering rejected.`,
      );
      error.statusCode = 400;
      error.code = 'INVALID_RESOURCE_FOR_SESSION';
      throw error;
    }
  }

  // 4. Update orders sequentially
  const updatePromises = resourceIds.map((id, index) =>
    SessionResourceModel.findByIdAndUpdate(
      id,
      { order: index + 1 },
      { new: true },
    ),
  );

  await Promise.all(updatePromises);

  // 5. Return newly ordered resources
  return await SessionResourceModel.find({ sessionId }).sort({ order: 1 });
}

/**
 * Service: Delete resource safely (Admin).
 * Deletes only the resource record.
 *
 * @param {string} id
 * @returns {Promise<{ message: string, resource: Object }>}
 */
export async function deleteSessionResource(id) {
  const resource = await SessionResourceModel.findById(id);
  if (!resource) {
    const error = new Error('Resource not found.');
    error.statusCode = 404;
    error.code = 'RESOURCE_NOT_FOUND';
    throw error;
  }

  await SessionResourceModel.findByIdAndDelete(id);

  return {
    message: `Resource "${resource.title}" deleted successfully.`,
    resource,
  };
}

/**
 * Service: List resources for teachers (Teacher / Read-only).
 * Verifies that the session is published and all ancestor hierarchy levels are active.
 * Only returns active resources (isActiveDeck: true) sorted by display order.
 * Sanitizes admin-only fields.
 *
 * @param {string} sessionId
 * @returns {Promise<Array>}
 */
export async function getTeacherSessionResources(sessionId) {
  // 1. Verify session is published and ancestor tree is active
  const session = await SessionModel.findOne({
    _id: sessionId,
    status: 'published',
  }).populate({
    path: 'chapterId',
    populate: {
      path: 'subjectId',
      populate: {
        path: 'classId',
        populate: {
          path: 'boardId',
        },
      },
    },
  });

  if (
    !session ||
    !session.chapterId?.isActive ||
    !session.chapterId?.subjectId?.isActive ||
    !session.chapterId?.subjectId?.classId?.isActive ||
    !session.chapterId?.subjectId?.classId?.boardId?.isActive
  ) {
    const error = new Error('Published session not found or inactive.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Fetch only active resources for this session
  const resources = await SessionResourceModel.find({
    sessionId,
    isActiveDeck: true,
  }).sort({ order: 1, createdAt: 1 });

  // 3. Return sanitized resource objects for teachers
  return resources.map((r) => ({
    id: r._id,
    sessionId: r.sessionId,
    resourceType: r.resourceType,
    title: r.title,
    description: r.description,
    url: r.url,
    fileSizeBytes: r.fileSizeBytes,
    fileMimeType: r.fileMimeType,
    slideCount: r.slideCount,
    content: r.content,
    order: r.order,
  }));
}
