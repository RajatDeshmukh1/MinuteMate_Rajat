Ultimez server

Setup

1. Copy `.env.example` to `.env` and fill in your Cloudinary and AssemblyAI keys.
2. Install dependencies: `cd server && npm install`
3. Run server: `npm run dev` (requires `nodemon`) or `npm start`

Endpoints

- `POST /api/transcribe` - accepts multipart/form-data with field `audio` (file). Returns `{ status, transcript }` when transcription completes.

- `POST /api/google-docs` - accepts JSON `{ title, content }` and creates a Google Doc using a service account. Returns `{ success, documentId, webViewLink }` on success.

Google Docs setup

- Create a Google Cloud service account with the `Documents API` and `Drive API` enabled and download the JSON key.
- Set the service account JSON into the env as a single-line JSON string in `GOOGLE_SERVICE_ACCOUNT_JSON` (or set it in your environment and keep the file out of source control).

Quick run

```
cd server
npm install
# copy .env.example to .env and set keys
npm run dev
```
