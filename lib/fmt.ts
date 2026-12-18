export function fmtSize(bytes: number): string {
  if (!bytes) return "";
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
