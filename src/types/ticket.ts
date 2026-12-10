export enum TicketStatus {
  // Statuses progress forward through the ticket lifecycle; employees cannot change them.
  OPEN = "open",
  IN_PROGRESS = "in_progress",
  RESOLVED = "resolved",
}

// Ticket priority is set by the employee and cannot be changed later; it does not affect ticket lifecycle.
export enum TicketPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
}
