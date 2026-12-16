export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function hasRequiredText(value: FormDataEntryValue | null): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
