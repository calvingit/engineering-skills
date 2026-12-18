import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {specSession} from '../src/spec/session.mjs';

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

test('enhancement preserves spec data and is idempotent',context=>{
  const file=join(temp(context),'task.html');
  writeFileSync(file,read(spec).replace('<main>','<main data-id="R1">'));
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
  const input=join(dir,'report.json'),output=join(dir,'out.html');
  assert.match(run('review','validate',report),/^[a-f0-9]{64}/);
  const data=JSON.parse(read(report));
  for(const field of ['flow','architecture','sequence','simulation'])delete data[field];
  writeFileSync(input,JSON.stringify(data));
  run('review','render',input,'--output',output);
  assert.ok(!read(output).includes('id="pele-license"'));
  assert.equal(JSON.parse(run('doctor','--json')).pele,'1.13.0');
});

test('validate and enhance reject the same malformed interactive specs',context=>{
  const file=join(temp(context),'invalid.html');
  const html=read(spec);
  for (const invalid of [
    html.replace('data-choice="B"','data-choice = "A"'),
    html.replace('data-question="Q1"','data-question="bad"'),
    html.replace('data-choice="A"','data-choice=""'),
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
  assert.ok(paths.includes('bin/esk.mjs') && paths.includes('src/shared/client.js'));
  assert.ok(!paths.some(file=>/node_modules|vendor|pele.global|tests\//.test(file)));
});

function specFeedback(context,source) {
  const file=join(temp(context),'spec.html');
  writeFileSync(file,source);
  const session=specSession(file);
  const html=session.render();
  const payload=JSON.parse(html.match(/\nmountSpec\((\{[^\n]+\})\);/)[1]).payload;
  const feedback={schemaVersion:payload.schemaVersion,documentId:payload.documentId,
    ...(payload.schemaVersion===2?{locale:payload.locale}:{}),outcome:'feedback',note:'',
    items:payload.ids.map(id=>({id,action:'undecided',comment:''})),
    answers:Object.entries(payload.questions).map(([id,question])=>payload.schemaVersion===1?{id,choice:''}:
      question.type==='text'?{id,type:'text',text:''}:{id,type:'choice',choice:''})};
  return {session,feedback,html,file};
}

test('typed questions preserve partial feedback and enforce confirmation independently',context=>{
  const {session,feedback}=specFeedback(context,read(spec));
  assert.equal(feedback.schemaVersion,2);
  assert.equal(feedback.locale,'zh-CN');
  assert.deepEqual(session.validate(feedback).answers,[{id:'Q1',type:'choice',choice:''},{id:'Q2',type:'text',text:''}]);
  const confirm=structuredClone(feedback);
  confirm.outcome='confirm';
  assert.equal(session.validate(confirm),undefined);
  confirm.answers[0].choice='A';
  assert.ok(session.validate(confirm));
  confirm.items[0].action='discuss';
  assert.equal(session.validate(confirm),undefined);
  for(const invalid of [
    {...feedback,schemaVersion:1},{...feedback,locale:'en'},{...feedback,documentId:'old'},
    {...feedback,answers:[{id:'Q1',type:'text',text:'A'},feedback.answers[1]]},
    {...feedback,answers:[{id:'Q1',type:'choice',choice:'unknown'},feedback.answers[1]]},
    {...feedback,answers:[feedback.answers[0],{id:'Q2',type:'text',text:3}]},
    {...feedback,answers:[feedback.answers[1],feedback.answers[0]]}
  ])assert.equal(session.validate(invalid),undefined);
  const required=specFeedback(context,read(spec).replace('data-required="false"','data-required="true"'));
  required.feedback.outcome='confirm';
  required.feedback.answers[0].choice='A';
  required.feedback.answers[1].text=' \n\t';
  assert.equal(required.session.validate(required.feedback),undefined);
  required.feedback.answers[1].text='A real scenario\n</script>';
  assert.equal(required.session.validate(required.feedback).answers[1].text,'A real scenario\n</script>');
  assert.notEqual(required.session.documentId,session.documentId);
});

test('legacy choice questions retain their feedback schema and document identity',context=>{
  const source=read(spec).replace(/ data-question-type="[^"]*"| data-required="[^"]*"/g,'')
    .replace(/\s*<section data-question="Q2">[\s\S]*?<\/section>/,'');
  const {session,feedback}=specFeedback(context,source);
  assert.equal(feedback.schemaVersion,1);
  assert.equal(session.documentId,createHash('sha256').update('esk:explicit-choices:v1\0').update(source).digest('hex'));
  assert.deepEqual(session.validate(feedback).answers,[{id:'Q1',choice:''}]);
  feedback.outcome='confirm';
  assert.equal(session.validate(feedback),undefined);
  feedback.answers[0].choice='B';
  assert.ok(session.validate(feedback));
});

test('spec validation rejects malformed question contracts and unsupported locales',context=>{
  const source=read(spec),file=join(temp(context),'invalid.html');
  for(const invalid of [
    source.replace('data-question-type="choice"','data-question-type="multi"'),
    source.replace('data-required="true"','data-required="yes"'),
    source.replace('data-question-type="choice"','data-question-type="text"'),
    source.replace('data-question="Q2"','data-question="Q1"'),
    source.replace('data-question="Q2"','data-question="bad"'),
    source.replace('data-question="Q1"','data-question="Q1" data-question="Q3"'),
    source.replace('<main>','<main data-required="true">'),
    source.replace('lang="zh-CN"','lang="fr"'),source.replace('lang="zh-CN"','')
  ]) {
    writeFileSync(file,invalid);
    for(const command of ['validate','enhance']) {
      const args=[cli,'spec',command,file,...(command==='enhance'?['--in-place']:[])];
      assert.equal(spawnSync(process.execPath,args).status,1);
      assert.equal(read(file),invalid);
    }
  }
  const english=specFeedback(context,source.replace('lang="zh-CN"','lang="en"'));
  assert.equal(english.feedback.locale,'en');
  assert.match(english.html,/Specification feedback/);
});

test('Markdown template has stable requirement and acceptance links without the CLI',()=>{
  const source=read(join(root,'skills/to-spec/assets/spec-template.md'));
  const ids=[...source.matchAll(/<a id="([^"]+)"><\/a>/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
  const links=[...source.matchAll(/\]\(#(R\d+)\)/g)].map(match=>match[1]);
  for(const id of ids.filter(id=>/^R\d+$/.test(id)))assert.ok(links.includes(id));
  for(const id of links)assert.ok(ids.includes(id));
});
