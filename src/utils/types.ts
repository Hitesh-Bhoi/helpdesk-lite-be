// Roles are persisted in the User model and checked by authorization middleware.
export enum UserRole {
  EMPLOYEE = "employee",
  AGENT = "agent",
  ADMIN = "admin",
}
