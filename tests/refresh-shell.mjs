// Run this after changing the release version and any cached app assets.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),path=new URL('sw.js',root);
const sw=readFileSync(path,'utf8');
const version=sw.match(/const RELEASE = '([^']+)'/)[1];
const read=name=>readFileSync(new URL(name,root));
if(!read('coach.js').toString().includes("LIFT_COACH_VERSION='"+version+"'"))throw Error('App and service worker versions must match');
const names=[...sw.split('const ASSETS = [')[1].split('].map')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]);
const hashes=Object.fromEntries(names.map(name=>[name,'sha256-'+createHash('sha256').update(read(name)).digest('base64')]));
writeFileSync(path,sw.split('const SHELL_HASHES = ')[0]+'const SHELL_HASHES = '+JSON.stringify(hashes,null,2)+';\n');
console.log('Updated',names.length,'file hashes for',version);

