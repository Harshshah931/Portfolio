import { readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readmeStory, decodeReadme } from './readme-story.mjs';

export const LOGIN = 'Harshshah931';
const slug = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const githubName = value => typeof value === 'string' && slug.test(value) ? value.toLowerCase() : '';
export function repoName(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && u.hostname === 'github.com' ? githubName(u.pathname.split('/').filter(Boolean).slice(0,2).join('/')) : ''; } catch { return ''; }
}
const clean = (s, max=300) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max) : '';
const publicRepo = r => r?.private === false && r.visibility === 'public' && githubName(r.full_name);
const query = (path, params) => path + '?' + new URLSearchParams(params);
export function projectRows(owned, collaborators, contributions, excluded = []) {
  const blocked = new Set(excluded.map(x=>x.toLowerCase()));
  const rows = new Map();
  for (const [role, list] of [['Owner',owned],['Collaborator',collaborators],['Contributor',contributions]]) {
    for (const r of list) {
      if (!publicRepo(r)) continue;
      const key = githubName(r.full_name);
      if (blocked.has(key) || rows.has(key)) continue;
      rows.set(key, {name:clean(r.name || r.full_name.split('/')[1],100), fullName:r.full_name, role, fork:r.fork === true, description:clean(r.description), language:clean(r.language,60), stars:Number.isSafeInteger(r.stargazers_count) && r.stargazers_count >= 0 ? r.stargazers_count : 0, url:'https://github.com/'+r.full_name});
    }
  }
  return [...rows.values()];
}
export async function collect({env=process.env, request=fetch, curated=[], excluded=[]}={}) {
  const token=env.PORTFOLIO_GITHUB_TOKEN;
  if (env.REQUIRE_COLLABORATOR_SYNC === '1' && !token) throw new Error('Collaborator token not configured');
  const github = async (path, personal=false, allowMissing=false) => {
    const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    if (token) headers.Authorization='Bearer '+token;
    else if (env.GITHUB_TOKEN) headers.Authorization='Bearer '+env.GITHUB_TOKEN;
    return get('https://api.github.com'+path, headers, allowMissing);
  };
  async function get(url,headers={},allowMissing=false) {
    let res;
    try { res=await request(url,{headers,redirect:'manual',signal:AbortSignal.timeout(20000)}); } catch { throw new Error('Network request failed'); }
    if (allowMissing && [301,302,307,308,404,410].includes(res.status)) return null;
    if (!res.ok) throw new Error('Provider request failed: HTTP '+res.status);
    return res.json();
  }
  async function pages(path,params,personal=false, field=null) {
    const result=[];
    for(let page=1;page<=100;page++){
      const response=await github(query(path,{...params,per_page:100,page}),personal);
      const items=field?response[field]:response;
      if(!Array.isArray(items) || response.incomplete_results) throw new Error('Incomplete GitHub results');
      result.push(...items);
      if(items.length<100 || (field && result.length>=Math.min(response.total_count,1000))) return result;
    }
    throw new Error('GitHub pagination limit exceeded');
  }
  const owned=await pages('/users/'+LOGIN+'/repos',{type:'owner',sort:'updated'});
  let collaborators=[];
  if(token){
    const identity=await github('/user',true);
    if(identity.login?.toLowerCase()!==LOGIN.toLowerCase()) throw new Error('GitHub token belongs to the wrong account');
    collaborators=await pages('/user/repos',{visibility:'public',affiliation:'collaborator',sort:'updated'},true);
  }
  // Search only public PRs; results may be capped at 1,000 by GitHub.
  const prs=await pages('/search/issues',{q:'is:pr is:public author:'+LOGIN,sort:'updated',order:'desc'},false,'items');
  const repoCache=new Map();
  const lookup=async name=>{
    if(!githubName(name)) return null;
    const key=name.toLowerCase();
    if(!repoCache.has(key)) repoCache.set(key,await github('/repos/'+name,false,true));
    return repoCache.get(key);
  };
  const contributionNames=new Set(prs.map(p=>{try{const u=new URL(p.repository_url);return u.hostname==='api.github.com' && u.pathname.startsWith('/repos/') ? githubName(u.pathname.slice(7)) : '';}catch{return '';}}).filter(Boolean));
  const contributions=[];
  const known=new Set([...owned,...collaborators].filter(publicRepo).map(r=>githubName(r.full_name)));
  for(const name of contributionNames){if(!known.has(name)){const r=await lookup(name);if(publicRepo(r))contributions.push(r);}}
  const publicCurated=[];
  for(const item of curated){
    const name=repoName(item.repo);
    if(!name || excluded.some(x=>x.toLowerCase()===name)) continue;
    const repo=await lookup(name);
    if(publicRepo(repo)) publicCurated.push(item.slug);
  }
  const projects=projectRows(owned,collaborators,contributions,excluded);
  const curatedNames=new Set(curated.map(item=>repoName(item.repo)));
  for(const project of projects){
    if(curatedNames.has(githubName(project.fullName)))continue;
    // Only read docs after the public visibility/exclusion check above.
    const document=await github('/repos/'+project.fullName+'/readme',false,true);
    const readme=decodeReadme(document);
    if(readme) project.story=readmeStory(readme,project.description);
  }
  return {version:1,syncedAt:new Date().toISOString(),publicCurated,projects};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    await rm(new URL('../src/sync.local.json',import.meta.url),{force:true});
    const content=JSON.parse(await readFile(new URL('../src/content.json',import.meta.url),'utf8'));
    const config=JSON.parse(await readFile(new URL('../src/sync-config.json',import.meta.url),'utf8'));
    const snapshot=await collect({curated:content.projects,excluded:config.exclude});
    await writeFile(new URL('../src/sync.local.json',import.meta.url),JSON.stringify(snapshot));
    console.log('Public portfolio data ready.');
  } catch(e) { console.error('Sync failed; no deployment will be produced.', e.message.startsWith('Provider request failed:')?e.message:'Check configuration, provider access and connectivity.'); process.exitCode=1; }
}
