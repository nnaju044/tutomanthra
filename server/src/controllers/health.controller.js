/**
 * Controller for application health check endpoint.
 * @param {import('express').Request} _request
 * @param {import('express').Response} response
 */
export function getHealth(_request, response) {
  response.status(200).json({ status: 'ok' });
}
