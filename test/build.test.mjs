import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, writeFile, readFile, mkdir, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
test('deployment build requires a snapshot and filters static output', async()=>{
 const root=await mkdtemp(join(tmpdir(),'portfolio-sync-'));
 try {
   for(const p of ['scripts','assets','src']) await cp(new URL('../'+p+'/',import.meta.url),join(root,p),{recursive:true});
   await rm(join(root,'src/sync.local.json'),{force:true});
   const build=()=>spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env:{...process.env,REQUIRE_PORTFOLIO_SYNC:'1'},encoding:'utf8'});
   assert.notEqual(build().status,0);
   await mkdir(join(root,'assets/projects/mock-private'),{recursive:true});
   await writeFile(join(root,'assets/projects/mock-private/test.txt'),'synthetic private screenshot');
   await writeFile(join(root,'src/sync.local.json'),JSON.stringify({
     version:1, publicCurated:['chess-ai'],
     projects:[{name:'<script>alert(1)</script>',fullName:'Team/Public',role:'Collaborator',description:'<img src=x onerror=alert(1)>',language:'Python',story:{overview:'A public project that organizes notes.',sections:[{heading:'How it works',body:'A testable, documented approach.'}],features:['Search documents with ordinary words.']},url:'https://github.com/Team/Public'},{name:'Portfolio',fullName:'Harshshah931/Portfolio',role:'Owner',url:'https://github.com/Harshshah931/Portfolio'},{name:'Chess',fullName:'Harshshah931/chess-ai',role:'Owner',url:'https://github.com/Harshshah931/chess-ai'}],
     certificates:[{title:'Programming with JavaScript',description:'duplicate'},{title:'Fixture Certificate',category:'Certification',description:'Test fixture',link:'https://drive.google.com/file/d/abcDEF_123456/view',linkLabel:'View certificate'}],posts:[]
   }));
   const run=build(); assert.equal(run.status,0,run.stderr);
   const html=await readFile(join(root,'dist/index.html'),'utf8');
   assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
   assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
   assert.ok(html.includes('Team/Public') && !html.includes('Fixture Certificate'));
   assert.ok(!html.includes('Automatic updates') && !html.includes('More <em>work.'));
   assert.ok(!html.includes('https://github.com/Harshshah931/Portfolio'));
   assert.equal((html.match(/data-work="/g)||[]).length,2);
   assert.equal((html.match(/data-panel="/g)||[]).length,2);
   assert.match(html,/repository-artwork/);
   const slug=html.match(/data-work="(github-team--public-[a-f0-9]{8})"/)[1];
   const detail=await readFile(join(root,'dist/projects',slug,'index.html'),'utf8');
   assert.ok(!detail.includes('Repository details') && detail.includes('https://github.com/Team/Public'));
   assert.ok(detail.includes('Behind the build') && detail.includes('A public project that organizes notes.') && detail.includes('How it works') && detail.includes('Search documents with ordinary words.'));
   assert.equal(html.split('Programming with JavaScript').length,2);
   assert.ok(!html.includes('Online Banking System'));
   assert.ok(!html.includes('Share on LinkedIn'));
   assert.ok(!html.includes('LinkedIn posts'));
   for(const p of ['assets/projects/mock-private','projects/online-banking-system','src/sync.local.json']) await assert.rejects(access(join(root,'dist',p)));
 } finally { await rm(root,{recursive:true,force:true}); }
});
