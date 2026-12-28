import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, projectRows, repoName } from '../scripts/sync.mjs';
const repo=(name, extra={})=>({full_name:name,name:name.split('/')[1],private:false,visibility:'public',fork:false,description:'Public project',...extra});
test('deduplicates roles, drops private/internal/excluded and missing visibility',()=>{
 const rows=projectRows([repo('Harshshah931/One'),repo('Harshshah931/Private',{private:true}),repo('Harshshah931/Internal',{visibility:'internal'}),repo('Harshshah931/Fork',{fork:true}),repo('Harshshah931/Portfolio')],[repo('harshshah931/one'),repo('Team/Two')],[repo('team/two'),repo('Org/Three'),repo('Org/Unclear',{visibility:undefined})],['harshshah931/portfolio']);
 assert.deepEqual(rows.map(r=>[r.fullName,r.role]),[['Harshshah931/One','Owner'],['Harshshah931/Fork','Owner'],['Team/Two','Collaborator'],['Org/Three','Contributor']]);
});
test('validates curated source URLs',()=>{
 assert.equal(repoName('https://github.com/Team/Repo/tree/main'),'team/repo');
 assert.equal(repoName('https://github.com.evil.example/Team/Repo'),'');
 assert.equal(repoName('javascript:alert(1)'),'');
});
const ok=data=>new Response(JSON.stringify(data),{status:200});
test('end-to-end provider collection uses public scopes, excludes private curated links and never serializes credentials',async()=>{
 const request=async(url, options)=>{
   const u=new URL(url);
   if(u.pathname==='/users/Harshshah931/repos') return ok([repo('Harshshah931/One')]);
   if(u.pathname==='/user') return ok({login:'Harshshah931'});
   if(u.pathname==='/user/repos'){
      assert.equal(u.searchParams.get('visibility'),'public');
      assert.equal(u.searchParams.get('affiliation'),'collaborator');
      assert.equal(options.headers.Authorization,'Bearer secret-test');
      return ok([repo('Team/Two'),repo('Team/Private',{private:true})]);
   }
   if(u.pathname==='/search/issues'){
     assert.match(u.searchParams.get('q'),/is:public/);
     return ok({total_count:1,items:[{repository_url:'https://api.github.com/repos/org/three'}]});
   }
   if(u.pathname==='/repos/org/three') return ok(repo('Org/Three'));
   if(u.pathname==='/repos/harshshah931/one') return ok(repo('Harshshah931/One'));
   if(u.pathname==='/repos/team/private') return ok(repo('Team/Private',{private:true}));
   if(u.pathname==='/repos/Team/Two/readme') return ok({encoding:'base64',content:Buffer.from('# Project\nAn application that turns documents into structured summaries.\n## Features\n- Provides searchable document histories for teams.').toString('base64')});
   if(u.pathname==='/repos/Org/Three/readme') return new Response('',{status:404});
   throw Error('unexpected request');
 };
 const output=await collect({request,env:{PORTFOLIO_GITHUB_TOKEN:'secret-test',PORTFOLIO_DRIVE_FOLDER:'ignored-folder',PORTFOLIO_LINKEDIN_TOKEN:'ignored-linkedin'},curated:[{slug:'one',repo:'https://github.com/Harshshah931/One'},{slug:'private',repo:'https://github.com/Team/Private'}]});
 assert.deepEqual(output.publicCurated,['one']);
 assert.equal(output.projects.length,3);
 assert.match(output.projects.find(p=>p.fullName==='Team/Two').story.overview,/structured summaries/);
 assert.equal(output.projects.find(p=>p.fullName==='Org/Three').story,undefined);
 for(const s of ['secret-test','ignored-folder','ignored-linkedin','Team/Private']) assert.ok(!JSON.stringify(output).includes(s));
});
test('provider failure prevents snapshot',async()=>{
 await assert.rejects(collect({env:{},request:async()=>new Response('',{status:403})}),/HTTP 403/);
});
test('wrong account prevents collaborator data',async()=>{
 await assert.rejects(collect({env:{PORTFOLIO_GITHUB_TOKEN:'test'},request:async url=>ok(url.endsWith('/user')?{login:'Wrong'}:[])}),/wrong account/);
});

test('deployment requires collaborator access', async()=>{
 await assert.rejects(collect({env:{REQUIRE_COLLABORATOR_SYNC:'1'},request:async()=>{throw Error('unexpected request')}}),/Collaborator token not configured/);
});
