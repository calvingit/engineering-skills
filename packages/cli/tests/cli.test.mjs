import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const cli=join(root,'packages/cli/bin/esk.mjs');
const spec=join(root,'skills/to-html-spec/assets/spec-template.html');
const report=join(root,'skills/interactive-review/example.json');
function temp(context) {
  const dir=mkdtempSync(join(tmpdir(),'esk test '));
  context.after(()=>rmSync(dir,{recursive:true}));
  return dir;
}
const read=file=>readFileSync(file,'utf8');
function run(...args) {
  return execFileSync(process.execPath,[cli,...args],{cwd:tmpdir(),encoding:'utf8'});
}

test('static spec exposes metadata, linked table rows and readable sections',()=>{
  const data=JSON.parse(run('spec','extract',spec,'--json'));
  assert.match(data.meta,/草稿.*修订 1.*YYYY-MM-DD/);
  assert.equal(data.requirements.length,2);
  assert.deepEqual(data.acceptance[0].refs,['R1']);
  assert.match(run('spec','extract',spec,'--section','requirements'),/R1/);
  assert.match(run('spec','validate',spec),/编号、链接与截取范围无问题/);
});

test('review validates separately and embeds diagrams on demand',context=>{
  const dir=temp(context);
  const input=join(dir,'report.json'),output=join(dir,'out.html');
  assert.match(run('review','validate',report),/^[a-f0-9]{64}/);
  const data=JSON.parse(read(report));
  for(const field of ['flow','architecture','sequence','simulation'])delete data[field];
  writeFileSync(input,JSON.stringify(data));
  run('review','render',input,'--output',output);
  assert.ok(!read(output).includes('id="pele-license"'));
  assert.equal(JSON.parse(run('doctor','--json')).pele,'1.13.0');
});

test('static spec validation catches broken anchors, coverage and metadata',context=>{
  const file=join(temp(context),'invalid.html');
  const html=read(spec);
  for (const invalid of [
    html.replace('id="AC1"','id="AC2"'),
    html.replace('href="#AC1"','href="#AC2"'),
    html.replaceAll('href="#R2"','href="#R1"'),
    html.replace('lang="zh-CN"','lang="fr"'),
    html.replace('class="meta"','class="other"'),
    html.replace('data-revision="1"','data-revision="0"'),
    html.replace('datetime="2026-12-19"','datetime="19/12/2026"'),
    html.replace('</body>','')
  ]) {
    writeFileSync(file,invalid);
    const result=spawnSync(process.execPath,[cli,'spec','validate',file],{encoding:'utf8'});
    assert.equal(result.status,1,result.stdout);
    assert.ok(result.stderr.trim());
  }
});

test('individual Skill links resolve without sibling directories',context=>{
  for(const name of ['to-spec','to-html-spec','implement-spec','code-review','interactive-review']){
    const dir=join(temp(context),name);
    cpSync(join(root,'skills',name),dir,{recursive:true});
    for(const file of ['SKILL.md','README.md']){
      if(!existsSync(join(dir,file)))continue;
      for(const [,link] of read(join(dir,file)).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)){
        if(/^https?:/.test(link))continue;
        const target=resolve(dir,link);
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
  assert.ok(paths.includes('bin/esk.mjs') && paths.includes('src/review/shared/client.js'));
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
