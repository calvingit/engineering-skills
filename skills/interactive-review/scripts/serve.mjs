import {validateFeedback} from './feedback.mjs';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {existsSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {parse,join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {readReport,renderHtml} from './render.mjs';

const {positionals,values}=parseArgs({allowPositionals:true,options:{'no-open':{type:'boolean'}}});
if(positionals.length<1||positionals.length>2)throw Error('Usage: node serve.mjs REPORT.json [FEEDBACK.json] [--no-open]');
const [input,destination]=positionals, {dir,name}=parse(input);
const file=resolve(destination??join(dir,name+'.feedback.json'));
if(existsSync(file))throw Error('Feedback file already exists. Choose a new path: '+file);
const report=readReport(input);
const draftFile=resolve(dir,name+'.'+report.reportId+'.draft.json');
if(file===draftFile)throw Error('Choose a feedback path distinct from the draft file');
let draft=existsSync(draftFile)?readFileSync(draftFile,'utf8'):null;
const route='/'+randomBytes(24).toString('hex')+'/';
let origin,received=false,revision=0;
const server=createServer((req,res)=>{
 const reply=(code,body='')=>res.writeHead(code,{'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY','Content-Type':'text/html; charset=utf-8','Connection':'close'}).end(body);
 if('http://'+req.headers.host!==origin)return reply(403);
 if(req.method==='GET'&&req.url===route)return reply(200,renderHtml(report,{interactive:true,draft,revision}));
 const saving=req.url===route+'draft';
 if(req.method!=='POST'||(!saving&&req.url!==route+'feedback'))return reply(404);
 if(req.headers.origin!==origin)return reply(403);
 if(req.headers['content-type']!=='application/json')return reply(415);
 const chunks=[];
 let bytes=0;
 req.on('data',chunk=>{
  bytes+=chunk.length;
  if(bytes<=1024*1024)chunks.push(chunk);
  else if(!res.writableEnded)reply(413);
 });
 req.on('end',()=>{
  if(res.writableEnded)return;
  if(received)return reply(409);
  let data;
  try{data=JSON.parse(Buffer.concat(chunks).toString())}
  catch(error){if(error instanceof SyntaxError)return reply(400);throw error}
  const feedback=validateFeedback(report,data);
  if(!feedback)return reply(400);
  // Compare the version this page actually read, including on final submission.
  if(req.headers['if-match']!==('"'+revision+'"'))return reply(412);
  const json=JSON.stringify(feedback);
  if(saving){
   const temp=draftFile+'.'+randomBytes(8).toString('hex')+'.tmp';
   try{
    writeFileSync(temp,JSON.stringify({...feedback,draft:true}),{flag:'wx',mode:0o600});
    renameSync(temp,draftFile);
   }catch(error){
    console.error('Cannot save draft:',error.message);
    return reply(500);
   }
   revision++;
   draft=json;
   return reply(204);
  }
  try{writeFileSync(file,json+'\n',{flag:'wx',mode:0o600})}
  catch(error){console.error('Cannot save feedback:',error.message);return reply(error.code==='EEXIST'?409:500)}
  received=true;
  if(draft!==null){
   try{unlinkSync(draftFile)}
   catch(error){if(error.code!=='ENOENT')console.error('Feedback saved but draft cleanup failed:',error.message)}
  }
  res.once('finish',()=>{server.close();server.closeAllConnections()});
  reply(204);
  console.log(json);
 });
});
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port;
 const url=origin+route;
 console.error(url);
 console.error('Waiting for feedback → '+file);
 if(values['no-open'])return;
 const [command,...args]=process.platform==='darwin'?['open']:process.platform==='win32'?
  ['rundll32.exe','url.dll,FileProtocolHandler']:['xdg-open'];
 execFile(command,[...args,url],{timeout:10000},error=>{
  if(error)console.error('Open the URL above manually:',error.message);
 });
});
