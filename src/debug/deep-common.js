/* No persistence: a keyed, truncated HMAC fingerprint lets GitHub pair request/header/body reports.
 * Key derivation is domain-separated and local to one invocation; neither key nor raw URL is uploaded. */
function appleOneDeepUtf8(value){
 const s=encodeURIComponent(String(value)).replace(/%([0-9A-F]{2})/g,(_,v)=>String.fromCharCode(parseInt(v,16)));
 return Array.from(s,c=>c.charCodeAt(0));
}
function appleOneDeepSHA256(bytes){
 const k=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 let h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const b=Array.from(bytes),n=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);
 for(let i=7;i>=0;i--)b.push(Math.floor(n/Math.pow(256,i))&255);
 const r=(v,n)=>(v>>>n)|(v<<(32-n));
 for(let i=0;i<b.length;i+=64){
  const w=new Uint32Array(64);
  for(let j=0;j<16;j++)w[j]=(b[i+j*4]<<24)|(b[i+j*4+1]<<16)|(b[i+j*4+2]<<8)|b[i+j*4+3];
  for(let j=16;j<64;j++){const x=w[j-15],y=w[j-2];w[j]=(w[j-16]+(r(x,7)^r(x,18)^(x>>>3))+w[j-7]+(r(y,17)^r(y,19)^(y>>>10)))>>>0;}
  let [a,c,d,e,f,g,q,z]=h;
  for(let j=0;j<64;j++){
   const t1=(z+(r(f,6)^r(f,11)^r(f,25))+((f&g)^((~f)&q))+k[j]+w[j])>>>0;
   const t2=((r(a,2)^r(a,13)^r(a,22))+((a&c)^(a&d)^(c&d)))>>>0;
   z=q;q=g;g=f;f=(e+t1)>>>0;e=d;d=c;c=a;a=(t1+t2)>>>0;
  }
  h=h.map((v,j)=>(v+[a,c,d,e,f,g,q,z][j])>>>0);
 }
 return h.flatMap(v=>[v>>>24,(v>>>16)&255,(v>>>8)&255,v&255]);
}
function appleOneDeepHMAC(key,data){
 let b=Array.from(key);if(b.length>64)b=appleOneDeepSHA256(b);while(b.length<64)b.push(0);
 const inner=appleOneDeepSHA256(b.map(v=>v^0x36).concat(data));
 return appleOneDeepSHA256(b.map(v=>v^0x5c).concat(inner));
}
function appleOneDeepFingerprint(token,value){
 const key=appleOneDeepHMAC(appleOneDeepUtf8(token),appleOneDeepUtf8("AppleOne/DeepTrace/key/v1"));
 return appleOneDeepHMAC(key,appleOneDeepUtf8(value)).slice(0,16).map(v=>v.toString(16).padStart(2,"0")).join("");
}
function appleOneDeepArgs(input){
 if(typeof input==="string"&&/^\s*\{/.test(input)){try{input=JSON.parse(input);}catch(_){}}
 if(input&&typeof input==="object"&&!Array.isArray(input))return input;
 const result={};
 if(typeof input==="string")for(const pair of input.replace(/^\?/,"").split("&")){
  const i=pair.indexOf("=");if(i<0)continue;
  try{result[decodeURIComponent(pair.slice(0,i))]=decodeURIComponent(pair.slice(i+1).replace(/\+/g," ")).replace(/"/g,"");}catch(_){}
 }
 return result;
}
function appleOneDeepEnabled(v){return v===true||String(v).trim().toLowerCase()==="true";}
function appleOneDeepStatus(v){const m=String(v??"").match(/^(?:HTTP\/[\d.]+\s+)?([1-5]\d\d)(?:\s|$)/);return m?Number(m[1]):undefined;}
function appleOneDeepHeader(headers,name){for(const [k,v] of Object.entries(headers||{}))if(k.toLowerCase()===name)return String(v??"");return "";}
function appleOneDeepTrace(req,res,stage,token,at=Date.now()){
 const raw=typeof req?.url==="string"?req.url:"";
 if(raw.length>16384)return;
 // Limit scope to existing Apple CDN hosts and paths, never credentials/DRM endpoints.
 const u=raw.match(/^https?:\/\/((?:hls(?:-svod)?|play(?:-edge)?(?:-cdn)?)\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)(?::\d{1,5})?(\/[^?#]*)(\?[^#]*)?(?:#.*)?$/i);
 if(!u)return;
 const host=u[1].toLowerCase(),path=u[2],query=u[3]||"",method=String(req?.method||"GET").toUpperCase();
 if(/\/appleai-v6\//i.test(path)||!/^(GET|HEAD)$/.test(method)||/\/(?:license|licence|fairplay|key|keys|certificate|cert)(?:[/.]|$)|\.(?:key|cer|crt)$/i.test(path))return;
 if(!/^(?:hls(?:-svod)?\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)$/.test(host)&&!/\/hls\/workout\//i.test(path))return;
 const range=appleOneDeepHeader(req?.headers,"range"),rangeMatch=range.match(/^bytes=(\d{0,12})-(\d{0,12})$/i);
 const media=/\.(?:m4s|mp4|m4v|m4a|aac|ts|cmfv|cmfa|m4f|mov)$/i.test(path),playlist=/\.m3u8$/i.test(path),subtitle=/\.(?:webvtt|vtt)$/i.test(path);
 const unknown=/\/itunes-assets\//i.test(path)&&!(/\.[a-z0-9]{1,8}$/i.test(path));
 if(!playlist&&!subtitle&&!media&&!range&&!unknown)return;
 const kind=playlist?(/subtitle|\/stream\/|[?&]subtype=/i.test(path+query)?"subtitle-playlist":/\/hls\/workout\/playlist\.m3u8$/i.test(path)?"workout-master":"media-playlist"):subtitle?"subtitle":media||range?"media":"asset";
 const ct=appleOneDeepHeader(res?.headers,"content-type").toLowerCase(),contentKind=ct.startsWith("video/")?"video":ct.startsWith("audio/")?"audio":ct.includes("mpegurl")?"playlist":ct.includes("vtt")?"subtitle":ct.startsWith("application/octet-stream")?"binary":"unknown";
 const s=appleOneDeepStatus(res?.statusCode??res?.status),len=appleOneDeepHeader(res?.headers,"content-length"),cr=appleOneDeepHeader(res?.headers,"content-range");
 // Exact normalized URL (including query) & Range only enter HMAC locally; never emitted.
 const fingerprint=appleOneDeepFingerprint(token,method+"\n"+host+path+query+"\n"+range);
 const selected=playlist||subtitle||parseInt(fingerprint.slice(0,2),16)%8===0;
 const err=s!==undefined&&s>=400;
 const t={fingerprint,stage,at,host,kind,method,selected,sampleRate:playlist||subtitle?1:8,rangeRequested:!!range};
 if(rangeMatch){if(rangeMatch[1])t.rangeStart=Number(rangeMatch[1]);if(rangeMatch[2])t.rangeEnd=Number(rangeMatch[2]);}
 if(stage!=="request"){
  t.status=s;t.contentKind=contentKind;t.errorResponse=err;
  if(/^\d{1,12}$/.test(len))t.contentLength=Number(len);
  const m=cr.match(/^bytes (\d{1,12})-(\d{1,12})\/(\d{1,12}|\*)$/i);
  if(m){t.responseRangeStart=Number(m[1]);t.responseRangeEnd=Number(m[2]);if(m[3]!=="*")t.resourceLength=Number(m[3]);}
 }
 return t;
}
