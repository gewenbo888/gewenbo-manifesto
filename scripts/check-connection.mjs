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
  const format='%{http_code} %{ssl_verify_result} %{time_connect} %{time_appconnect} %{time_total} %header{x-vercel-id}';
  const args=['-q','-sS','--max-time','12','--connect-timeout','8','-w','\n'+format,url];
  try {
    const {stdout}=await exec('curl',args,{maxBuffer:2*1024*1024});
    const split=stdout.lastIndexOf('\n');
    const body=stdout.slice(0,split);
    const [status,tls,tcp,handshake,total,edge]=stdout.slice(split+1).split(' ');
    const file=new URL(url).pathname.slice(1);
    const valid=file ? body===readFileSync(new URL('../'+file,import.meta.url),'utf8') : body.includes('id="book-title"');
    console.log({url,status,tls,tcp,handshake,total,edge,valid});
    if(status!=='200'||tls!=='0'||!valid)process.exitCode=1;
  } catch(err) {
    console.error(url, labels[err.code]||'curl',err.code,err.stderr?.trim());
    process.exitCode=1;
  }
}
console.log(new Date().toISOString(), 'DNS',await lookup('psyverse.fun',{all:true}).catch(e=>e.code));
await Promise.all([root,root+'robots.txt',root+'sitemap.xml',root+'sitemap.txt','https://manifesto.psyverse.fun/','https://gewenbo-manifesto.vercel.app/'].map(check));
