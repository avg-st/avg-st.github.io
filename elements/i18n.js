/* Translate text nodes rather than containers: preserve Vue, icons and links. */
((root,factory)=>{
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else root.PortfolioI18n=factory(root,root.PortfolioTranslations||[]);
})(typeof globalThis!=='undefined'?globalThis:this,(root,rows)=>{
  const normalize=text=>String(text).replace(/\s+/g,' ').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/…/g,'...').trim();
  const detectLanguage=nav=>{
    const language=String(nav?.languages?.[0]||nav?.language||'en').toLowerCase().split(/[-_]/)[0];
    return ['en','ru','es','uk'].includes(language)?language:'en';
  };
  let language=detectLanguage(root.navigator);
  const catalog=new Map(),reverse=new Map();
  for(const row of rows){catalog.set(normalize(row[0]),row);for(const text of row)reverse.set(normalize(text),row[0]);}
  const source=text=>reverse.get(normalize(text))||text;
  const t=(text,params={})=>{
    const row=catalog.get(normalize(source(text)));
    let result=row?row[{en:0,ru:1,es:2,uk:3}[language]]:text;
    // Dynamic accessible names and loading errors retain their English source.
    if(!row) {
      const view=String(text).match(/^View (.+)$/),preview=String(text).match(/^(.+) preview$/);
      const missing=String(text).match(/^(\d+) project image\(s\) could not load\. Their links remain available\.$/);
      if(view)return t('View {name}',{name:t(view[1])});
      if(preview)return t('{name} preview',{name:t(preview[1])});
      if(missing)return t('{count} project image(s) could not load. Their links remain available.',{count:missing[1]});
    }
    return result.replace(/\{(\w+)\}/g,(match,key)=>params[key]??match);
  };
  const api={t,source,detectLanguage,normalize,get language(){return language;}};
  if(!root.document)return api;
  const document=root.document, originals=new WeakMap(),attributes=new WeakMap();
  const ignored=node=>node.parentElement?.closest('script,style,code,pre,[translate="no"],[contenteditable="true"]');
  function translateText(node) {
    if(ignored(node)||!node.nodeValue.trim())return;
    let saved=originals.get(node);
    if(!saved||node.nodeValue!==saved.output)saved={input:node.nodeValue};
    const translated=t(saved.input),whitespace=saved.input.match(/^(\s*)[\s\S]*?(\s*)$/);
    saved.output=translated===saved.input?saved.input:(whitespace[1]+translated+whitespace[2]);
    originals.set(node,saved);
    if(node.nodeValue!==saved.output)node.nodeValue=saved.output;
  }
  function translateAttributes(element) {
    if(element.closest('script,style,[translate="no"]'))return;
    let saved=attributes.get(element);if(!saved){saved={};attributes.set(element,saved);}
    for(const name of ['aria-label','title','alt','placeholder']) {
      const value=element.getAttribute(name);if(!value)continue;
      if(!saved[name]||value!==saved[name].output)saved[name]={input:source(value)};
      const output=t(saved[name].input);saved[name].output=output;
      if(output!==value)element.setAttribute(name,output);
    }
  }
  function apply(node=document.documentElement) {
    if(node.nodeType===3){translateText(node);return;}
    if(node.nodeType!==1)return;
    translateAttributes(node);
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){const child=walker.currentNode;if(child.nodeType===3)translateText(child);else translateAttributes(child);}
  }
  const sendLanguage=()=>document.querySelector('.ribbon-showcase-frame')?.contentWindow?.postMessage({type:'portfolio-language',language},root.location.origin);
  function setLanguage(next) {
    language=['en','ru','es','uk'].includes(next)?next:'en';document.documentElement.lang=language;
    apply();sendLanguage();document.dispatchEvent(new CustomEvent('portfolio-language-change'));
  }
  api.apply=apply;api.setLanguage=setLanguage;
  document.documentElement.lang=language;
  apply();
  new MutationObserver(records=>{
    const added=new Set();
    for(const record of records) {
      if(record.type==='attributes')translateAttributes(record.target);
      else if(record.type==='characterData')translateText(record.target);
      else for(const node of record.addedNodes)added.add(node);
    }
    for(const node of added)if(node.isConnected)apply(node);
  }).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','alt','placeholder']});
  root.addEventListener('languagechange',()=>setLanguage(detectLanguage(root.navigator)));
  document.querySelector('.ribbon-showcase-frame')?.addEventListener('load',sendLanguage);
  root.addEventListener('message',event=>{
    if(event.origin!==root.location.origin)return;
    if(event.source===root.parent&&root.parent!==root&&event.data?.type==='portfolio-language')setLanguage(event.data.language);
    if(event.source===document.querySelector('.ribbon-showcase-frame')?.contentWindow&&event.data?.type==='ribbon-ready')sendLanguage();
  });
  return api;
});
