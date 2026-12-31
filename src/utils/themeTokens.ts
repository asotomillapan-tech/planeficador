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
    bg: 'bg-[#0F0F0F]',
    text: 'text-white',
    subtext: 'text-white/75',
    accentBar: 'bg-[#C7FF2E]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
    decorColor: '#2E2E2E',
  },
  {
    bg: 'bg-[#C7FF2E]',
    text: 'text-[#0F0F0F]',
    subtext: 'text-[#2E2E2E]/80',
    accentBar: 'bg-[#0F0F0F]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#0F0F0F]',
    decorColor: '#B8F01D',
  },
  {
    bg: 'bg-[#2E2E2E]',
    text: 'text-white',
    subtext: 'text-white/75',
    accentBar: 'bg-[#C7FF2E]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#2E2E2E]',
    decorColor: '#454545',
  },
  {
    bg: 'bg-[#F4F4F4]',
    text: 'text-[#0F0F0F]',
    subtext: 'text-[#525252]',
    accentBar: 'bg-[#2E2E2E]',
    softBg: 'bg-white',
    softText: 'text-[#2E2E2E]',
    decorColor: '#E5E5E5',
  },
  {
    bg: 'bg-[#454545]',
    text: 'text-white',
    subtext: 'text-white/80',
    accentBar: 'bg-[#C7FF2E]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
    decorColor: '#2E2E2E',
  },
];

export function getCourseTheme(index: number): CourseBentoTheme {
  return COURSE_BENTO_THEMES[Math.abs(index) % COURSE_BENTO_THEMES.length];
}

/**
 * Color-coded grade chip styling aligned to the official #0F0F0F / #C7FF2E / #2E2E2E / #808080 palette,
 * mapped to the Chilean 1.0 - 7.0 grading scale.
 */
export function getGradeChipClasses(score: number): string {
  if (score >= 5.8) {
    return 'bg-[#C7FF2E] text-[#0F0F0F]';
  }
  if (score >= 5.0) {
    return 'bg-[#F2FFCC] text-[#3B5200]';
  }
  if (score >= 4.0) {
    return 'bg-[#F4F4F4] text-[#2E2E2E]';
  }
  return 'bg-[#FCEEEC] text-[#B84A47]';
}

export function formatChileanGrade(score: number): string {
  return score.toFixed(1).replace('.', ',');
}
