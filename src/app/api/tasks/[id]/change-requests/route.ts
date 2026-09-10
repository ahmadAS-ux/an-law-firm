import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';
import {taskScope} from '@/lib/scope';
import {taskResponse,TaskError} from '@/lib/task-workflow';
export const dynamic='force-dynamic';
type Ctx={params:{id:string}};
export const GET=withPermissionCache(async(_r:Request,{params}:Ctx)=>{const a=await access('viewTasks');if(a instanceof Response)return a;return taskResponse(async()=>{const task=await prisma.task.findFirst({where:{AND:[{id:params.id},taskScope(a.user,a.snapshot.keys.viewTasks)]}});if(!task)throw new TaskError(404,'tasks.notFound');return {changeRequests:await prisma.taskChangeRequest.findMany({where:{taskId:params.id},include:{requestedBy:{select:{id:true,name:true,nameAr:true}},reviewedBy:{select:{id:true,name:true,nameAr:true}}},orderBy:{createdAt:'desc'},take:100})};});});