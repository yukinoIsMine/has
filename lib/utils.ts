import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  // Format: 1,000 MMK (comma-separated, no decimals, currency after amount)
  return `${Math.round(amount).toLocaleString('en-US')} MMK`;
}
