/* Default-off P0 experiment. Never logs query strings or headers values. */
(() => {
  const enabled=$argument?.AppleOneMasterRefresh===true||String($argument?.AppleOneMasterRefresh||"false")==="true";
  let url;
  try{url=new URL($request.url);}catch(_){$done({});return;}
  const path=url.pathname;
  const isMaster=/^\/WebObjects\/(?:MZPlay|MZPlayLocal)\.woa\/hls\/(?:subscription\/)?playlist\.m3u8$/i.test(path);
  if(!isMaster){$done({});return;}
  const headers={...($request.headers||{})};
  const conditional=Object.keys(headers).filter(k=>/^(?:if-none-match|if-modified-since)$/i.test(k)).length;
  console.log(`[AppleOne Master] host=${url.hostname} path=${path} conditional=${conditional} refresh=${enabled}`);
  if(enabled){
    for(const key of Object.keys(headers))if(/^(?:if-none-match|if-modified-since)$/i.test(key))delete headers[key];
    headers["Cache-Control"]="no-cache";
    headers.Pragma="no-cache";
  }
  $done(enabled?{headers}:{});
})();

