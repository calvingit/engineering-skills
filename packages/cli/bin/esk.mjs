#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {readReview, render} from '../src/review/render.mjs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const [domain, command, ...args] = process.argv.slice(2);
const help = `esk ${pkg.version} · Node.js 22+
  esk doctor [--json]
  esk spec extract FILE [--section ID] [--json]
  esk spec validate FILE
  esk spec render FILE.md (--output HTML | HTML) [--locale zh-CN|en]
  esk spec enhance FILE.html (--in-place | --output HTML)
  esk review validate REVIEW.md
  esk review render REVIEW.md (--output HTML | HTML)
  esk review compare PREVIOUS.md CURRENT.md HISTORY.md [--output HISTORY.md]
  esk review publish REVIEW.md PR_URL [--dry-run]`;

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
  if (domain==='review' && command==='validate') return console.log(readReview(options().input).reportId);
  if (domain==='spec') {
    if (command==='render') {
      const {input,second,output,locale}=options(['output','locale'],[],2);
      if (!/\.md$/i.test(input) || !!second===!!output) throw Error(help);
      const {enhance}=await import('../src/spec/render.mjs');
      return enhance({input,output:output??second,locale});
    }
    if (command==='enhance') {
      const {enhance}=await import('../src/spec/render.mjs');
      const params=options(['output'],['in-place']);
      if (/\.md$/i.test(params.input)) throw Error('Use spec render for Markdown. spec enhance requires an HTML spec.');
      return enhance(params);
    }
    if (command==='validate') {
      const {prepareSpec}=await import('../src/spec/render.mjs');
      return console.log(prepareSpec(options().input).summary);
    }
    if (command==='extract') {
      const {extractSpec}=await import('../src/spec/extract.mjs');
      const params=options(['section'],['json']);
      const {readSpec}=await import('../src/spec/render.mjs');
      const result=extractSpec(readSpec(params.input),params.input,params.section);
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
