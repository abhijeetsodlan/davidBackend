# davidBackend

Node.js + Express backend setup for the David project.

## Run locally

1. Copy `.env.example` to `.env`
2. Install packages: `npm install`
3. Run in dev mode: `npm run dev`
4. Run in production mode: `npm start`

## Endpoints

- `GET /` - backend status message
- `GET /api/health` - health check with timestamp
- `POST /v1/i18n/translate-array` - translates keyed UI arrays
- `POST /v1/i18n/translate-text` - translates chat text

### `POST /v1/i18n/translate-array`

Request body:

```json
{
  "source_lang": "en",
  "target_lang": "es",
  "items": [
    { "key": "INCIDENT_BULLYING", "text": "Bullying" }
  ]
}
```

Response body:

```json
{
  "items": [
    { "key": "INCIDENT_BULLYING", "text": "Acoso escolar" }
  ],
  "cache_ttl_seconds": 0
}
```

### `POST /v1/i18n/translate-text`

Request body:

```json
{
  "source_lang": "auto",
  "target_lang": "es",
  "text": "I need help now."
}
```

Response body:

```json
{
  "text": "Necesito ayuda ahora."
}
```

Notes:
- `items[].key` is mandatory.
- Set `TRANSLATION_API_URL` in `.env` with your provider endpoint.
- No local translation values are hardcoded or stored in memory/database in this service.
