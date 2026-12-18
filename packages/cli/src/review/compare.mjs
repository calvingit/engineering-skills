import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {readReport} from './render.mjs';
import {readFeedback} from './feedback.mjs';
import {validateExtras} from './validate.mjs';

const {positionals,values}=parseArgs({allowPositionals:true,options:{output:{type:'string'},feedback:{type:'string'},checks:{type:'string'}}});
if(values.output){if(positionals.length!==2)throw Error("Expected previous and current reports");positionals.push(values.output)}
const [oldPath,newPath,out]=positionals;
const inspect=positionals.length===1&&values.feedback&&!values.checks;
if(!inspect&&positionals.length!==3)throw Error('Usage: esk review compare previous.json [current.json with-history.json] [--feedback previous.feedback.json] [--checks checks.json]');
const a=readReport(oldPath);
const feedback=values.feedback===undefined?undefined:readFeedback(a,values.feedback);
if(inspect){
 console.log(JSON.stringify(feedback));
}else{
 writeComparison();
}

function writeComparison(){
 const b=readReport(newPath);
 if(a.reportId===b.reportId||a.repository!==b.repository||a.baseSha!==b.baseSha||!!a.demo!==!!b.demo||a.scope!==b.scope)throw Error('Reports must be distinct and share repository, baseline, scope and demo status');
 const old=new Map(a.findings.map(f=>[f.id,f])),current=new Map(b.findings.map(f=>[f.id,f]));
 const fields=['title','severity','blocking','location','impact','evidence','counterevidence','source'];
 const changes=[...new Set([...old.keys(),...current.keys()])].map(id=>{const x=old.get(id),y=current.get(id);return {id,title:(y??x).title,status:!x?'new':!y?'not_reported':fields.some(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]))?'changed':'unchanged'}});
 const rounds=[...(a.history?.rounds??[]),{headSha:a.headSha,reportId:a.reportId,verdict:a.verdict,blockers:a.findings.filter(f=>f.blocking).length,required:a.evidence.filter(e=>e.required).length,passed:a.evidence.filter(e=>e.required&&e.status==='PASS').length}].slice(-20);
 const history={rounds,changes,feedback};
 if(values.checks!==undefined)history.checks=JSON.parse(readFileSync(values.checks,'utf8'));
 const {reportId,...data}=b;
 data.history=history;
 validateExtras(data);
 writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
}
