import type { ComponentType } from 'react';
import { CalmDashboard, CalmHome } from './direction-calm';
import { FormalDashboard, FormalHome } from './direction-formal';
import { GeometricDashboard, GeometricHome } from './direction-geometric';

export const DIRECTIONS = {
  calm: {
    letter: 'الف',
    name: 'آرام',
    summary: 'نزدیک‌ترین به رفرنس TrustVest. زمینه‌ی کاغذی، سطح‌های سفید، خط‌های نازک و آبی برند فقط روی دکمه‌ها و پیشرفت. ساده، خوانا و مناسب کار روزانه.',
    pages: { home: CalmHome, dashboard: CalmDashboard },
  },
  geometric: {
    letter: 'ب',
    name: 'هندسی',
    summary: 'هندسه‌ی شِورون‌های لوگو زبان گرافیکی می‌شود. بلوک‌های بزرگ آبی برند با متن مشکی، مراحل پیشرفت به شکل شِورون، عددهای درشت و نارنجی فقط به‌عنوان نشانه. پرانرژی و به‌یادماندنی.',
    pages: { home: GeometricHome, dashboard: GeometricDashboard },
  },
  formal: {
    letter: 'ج',
    name: 'رسمی',
    summary: 'نهادی و باوقار، نزدیک به هویت اتاق بازرگانی. ناوبری و بخش اول صفحه با رنگ جوهری تیره، محتوای روشن، فضای خالی زیاد، شماره‌گذاری مجله‌ای و آبی برند به‌صورت خط‌های باریک.',
    pages: { home: FormalHome, dashboard: FormalDashboard },
  },
} as const satisfies Record<string, { letter: string; name: string; summary: string; pages: Record<'home' | 'dashboard', ComponentType> }>;

export type DirectionKey = keyof typeof DIRECTIONS;
export const PAGES = { home: 'صفحه‌ی خانه', dashboard: 'داشبورد شرکت' } as const;
export type PageKey = keyof typeof PAGES;

/** Review pages exist on local and staging only. */
export function reviewEnabled() {
  return process.env.APP_ENV !== 'production';
}
