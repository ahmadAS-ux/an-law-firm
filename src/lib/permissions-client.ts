import type {ClientUserDTO} from "@/types/auth";
export function canUser(user:ClientUserDTO|null|undefined,key:string){return !!user?.permissions.keys[key]?.granted;}
