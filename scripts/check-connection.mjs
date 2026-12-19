// Run on the affected network. curl uses the current network and verifies TLS.
// No retries: a transient error should be visible in the report.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync} from 'node:fs';
import {lookup} from 'node:dns/promises';
const exec=promisify(execFile);
const root='https://psyverse.fun/';
const labels={5:'proxy DNS',6:'DNS',7:'TCP',28:'timeout',35:'TLS handshake',60:'certificate',56:'receive'};
async function check(url){
  const format='%{http_code} %{ssl_verify_result} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total} %header{x-vercel-id}';
  function timings(stdout = '') {
    const [status,tls,dns,tcp,handshake,firstByte,total,edge]=stdout.slice(stdout.lastIndexOf('\n')+1).split(' ');
    return {status,tls,dns,tcp,handshake,firstByte,total,edge};
  }
  const args=['-q','-sS','--max-time','12','--connect-timeout','8','-w','\n'+format,url];
  try {
    const {stdout}=await exec('curl',args,{maxBuffer:2*1024*1024});
    const split=stdout.lastIndexOf('\n');
    const body=stdout.slice(0,split);
    const metrics=timings(stdout);
    const {status,tls}=metrics;
    const file=new URL(url).pathname.slice(1);
    const valid=file==='studio' ? body===readFileSync(new URL('../studio.html',import.meta.url),'utf8') : file ? body===readFileSync(new URL('../'+file,import.meta.url),'utf8') : body.includes('id="book-title"');
    console.log({url,...metrics,valid});
    if(status!=='200'||tls!=='0'||!valid)process.exitCode=1;
  } catch(err) {
    console.error({url,stage:labels[err.code]||'curl',code:err.code,...timings(err.stdout),error:err.stderr?.trim()});
    process.exitCode=1;
  }
}
console.log(new Date().toISOString(), 'DNS',await lookup('psyverse.fun',{all:true}).catch(e=>e.code));
await Promise.all([root,root+'studio',root+'robots.txt',root+'sitemap.xml',root+'sitemap.txt','https://manifesto.psyverse.fun/','https://gewenbo-manifesto.vercel.app/'].map(check));
