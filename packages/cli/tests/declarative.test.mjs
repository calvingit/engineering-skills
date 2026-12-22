import test from 'node:test';
import {prepareSpec} from '../src/spec/render.mjs';
import {readReview} from '../src/review/render.mjs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const cli=join(root,'packages/cli/bin/esk.mjs');
const template=join(root,'skills/to-spec/assets/spec-template.md');
const simulation=join(root,'skills/to-spec/assets/simulation.md');
const read=file=>readFileSync(file,'utf8');
function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'esk declarative '));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function run(...args) {
  return spawnSync(process.execPath,[cli,...args],{encoding:'utf8',cwd:tmpdir()});
}
const source=`<Spec locale="zh-CN" />
# 测试规格

修订 1 · 草稿

## 需求 {#requirements}
<a id="R1"></a>
### R1 保存设置

保存用户设置。

## 验收标准 {#acceptance}
<a id="AC1"></a>
- AC1 · [R1](#R1)：设置保存成功。

## 待确认事项
### Q1 保存方式

自动保存还是手动保存？
`;

test('Markdown spec renders, validates and extracts with both output forms',t=>{
  const dir=setup(t),file=join(dir,'spec.md');
  writeFileSync(file,source);
  for(const args of [[join(dir,'one.html')],['--output',join(dir,'two.html')]]) {
    const result=run('spec','render',file,...args);
    assert.equal(result.status,0,result.stderr);
    const html=read(args.at(-1));
    assert.match(html,/保存设置/);
    assert.match(html,/修订 1/);
    assert.match(html,/id="Q1"/);
    assert.doesNotMatch(html,/data-question|esk-feedback|规格评审|复制反馈|<textarea|<select/);
  }
  const valid=run('spec','validate',file);
  assert.equal(valid.status,0,valid.stderr);
  const extracted=run('spec','extract',file,'--json');
  assert.equal(extracted.status,0,extracted.stderr);
  const data=JSON.parse(extracted.stdout);
  assert.equal(data.requirements.length,1);
  assert.match(data.requirements[0].text,/保存用户设置/);
  assert.deepEqual(data.acceptance[0].refs,['R1']);
  assert.match(run('spec','extract',file,'--section','requirements').stdout,/保存用户设置/);
  assert.equal(run('spec','enhance',file,'--in-place').status,1);
  assert.equal(read(file),source);
  assert.match(extracted.stdout,/AC1/);
});

test('plain template renders directly, with CLI locale taking precedence over optional metadata',t=>{
  const dir=setup(t), file=join(dir,'spec.md');
  const valid=run('spec','validate',template);
  assert.equal(valid.status,0,valid.stderr);
  for(const [name,header,override,expected] of [
    ['default','','','zh-CN'],['flag','','en','en'],['header','en','','en'],['override','en','zh-CN','zh-CN']
  ]) {
    const input=header ? file : template, output=join(dir,name+'.html');
    if(header) writeFileSync(file,`<Spec locale="${header}" />\n`+read(template));
    const result=run('spec','render',input,output,...(override?['--locale',override]:[]));
    assert.equal(result.status,0,result.stderr);
    assert.ok(read(output).includes(`<html lang="${expected}">`));
    const extract=path=>JSON.parse(run('spec','extract',path,'--json').stdout);
    assert.deepEqual(extract(output),extract(template));
    assert.equal(run('spec','validate',output).status,0);
  }
  assert.match(run('spec','render',template,join(dir,'invalid.html'),'--locale','fr').stderr,/locale/);
});

test('invalid declarative contracts fail without modifying input',t=>{
  const file=join(setup(t),'invalid.md');
  const invalid=[
    source.replace('<Spec locale="zh-CN" />','<Spec />'),
    source.replace('zh-CN','fr'),
    source.replace('### R1','### R2'),
    source+'\n<Question id="Q1" type="text" required="true">\n回答\n</Question>',
    source.replace('[R1](#R1)','[R9](#R9)'),
    source+'\n[unsafe](javascript:alert(1))',
    source+'\n![image](https://example.com/test.png)',
    source+'\n<Unknown />',
    source+'\n```esk-demo\n<p>missing id</p>\n```\n',
    source+'\n```esk-demo id=1bad\n<p>bad id</p>\n```\n',
    source+'\n```esk-demo id=dup\n<p>a</p>\n```\n```esk-demo id=dup\n<p>b</p>\n```\n',
    source+'\n```esk-demo id=empty\n```\n',
    source+'\n```esk-demo id=tall height=5000\n<p>too tall</p>\n```\n',
    source+'\n```esk-demo id=badattr foo=bar\n<p>x</p>\n```\n',
  ];
  for(const content of invalid) {
    writeFileSync(file,content);
    const result=run('spec','validate',file);
    assert.notEqual(result.status,0,content);
    assert.ok(result.stderr.trim());
    assert.equal(read(file),content);
  }
});

test('Markdown rejects raw HTML and escapes fenced code',t=>{
  const dir=setup(t),file=join(dir,'unsafe.md'),output=join(dir,'out.html');
  writeFileSync(file,source+'\n<script>alert(7319)</script>\n');
  const result=run('spec','render',file,output);
  assert.equal(result.status,1);
  assert.match(result.stderr,/HTML/);
  writeFileSync(file,source+'\n```html\n<script>alert(7319)</script>\n```\n');
  assert.equal(run('spec','render',file,output).status,0);
  assert.ok(!read(output).includes('<script>alert(7319)</script>'));
  assert.match(read(output),/&lt;script&gt;alert/);
});

