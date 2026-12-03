// v0.10.1: one permission map drives the sidebar and the "no permission" page state (BUG-066).
import {describe,it,expect} from "vitest";
import {ruleFor,mayOpen} from "../route-permissions";
const user=(roleName:string,keys:string[])=>({roleName,permissions:{keys:Object.fromEntries(keys.map(k=>[k,{granted:true}]))}});

describe("route permission rules",()=>{
  it("uses the most specific rule",()=>{expect(ruleFor("/work-logs/dashboard")?.perm).toBe("viewAllReports");expect(ruleFor("/work-logs/my-logs")?.perm).toBe("viewOwnTimeEntries");expect(ruleFor("/settings/users")?.perm).toBe("manageUsers");expect(ruleFor("/settings")?.perm).toBe("systemSettings");});
  it("does not match on a shared prefix that is not a path segment",()=>{expect(ruleFor("/tasksx")).toBeNull();expect(ruleFor("/clients-archive")).toBeNull();});
  it("dashboard is open to every signed-in user, closed when signed out",()=>{expect(mayOpen("/",user("ACCOUNTANT",[]))).toBe(true);expect(mayOpen("/",null)).toBe(false);});
  it("System Admin and Accountant cannot open client, case, matter or file pages",()=>{for(const role of ["SYSTEM_ADMIN","ACCOUNTANT"])for(const p of ["/clients","/cases/abc","/matters","/files"])expect(mayOpen(p,user(role,["viewTasks","viewNotifications"]))).toBe(false);});
  // v0.11.0 (D19): the permission decides, whatever the role.
  it("Approvals follows the approveTasks grant, not the role",()=>{expect(mayOpen("/approvals",user("PARTNER",["approveTasks"]))).toBe(true);expect(mayOpen("/approvals",user("DEPARTMENT_MANAGER",["approveTasks"]))).toBe(true);expect(mayOpen("/approvals",user("ADMIN_STAFF",[]))).toBe(false);});
  it("task pages follow viewTasks",()=>{expect(mayOpen("/tasks/t1",user("EMPLOYEE",["viewTasks"]))).toBe(true);expect(mayOpen("/calendar",user("EMPLOYEE",[]))).toBe(false);});
});

// v0.10.1: Latin runs inside Arabic text (BUG-067) — no trailing space inside a run; "UTC+3" stays whole.
import {bidiSegments} from "../bidi-segments";
describe("bidi segments",()=>{
  it("keeps the space outside the Latin run",()=>expect(bidiSegments("مزامنة تقويم Outlook ستتوفر")).toEqual([{text:"مزامنة تقويم ",latin:false},{text:"Outlook",latin:true},{text:" ستتوفر",latin:false}]));
  it("keeps UTC+3 together with the parentheses outside",()=>expect(bidiSegments("توقيت الرياض (UTC+3)").map(s=>s.text)).toEqual(["توقيت الرياض (","UTC+3",")"]));
  it("joins multi-word Latin names",()=>{expect(bidiSegments("تكامل Microsoft 365").find(s=>s.latin)?.text).toBe("Microsoft 365");expect(bidiSegments("Abdullah Alaamri & Dr. Nawaf Law Firm")).toEqual([{text:"Abdullah Alaamri & Dr. Nawaf Law Firm",latin:true}]);});
  it("separates Latin words split by Arabic",()=>expect(bidiSegments("PDF أو Word").filter(s=>s.latin).map(s=>s.text)).toEqual(["PDF","Word"]));
});
