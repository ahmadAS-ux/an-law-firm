import type { Snapshot } from "@/lib/scope";
export interface ClientUserDTO {
 id: string; name: string; nameAr: string; email: string; roleName: string | null;
 departmentId: string | null; teamId: string | null; avatarUrl: string | null;
 mustChangePassword: boolean; permissions: Snapshot;
}