test('spec is a standalone demo without review sessions or stored decisions',t=>{
  const dir=setup(t), file=join(dir,'draft.md'), html=join(dir,'draft.html');
  writeFileSync(file,read(template)+'\n'+read(simulation));
  const output=prepareSpec(file).render();
  writeFileSync(html,output);
  assert.equal(run('spec','validate',html).status,0);
  assert.doesNotMatch(output,/draft.json|esk-feedback|specOutcome|发送反馈|规格评审|<textarea|<select/);
  assert.match(output,/data-esk-demo="save-order"/);
  assert.doesNotMatch(run('--help').stdout,/spec serve|spec enhance|<spec\|review> serve/);
  assert.equal(run('spec','serve',file,'--no-open').status,1);
});

test('unanchored IDs and consecutive acceptance items work in English',t=>{
  const file=join(setup(t),'plain.md');
  writeFileSync(file,'<Spec locale="en" />\n# Search\n\nDraft 1\n\n### R1 Search\n\nEnter text.\n\n## Checks\n- AC1 [R1](#R1) Refresh.\n- AC2 [R1](#R1) Clear.\n');
  const data=JSON.parse(run('spec','extract',file,'--json').stdout);
  assert.deepEqual(data.problems,[]);
  assert.deepEqual(data.acceptance.map(x=>x.id),['AC1','AC2']);
  assert.match(prepareSpec(file).render(),/Follow system/);
});

test('Markdown review parses aligned content, demos and report identity',t=>{
  const dir=setup(t),file=join(dir,'review.md');
  const source=read(join(root,'skills/code-review/assets/example.md'));
  const check=text=>{writeFileSync(file,text);return readReview(file)};
  const review=check(source);
  assert.equal(review.findings[0].trigger.startsWith('服务端已经保存消息 A'),true);
  assert.equal(review.findings[0].blockingReason.startsWith('重试是正常的失败恢复操作'),true);
  assert.equal(review.findings[0].recommendation.startsWith('本地队列保留'),true);
  assert.match(review.findings[0].triggerHtml,/消息 A/);
  assert.equal(review.demos.length,1);
  assert.equal(review.demos[0].id,'retry');
  assert.equal(review.demos[0].relatedFinding,'F-001');
  assert.match(review.unknowns, /跨请求去重/);
  assert.match(review.limitations,/不能作为合并或发布授权/);
  assert.notEqual(check(source.replace('本地队列保留首次发送的编号','重试沿用首次发送的编号')).reportId,review.reportId);
  assert.notEqual(check(source.replace('## 限制','## 限制\n\n新增限制。')).reportId,review.reportId);
  assert.throws(()=>check(source.replace('**审查结论：** REQUEST CHANGES','**审查结论：** APPROVE')),/does not match/);
  assert.throws(()=>check(source.replace('- **阻塞理由：** 重试是正常的失败恢复操作，却会造成用户可见的重复消息，属于本次改动引入的数据完整性问题。\n','')),/blocking rationale/);
  assert.throws(()=>check(source.replace('## 待澄清事项','## 待澄清事项\n\n<script>alert(1)</script>\n')),/Raw HTML/);
  assert.throws(()=>check(source+'\n## 交互式演示\n\n```esk-demo id=absent finding=F-999\n<p>x</p>\n```\n'),/related finding/);
  assert.throws(()=>check(source.replace('## 限制','## 未知章节\n\n内容\n\n## 限制')),/Unknown review section/);
  const jsonInput=join(dir,'json-input.json');writeFileSync(jsonInput,'{}');
  assert.throws(()=>readReview(jsonInput),/Markdown/);
});

test('English Markdown review aliases render the same structure',t=>{
  const dir=setup(t),file=join(dir,'review.md');
  const source=`---
schemaVersion: 1
locale: en
repository: example/app
baseSha: "${'a'.repeat(40)}"
headSha: "${'b'.repeat(40)}"
verdict: APPROVE
---

# Check fixes

**Verdict:** APPROVE

**Reason:** No blocking issue remains.

**Scope:** One change.

## Findings

### F-001 Missing label

- **Severity:** low
- **Blocking:** false
- **Location:** \`src/ui.ts:12\`
- **Trigger:** The label is hidden.
- **Impact:** A user misses context.
- **Evidence:** The render path has no label.
- **Counterevidence:** No caller supplies one.

## Verification

### Unit checks

- **Status:** PASS
- **Type:** Unit test
- **Required:** true
- **Details:** The new assertion passes.
`;
  writeFileSync(file,source);
  const review=readReview(file);
  assert.equal(review.locale,'en');
  assert.equal(review.verdict,'APPROVE');
  assert.equal(review.findings[0].trigger,'The label is hidden.');
  assert.equal(review.evidence[0].status,'PASS');
  assert.equal(review.changes.length,0);
  const output=join(dir,'review.html');
  const result=run('review','render',file,output);
  assert.equal(result.status,0,result.stderr);
  assert.match(read(output),/Findings/);
  assert.match(read(output),/Trigger/);
  assert.match(read(output),/APPROVE/);
});

test('code-review template and interactive example differ only by the optional demo',()=>{
  const canonical=read(join(root,'skills/code-review/assets/review-template.md'));
  const example=read(join(root,'skills/code-review/assets/example.md'));
  assert.equal(example.replace(/```esk-demo[\s\S]*?```\n\n/,''),canonical);
  const plain=readReview(join(root,'skills/code-review/assets/review-template.md'));
  const interactive=readReview(join(root,'skills/code-review/assets/example.md'));
  assert.equal(plain.demos,undefined);
  assert.equal(interactive.demos.length,1);
  for(const key of ['verdict','summary','scope','findings','changes','evidence','tour','unknowns','limitations']){
    assert.deepEqual(plain[key],interactive[key],key);
  }
});
