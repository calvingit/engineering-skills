import {messagesFor} from '../shared/i18n.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readReview,render} from './render.mjs';
const [input,pr,...options]=process.argv.slice(2);
if(!input||!pr||options.some(x=>x!=='--dry-run'))throw Error('Usage: esk review publish review.md https://github.com/OWNER/REPO/pull/N [--dry-run]');
if(!/\.md$/i.test(input))throw Error('Review source must be a Markdown file');
const r=readReview(input),match=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/([1-9][0-9]*)\/?$/.exec(pr);
if(r.demo||!match||match[1].toLowerCase()!==r.repository.toLowerCase())throw Error('Refusing to publish a demo or mismatched repository');
const gh=args=>execFileSync('gh',args,{encoding:'utf8',stdio:['ignore','pipe','inherit']});
const url='https://github.com/'+match[1]+'/pull/'+match[2], name='code-review-report';
if(options.includes('--dry-run')){console.log(JSON.stringify({pr:url,name,headSha:r.headSha,reportId:r.reportId,verifiedRemote:false},null,2));process.exit(0)}
const remote=JSON.parse(gh(['pr','view',url,'--json','headRefOid,url']));
if(remote.headRefOid!==r.headSha||remote.url.toLowerCase()!==url.toLowerCase())throw Error('PR head or URL changed; regenerate report');
const dir=mkdtempSync(join(tmpdir(),'code-review-report-'));
try{
  const html=join(dir,'review.html'), rendered=render(input,html);
  if(rendered.reportId!==r.reportId)throw Error('Report changed while publishing');
  // GitHub inserts the artifact as an HTML fragment. Scripts in innerHTML are inert.
  // Parse the standalone report as a document under the same scripts-only sandbox.
  const srcdoc=readFileSync(html,'utf8').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  writeFileSync(html,`<!doctype html><style>body{margin:0}</style><iframe lang="${r.locale}" title="${messagesFor(r.locale).title}" sandbox="allow-scripts" style="display:block;border:0;width:100%;height:100vh" srcdoc="${srcdoc}"></iframe>`);
  console.log(gh(['pr-artifact','publish',url,html,'--name',name,'--commit',r.headSha]));
}finally{rmSync(dir,{recursive:true,force:true})}
