import test from 'node:test';
import {compileSpec} from '../src/spec/markdown.mjs';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const cli=join(root,'packages/cli/bin/esk.mjs');
const specMd=readFileSync(join(root,'skills/to-spec/assets/spec-template.md'),'utf8').replace('## 需求','## 需求 {#requirements}');
const spec=compileSpec(specMd);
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

test('spec render preserves extractable data and omits legacy enhance',context=>{
  const dir=temp(context);
  const md=join(dir,'task.md'), html=join(dir,'task.html');
  writeFileSync(md,specMd);
  const original=run('spec','extract',md,'--json');
  assert.equal(JSON.parse(original).requirements.length,2);
  run('spec','render',md,html);
  const rendered=read(html);
  assert.ok(!rendered.includes('pele-license'));
  assert.ok(!rendered.includes('function mountDemos'));
  assert.equal(run('spec','extract',html,'--json'),original);
  assert.match(run('spec','extract',html,'--section','requirements'),/R1/);
  assert.equal(spawnSync(process.execPath,[cli,'spec','enhance',html,'--in-place']).status,1);
  writeFileSync(html,rendered.replace('id="AC1"','id="AC2"'));
  assert.equal(spawnSync(process.execPath,[cli,'spec','validate',html]).status,1);
});

test('review validates separately and embeds demo host on demand without Pele',context=>{
  const dir=temp(context);
  const input=join(dir,'review.md'),output=join(dir,'out.html'),withDemo=join(dir,'with-demo.html');
  assert.match(run('review','validate',report),/^[a-f0-9]{64}/);
  run('review','render',report,withDemo);
  const renderedWithDemo=read(withDemo);
  assert.ok(!renderedWithDemo.includes('pele-license'));
  assert.ok(renderedWithDemo.includes('function mountDemos'));
  writeFileSync(input,read(report).replace(/```esk-demo[\s\S]*?```\n?/g,''));
  run('review','render',input,'--output',output);
  const renderedPlain=read(output);
  assert.ok(!renderedPlain.includes('pele-license'));
  assert.ok(!renderedPlain.includes('function mountDemos'));
  writeFileSync(join(dir,'json-input.json'),'{}');
  assert.throws(()=>run('review','validate',join(dir,'json-input.json')),/Markdown/);
  const doc=JSON.parse(run('doctor','--json'));
  assert.equal(doc.marked,'18.4.2');
  assert.equal(doc.pele,undefined);
});

test('esk-demo src inlines local HTML and rejects path traversal',context=>{
  const dir=temp(context);
  mkdirSync(join(dir,'demos'));
  writeFileSync(join(dir,'demos','card.html'),'<p id="ext">External inline demo</p>');
  writeFileSync(join(dir,'outside.html'),'<p>outside</p>');
  const md=join(dir,'spec.md'), html=join(dir,'spec.html');
  writeFileSync(md,specMd+'\n```esk-demo id=ext title="外部文件" src=./demos/card.html\n```\n');
  run('spec','render',md,html);
  assert.match(read(html),/External inline demo/);
  const bad=join(dir,'bad.md');
  writeFileSync(bad,specMd+'\n```esk-demo id=bad src=../outside.html\n```\n');
  assert.equal(spawnSync(process.execPath,[cli,'spec','validate',bad]).status,1);
  writeFileSync(bad,specMd+'\n```esk-demo id=bad src=./demos/card.html\n<p>both</p>\n```\n');
  assert.equal(spawnSync(process.execPath,[cli,'spec','validate',bad]).status,1);
});

test('spec validate rejects malformed interactive HTML specs',context=>{
  const file=join(temp(context),'invalid.html');
  const html=spec;
  for (const invalid of [
    html.replace('lang="zh-CN"','lang="fr"'),
    html.replace('lang="zh-CN"',''),
    html.replace('href="#R1"','href="#R9"'),
    html.replace('</body>',''),
    html.replace('</main>','<script type="application/json" data-esk-demos>[{"id":"v1","html":"<p>x</p>"}]</script></main>'),
    html.replace('</main>','<div data-esk-demo="v1"></div><script type="application/json" data-esk-demos>[{"id":"v1","html":"<p>x</p>","extra":1}]</script></main>')
  ]) {
    writeFileSync(file,invalid);
    const result=spawnSync(process.execPath,[cli,'spec','validate',file],{encoding:'utf8'});
    assert.equal(result.status,1,result.stdout);
    assert.ok(result.stderr.trim());
    assert.equal(read(file),invalid);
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

test('npm package includes streamlined runtime with no Pele or legacy visual files',()=>{
  const [pack]=Object.values(JSON.parse(execFileSync('npm',['pack','--dry-run','--json','--ignore-scripts'],{cwd:join(root,'packages/cli')})));
  const paths=pack.files.map(file=>file.path);
  assert.equal(pack.name,'engineering-skills');
  assert.equal(run('--version').trim(),pack.name+' '+pack.version);
  for(const expected of ['bin/esk.mjs','src/shared/demo.mjs','src/shared/demo-host.js','src/shared/demo.css','src/shared/navigation.js','src/shared/navigation.css']) {
    assert.ok(paths.includes(expected),expected);
  }
  assert.ok(!paths.some(file=>/node_modules|vendor|pele|components\.js|visuals\.css|markers\.mjs|tests\//.test(file)));
});

test('Markdown template has stable requirement and acceptance links without the CLI',()=>{
  const source=read(join(root,'skills/to-spec/assets/spec-template.md'));
  const ids=[...source.matchAll(/<a id="([^"]+)"><\/a>/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
  const links=[...source.matchAll(/\]\(#(R\d+)\)/g)].map(match=>match[1]);
  for(const id of ids.filter(id=>/^R\d+$/.test(id)))assert.ok(links.includes(id));
  for(const id of links)assert.ok(ids.includes(id));
});
