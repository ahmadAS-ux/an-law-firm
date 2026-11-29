import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';
import {taskScope,clientScope} from '@/lib/scope';
import {taskResponse,taskInclude,createTask} from '@/lib/task-workflow';
export const dynamic='force-dynamic';


export const GET=withPermissionCache(async(r:Request)=>{const a=await access('viewTasks');if(a instanceof Response)return a;const params=new URL(r.url).searchParams;const status=params.get('status');const from=Date.parse(params.get('from')??'');const to=Date.parse(params.get('to')??'');const due=Number.isFinite(from)&&Number.isFinite(to)&&to>from&&to-from<=62*86400000?{dueDate:{gte:new Date(from),lt:new Date(to)}}:{};return taskResponse(async()=>{const tasks=await prisma.task.findMany({where:{AND:[taskScope(a.user,a.snapshot.keys.viewTasks),status?{status}:{},due]},include:taskInclude,orderBy:{createdAt:'desc'},take:500});
 // Client names only where the viewer's own client scope allows them (roles without client access see the case reference only).
 const ids=Array.from(new Set(tasks.map(t=>t.case?.clientId).filter((x):x is string=>!!x)));const clients=ids.length?await prisma.client.findMany({where:{AND:[{id:{in:ids}},clientScope(a.user,a.snapshot.keys.viewClients)]},select:{id:true,name:true,nameAr:true}}):[];const byId=new Map(clients.map(c=>[c.id,c]));
 return {tasks:tasks.map(t=>({...t,client:t.case?.clientId?byId.get(t.case.clientId)??null:null}))};});});
export const POST=withPermissionCache(async(r:Request)=>{const a=await access('createTasks');if(a instanceof Response)return a;return taskResponse(async()=>({task:await createTask(a,await r.json())}),201);});
