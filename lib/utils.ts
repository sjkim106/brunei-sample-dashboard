import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 패널 내 리스트 스크롤 — globals.css `.panel-scroll` 테마 적용 */
export const panelScrollClass =
  "panel-scroll overscroll-contain pr-1 -mr-1"
