# Relay Studio

A transcript review workspace for Any Voice. Paste a conversation, run three specialists, inspect their evidence, and export the brief as Markdown. Each finding quotes the source. Line IDs count nonempty transcript lines. The workspace accepts pasted text independently of the Android app.

## Run locally

Requires Node.js 22 or later. From the repository root:

```sh
cd relay-studio
npm start
```

Open http://localhost:4173. Choose **Load sample**, then **Generate brief**. Edits clear the previous brief. Reloading the page clears the transcript.

## Analysis engines

The default **Local rules** engine uses English phrase matching. It can miss implied commitments or match negated statements. Review the quoted evidence before using a brief.

For **Model agents**, run an Ollama server with a chat model installed. Set `OLLAMA_MODEL` to its installed name before starting Relay Studio. `OLLAMA_URL` defaults to `http://127.0.0.1:11434`. Each specialist receives the transcript and its own goal. The coordinator runs them concurrently, validates source IDs, removes duplicate selections within each group, and restores source order. A model failure makes the run retryable from the workspace.

PowerShell example with an installed model:

```powershell
$env:OLLAMA_MODEL = 'qwen2.5:7b'
npm start
```

Relay Studio keeps transcripts in memory for the request. Model mode sends them to the configured Ollama server. Review that server’s retention and access settings when handling sensitive transcripts.

## Structure

- `src/agents.js` defines the specialists, coordinator, input limits, and model adapter.
- `src/server.js` serves the workspace and HTTP API.
- `src/index.js` reads configuration and handles shutdown.
- `public/` contains the responsive interface.
- `test/` covers evidence mapping, input limits, HTTP behavior, and the model adapter.

## Operations

Run `npm test` for the test suite. CI runs the suite and builds the container on changes to Relay Studio.

```sh
docker build -t relay-studio .
docker run --rm -p 127.0.0.1:4173:4173 relay-studio
```

`HOST` defaults to loopback and `PORT` to 4173. The container listens on all interfaces. For shared hosting, put an authenticated HTTPS reverse proxy in front of the service and restrict direct access to the application port. Set the container's `OLLAMA_URL` to an address reachable from inside the container when using model agents.

`GET /health` reports process health and the selected engine. `POST /api/brief` accepts JSON with a `transcript` string up to 30,000 UTF-16 code units and 400 nonempty lines. The response includes `engine`, `lineCount`, and arrays of `{id,text}` under `decisions`, `actions`, and `questions`. The server allows four concurrent analysis requests and limits model calls to 90 seconds.
