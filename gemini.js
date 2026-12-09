(()=>{
"use strict";
const root=document.createElement("section");root.id="geminiRoot";root.className="hidden db-away";
root.innerHTML='<style>#geminiRoot{position:fixed;inset:0;z-index:1100;background:#11151d;color:#e8edf6;display:flex;flex-direction:column;font:15px system-ui,sans-serif;box-sizing:border-box}#geminiRoot.hidden,#geminiRoot.db-away,body:not(.db-ready) #geminiRoot{display:none!important}#geminiRoot .ga-head{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid #303747}#geminiRoot .ga-head strong{font-size:19px;color:#b9c9ff;flex:1}#geminiRoot button{background:#29334a;color:#eef4ff;border:1px solid #414e69;border-radius:9px;padding:9px 14px;cursor:pointer;font:inherit}#geminiRoot button:disabled{opacity:.5;cursor:default}#geminiRoot .ga-messages{flex:1;min-height:0;overflow:auto;padding:20px max(16px,calc((100% - 800px)/2));display:flex;flex-direction:column;gap:14px}#geminiRoot .ga-msg{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;padding:13px 16px;border-radius:14px;background:#202938}#geminiRoot .ga-user{align-self:flex-end;background:#394a77}#geminiRoot .ga-model{align-self:flex-start}#geminiRoot .ga-compose{display:flex;gap:8px;padding:12px max(16px,calc((100% - 800px)/2)) 18px;align-items:flex-end}#geminiRoot textarea,#geminiRoot input{background:#1c2534;border:1px solid #46546f;color:#fff;border-radius:10px;padding:11px;font:inherit;box-sizing:border-box}#geminiRoot textarea{resize:vertical;min-height:56px;max-height:160px;flex:1;min-width:0}#geminiRoot .ga-status{padding:0 20px;color:#b2bfd7;font-size:12px;text-align:center;min-height:20px}#geminiRoot .ga-config{padding:12px 20px;background:#1c2534;display:grid;gap:8px}#geminiRoot .ga-config[hidden]{display:none}#geminiRoot .ga-config input{width:100%}#geminiRoot .ga-config p{margin:0;color:#b2bfd7;font-size:13px}#geminiRoot .ga-copy{display:block;margin-top:8px;padding:4px 8px;font-size:12px}</style><header class="ga-head"><strong>✦ Discard AI</strong><button id="gaNew">New chat</button><button id="gaSettings">Model info</button></header><div class="ga-config"><p>Offline Chromebook mode · 135M parameter AI · Import the official offline AI folder once, with permission on managed devices. Model and runtime files stay on your device. No network calls are made by the AI.</p><input type="file" id="gaPack" webkitdirectory multiple hidden aria-label="Offline AI folder"><button id="gaImport">Import offline AI folder</button><input type="file" id="gaFiles" multiple hidden><button id="gaImportFiles">Select individual pack files</button><button id="gaCopyError">Copy diagnostic</button><button id="gaSave">Start AI</button></div><div class="ga-messages" role="log" aria-live="polite"></div><div class="ga-status" role="status"></div><form class="ga-compose"><textarea placeholder="Message Discard AI…" maxlength="1200" aria-label="Message Discard AI"></textarea><button type="submit">Send</button><button id="gaStop" type="button" hidden>Stop</button></form>';

document.body.append(root);
const $=s=>root.querySelector(s),log=$(".ga-messages"),status=$(".ga-status"),config=$(".ga-config"),input=$("textarea"),send=$("button[type=submit]"),stop=$("#gaStop"),start=$("#gaSave");
let worker=null,workerURL=null,ready=false,loading=false,busy=false,messages=[],request=0,active=0,idleTimer=null,paintFrame=0;
const required=["transformers.min.js","ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.jsep.wasm","config.json","generation_config.json","tokenizer.json","tokenizer_config.json","model_int8.onnx"];
let pack=null,lastDiagnostic="No error recorded.",watchdog=null;
const openPackDB=()=>new Promise((resolve,reject)=>{const req=indexedDB.open("discard-offline-ai",1);req.onupgradeneeded=()=>req.result.createObjectStore("packs");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
async function storedPack(value){
  const db=await openPackDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction("packs",value?"readwrite":"readonly");const store=tx.objectStore("packs");const req=value?store.put(value,"smollm2-int8-v1"):store.get("smollm2-int8-v1");tx.oncomplete=()=>resolve(req.result);tx.onerror=tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
function validatePack(files){
  const map=new Map();for(const f of files){if(required.includes(f.name)){if(map.has(f.name))throw Error("Duplicate "+f.name);map.set(f.name,f);}}
  for(const name of required)if(!map.get(name)?.size)throw Error("Missing "+name);
  if(map.get("model_int8.onnx").size<100000000||map.get("ort-wasm-simd-threaded.jsep.wasm").size<10000000)throw Error("Model or runtime file is incomplete");
  return [...map.values()];
}
let packRestore=Promise.race([storedPack().then(x=>{if(x&&!pack){pack=validatePack(x);statusText("Offline AI pack installed.");}}).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
$("#gaImport").onclick=()=>$("#gaPack").click();
$("#gaImportFiles").onclick=()=>$("#gaFiles").click();
$("#gaCopyError").onclick=async()=>{try{await navigator.clipboard.writeText(lastDiagnostic);statusText("Diagnostic copied.");}catch{statusText(lastDiagnostic);}};
$("#gaPack").onchange=$("#gaFiles").onchange=async e=>{
  if(busy||loading){statusText("Stop the AI before changing packs.");return;}
  try{
    const chosen=validatePack([...e.target.files]);
    for(const name of ["config.json","generation_config.json","tokenizer.json","tokenizer_config.json"])JSON.parse(await chosen.find(f=>f.name===name).text());
    dispose();pack=chosen;
    statusText("Offline AI pack ready. Start AI whenever you are ready.");
    try{await Promise.race([storedPack(pack),new Promise((_,reject)=>setTimeout(()=>reject(Error("storage timeout")),5000))]);statusText("Offline AI installed. Start AI whenever you are ready.");}
    catch{statusText("Pack ready for this session. Browser storage unavailable; re-import after closing.");}
  }catch(err){statusText("Cannot import AI pack: "+err.message);}
  finally{e.target.value="";controls();}
};
function localBrain(){
  let lib=null,engine=null,loading=null,cancel=null,generating=false,packFiles=null,stage="worker start";
  const tell=(kind,data={})=>self.postMessage({kind,...data});
  async function load(){
    if(engine)return engine;if(loading)return loading;
    loading=(async()=>{
      stage="read runtime files";tell("status",{text:"Starting local inference runtime…"});
      if(!packFiles)throw Error("Import the offline AI folder first.");
      const map=new Map(packFiles.map(f=>[f.name,f]));
      const fileURL=(name,type)=>URL.createObjectURL(new Blob([map.get(name)],{type}));
      const runtime=fileURL("transformers.min.js","text/javascript");
      // Emscripten resolves relative assets using import.meta.url. A blob URL
      // cannot be used as a base for relative URLs, even when WASM bytes are supplied.
      // Use an absolute, non-routable local namespace for that base; the fetch
      // handler below serves the matching installed files without network access.
      const moduleName="ort-wasm-simd-threaded.jsep.mjs";
      const moduleSource=(await map.get(moduleName).text()).replace(/\bimport\.meta\.url\b/g,JSON.stringify("https://discard-offline.invalid/runtime/"+moduleName));
      const mjs=URL.createObjectURL(new Blob([moduleSource],{type:"text/javascript"}));
      const wasm=fileURL("ort-wasm-simd-threaded.jsep.wasm","application/wasm");
      // Only local files and blob URLs are allowed; there is no network fallback.
      const originalFetch=self.fetch.bind(self);
      self.fetch=async (input,init)=>{
        const url=typeof input==="string"?input:input instanceof URL?input.href:input.url;
        if(url.startsWith("blob:")||url.startsWith("data:"))return originalFetch(input,init);
        if(url.startsWith("https://discard-offline.invalid/models/")||url.startsWith("https://discard-offline.invalid/runtime/")){
          const name=url.split("/").at(-1).split("?")[0],file=map.get(name);
          if(!file)return new Response(null,{status:404});
          return new Response(file,{headers:{"Content-Length":String(file.size),"Content-Type":name.endsWith(".json")?"application/json":name.endsWith(".wasm")?"application/wasm":"application/octet-stream"}});
        }
        throw Error("Offline AI refused an external resource request.");
      };
      stage="import Transformers.js runtime";lib=await import(runtime);
      lib.env.allowLocalModels=true;
      lib.env.allowRemoteModels=false;
      lib.env.localModelPath="https://discard-offline.invalid/models/";
      lib.env.useBrowserCache=false;
      lib.env.useFSCache=false;
      stage="configure ONNX WASM";lib.env.backends.onnx.wasm.wasmPaths={mjs,wasm};
      lib.env.backends.onnx.wasm.wasmBinary=await map.get("ort-wasm-simd-threaded.jsep.wasm").arrayBuffer();
      lib.env.backends.onnx.wasm.numThreads=1;
      lib.env.backends.onnx.wasm.proxy=false;
      const files=new Map();
      const model="onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";
      stage="load tokenizer and model";engine=await lib.pipeline("text-generation",model,{
        device:"wasm",dtype:"int8",
        progress_callback:p=>{
          if(p.status==="progress"){
            files.set(p.file,{loaded:p.loaded||0,total:p.total||0});
            const totals=[...files.values()].reduce((a,b)=>({loaded:a.loaded+b.loaded,total:a.total+b.total}),{loaded:0,total:0});
            tell("status",{text:"Reading "+(p.file||"AI assets")+" · "+Math.round(p.progress||0)+"%"+(totals.total?" · "+Math.round(totals.loaded/1048576)+" MB received":"")});
          }else if(p.status==="initiate")tell("status",{text:"Preparing "+(p.file||"model")+"…"});
          else if(p.status==="done")tell("status",{text:"Loaded "+(p.file||"AI asset")});
        }
      });
      stage="model ready";tell("ready");return engine;
    })();
    try{return await loading;}finally{loading=null;}
  }
  self.onmessage=async({data:m})=>{
    if(m.kind==="pack"){packFiles=m.files;return;}
    if(m.kind==="stop"){cancel?.interrupt();return;}
    if(m.kind==="load"){try{await load();}catch(e){tell("error",{id:0,text:stage+": "+String(e?.stack||e?.message||e)});}return;}
    if(m.kind!=="generate"||generating)return;
    generating=true;const id=m.id;
    try{
      const ai=await load();stage="prepare prompt";
      // Limit context before allocating the attention cache, including unusual Unicode inputs.
      const history=m.history.map(x=>({...x}));
      const count=()=>{const tokens=ai.tokenizer.apply_chat_template(history,{tokenize:true,add_generation_prompt:true,return_tensor:false});return tokens.length ?? tokens.input_ids?.length ?? tokens.dims?.at(-1) ?? 0;};
      while(history.length>2&&count()>448)history.splice(1,Math.min(2,history.length-2));
      while(count()>448&&history.at(-1).content.length>32)history.at(-1).content=history.at(-1).content.slice(0,Math.floor(history.at(-1).content.length*.75));
      cancel=new lib.InterruptableStoppingCriteria();
      let streamed="";
      const streamer=new lib.TextStreamer(ai.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:part=>{streamed+=part;tell("token",{id,part});}});
      stage="generate tokens";const out=await ai(history,{max_new_tokens:96,do_sample:false,return_full_text:false,repetition_penalty:1.12,streamer,stopping_criteria:[cancel]});
      let answer=out?.[0]?.generated_text;
      if(Array.isArray(answer))answer=answer.at(-1)?.content;
      answer=typeof answer==="string"&&answer.trim()?answer.trim():streamed.trim();
      tell("done",{id,answer});
    }catch(e){tell("error",{id,text:stage+": "+String(e?.stack||e?.message||e)});}
    finally{generating=false;cancel=null;}
  };
}
function statusText(t){status.textContent=t;}
function render(){
  log.replaceChildren();
  if(!messages.length){const el=document.createElement("div");el.className="ga-msg";el.textContent="✦ Welcome to Discard AI. Ask a question, brainstorm ideas, or start a conversation. This small local model can make mistakes.";log.append(el);}
  for(const m of messages){
    const el=document.createElement("div");el.className="ga-msg ga-"+(m.role==="assistant"?"model":"user");
    const body=document.createElement("div");body.textContent=m.content||(m.pending?"Thinking…":"");el.append(body);
    if(m.role==="assistant"&&m.content&&!m.pending){const b=document.createElement("button");b.className="ga-copy";b.textContent="Copy";b.onclick=async()=>{try{await navigator.clipboard.writeText(m.content);b.textContent="Copied";}catch{b.textContent="Copy unavailable";}};el.append(b);}
    log.append(el);
  }
  log.scrollTop=log.scrollHeight;
}
function controls(){send.disabled=busy;start.disabled=loading||ready;start.textContent=ready?"AI ready":loading?"Loading…":"Start AI";stop.hidden=!busy&&!loading;}
function dispose(){
  clearTimeout(idleTimer);idleTimer=null;clearTimeout(watchdog);watchdog=null;
  if(worker)worker.terminate();if(workerURL)URL.revokeObjectURL(workerURL);
  worker=null;workerURL=null;ready=false;loading=false;
}
function scheduleIdle(){
  clearTimeout(idleTimer);idleTimer=null;
  if(ready&&!busy&&!loading)idleTimer=setTimeout(()=>{if(!busy&&!loading){dispose();controls();statusText("AI sleeping to save RAM. Send a message to wake it.");}},90000);
}
function fail(reason,id){
  if(id&&id!==active)return;
  lastDiagnostic="Discard AI 6.3.12 | "+String(reason).slice(0,2500);dispose();
  loading=false;busy=false;active=0;
  if(messages.at(-1)?.pending){messages.pop();const last=messages.at(-1);if(last?.role==="user"){input.value=last.content;messages.pop();}}
  render();controls();config.hidden=false;
  statusText("AI could not finish. "+String(reason).slice(0,220)+" · Check the offline pack and device memory.");
}
function armWatchdog(){clearTimeout(watchdog);watchdog=setTimeout(()=>fail("No response from the AI worker for 180 seconds. The device may be low on memory."),180000);}
function ensure(){
  if(worker)return;
  if(!pack)throw Error("Import the offline AI folder first.");
  try{
    workerURL=URL.createObjectURL(new Blob(["("+localBrain.toString()+")();"],{type:"text/javascript"}));
    worker=new Worker(workerURL,{type:"module",name:"discard-local-ai"});
    worker.postMessage({kind:"pack",files:pack});
    worker.onmessage=({data:m})=>{
      if(m.kind==="status"){statusText(m.text);armWatchdog();return;}
      if(m.kind==="ready"){clearTimeout(watchdog);watchdog=null;if(busy)armWatchdog();ready=true;loading=false;config.hidden=true;controls();statusText(busy?"Generating on your device…":"Local AI ready · low-memory mode");scheduleIdle();return;}
      if(m.kind==="error"){fail(m.text,m.id);return;}
      if(m.id!==active)return;
      const last=messages.at(-1);
      if(m.kind==="token"&&last?.pending){armWatchdog();last.content+=m.part;if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;const current=messages.at(-1);if(current?.pending){const body=log.lastElementChild?.firstElementChild;if(body){body.textContent=current.content;log.scrollTop=log.scrollHeight;}}});}
      if(m.kind==="done"){
        if(!last?.pending)return;
        last.content=(m.answer||last.content).trim();
        if(!last.content){fail("The model returned no text.",m.id);return;}
        clearTimeout(watchdog);watchdog=null;last.pending=false;busy=false;active=0;render();controls();statusText("Local AI ready · low-memory mode");scheduleIdle();
      }
    };
    worker.onerror=e=>{e.preventDefault();fail(e.message||"This browser could not start the local AI worker.");};
  }catch(e){dispose();throw e;}
}
async function beginLoad(){
  await packRestore;
  if(ready||loading)return;
  try{ensure();loading=true;controls();statusText("Starting local AI…");armWatchdog();worker.postMessage({kind:"load"});}
  catch(e){fail(e.message);}
}
start.onclick=beginLoad;
$("#gaSettings").onclick=()=>{config.hidden=!config.hidden;};
function cancelRun(){
  if(!busy&&!loading)return;
  const last=messages.at(-1);
  if(last?.pending){last.pending=false;if(!last.content){messages.pop();const prev=messages.at(-1);if(prev?.role==="user"){input.value=prev.content;messages.pop();}}}
  // Termination also interrupts model initialization and a long WASM inference call.
  dispose();active=0;busy=false;render();controls();config.hidden=false;statusText("Stopped. Start or send again to reload cached assets.");
}
stop.onclick=cancelRun;
$("#gaNew").onclick=()=>{cancelRun();messages=[];input.value="";render();statusText(ready?"Local AI ready":"New chat. Send a message to start.");};
$(".ga-compose").onsubmit=async e=>{
  e.preventDefault();await packRestore;const prompt=input.value.trim();if(!prompt||busy)return;
  try{
    ensure();clearTimeout(idleTimer);busy=true;active=++request;if(!ready)loading=true;
    messages.push({role:"user",content:prompt});if(messages.length>40)messages.splice(0,messages.length-39);input.value="";
    const history=[{role:"system",content:"You are Discard AI, a helpful assistant. Give clear, concise answers. If uncertain, say so."},...messages.filter(x=>!x.pending).slice(-3).map(x=>({role:x.role,content:x.content.slice(0,x===messages.at(-1)?1200:320)}))];
    // Keep the history starting on a user turn.
    if(history[1]?.role==="assistant")history.splice(1,1);
    messages.push({role:"assistant",content:"",pending:true});render();controls();
    statusText(ready?"Generating on your device…":"Loading the local model before answering…");
    armWatchdog();worker.postMessage({kind:"generate",id:active,history});
  }catch(err){fail(err.message);}
};
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$(".ga-compose").requestSubmit();}});
const launch=document.createElement("button");launch.id="hubPlayGemini";launch.type="button";launch.hidden=true;document.body.append(launch);
launch.onclick=()=>{root.classList.remove("hidden");window.discardBrowserTabs?.open("gemini");if(!ready)config.hidden=false;packRestore.then(()=>{if(!pack)statusText("Import the offline AI folder to begin. The model is not bundled with Discard.");else if(!ready&&!loading)beginLoad();});};
window.openDiscardGemini=()=>launch.click();
function releaseWhenAway(){
  if(!worker)return;
  if(busy||loading)cancelRun();else dispose();
  controls();statusText("AI unloaded to save RAM. Send a message to resume.");
}
new MutationObserver(()=>{if(root.classList.contains("db-away")||root.classList.contains("hidden"))releaseWhenAway();}).observe(root,{attributes:true,attributeFilter:["class"]});
document.addEventListener("visibilitychange",()=>{if(document.hidden)releaseWhenAway();});
const chat=document.getElementById("chatView");
if(chat)new MutationObserver(()=>{if(chat.classList.contains("hidden")){dispose();active=0;busy=false;messages=[];input.value="";render();controls();config.hidden=false;root.classList.add("hidden");statusText("");}}).observe(chat,{attributes:true,attributeFilter:["class"]});
render();controls();
})();
