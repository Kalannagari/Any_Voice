import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { analyze, InputError } from "./agents.js";

const assets = new Map([
  ["/", ["index.html","text/html"]], ["/app.js", ["app.js","text/javascript"]],
  ["/style.css", ["style.css","text/css"]]
]);
const files = new Map(await Promise.all([...assets].map(async ([path,[name,type]]) =>
  [path,{type,body:await readFile(new URL("../public/"+name, import.meta.url))}])));

export function makeServer(select, capacity = 4) {
  let running = 0;
  return createServer({requestTimeout:30000,headersTimeout:15000}, async (req,res) => {
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    function json(status, value) {
      res.writeHead(status, {"Content-Type":"application/json; charset=utf-8"});
      res.end(JSON.stringify(value));
    }
    const path = req.url.split("?")[0];
    if (req.method === "GET" && files.has(path)) {
      const {body,type} = files.get(path);
      res.writeHead(200,{"Content-Type":type+"; charset=utf-8"}); return res.end(body);
    }
    if (req.method === "GET" && path === "/health") return json(200,{status:"ok",engine:select?"Model agents":"Local rules"});
    if (path !== "/api/brief") return json(404,{error:"Page not found."});
    if (req.method !== "POST") {res.setHeader("Allow","POST"); return json(405,{error:"Use POST."});}
    if (req.headers["content-type"]?.split(";")[0] !== "application/json") return json(415,{error:"Send JSON."});
    if (running >= capacity) return json(429,{error:"Studio is busy. Try again shortly."});
    running++;
    const controller = new AbortController();
    res.once("close", () => controller.abort());
    try {
      let size = 0;
      const parts = [];
      for await (const part of req) {
        size += part.length;
        if (size > 192000) return json(413,{error:"Transcript payload too large."});
        parts.push(part);
      }
      let data;
      try {data = JSON.parse(Buffer.concat(parts).toString());}
      catch {throw new InputError("Invalid JSON.");}
      const result = await analyze(data?.transcript, select, AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]));
      json(200,result);
    } catch (err) {
      if (!res.destroyed) json(err instanceof InputError ? 400 : 503, {error:err instanceof InputError ? err.message : "Analysis unavailable. Check the configured model and retry."});
    } finally {controller.abort(); running--;}
  });
}
