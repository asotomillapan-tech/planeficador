import type { ProfileContextTag, UserRoleMode } from '../types.ts';

export interface ProfileWorkspaceAdaptation {
  /** True when user is actively in coach mode or selected exclusively coach/trainer onboarding context */
  isCoachFocus: boolean;
  /** True when user selected exclusively coach context (no school teacher/student context) */
  isPureCoachProfile: boolean;
  /** True when school MINEDUC tools (OA Search, Portafolio MBE, Plan Anual) should be primary */
  prioritizeSchoolTools: boolean;
  /** Default tab when opening CoursesView */
  defaultCoursesSubTab: 'students' | 'coach_hub';
  /** Human label for Courses/Clients module */
  coursesNavLabel: string;
  /** Human label for Planner module */
  plannerNavLabel: string;
  /** Whether to show Portafolio MBE button prominently in Planner toolbar */
  showPortfolioMbeProminently: boolean;
  /** Whether to show Buscador OA inside the top Planning sub-bar */
  showOaSubTabInBar: boolean;
  /** Ordered planning sub-tabs tailored to the active user focus */
  planningSubTabs: Array<'planner' | 'plans' | 'annual' | 'curriculum'>;
}

export function deriveProfileWorkspaceAdaptation(params: {
  roleMode: UserRoleMode;
  profileContexts?: ProfileContextTag[];
  canUseCoachMode: boolean;
}): ProfileWorkspaceAdaptation {
  const contexts = params.profileContexts ?? [];
  const hasCoachContext = contexts.includes('entrenador');
  const hasSchoolContext =
    contexts.includes('docente') || contexts.includes('estudiante');

  const isPureCoachProfile = hasCoachContext && !hasSchoolContext;
  const isCoachFocus =
    (params.roleMode === 'entrenador' && params.canUseCoachMode) ||
    (isPureCoachProfile && params.canUseCoachMode);

  const prioritizeSchoolTools = !isCoachFocus;

  return {
    isCoachFocus,
    isPureCoachProfile,
    prioritizeSchoolTools,
    defaultCoursesSubTab: isCoachFocus ? 'coach_hub' : 'students',
    coursesNavLabel: isCoachFocus ? 'Planteles y Clientes' : 'Cursos y Nóminas',
    plannerNavLabel: isCoachFocus ? 'Sesiones' : 'Planificar',
    showPortfolioMbeProminently: !isCoachFocus,
    showOaSubTabInBar: !isCoachFocus,
    planningSubTabs: isCoachFocus
      ? ['planner', 'plans', 'annual']
      : ['planner', 'plans', 'annual', 'curriculum'],
  };
}
