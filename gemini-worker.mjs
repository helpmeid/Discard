// Gemini backend starter for Cloudflare Workers. Configure secrets in the Worker, never GitHub.
export default {
 async fetch(request, env) {
  const origin=request.headers.get("Origin")||"";
  const allowed=(env.ALLOWED_ORIGINS||"https://helpmeid.github.io").split(",").map(x=>x.trim()).filter(Boolean);
  const cors=allowed.includes(origin)?{"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization","Cache-Control":"no-store"}:{};
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json",...cors}});
  if(!allowed.includes(origin))return reply({error:"Origin not permitted."},403);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(request.method!=="POST"||new URL(request.url).pathname!=="/chat")return reply({error:"Not found."},404);
  if(!env.GEMINI_API_KEY||!env.DISCARD_AI_TOKEN||env.DISCARD_AI_TOKEN.length<32)return reply({error:"Backend is not configured."},503);
  const token=request.headers.get("Authorization")||"";
  // Separate private access token; the Gemini credential never leaves the server.
  const enc=new TextEncoder(),a=enc.encode(token),b=enc.encode("Bearer "+env.DISCARD_AI_TOKEN);
  let diff=a.length^b.length;for(let i=0;i<b.length;i++)diff|=(a[i]||0)^b[i];if(diff)return reply({error:"Invalid access token."},401);
  try {
   const raw=await request.text();if(raw.length>180000)return reply({error:"Request too large."},413);
   const data=JSON.parse(raw),messages=data.messages;
   if(!Array.isArray(messages)||!messages.length||messages.length>24||messages.some(m=>!m||!["user","model"].includes(m.role)||typeof m.text!=="string"||!m.text.trim()||m.text.length>12000)||messages.at(-1).role!=="user")return reply({error:"Invalid conversation."},400);
   const contents=messages.map(m=>({role:m.role,parts:[{text:m.text}]}));
   const model=env.GEMINI_MODEL||"gemini-4-hydrogen";
   if(!/^gemini-[a-z0-9.-]+$/.test(model))return reply({error:"Invalid backend model."},503);
   const result=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",headers:{"x-goog-api-key":env.GEMINI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({contents,generationConfig:{maxOutputTokens:2048}}),signal:AbortSignal.timeout(60000)});
   if(!result.ok)return reply({error:result.status===429?"Gemini quota reached. Try again later.":result.status===401||result.status===403?"Gemini authentication or access failed. Check the backend configuration.":"Gemini request failed ("+result.status+")."},result.status===429?429:502);
   const json=await result.json(),text=json.candidates?.[0]?.content?.parts?.filter(p=>!p.thought&&typeof p.text==="string").map(p=>p.text).join("\n")||"";
   if(!text)return reply({error:"Gemini did not return a text response."},422);
   return reply({text});
  }catch(e){return reply({error:e instanceof SyntaxError?"Invalid JSON.":"Could not complete Gemini request."},e instanceof SyntaxError?400:502);}
 }
};
