# AI Meeting Assistant

Record or upload a meeting and see who said what, what was decided, and who promised to do it. Click any line to hear that moment.

## Two ways to run it

**In the browser (default build).** Speech recognition (Whisper base) and speaker recognition (pyannote segmentation and WeSpeaker voice prints) run on your device, so the recording is never uploaded. The model downloads once. The summary and tasks are picked out by plain rules, so they only contain things that were said.

**With the backend.** FastAPI with Whisper, Pyannote for telling speakers apart, and a Transformers model for the summary. Set `VITE_API_URL` when building the frontend to use it.

## What it does

- Record from the microphone with live captions, drop in a file, or try the sample
- Tells speakers apart and shows how long each one talked. Name them once and the names appear everywhere
- "I will send it" goes to whoever said it, and decisions are listed on their own
- Sends promises and decisions to [Meenmora](https://github.com/Sxashank/meenmora), my memory app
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

Import the repository in Vercel and set the root directory to `frontend`. No environment variables are needed, except `VITE_MEENMORA_URL` if you want the direct link.

## How accurate is it?

Measured with `scripts/measure.mjs` on a 72-second test meeting with three voices, where the true script is known:

| Recording | Speaking time given to the right person | Words wrong |
|---|---|---|
| Clean | 98.7% | 2.0% |
| With added noise and echo | 97.5% | 3.3% |

These are computer-made voices taking turns. Real rooms, people talking over each other and similar voices will be harder.

## Sending to Meenmora

Set `VITE_MEENMORA_URL` to your Meenmora address when building. The notes travel after the `#` in the link, which browsers don't send to any server, and Meenmora asks before saving. Without it, you get a file to bring in.

## Limits

It can mishear names, and people talking at once are given to one speaker. Live captions are rough; the final notes use the whole recording. Long recordings take longer on phones.

Made by Sai Shashank.
