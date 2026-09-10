import {spawnSync} from "node:child_process";
import {appendFileSync,mkdirSync,statSync} from "node:fs";
import path from "node:path";
const version=process.argv[2];if(!["v080","v090"].includes(version))throw new Error("Specify v080 or v090");
const database=process.env.DATABASE_URL;const shadow=process.env.SHADOW_DATABASE_URL;
const log=path.resolve(`docs/verification/staging-${version}.md`);
function note(s:string){appendFileSync(log,s+"\n","utf8");}
if(!database||!shadow){note("BLOCKED: process DATABASE_URL and SHADOW_DATABASE_URL are required; no dotenv fallback or migration executed.");process.exit(1);}
const shadowUrl=new URL(shadow);if(!["localhost","127.0.0.1"].includes(shadowUrl.hostname)||shadow===database)throw new Error("Shadow must be a distinct disposable local database");
const secrets=[database,shadow,new URL(database).password,process.env.RENDER_API_KEY].filter((v):v is string=>!!v);
function run(command:string,args:string[],label:string){const r=spawnSync(command,args,{encoding:"utf8",env:process.env,windowsHide:true});let text=(r.stdout??"")+(r.stderr??"");for(const secret of secrets)text=text.split(secret).join("[REDACTED]");text=text.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi,"[DATABASE_URL REDACTED]");note(`\nCommand: ${label}\nExit: ${r.status}\n\n\`\`\`text\n${text}\`\`\``);return r.status;}
mkdirSync("docs/backups",{recursive:true});const backup=path.resolve(`docs/backups/pre-${version}-${new Date().toISOString().replace(/[:.]/g,"-")}.dump`);
if(run("pg_dump",["-F","c","-f",backup,"--dbname",database],"pg_dump -F c --dbname [process DATABASE_URL] -f [version timestamp backup]")!==0||statSync(backup).size===0)process.exit(1);
note(`Backup: ${path.basename(backup)}; ${statSync(backup).size} bytes. Restore rehearsal remains separate.`);
const cli="node_modules/prisma/build/index.js";
const diff=run(process.execPath,[cli,"migrate","diff","--from-url",database,"--to-migrations","prisma/migrations","--shadow-database-url",shadow,"--exit-code"],"node Prisma migrate diff --from-url [process DATABASE_URL] --to-migrations prisma/migrations --shadow-database-url [local disposable] --exit-code");if(diff!==0&&diff!==2)process.exit(1);
if(run(process.execPath,[cli,"migrate","deploy"],"node Prisma migrate deploy")!==0){const migration=version==="v080"?"20260910000000_v080_auth":"20260910010000_v090_task_approvals";run(process.execPath,[cli,"migrate","resolve","--rolled-back",migration],`node Prisma migrate resolve --rolled-back ${migration}`);note("PARTIAL: deploy failed. Preserve backup and current state; inspect failed SQL. Restore only into a separate database first; do not reset staging. Continue independent code work.");process.exit(1);}
if(run(process.execPath,[cli,"migrate","status"],"node Prisma migrate status")!==0)process.exit(1);
if(run(process.execPath,["node_modules/tsx/dist/cli.mjs","prisma/seed/cli.ts","reference"],"reference seed only")!==0)process.exit(1);
note("Migration and reference seed finished. Deploy and HTTP smoke verification are separate gates.");
