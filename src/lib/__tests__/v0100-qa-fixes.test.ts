// v0.10.0 regression tests for the Critical/High QA fixes (see docs/qa/qa-ux-audit-2026-11.md).
import {describe,it,expect,vi,beforeEach} from "vitest";
vi.mock("@/lib/prisma",()=>({prisma:{task:{findMany:vi.fn()},case:{findMany:vi.fn()},client:{findMany:vi.fn()},matter:{findMany:vi.fn()},workLog:{findMany:vi.fn()},user:{findFirst:vi.fn()},file:{findUnique:vi.fn()}}}));
vi.mock("../permissions.server",()=>({getPermissionSnapshot:vi.fn(),requirePermission:vi.fn()}));
const {prisma}=await import("@/lib/prisma");
const {getPermissionSnapshot}=await import("../permissions.server");
const {safeNextPath}=await import("../safe-next");
const {uploadStorageDurable}=await import("../file-storage");
const {historyEntry}=await import("../task-history");
const {siteAccessPage}=await import("../site-access-page");
const {validateTaskInput}=await import("../task-input");
const {sanitize}=await import("../api-access");
const user={id:"u1",departmentId:"d1"} as never;
beforeEach(()=>{vi.resetAllMocks();vi.mocked(getPermissionSnapshot).mockResolvedValue({roleName:"EMPLOYEE",keys:{viewTasks:{granted:true,scope:"OWN"},viewCases:{granted:true,scope:"OWN"},viewClients:{granted:false,scope:"ALL"}}} as never);});

describe("post-login return path (session expiry keeps the user's place)",()=>{
  it.each([["/tasks/abc","/tasks/abc"],["/tasks?status=TODO","/tasks?status=TODO"],["/settings/users","/settings/users"]])("accepts %s",(input,out)=>expect(safeNextPath(input)).toBe(out));
  it.each([null,"","https://evil.example/x","//evil.example","/\\evil","/login","/change-password","/api/tasks","tasks","/a\u0000b"])("rejects %s",v=>expect(safeNextPath(v as string)).toBeNull());
});

describe("upload storage guard (Critical: Render filesystem is ephemeral)",()=>{
  it("local and non-Render environments accept uploads",()=>expect(uploadStorageDurable({})).toBe(true));
  it("Render without a confirmed persistent disk pauses uploads",()=>expect(uploadStorageDurable({RENDER:"true",UPLOAD_DIR:"/opt/render/project/src/.uploads"})).toBe(false));
  it("Render with UPLOAD_STORAGE_DURABLE=true accepts uploads",()=>expect(uploadStorageDurable({RENDER:"true",UPLOAD_STORAGE_DURABLE:"true"})).toBe(true));
  it("any other flag value keeps uploads paused",()=>expect(uploadStorageDurable({RENDER:"true",UPLOAD_STORAGE_DURABLE:"yes"})).toBe(false));
});

describe("task history shown in the UI (client requirement 5)",()=>{
  const actor={id:"p",name:"Partner",nameAr:"شريك"};
  it("approver direct edit lists previous and new values for governed fields only",()=>{
    const e=historyEntry({id:"a1",action:"TASK_UPDATED",createdAt:new Date("2026-11-01T06:00:00Z"),user:actor,details:JSON.stringify({before:{priority:"LOW",description:"old",createdById:"x",passwordHash:"h"},after:{priority:"HIGH",description:"old",createdById:"y",passwordHash:"k"}})});
    expect(e.changes).toEqual([{field:"priority",previous:"LOW",next:"HIGH"}]);expect(e.actor?.nameAr).toBe("شريك");expect(e.at).toBe("2026-11-01T06:00:00.000Z");
  });
  it("change requests carry requested values and the review note",()=>{
    const e=historyEntry({id:"a2",action:"TASK_CHANGE_REJECTED",createdAt:"2026-11-02T06:00:00Z",user:actor,details:JSON.stringify({changeRequestId:"c",previousValues:{dueDate:null},newValues:{dueDate:"2026-12-01T09:00:00.000Z"},reviewNote:"Keep the date"})});
    expect(e.changes).toEqual([{field:"dueDate",previous:null,next:"2026-12-01T09:00:00.000Z"}]);expect(e.note).toBe("Keep the date");
  });
  it("rejection keeps its note; malformed details never throw",()=>{
    expect(historyEntry({id:"a3",action:"TASK_REJECTED",createdAt:"2026-11-02T06:00:00Z",user:null,details:JSON.stringify({before:{status:"PENDING_APPROVAL"},after:{status:"REJECTED",rejectionNote:"Duplicate"}})}).note).toBe("Duplicate");
    expect(historyEntry({id:"a4",action:"TASK_CREATED",createdAt:"2026-11-02T06:00:00Z",user:null,details:"{not json"}).changes).toEqual([]);
  });
});

describe("site-access page (first contact without the staging credential)",()=>{
  const html=siteAccessPage();
  it("explains both sign-in steps in Arabic and English",()=>{expect(html).toContain('lang="ar" dir="rtl"');expect(html).toContain('lang="en" dir="ltr"');expect(html).toContain("دخول الموقع");expect(html).toContain("Personal sign-in");});
  it("is self-contained and escaped",()=>{expect(html).not.toMatch(/<script|https?:\/\//);expect(html).toContain("A&amp;N");});
});

describe("Arabic-only task titles (Arabic-first entry)",()=>{
  it("an Arabic title alone is accepted and fills the required title column",async()=>{const d=await validateTaskInput({title:"",titleAr:"مراجعة العقد"},user,true);expect(d.title).toBe("مراجعة العقد");expect(d.titleAr).toBe("مراجعة العقد");});
  it("no title in either language is rejected with a specific message",async()=>{await expect(validateTaskInput({title:" ",titleAr:""},user,true)).rejects.toThrow("tasks.titleRequired");await expect(validateTaskInput({description:"x"},user,true)).rejects.toThrow("tasks.titleRequired");});
  it("an English title is kept as entered",async()=>expect((await validateTaskInput({title:"Review",titleAr:""},user,true)).title).toBe("Review"));
});

describe("response sanitizer batching (performance: one scoped query per kind)",()=>{
  it("keeps only visible rows, nulls invisible nested cases, and queries once per kind",async()=>{
    vi.mocked(prisma.task.findMany).mockResolvedValue([{id:"t1"},{id:"t3"}] as never);
    vi.mocked(prisma.case.findMany).mockResolvedValue([{id:"c1"}] as never);
    const out=await sanitize({tasks:[{id:"t1",case:{id:"c1"}},{id:"t2",case:{id:"c1"}},{id:"t3",case:{id:"c2"},passwordHash:"x"}]},user) as {tasks:{id:string;case:unknown;passwordHash?:string}[]};
    expect(out.tasks.map(t=>t.id)).toEqual(["t1","t3"]);
    expect(out.tasks[0].case).toEqual({id:"c1"});expect(out.tasks[1].case).toBeNull();expect(out.tasks[1].passwordHash).toBeUndefined();
    expect(prisma.task.findMany).toHaveBeenCalledTimes(1);expect(prisma.case.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.client.findMany).not.toHaveBeenCalled();
  });
  it("a role without the grant sees nothing (deny predicate preserved)",async()=>{
    vi.mocked(prisma.client.findMany).mockResolvedValue([] as never);
    const out=await sanitize({clients:[{id:"k1"}]},user) as {clients:unknown[]};expect(out.clients).toEqual([]);
    const where=vi.mocked(prisma.client.findMany).mock.calls[0][0] as {where:{AND:unknown[]}};expect(where.where.AND[1]).toEqual({id:{in:[]}});
  });
});
