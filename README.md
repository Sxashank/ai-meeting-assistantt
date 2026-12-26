# AI Meeting Assistant

Record or upload a meeting and get a transcript, a short summary, and a list of who promised to do what. Click any line to hear that moment.

## Two ways to run it

**In the browser (default build).** Speech recognition (Whisper base) runs on your device, so the recording is never uploaded. The model downloads once. The summary and tasks are picked out by plain rules, so they only contain things that were said.

**With the backend.** FastAPI with Whisper, Pyannote for telling speakers apart, and a Transformers model for the summary. Set `VITE_API_URL` when building the frontend to use it.

## What it does

- Record from the microphone, drop in a file, or try the sample
- Summary lines and tasks jump to the moment they came from
- Tick tasks off, filter them by person, or find the ones given to you
- Search the transcript, and follow along as it plays
- Copy, download or share the notes
- Past meetings are kept in your browser only

## Run it

Browser only:

```bash
cd frontend
npm install
npm run dev
```

With the backend (needs Python 3.10+ and FFmpeg, and a Hugging Face token if you want speakers separated):

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Then start the frontend with `VITE_API_URL=http://127.0.0.1:8000` in `frontend/.env.local`.

## Tests

```bash
cd frontend && npm test
```

## Deploy

Import the repository in Vercel and set the root directory to `frontend`. No environment variables are needed.

## Limits

The browser version does not separate speakers, and it can mishear names. Long recordings take longer on phones.

Made by Sai Shashank.
