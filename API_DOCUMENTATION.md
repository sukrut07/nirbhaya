# Sentinel API entry points

The React demo uses the existing same-origin sandbox session. Fetch workspace state before sending mutations. The server sets the HttpOnly session cookie.

| Operation | Endpoint |
| --- | --- |
| Open or refresh workspace | GET /api/prototype/state |
| Request a Gemini draft from text and an optional image | POST /api/prototype/draft |
| Submit reviewed fields with a request ID | POST /api/prototype/reports |
| Perform an allowed review step | POST /api/prototype/reports/{id}/action |
| Delete an owned report | DELETE /api/prototype/reports/{id} |

Voice playback and observation downloads run in the browser. The server validates actor permissions on every mutation. See the [sandbox OpenAPI contract](docs/prototype.openapi.json) for payloads and the [product API guide](API_AND_ROUTES.md) for Firebase-authenticated endpoints.
