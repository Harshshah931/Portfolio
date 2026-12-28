// Turn public documentation into short plain-text case-study sections.
// No HTML rendering, source execution, AI API, or external link fetching.
const MAX = 64 * 1024;
const ignored = /^(?:installation|install|getting started|get started|try it|see the difference|examples?|quick start|run locally|usage|setup|requirements|prerequisites|deployment|deploy|contribut|license|licence|credits|acknowledg|contact|support|changelog|release|verification|quality|test|roadmap|status|download|table of contents|troubleshoot|configuration|security|privacy|authors?)(?:\b|$)/i;
const sensitive = /(?:\b(?:api[_ -]?key|password|secret|token|credential)\s*[:=]\s*\S+|https?:\/\/\S+|\b(?:gh[pousr]_|github_pat_|sk-)[\w-]{10,}|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|ignore (?:the |all |previous )?(?:instructions|rules)|\b(?:curl|npm install|pip install|git clone|sudo|powershell)\b)/i;
const tidy = value => String(value || '')
 .replace(/!\[[^\]]*\]\([^)]*\)/g,'')
 .replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
 .replace(/<[^>]*>/g,' ')
 .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, entity=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '})[entity])
 .replace(/\x60|\*\*|__|~~/g,'').replace(/^[>\s-]+/,'').replace(/\s+/g,' ').trim();
const acceptable = value => value.length>=36 && /[a-z]{3,}/i.test(value) && !sensitive.test(value) && !/^(?:note|warning|disclaimer|tip):|^(?:open|download|visit|click|run|install|select|paste|answer|review|approve)\b|^[\/]|^(?:free|mit licensed)\s*·/i.test(value);
const sentence = (s,limit=260) => {
  const text=tidy(s);
  if(!acceptable(text)) return '';
  if(text.length<=limit) return /[.!?]$/.test(text)?text:text+'.';
  const sentences=text.match(/[^.!?]+[.!?](?:\s|$)/g)||[];
  const first=sentences.find(x=>x.trim().length>=36 && x.trim().length<=limit);
  if(first) return first.trim();
  const cut=text.slice(0,limit-1).replace(/\s+\S*$/,'').replace(/[,;:]$/,'');
  return cut+'…';
};
function classify(h){
 if(/problem|motivation|why|challenge|purpose/i.test(h))return 'What it solves';
 if(/how it works|workflow|architecture|design|implementation|behind the build|approach|under the hood|built around/i.test(h))return 'How it works';
 if(/features|capabilit|what .* does|highlights|one workspace|functionalit/i.test(h))return 'Key capabilities';
 if(/technology|tech stack|built with|stack/i.test(h))return 'Technology';
 if(/overview|about|introduction|description/i.test(h))return 'Project overview';
 return '';
}
export function readmeStory(markdown,description=''){
 const source=String(markdown||'').slice(0,MAX)
   .replace(/<!--[\s\S]*?-->/g,'')
   .replace(/<(script|style|iframe|object|svg|pre|code)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
   .replace(/^\s*(?:```|~~~)[^\n]*\n[\s\S]*?^\s*(?:```|~~~)[^\n]*$/gm,'')
   .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi,(_,level,title)=>'\n'+'#'.repeat(Number(level))+' '+title+'\n')
   .replace(/<\/p>/gi,'\n\n');
 const groups=[{heading:'',items:[]}];let current=groups[0],paragraph=[],fence=null;
 const flush=()=>{if(paragraph.length){const p=tidy(paragraph.join(' '));if(acceptable(p))current.items.push(p);paragraph=[]}};
 for(const line of source.split(/\r?\n/)){
   const raw=line.trim();
   const marker=raw.match(/^(```+|~~~+)/);
   if(marker){flush();if(!fence)fence=marker[1][0];else if(marker[1][0]===fence)fence=null;continue}
   if(fence)continue;
   const h=raw.match(/^(#{1,6})\s+(.+)/);
   if(h){flush();current={heading:h[1].length===1&&groups.length===1?'':tidy(h[2]),items:[]};groups.push(current);continue}
   if(!raw){flush();continue}
   if(/^\s*[-=_]{3,}\s*$/.test(raw)||/^\s*!\[/.test(raw)||/^\s*<\/?(?:div|p|img|br|a|center)\b[^>]*>\s*$/.test(raw)){flush();continue}
   if(raw.startsWith('|')){flush();const cols=raw.split('|').slice(1,-1).map(tidy).filter(Boolean);if(cols.length>=2 && !cols.every(c=>/^[-: ]+$/.test(c)) && !/^(?:mode|feature|capability|layer|technology|verification|item|component)$/i.test(cols[0])){const row=cols.slice(1).join(', ');if(acceptable(row))current.items.push(row)}continue}
   if(/^[-*+]\s+|^\d+\.\s+/.test(raw)){flush();const p=tidy(raw.replace(/^[-*+]\s+|^\d+\.\s+/,''));if(acceptable(p))current.items.push(p);continue}
   paragraph.push(raw)
 }
 flush();
 const good=groups.filter(g=>!ignored.test(g.heading));
 const early=[];
 for(const g of groups){const label=classify(g.heading);if(ignored.test(g.heading)||(label&&label!=='Project overview'))break;early.push(...g.items)}
 const intro=early.length?early:good.find(g=>classify(g.heading)==='Project overview' && g.items.length)?.items||[];
 const preferred=intro.find(p=>p.length>=80 && !/^(?:codewarriors|early public release|final local verification)/i.test(p))||intro[0]||'';
 const overview=sentence(preferred,280)||sentence(description,280);
 const used=new Set([overview]);
 const selected=[];
 const features=[];
 for(const label of ['What it solves','How it works','Key capabilities','Technology']){
   const matches=good.filter(g=>classify(g.heading)===label);
   let candidates=matches.flatMap(g=>g.items);
   if(label==='What it solves') candidates=candidates.filter(p=>!/^a (?:client|user) says|^what should|^synthetic example/i.test(p));
   const items=candidates.map(p=>sentence(p,label==='Key capabilities'?200:280)).filter(p=>p&&!used.has(p));
   if(!items.length)continue;
   if(label==='Key capabilities'){for(const p of items.slice(0,3)){features.push(p);used.add(p)};continue}
   selected.push({heading:label,body:items[0]});used.add(items[0]);
 }
 // A descriptive README with no semantic headings still supplies one useful paragraph.
 if(!selected.length && !features.length){const other=intro.map(p=>sentence(p,260)).find(p=>p&&!used.has(p));if(other)selected.push({heading:'How it works',body:other})}
 return {overview,sections:selected.slice(0,3),features};
}
export function decodeReadme(payload){
 if(!payload || payload.encoding!=='base64'||typeof payload.content!=='string'||payload.content.length>MAX*2 || (payload.size!=null && payload.size>MAX))return '';
 return Buffer.from(payload.content,'base64').toString('utf8').slice(0,MAX);
}
