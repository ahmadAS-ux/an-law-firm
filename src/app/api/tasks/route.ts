import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';
import {taskScope} from '@/lib/scope';
import {taskResponse,taskInclude,createTask} from '@/lib/task-workflow';
export const dynamic='force-dynamic';


export const GET=withPermissionCache(async(r:Request)=>{const a=await access('viewTasks');if(a instanceof Response)return a;const status=new URL(r.url).searchParams.get('status');return taskResponse(async()=>({tasks:await prisma.task.findMany({where:{AND:[taskScope(a.user,a.snapshot.keys.viewTasks),status?{status}:{}]},include:taskInclude,orderBy:{createdAt:'desc'},take:500})}));});
export const POST=withPermissionCache(async(r:Request)=>{const a=await access('createTasks');if(a instanceof Response)return a;return taskResponse(async()=>({task:await createTask(a,await r.json())}),201);});
