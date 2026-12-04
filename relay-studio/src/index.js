import {makeServer} from "./server.js";
import {ollamaSelector} from "./agents.js";
const {OLLAMA_MODEL, OLLAMA_URL="http://127.0.0.1:11434", PORT="4173", HOST="127.0.0.1"} = process.env;
const server = makeServer(OLLAMA_MODEL ? ollamaSelector(OLLAMA_MODEL, new URL(OLLAMA_URL)) : undefined);
server.listen(Number(PORT), HOST, () => console.log(`Relay Studio listening on http://${HOST}:${server.address().port}`));
for (const event of ["SIGTERM","SIGINT"]) process.once(event, () => server.close());
