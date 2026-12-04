import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {analyze, InputError, ollamaSelector} from "../src/agents.js";
import {makeServer} from "../src/server.js";

async function listen(server,t) {
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return "http://127.0.0.1:"+server.address().port;
}
test("local specialists preserve evidence across overlapping categories", async()=>{
  const brief=await analyze("A: We agreed we will ship.\r\n\r\nB: When?\nC: Hello.");
  assert.equal(brief.lineCount,3);
  assert.deepEqual(brief.decisions,brief.actions);
  assert.deepEqual(brief.questions,[{id:2,text:"B: When?"}]);
});
test("input boundaries",async()=>{
  for(const input of [null,"  ","x".repeat(30001),Array(401).fill("ok").join("\n")])
    await assert.rejects(analyze(input),InputError);
  assert.equal((await analyze("x".repeat(30000))).lineCount,1);
});
test("model specialists use separate roles and validate returned references",async t=>{
  const roles=new Set();
  let invalid=false;
  const base=await listen(createServer(async(req,res)=>{
    let body="";
    for await(const part of req) body+=part;
    const data=JSON.parse(body);
    roles.add(data.messages[0].content);
    assert.equal(data.model,"test-model");
    res.end(JSON.stringify({message:{content:JSON.stringify({ids:invalid?[99]:[1,1]})}}));
  }),t);
  const select=ollamaSelector("test-model",base);
  const brief=await analyze("Quoted source",select);
  assert.equal(roles.size,3);
  assert.deepEqual(brief.actions,[{id:1,text:"Quoted source"}]);
  invalid=true;
  await assert.rejects(analyze("Quoted source",select),/invalid evidence/);
});
test("HTTP routes, invalid bodies, and model failures",async t=>{
  const base=await listen(makeServer(async()=>{throw new Error("private details");}),t);
  const post=(body,type="application/json")=>fetch(base+"/api/brief",{method:"POST",headers:{"Content-Type":type},body});
  assert.equal((await fetch(base+"/")).status,200);
  assert.equal((await fetch(base+"/missing")).status,404);
  assert.equal((await fetch(base+"/api/brief")).status,405);
  assert.equal((await post("x","text/plain")).status,415);
  assert.equal((await post("{")).status,400);
  assert.equal((await post("{}",)).status,400);
  assert.equal((await post("x".repeat(192001))).status,413);
  const response=await post(JSON.stringify({transcript:"hello"}));
  assert.equal(response.status,503);
  assert.doesNotMatch(await response.text(),/private details/);
});
