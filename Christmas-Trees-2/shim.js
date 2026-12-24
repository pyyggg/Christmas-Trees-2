(function(){
var CFG=window.__CFG__;
window.__CHRISTMAS_CONFIG__=CFG;
var _f=window.fetch.bind(window);
window.fetch=function(input,init){
  var url=''+((input&&input.url)||input||'');
  if(url.indexOf('custom-config.json')>=0){
    return Promise.resolve(new Response(JSON.stringify(CFG),{headers:{'Content-Type':'application/json'}}));
  }
  return _f(input,init);
};
var src=window.__WORKER_SRC__;
var blobURL=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
var NW=window.Worker;
function W(url,opts){var s=''+url;if(s.indexOf('hand-worker')>=0)url=blobURL;return new NW(url,opts);}
W.prototype=NW.prototype;
window.Worker=W;
})();
