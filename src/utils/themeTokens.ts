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
    bg: 'bg-[#F26666]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#F26666]',
    softBg: 'bg-[#FCEEEC]',
    softText: 'text-[#B84A47]',
    decorColor: '#B83333',
  },
  {
    bg: 'bg-[#E8EE63]',
    text: 'text-[#111214]',
    subtext: 'text-[#111214]/70',
    accentBar: 'bg-[#DCE24A]',
    softBg: 'bg-[#F9FBD8]',
    softText: 'text-[#5C5E12]',
    decorColor: '#C9CF34',
  },
  {
    bg: 'bg-[#7CD4FA]',
    text: 'text-[#111214]',
    subtext: 'text-[#111214]/70',
    accentBar: 'bg-[#5BC2F2]',
    softBg: 'bg-[#E5F6FE]',
    softText: 'text-[#0E5B7D]',
    decorColor: '#48B3E6',
  },
  {
    bg: 'bg-[#9884F4]',
    text: 'text-white',
    subtext: 'text-white/85',
    accentBar: 'bg-[#9884F4]',
    softBg: 'bg-[#EFEBFD]',
    softText: 'text-[#503BB0]',
    decorColor: '#7660DB',
  },
  {
    bg: 'bg-[#85E8A8]',
    text: 'text-[#111214]',
    subtext: 'text-[#111214]/70',
    accentBar: 'bg-[#5AD687]',
    softBg: 'bg-[#E2F9EB]',
    softText: 'text-[#14532D]',
    decorColor: '#4CC77A',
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
