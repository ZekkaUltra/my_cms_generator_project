import type { Role } from "@/features/auth/authContext";

export const ROLES: Role[] = ["admin", "editor", "viewer"];

export const roleLabels: Record<Role, string> = {
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
};

export const roleDescriptions: Record<Role, string> = {
  admin: "Everything, including members, content types and site settings.",
  editor: "Create, edit and publish pages and entries.",
  viewer: "Look at the admin, without changing anything.",
};
