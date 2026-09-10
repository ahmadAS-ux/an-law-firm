import {withPermissionCache} from '@/lib/permissions.server';
import {access} from '@/lib/api-access';
import {prisma} from '@/lib/prisma';

import {taskResponse,taskInclude,isTaskApprover,TaskError} from '@/lib/task-workflow';
export const dynamic='force-dynamic';

export const GET=withPermissionCache(async(r:Request)=>{const a=await access('approveTasks');if(a instanceof Response)return a;return taskResponse(async()=>{if(!isTaskApprover(a))throw new TaskError(403,'tasks.forbidden');const raw=Number(new URL(r.url).searchParams.get('page')??1);const page=Number.isInteger(raw)&&raw>0?raw:1;const take=20;const skip=(page-1)*take;const tasksWhere={deletedAt:null,status:'PENDING_APPROVAL'};const changesWhere={status:'PENDING' as const,task:{deletedAt:null}};const [tasks,changeRequests,taskCount,changeCount]=await Promise.all([prisma.task.findMany({where:tasksWhere,include:taskInclude,orderBy:{createdAt:'asc'},skip,take}),prisma.taskChangeRequest.findMany({where:changesWhere,include:{task:{include:taskInclude},requestedBy:{select:{id:true,name:true,nameAr:true}}},orderBy:{createdAt:'asc'},skip,take}),prisma.task.count({where:tasksWhere}),prisma.taskChangeRequest.count({where:changesWhere})]);return {tasks,changeRequests,taskCount,changeCount,total:taskCount+changeCount,page,pageSize:take};});});