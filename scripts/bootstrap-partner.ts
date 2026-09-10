import { PrismaClient } from "@prisma/client";
import { hashPassword, validPassword } from "../src/lib/password";
async function main(){
 if(!process.env.DATABASE_URL||process.env.CONFIRM_FIRST_PARTNER!=="yes")throw new Error("Requires process DATABASE_URL and CONFIRM_FIRST_PARTNER=yes");
 const email=process.env.INITIAL_ADMIN_EMAIL??"";const password=process.env.INITIAL_ADMIN_PASSWORD;
 if(!validPassword(password,email))throw new Error("Initial password does not meet policy");
 const db=new PrismaClient({datasourceUrl:process.env.DATABASE_URL});
 try{const encoded=await hashPassword(password);await db.$transaction(async tx=>{
 const existing=await tx.user.findFirst({where:{email:{equals:email,mode:"insensitive"},dbRole:{name:"PARTNER"},isActive:true,deletedAt:null}});
 if(!existing||existing.passwordHash)throw new Error("Requires an existing active Partner without a password");
 const result=await tx.user.updateMany({where:{id:existing.id,passwordHash:null},data:{passwordHash:encoded,mustChangePassword:true,sessionVersion:{increment:1}}});if(result.count!==1)throw new Error("Account changed concurrently");
 await tx.auditLog.create({data:{userId:existing.id,action:"USER_PASSWORD_SET",entityType:"User",entityId:existing.id,category:"AUTH",details:JSON.stringify({bootstrap:true})}});
 });console.log("First Partner password set; change required at login. No credential values logged.");}finally{await db.$disconnect();}
}
main().catch(()=>{console.error("Partner bootstrap failed; check prerequisites privately.");process.exitCode=1;});
