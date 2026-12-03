import { NextResponse } from "next/server";
import { Prisma, type Task } from "@prisma/client";
import { prisma } from "./prisma";
import { access, safeJson, identitySelect } from "./api-access";
import { taskScope } from "./scope";
import { validateTaskInput } from "./task-input";
import { createAuditLog } from "./audit";
import { stampAction } from "./permission-versions";
import { en } from "@/i18n/en";
import { ar } from "@/i18n/ar";

type Gate = Exclude<Awaited<ReturnType<typeof access>>, Response>;
type Tx = Prisma.TransactionClient;
export class TaskError extends Error { constructor(public status: number, key: string) { super(key); } }
export const taskInclude = {assignedTo:{select:identitySelect},createdBy:{select:identitySelect},approvedBy:{select:identitySelect},rejectedBy:{select:identitySelect},case:true} as const;
// v0.11.0 (D19): an approver is whoever holds approveTasks with scope ALL; no role names (design §7, §9).
export function isTaskApprover(a: Gate) { return a.snapshot.keys.approveTasks?.granted === true && a.snapshot.keys.approveTasks.scope === "ALL"; }
export function validateTransition(task: Pick<Task,"status">, next: unknown) {
 if (["REJECTED","CANCELLED"].includes(task.status)) throw new TaskError(409,"tasks.final");
 if (next === undefined || next === task.status) return;
 const allowed: Record<string,string[]> = {TODO:["IN_PROGRESS"],IN_PROGRESS:["TODO","COMPLETED"],COMPLETED:["IN_PROGRESS"]};
 if (!allowed[task.status]?.includes(String(next))) throw new TaskError(409,"tasks.invalidTransition");
}
async function lockedTask(tx: Tx,id:string,a:Gate,key:string) {
 await tx.$queryRaw`SELECT id FROM "Task" WHERE id=${id} FOR UPDATE`;
 const task=await tx.task.findFirst({where:{AND:[{id},taskScope(a.user,a.snapshot.keys[key])]}});
 if(!task)throw new TaskError(404,"tasks.notFound");return task;
}
async function audit(tx:Tx,a:Gate,action:string,id:string,details:unknown) { await createAuditLog(a.user.id,action,"Task",id,details,null,"TASK",tx); }
async function notify(tx:Tx,task:Task,type:string,ids?:string[]) {
 // Approvers are found by permission. The creator is left out of "waiting for approval": they cannot approve it (D20).
 const users=ids?await tx.user.findMany({where:{id:{in:Array.from(new Set(ids))},isActive:true,deletedAt:null},select:{id:true}}):await tx.user.findMany({where:{isActive:true,deletedAt:null,...(type==='TASK_PENDING_APPROVAL'?{id:{not:task.createdById}}:{}),dbRole:{permissions:{some:{permission:{key:"approveTasks"},granted:true,scope:"ALL"}}}},select:{id:true}});
 const key='tasks.notification.'+type;
 // The message names the task so a list of notifications is readable without opening each one.
 const label=task.title||task.titleAr;const labelAr=task.titleAr||task.title;
 if(users.length)await tx.notification.createMany({data:users.map(u=>({userId:u.id,type,title:en[key]??type,titleAr:ar[key]??type,message:(en[key]??type)+': '+label,messageAr:(ar[key]??type)+': '+labelAr,link:'/tasks/'+task.id}))});
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
function completedData(task:Task,data:Record<string,string|Date|null>){validateTransition(task,data.status);return {...data,...(data.status&&data.status!==task.status?{completedAt:data.status==='COMPLETED'?new Date():null}:{})} as Prisma.TaskUncheckedUpdateInput;}
export async function createTask(a:Gate,body:Record<string,unknown>){
 if(!body||typeof body!=='object'||Array.isArray(body))throw new TaskError(400,'tasks.invalidField');
 const input={...body};delete input.status;
 const data=await validateTaskInput(input,a.user,true);
 return prisma.$transaction(async tx=>{
 const task=await tx.task.create({data:{...data,title:String(data.title),titleAr:String(data.titleAr??''),priority:String(data.priority??'MEDIUM'),assignedToId:String(data.assignedToId??a.user.id),createdById:a.user.id,status:'PENDING_APPROVAL'} as Prisma.TaskUncheckedCreateInput});
 await audit(tx,a,'TASK_CREATED',task.id,{submittedById:a.user.id});await notify(tx,task,'TASK_PENDING_APPROVAL');return task;
 });
}
export async function decideTask(a:Gate,id:string,approve:boolean,note:unknown){
 if(!isTaskApprover(a))throw new TaskError(403,'tasks.forbidden');
 if(!approve&&(typeof note!=='string'||!note.trim()||note.length>2000))throw new TaskError(400,'tasks.noteRequired');
 return prisma.$transaction(async tx=>{const prev=await lockedTask(tx,id,a,'approveTasks');if(prev.status!=='PENDING_APPROVAL')throw new TaskError(409,'tasks.invalidTransition');
 // v0.11.0 (D20): nobody approves or rejects what they created.
 if(prev.createdById===a.user.id)throw new TaskError(403,'tasks.selfApproval');
 const task=await tx.task.update({where:{id},data:approve?{status:'TODO',approvedById:a.user.id,approvedAt:new Date(),revision:{increment:1}}:{status:'REJECTED',rejectedById:a.user.id,rejectedAt:new Date(),rejectionNote:String(note).trim(),revision:{increment:1}}});
 await audit(tx,a,approve?'TASK_APPROVED':'TASK_REJECTED',id,{before:prev,after:task});await stampAction(tx,{entityType:'Task',entityId:id,action:approve?'TASK_APPROVED':'TASK_REJECTED',userId:a.user.id,roleName:a.snapshot.roleName,permissionKey:'approveTasks'});await notify(tx,task,approve?'TASK_APPROVED':'TASK_REJECTED',approve?[task.createdById,task.assignedToId]:[task.createdById]);return task;
 });
}
export async function patchTask(a:Gate,id:string,body:Record<string,unknown>){
 return prisma.$transaction(async tx=>{
 const prev=await lockedTask(tx,id,a,'editTasks');const data=await validateTaskInput(body,a.user);const update=completedData(prev,data);
 if(!Object.keys(data).length)throw new TaskError(400,'tasks.invalidField');
 if(await tx.taskChangeRequest.findFirst({where:{taskId:id,status:'PENDING'}}))throw new TaskError(409,'tasks.changeRequest.alreadyPending');
 if(isTaskApprover(a)){const task=await tx.task.update({where:{id},data:{...update,revision:{increment:1}}});await audit(tx,a,prev.status==='COMPLETED'&&data.status==='IN_PROGRESS'?'TASK_REOPENED':'TASK_UPDATED',id,{before:prev,after:task,approvedBy:a.user.id});return {task};}
 const previousValues:Record<string,unknown>={};for(const key of Object.keys(data))previousValues[key]=prev[key as keyof Task];
 const changeRequest=await tx.taskChangeRequest.create({data:{taskId:id,requestedById:a.user.id,baseRevision:prev.revision,previousValues:json(previousValues),newValues:json(data)}});
 await audit(tx,a,'TASK_CHANGE_REQUESTED',id,{changeRequestId:changeRequest.id,previousValues,newValues:data});await notify(tx,prev,'TASK_CHANGE_REQUESTED');return {changeRequest};
 });
}
export async function reviewChange(a:Gate,id:string,action:'approve'|'reject'|'withdraw',note:unknown){
 if(action!=='withdraw'&&!isTaskApprover(a))throw new TaskError(403,'tasks.forbidden');
 if(action==='reject'&&(typeof note!=='string'||!note.trim()||note.length>2000))throw new TaskError(400,'tasks.noteRequired');
 return prisma.$transaction(async tx=>{
 const initial=await tx.taskChangeRequest.findUnique({where:{id}});if(!initial)throw new TaskError(404,'tasks.notFound');
 const task=await lockedTask(tx,initial.taskId,a,action==='withdraw'?'editTasks':'approveTasks');const request=await tx.taskChangeRequest.findUniqueOrThrow({where:{id}});
 if(action==='withdraw'&&request.requestedById!==a.user.id)throw new TaskError(403,'tasks.forbidden');
 if(request.status!=='PENDING')throw new TaskError(409,'tasks.changeRequest.closed');
 if(action!=='withdraw'&&request.requestedById===a.user.id)throw new TaskError(403,'tasks.selfApproval');
 if(action!=='withdraw'&&task.revision!==request.baseRevision)throw new TaskError(409,'tasks.changeRequest.stale');
 if(action==='approve'){
 if(request.payloadVersion!==1||!request.newValues||Array.isArray(request.newValues)||typeof request.newValues!=='object')throw new TaskError(400,'tasks.invalidField');
 const data=await validateTaskInput(request.newValues as Record<string,unknown>,a.user);const update=completedData(task,data);
 await tx.task.update({where:{id:task.id},data:{...update,revision:{increment:1}}});
 if(task.status==='COMPLETED'&&data.status==='IN_PROGRESS')await audit(tx,a,'TASK_REOPENED',task.id,{changeRequestId:id});
 }
 const result=await tx.taskChangeRequest.update({where:{id},data:{status:action==='approve'?'APPROVED':action==='reject'?'REJECTED':'WITHDRAWN',reviewedById:a.user.id,reviewedAt:new Date(),reviewNote:typeof note==='string'?note.trim():null}});
 await audit(tx,a,'TASK_CHANGE_'+result.status,task.id,{changeRequestId:id,previousValues:request.previousValues,newValues:request.newValues,reviewNote:result.reviewNote});
 if(action!=='withdraw'){await stampAction(tx,{entityType:'Task',entityId:task.id,action:'TASK_CHANGE_'+result.status,userId:a.user.id,roleName:a.snapshot.roleName,permissionKey:'approveTasks'});await notify(tx,task,'TASK_CHANGE_'+result.status,[request.requestedById,task.assignedToId]);}return result;
 });
}
export async function deleteTask(a:Gate,id:string){return prisma.$transaction(async tx=>{const task=await lockedTask(tx,id,a,'deleteTasks');await tx.task.update({where:{id},data:{deletedAt:new Date(),revision:{increment:1}}});await audit(tx,a,'TASK_DELETED',id,{before:task});return {ok:true};});}
export async function taskResponse(run:()=>Promise<unknown>,status=200){try{return await safeJson(await run(),{status});}catch(e){if(e instanceof TaskError)return NextResponse.json({error:e.message},{status:e.status});if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')return NextResponse.json({error:'tasks.changeRequest.alreadyPending'},{status:409});if(e instanceof Error&&e.message.startsWith('tasks.'))return NextResponse.json({error:e.message},{status:400});return NextResponse.json({error:'tasks.failed'},{status:500});}}
