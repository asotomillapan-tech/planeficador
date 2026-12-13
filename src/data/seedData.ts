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
    annualUnits: [],
    events: [],
    profile: {
      id: '',
      name: '',
      handle: '',
      roleTitle: '',
      institution: '',
      institutionSubtitle: '',
      institutionLogoUrl: null,
      institutionAccentColor: '#E8EE63',
      city: '',
      specialty: '',
      bio: '',
      avatarInitials: 'PE',
      avatarColor: '#111214',
      avatarUrl: null,
      referralCode: '',
      levelsTaught: [],
    },
    friends: [],
    followingIds: [],
    following: [],
    followers: [],
    feedPosts: [],
    collabRooms: [],
  };
}
