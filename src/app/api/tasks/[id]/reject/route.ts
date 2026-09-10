import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';


import {taskResponse,decideTask} from '@/lib/task-workflow';
export const dynamic='force-dynamic';
type Ctx={params:{id:string}};
export const POST=withPermissionCache(async(r:Request,{params}:Ctx)=>{const a=await access('approveTasks');if(a instanceof Response)return a;return taskResponse(async()=>({task:await decideTask(a,params.id,false,(await r.json().catch(()=>({}))).note)}));});