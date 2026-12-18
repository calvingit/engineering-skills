import {readFileSync} from 'node:fs';

const actions=['undecided','fix','accept_risk','defer','reject','request_evidence'];

export function validateFeedback(report,d){
 if(d?.draft!==undefined)return;
 if(d?.schemaVersion!==1||d.demo!==!!report.demo||
    ['reportId','repository','baseSha','headSha'].some(k=>d[k]!==report[k])||
    !['undecided','approve','request_changes','request_evidence'].includes(d.outcome)||
    typeof d.rationale!=='string'||!Array.isArray(d.findings)||d.findings.length!==report.findings.length)return;
 const remaining=new Map(report.findings.map(f=>[f.id,f]));
 let blocked=report.verdict!=='APPROVE'||report.evidence.some(e=>e.required&&e.status!=='PASS');
 for(const row of d.findings){
  const finding=remaining.get(row?.findingId);
  if(!finding||!actions.includes(row.action)||typeof row.reason!=='string'||/[\r\n]/.test(row.reason))return;
  remaining.delete(row.findingId);
  if(finding.blocking&&(row.action!=='accept_risk'||!row.reason.trim()))blocked=true;
 }
 return {schemaVersion:1,reportId:report.reportId,repository:report.repository,baseSha:report.baseSha,
  headSha:report.headSha,demo:!!report.demo,outcome:d.outcome,approvalConflict:d.outcome==='approve'&&blocked,
  rationale:d.rationale,findings:d.findings.map(({findingId,action,reason})=>({findingId,action,reason}))};
}

export function readFeedback(report,path){
 if(path.endsWith('.draft.json'))throw Error('Cannot use an autosaved draft');
 const data=validateFeedback(report,JSON.parse(readFileSync(path,'utf8')));
 if(!data)throw Error('Invalid feedback or mismatched previous report');
 return data;
}
