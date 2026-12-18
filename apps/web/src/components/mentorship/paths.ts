/** Mentorship routes per workspace (6.4a, P-49); plain module so server components can use them. */
export type MentorshipKind = 'company' | 'mentor' | 'coach';

export const MENTORSHIP_API: Record<MentorshipKind, string> = { company: '/workspace/company/mentorship', mentor: '/mentor/mentorship', coach: '/coach/mentorship' };
export const REQUESTS_HOME: Record<MentorshipKind, string> = { company: '/workspace/communication/mentorship', mentor: '/mentor/sessions/requests', coach: '/coach/meetings/mentorship' };
export const requestHref = (kind: MentorshipKind, id: string) => `${REQUESTS_HOME[kind]}/${id}`;
export const MENTORS_HREF = { company: '/workspace/communication/mentors', coach: '/coach/meetings/mentors' } as const;
export const MENTOR_COMPANIES_HREF = '/mentor/companies';
export const MENTOR_PROFILE_HREF = '/mentor/profile';
export const NEW_RECOMMENDATION_HREF = '/coach/meetings/mentorship/new';
export const CONVERSATION_HOME = { company: '/workspace/communication/coach', coach: '/coach/meetings/messages' } as const;
export const COACH_PROFILE_HREF = '/coach/meetings/profile';
