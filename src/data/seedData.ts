import { AppState } from '../types';
import { DEFAULT_TEMPLATES } from './curriculum';

/**
 * Clean production initial state with zero fictional users, courses,
 * plans, calendar events, friends, feed posts, or demo rooms.
 * Only official structural plan templates (Escolar / Parvularia / Academia)
 * are provided so teachers and coaches can start from a blank workspace.
 */
export function createInitialSeedState(): AppState {
  return {
    roleMode: 'docente',
    subscriptionTier: 'free',
    defaultContext: 'escolar',
    useCalendarDates: true,
    customDocNotes: {},
    templates: DEFAULT_TEMPLATES,
    courses: [],
    plans: [],
    events: [],
    profile: {
      id: '',
      name: '',
      handle: '',
      roleTitle: '',
      institution: '',
      city: '',
      specialty: '',
      bio: '',
      avatarInitials: 'PE',
      avatarColor: '#111214',
      levelsTaught: [],
    },
    friends: [],
    feedPosts: [],
    collabRooms: [],
  };
}
