/* Stateless Fitness subtitle routing. Only the explicit Apple CDN allowlist is fetchable.
 * No URL, signed query, cookie, media body, or credentials are sent to a third party by this router. */
const FITNESS_LOCAL_HOST="fitness-subtitles.invalid";
const FITNESS_LOCAL_ORIGIN="https://"+FITNESS_LOCAL_HOST;
function fitnessHttpsParts(value){
 if(typeof value!=="string"||value.length>16384||/[\u0000-\u0020\u007f\\"#]/.test(value))return null;
 const m=value.match(/^https:\/\/([a-z0-9.-]+)(\/[^?]*)?(\?.*)?$/i);
 if(!m)return null;
 return {host:m[1].toLowerCase(),origin:"https://"+m[1],path:m[2]||"/",query:m[3]||""};
}
function fitnessCdnURL(value,kind){
 const p=fitnessHttpsParts(value);
 if(!p||!/^hls(?:-svod)?\.itunes\.apple\.com$/.test(p.host)||!/^\/itunes-assets\//i.test(p.path))return false;
 // Reject ambiguous encoded path separators / traversal, never normalize an absolute signed URL.
 if(/(?:^|\/)\.\.?($|\/)|%2e|%2f|%5c/i.test(p.path))return false;
 if(kind==="master")return /\.m3u8$/i.test(p.path);
 if(kind==="playlist")return /(?:^|[\/_-])subtitles?(?:[_\/-]|\.)[^/]*\.m3u8$/i.test(p.path)||/(?:^|[\/_-])subtitles?\.m3u8$/i.test(p.path);
 if(kind==="vtt")return /\.(?:webvtt|vtt)$/i.test(p.path);
 return false;
}
function fitnessResolveURI(uri,base){
 if(typeof uri!=="string"||!uri||uri.length>16384||/[\u0000-\u0020\u007f\\"#]/.test(uri)||/\{\$/.test(uri))return null;
 if(/^https:\/\//i.test(uri))return fitnessHttpsParts(uri)?uri:null;
 if(/^[a-z][a-z0-9+.-]*:/i.test(uri))return null;
 const b=fitnessHttpsParts(base);if(!b)return null;
 if(uri.startsWith("//")){const a="https:"+uri;return fitnessHttpsParts(a)?a:null;}
 if(uri.startsWith("?"))return b.origin+b.path+uri;
 const q=uri.indexOf("?"),raw=q<0?uri:uri.slice(0,q),query=q<0?"":uri.slice(q);
 const joined=raw.startsWith("/")?raw:b.path.slice(0,b.path.lastIndexOf("/")+1)+raw;
 const parts=joined.split("/"),clean=[];
 for(const p of parts){if(p===".")continue;if(p===".."){if(clean.length>1)clean.pop();continue;}clean.push(p);}
 const absolute=b.origin+(clean.join("/")||"/")+query;
 return fitnessHttpsParts(absolute)?absolute:null;
}
function fitnessLocalURL(kind,upstream){
 if(!fitnessCdnURL(upstream,kind))return null;
 const u=FITNESS_LOCAL_ORIGIN+"/v1/"+kind+(kind==="playlist"?".m3u8":".webvtt")+"?u="+encodeURIComponent(upstream);
 return u.length<=32768?u:null;
}
function fitnessDecodeLocal(url){
 if(typeof url!=="string"||url.length>32768)return null;
 const m=url.match(/^https:\/\/fitness-subtitles\.invalid\/v1\/(playlist\.m3u8|vtt\.webvtt)\?u=([^&#]+)$/i);
 if(!m)return null;
 const kind=m[1].toLowerCase()==="playlist.m3u8"?"playlist":"vtt";
 let upstream;try{upstream=decodeURIComponent(m[2]);}catch(_){return null;}
 if(!fitnessCdnURL(upstream,kind))return null;
 return {kind,upstream};
}
function fitnessHlsLines(body){
 if(typeof body!=="string"||body.length>2000000||!/^\uFEFF?#EXTM3U(?:\r?\n|$)/.test(body))return null;
 return body.split(/(\r\n|\n|\r)/);
}
// Parse HLS attribute lists without matching comma-separated strings inside quotes.
function fitnessAttributes(line){
 const colon=line.indexOf(":");if(colon<0)return null;
 const values={},re=/([A-Z0-9-]+)=(?:"([^"\r\n]*)"|([^,\r\n]+))/gy;
 let pos=colon+1;
 while(pos<line.length){
  re.lastIndex=pos;const m=re.exec(line);if(!m||Object.prototype.hasOwnProperty.call(values,m[1]))return null;
  const quoted=m[2]!==undefined,value=quoted?m[2]:m[3],start=pos+m[1].length+1+(quoted?1:0);
  values[m[1]]={value,start,end:start+value.length,quoted};
  pos=re.lastIndex;if(pos===line.length)break;if(line[pos]!==",")return null;pos++;
  if(pos===line.length)return null;
 }
 return values;
}
function fitnessEnglish(attrs){
 const lang=attrs.LANGUAGE?.value||"";
 return lang?/^en(?:-[a-z0-9]+)*$/i.test(lang):/^English(?:\b|$)/i.test(attrs.NAME?.value||"");
}
function fitnessReplaceAttr(line,attr,value){return line.slice(0,attr.start)+value+line.slice(attr.end);}
function fitnessRewriteMaster(body,base,rebased=false){
 const lines=fitnessHlsLines(body);if(!lines)return {ok:false,reason:"invalid-master"};
 if(!lines.some(l=>l.startsWith("#EXT-X-STREAM-INF:"))||lines.some(l=>l.startsWith("#EXTINF:")))return {ok:false,reason:"not-master"};
 if(lines.some(l=>/^#EXT-X-(?:DEFINE|CONTENT-STEERING):/.test(l)))return {ok:false,reason:"unsupported-master"};
 let changed=0,english=0,equivalent=0,subtitleTracks=0;
 for(let i=0;i<lines.length;i+=2){
  const line=lines[i];if(!line)continue;
  if(line.startsWith("#EXT-X-MEDIA:")){
   const a=fitnessAttributes(line);if(!a)return {ok:false,reason:"invalid-attributes"};
   if(a.TYPE?.value==="SUBTITLES"){
    subtitleTracks++;
    if(fitnessEnglish(a)){english++;
     if(a.URI?.quoted){
      const original=fitnessResolveURI(a.URI.value,base),target=fitnessLocalURL("playlist",original);
      if(target){lines[i]=fitnessReplaceAttr(line,a.URI,target);changed++;continue;}
     }
    }
   }
  }
  if(!rebased)continue; // native 200: every non-target byte stays identical.
  // A synthesized redirect response changes the resolution base. Preserve effective
  // destinations by absolutizing only safe relative URI lines / attributes; never
  // touch absolute DRM/other URIs. Abort if an unsupported relative URI is present.
  if(!line.startsWith("#")){
   if(/^[a-z][a-z0-9+.-]*:/i.test(line))continue;
   const absolute=fitnessResolveURI(line,base);if(!absolute)return {ok:false,reason:"unsafe-rebase"};
   lines[i]=absolute;equivalent++;continue;
  }
  if(!/^#EXT-X-/.test(line)||!/(?:^|[:,])(?:URI|SERVER-URI)=/.test(line))continue;
  const a=fitnessAttributes(line);if(!a)return {ok:false,reason:"invalid-attributes"};
  const replacements=[];
  for(const [key,attr] of Object.entries(a)){
   if(!/(?:^|-)URI$/.test(key)||/^[a-z][a-z0-9+.-]*:/i.test(attr.value))continue;
   if(!attr.quoted||!["#EXT-X-MEDIA","#EXT-X-I-FRAME-STREAM-INF","#EXT-X-IMAGE-STREAM-INF","#EXT-X-SESSION-DATA"].includes(line.slice(0,line.indexOf(":"))))return {ok:false,reason:"unsupported-relative-tag"};
   const absolute=fitnessResolveURI(attr.value,base);if(!absolute)return {ok:false,reason:"unsafe-rebase"};
   replacements.push([attr,absolute]);
  }
  for(const [attr,absolute] of replacements.sort((a,b)=>b[0].start-a[0].start)){lines[i]=fitnessReplaceAttr(lines[i],attr,absolute);equivalent++;}
 }
 if(!changed)return {ok:false,reason:"no-english-subtitle",subtitleTracks,english};
 return {ok:true,body:lines.join(""),changed,english,subtitleTracks,equivalent};
}
function fitnessRewriteSubtitlePlaylist(body,base){
 const lines=fitnessHlsLines(body);if(!lines)return {ok:false,reason:"invalid-playlist"};
 // Allow ordinary full-file WebVTT only; byte ranges, encryption, LL-HLS,
 // init maps, variable substitution and URI-bearing tags stay on Apple's origin.
 if(lines.some(l=>/^#EXT-X-(?:STREAM-INF|MEDIA:|KEY:|SESSION-KEY:|MAP:|BYTERANGE:|PART:|PART-INF:|PRELOAD-HINT:|RENDITION-REPORT:|DEFINE:|CONTENT-STEERING:|I-FRAME|SKIP:|GAP(?:$|:))/.test(l)||/^#EXT[^\r\n]*\bURI=/.test(l)))return {ok:false,reason:"unsupported-playlist"};
 let changed=0,pending=false;
 for(let i=0;i<lines.length;i+=2){
  const l=lines[i];if(!l)continue;
  if(l.startsWith("#EXTINF:")){if(pending)return {ok:false,reason:"invalid-segments"};pending=true;continue;}
  if(l.startsWith("#"))continue;
  if(!pending)return {ok:false,reason:"invalid-segments"};
  const original=fitnessResolveURI(l,base),target=fitnessLocalURL("vtt",original);
  if(!target)return {ok:false,reason:"not-webvtt"};
  lines[i]=target;changed++;pending=false;
 }
 if(!changed||pending)return {ok:false,reason:"empty-or-invalid"};
 return {ok:true,body:lines.join(""),changed};
}
function fitnessHeaderValue(headers,name){
 for(const [k,v] of Object.entries(headers||{}))if(k.toLowerCase()===name)return v;
 return undefined;
}
function fitnessRepresentationHeaders(original,type){
 const omit=new Set(["content-type","content-length","content-encoding","transfer-encoding","content-md5","digest","content-digest","repr-digest","etag","last-modified"]);
 const out={};
 for(const [k,v] of Object.entries(original||{}))if(!omit.has(k.toLowerCase())&&k.toLowerCase()!=="__proto__")out[k]=v;
 out["Content-Type"]=type;return out;
}
function fitnessSynthetic(status,headers,body){return {response:{status,headers,body}};}
function fitnessRedirect(url){return fitnessSynthetic(307,{"Location":url,"Cache-Control":"no-store"},"");}
function fitnessLocalResponse(type,body){return fitnessSynthetic(200,{"Content-Type":type,"Cache-Control":"no-store"},body);}
