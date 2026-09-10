import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";import {prisma} from "@/lib/prisma";import {caseScope,taskScope,workScope} from "@/lib/scope";
export const dynamic="force-dynamic";
async function handleGET(){const a=await access("viewDashboard");if(a instanceof Response)return a;const{user,snapshot:s}=a;const [activeCases,pendingTasks,weekLogs,unread]=await Promise.all([prisma.case.count({where:{AND:[caseScope(user,s.keys.viewCases),{status:{in:["OPEN","ACTIVE"]}}]}}),prisma.task.count({where:{AND:[taskScope(user,s.keys.viewTasks),{status:{in:["TODO","IN_PROGRESS"]}}]}}),prisma.workLog.aggregate({where:{AND:[workScope(user,s.keys.viewOthersTimeEntries?.granted?s.keys.viewOthersTimeEntries:s.keys.viewOwnTimeEntries),{date:{gte:new Date(Date.now()-7*86400000)}}]},_sum:{hours:true}}),prisma.notification.count({where:{userId:user.id,isRead:false}})]);return safeJson({activeCases,pendingTasks,hoursThisWeek:weekLogs._sum.hours??0,unreadNotifications:unread});}

export const GET=withPermissionCache(handleGET);
