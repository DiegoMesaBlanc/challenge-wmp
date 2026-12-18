// What the audit trail needs from a logger. A Nest ConsoleLogger satisfies it.
export interface AuditLogger {
  log(entry: object): void;
  warn(entry: object): void;
  error(entry: object): void;
}
