import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';


import {taskResponse,reviewChange} from '@/lib/task-workflow';
export const dynamic='force-dynamic';
type Ctx={params:{id:string}};
export const POST=withPermissionCache(async(r:Request,{params}:Ctx)=>{const a=await access('approveTasks');if(a instanceof Response)return a;return taskResponse(async()=>({changeRequest:await reviewChange(a,params.id,'approve',(await r.json().catch(()=>({}))).note)}));});