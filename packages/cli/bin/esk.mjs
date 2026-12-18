#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {serve} from '../src/shared/server.mjs';
import {readReport, render, renderHtml} from '../src/review/render.mjs';
import {validateFeedback} from '../src/review/feedback.mjs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const [domain, command, ...args] = process.argv.slice(2);
const help = `esk ${pkg.version} · Node.js 22+
  esk doctor [--json]
  esk spec extract FILE [--section ID] [--json]
  esk spec validate FILE
  esk spec enhance FILE (--in-place | --output FILE)
  esk review validate REPORT
  esk review render REPORT (--output HTML | HTML)
  esk review compare PREVIOUS [CURRENT [OUT]] [--output OUT] [--feedback FILE] [--checks FILE]
  esk review publish REPORT PR_URL [--dry-run]
  esk <spec|review> serve FILE [FEEDBACK | --feedback FILE] [--no-open]`;

function options(strings=[],flags=[],max=1) {
  const {positionals,values}=parseArgs({args,allowPositionals:true,options:Object.fromEntries([
    ...strings.map(key=>[key,{type:'string'}]), ...flags.map(key=>[key,{type:'boolean'}])
  ])});
  if (!positionals[0] || positionals.length>max) throw Error(help);
  return {input:positionals[0],second:positionals[1],...values};
}

async function run() {
  if (!domain || ['--help','-h'].includes(domain) || args.includes('--help') || command==='--help') return console.log(help);
  if (['--version','-v'].includes(domain)) return console.log(pkg.name,pkg.version);
  if (domain==='doctor') {
    const pele=JSON.parse(readFileSync(new URL(import.meta.resolve('pele/package.json'))));
    if (pele.version!==pkg.dependencies.pele) throw Error('Unexpected Pele version');
    const info={name:pkg.name,version:pkg.version,node:process.version,pele:pele.version};
    return console.log(command==='--json'?JSON.stringify(info):info);
  }
  if (domain==='review' && ['compare','publish'].includes(command)) {
    process.argv.splice(2,2);
    return command==='compare'?import('../src/review/compare.mjs'):import('../src/review/publish.mjs');
  }
  if (domain==='review' && command==='render') {
    const {input,second,output}=options(['output'],[],2);
    if (!!second===!!output) throw Error(help);
    return render(input,output??second);
  }
  if (domain==='review' && command==='validate') return console.log(readReport(options().input).reportId);
  if (command==='serve' && ['spec','review'].includes(domain)) {
    const params=options(['feedback'],['no-open'],2);
    if (params.second && params.feedback) throw Error(help);
    const config={input:params.input,destination:params.feedback??params.second,noOpen:params['no-open']};
    if (domain==='review') {
      const report=readReport(params.input);
      return serve({...config,documentId:report.reportId,render:session=>renderHtml(report,session),
        validate:data=>validateFeedback(report,data)});
    }
    const {specSession}=await import('../src/spec/session.mjs');
    return serve({...config,...specSession(params.input)});
  }
  if (domain==='spec') {
    if (command==='enhance') {
      const {enhance}=await import('../src/spec/session.mjs');
      return enhance(options(['output'],['in-place']));
    }
    if (command==='validate') {
      const {specSession}=await import('../src/spec/session.mjs');
      return console.log(specSession(options().input).summary);
    }
    if (command==='extract') {
      const {extractSpec}=await import('../src/spec/extract.mjs');
      const params=options(['section'],['json']);
      const result=extractSpec(readFileSync(params.input,'utf8'),params.input,params.section);
      console.log(params.json?JSON.stringify(result.data):result.text);
      if (result.data.problems.length) process.exitCode=1;
      return;
    }
  }
  throw Error(help);
}

run().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
