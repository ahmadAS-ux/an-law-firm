import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';
import {taskScope} from '@/lib/scope';
import {taskResponse,TaskError} from '@/lib/task-workflow';
import {historyEntry,HISTORY_ACTIONS} from '@/lib/task-history';
export const dynamic='force-dynamic';
type Ctx={params:{id:string}};
// Same visibility as the task itself; returns governed-field changes only.
export const GET=withPermissionCache(async(_r:Request,{params}:Ctx)=>{const a=await access('viewTasks');if(a instanceof Response)return a;return taskResponse(async()=>{const task=await prisma.task.findFirst({where:{AND:[{id:params.id},taskScope(a.user,a.snapshot.keys.viewTasks)]},select:{id:true}});if(!task)throw new TaskError(404,'tasks.notFound');const rows=await prisma.auditLog.findMany({where:{entityType:'Task',entityId:task.id,action:{in:[...HISTORY_ACTIONS]}},orderBy:{createdAt:'asc'},take:200,select:{id:true,action:true,createdAt:true,details:true,user:{select:{id:true,name:true,nameAr:true}}}});return {history:rows.map(historyEntry)};});});
