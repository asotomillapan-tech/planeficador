export interface CourseBentoTheme {
  bg: string;
  text: string;
  subtext: string;
  accentBar: string;
  softBg: string;
  softText: string;
  decorColor: string;
}

export const COURSE_BENTO_THEMES: CourseBentoTheme[] = [
  {
    bg: 'bg-[#0057FF]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#0057FF]',
    softBg: 'bg-[#E8F0FF]',
    softText: 'text-[#003EB8]',
    decorColor: '#0046D1',
  },
  {
    bg: 'bg-[#06B6D4]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#0891B2]',
    softBg: 'bg-[#E0F7FA]',
    softText: 'text-[#0E7490]',
    decorColor: '#0891B2',
  },
  {
    bg: 'bg-[#0F172A]',
    text: 'text-white',
    subtext: 'text-white/80',
    accentBar: 'bg-[#3B82F6]',
    softBg: 'bg-[#EDF1F7]',
    softText: 'text-[#1E293B]',
    decorColor: '#1E293B',
  },
  {
    bg: 'bg-[#4F46E5]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#4F46E5]',
    softBg: 'bg-[#EEF2FF]',
    softText: 'text-[#3730A3]',
    decorColor: '#4338CA',
  },
  {
    bg: 'bg-[#10B981]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#059669]',
    softBg: 'bg-[#E6F9F1]',
    softText: 'text-[#065F46]',
    decorColor: '#059669',
  },
];

export function getCourseTheme(index: number): CourseBentoTheme {
  return COURSE_BENTO_THEMES[Math.abs(index) % COURSE_BENTO_THEMES.length];
}

/**
 * Color-coded grade chip styling matching Reference Images 1 & 4,
 * mapped to the Chilean 1.0 - 7.0 grading scale.
 */
export function getGradeChipClasses(score: number): string {
  if (score >= 5.8) {
    return 'bg-[#D7F5E3] text-[#14532D]';
  }
  if (score >= 5.0) {
    return 'bg-[#F4F1D6] text-[#5C4D0F]';
  }
  if (score >= 4.0) {
    return 'bg-[#EEF0F3] text-[#272A30]';
  }
  return 'bg-[#FADBD8] text-[#991B1B]';
}

export function formatChileanGrade(score: number): string {
  return score.toFixed(1).replace('.', ',');
}
