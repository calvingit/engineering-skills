import test from 'node:test';
import {compileSpec} from '../src/spec/markdown.mjs';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdtempSync,readdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const cli=join(root,'packages/cli/bin/esk.mjs');
const spec=compileSpec(readFileSync(join(root,'skills/to-spec/assets/spec-template.md'),'utf8').replace('## 需求','## 需求 {#requirements}'));
const report=join(root,'skills/code-review/assets/example.md');
function temp(context) {
  const dir=mkdtempSync(join(tmpdir(),'esk test '));
  context.after(()=>rmSync(dir,{recursive:true}));
  return dir;
}
const read=file=>readFileSync(file,'utf8');
function run(...args) {
  return execFileSync(process.execPath,[cli,...args],{cwd:tmpdir(),encoding:'utf8'});
}

test('enhancement preserves spec data and is idempotent',context=>{
  const file=join(temp(context),'task.html');
  writeFileSync(file,spec.replace('<main>','<main data-id="R1">'));
  const original=run('spec','extract',file,'--json');
  assert.equal(JSON.parse(original).requirements.length,2);
  run('spec','enhance',file,'--in-place');
  const first=read(file);
  assert.ok(!first.includes('id="pele-license"'));
  run('spec','enhance',file,'--in-place');
  assert.equal(read(file),first);
  assert.equal(run('spec','extract',file,'--json'),original);
  assert.match(run('spec','extract',file,'--section','requirements'),/R1/);
  writeFileSync(file,first.replace('id="AC1"','id="AC2"'));
  assert.equal(spawnSync(process.execPath,[cli,'spec','validate',file]).status,1);
});

test('review validates separately and embeds diagrams on demand',context=>{
  const dir=temp(context);
  const input=join(dir,'review.md'),output=join(dir,'out.html');
  assert.match(run('review','validate',report),/^[a-f0-9]{64}/);
  run('review','render',report,join(dir,'with-visual.html'));
  assert.ok(read(join(dir,'with-visual.html')).includes('id="pele-license"'));
  writeFileSync(input,read(report).replace(/```esk-visual[\s\S]*?```\n?/g,''));
  run('review','render',input,'--output',output);
  assert.ok(!read(output).includes('id="pele-license"'));
  writeFileSync(join(dir,'json-input.json'),'{}');
  assert.throws(()=>run('review','validate',join(dir,'json-input.json')),/Markdown/);
  assert.equal(JSON.parse(run('doctor','--json')).pele,'1.13.0');
});

test('validate and enhance reject the same malformed interactive specs',context=>{
  const file=join(temp(context),'invalid.html');
  const html=spec;
  for (const invalid of [
    html.replace('lang="zh-CN"','lang="fr"'),
    html.replace('lang="zh-CN"',''),
    html.replace('href="#R1"','href="#R9"'),
    html.replace('</body>',''),
    html.replace('</main>','<script type="application/json" data-esk-visuals>{"xyz":true}</script></main>')
  ]) {
    writeFileSync(file,invalid);
    for(const args of [['validate',file],['enhance',file,'--in-place']]) {
      const result=spawnSync(process.execPath,[cli,'spec',...args],{encoding:'utf8'});
      assert.equal(result.status,1,result.stdout);
      assert.ok(result.stderr.trim());
      assert.equal(read(file),invalid);
    }
  }
});

test('merged Skills are self-contained with no legacy entry directories',context=>{
  const names=readdirSync(join(root,'skills'),{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>entry.name).sort();
  assert.deepEqual(names,['code-review','create-verify-skill','implement-spec','to-spec']);
  for(const name of names){
    const dir=join(temp(context),name);
    cpSync(join(root,'skills',name),dir,{recursive:true});
    for(const file of readdirSync(dir,{recursive:true}).filter(file=>file==='SKILL.md'||(file.startsWith('references/')&&file.endsWith('.md')))){
      for(const [,link] of read(join(dir,file)).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)){
        if(/^https?:/.test(link))continue;
        const target=resolve(dir,dirname(file),link);
        assert.ok(target.startsWith(dir+'/')&&existsSync(target),target);
      }
    }
  }
});

test('npm package includes runtime but no vendored dependencies',()=>{
  const [pack]=Object.values(JSON.parse(execFileSync('npm',['pack','--dry-run','--json','--ignore-scripts'],{cwd:join(root,'packages/cli')})));
  const paths=pack.files.map(file=>file.path);
  assert.equal(pack.name,'engineering-skills');
  assert.equal(run('--version').trim(),pack.name+' '+pack.version);
  assert.ok(paths.includes('bin/esk.mjs') && paths.includes('src/shared/navigation.js') && paths.includes('src/shared/navigation.css'));
  assert.ok(!paths.some(file=>/node_modules|vendor|pele.global|tests\//.test(file)));
});

test('Markdown template has stable requirement and acceptance links without the CLI',()=>{
  const source=read(join(root,'skills/to-spec/assets/spec-template.md'));
  const ids=[...source.matchAll(/<a id="([^"]+)"><\/a>/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
  const links=[...source.matchAll(/\]\(#(R\d+)\)/g)].map(match=>match[1]);
  for(const id of ids.filter(id=>/^R\d+$/.test(id)))assert.ok(links.includes(id));
  for(const id of links)assert.ok(ids.includes(id));
});
