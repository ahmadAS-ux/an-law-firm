import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';
import {taskScope} from '@/lib/scope';
import {taskResponse,taskInclude,patchTask,deleteTask,TaskError} from '@/lib/task-workflow';
export const dynamic='force-dynamic';
type Ctx={params:{id:string}};

export const GET=withPermissionCache(async(_r:Request,{params}:Ctx)=>{const a=await access('viewTasks');if(a instanceof Response)return a;return taskResponse(async()=>{const task=await prisma.task.findFirst({where:{AND:[{id:params.id},taskScope(a.user,a.snapshot.keys.viewTasks)]},include:taskInclude});if(!task)throw new TaskError(404,'tasks.notFound');return {task:{...task,submittedById:task.createdById}};});});
export const PATCH=withPermissionCache(async(r:Request,{params}:Ctx)=>{const a=await access('editTasks');if(a instanceof Response)return a;return taskResponse(async()=>patchTask(a,params.id,await r.json()));});
export const DELETE=withPermissionCache(async(_r:Request,{params}:Ctx)=>{const a=await access('deleteTasks');if(a instanceof Response)return a;return taskResponse(()=>deleteTask(a,params.id));});
