export enum TicketStatus {
  // Statuses progress forward through the ticket lifecycle; employees cannot change them.
  OPEN = "open",
  IN_PROGRESS = "in_progress",
  RESOLVED = "resolved",
}

export enum TicketPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
}
