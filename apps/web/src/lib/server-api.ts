import 'server-only';
import type { AdminDashboardView, AdminProgramDetail, AdminProgramPage, AdminUserDetail, AdminUserPage, PermissionProfileView, StaffCandidate, FormTemplateDetail, FormTemplateRow, FormTemplateStatus, FormVersionView, AdmissionSetupView, AdminCompanyPage, AdminCompanyDetail, ContentBlockRow, ContentBlockDetail, ContentBlockKey, AdminArticlePage, AdminArticle, AdminResource, AdminFaqItem, AdminMessagePage, BrandSettingsView, CompanyDashboard, CompanyDocumentsView, CoachDashboard, CoachCompanyPage, CoachCompanyDetail, CoachAdmissionPage, EvaluationDetail, MentorDashboard, MentorEvaluationsPage, CouncilDashboard, CouncilAdmissionPage, CouncilApplicantDetail, AdminApplicantsPage, AdminApplicantDetail, CompanyProfileView, TeamView, ApplicationPage, ProgramRoadmapView, MonitoringPage, StaffRoadmapView, CompanyProgramView, ProgramTasksView, StaffTasksView, StaffTaskDetail, CompanyTasksView, CompanyTaskDetail, ProgramReportsView, StaffReportsView, StaffReportDetail, CompanyReportsView, CompanyReportDetail, LibraryView, AdminCoursesView, AdminCourseView, CompanyLearningView, CompanyResourcesView, CompanyCourseView, CompanyLessonView, StaffLearningView, CalendarView, CalendarEventDetail, CalendarEventItem, EventFormOptions, EventTypeView, CompanyMentorshipView, MentorshipRequestView, MentorshipRequestRow, MentorProfileView, MentorshipSummary, MentorCard, CompanyPartnersView, PartnerView, PartnerRequestRow, PartnerRequestView, AdminPartnersView, AdminPartnerView, CompanyCoachView, ConversationView, ConversationRow, MeetingRecordState, MeetingRecordsView, CompanyPerformanceView, ProgramProjectEvaluationsView, ProjectEvaluationDetail, CoachProjectEvaluationsView, ProjectEvaluationsPage, ProjectReviewView, CoachIssuesView, FinanceOverview, FinancePricingView, FinanceSettingsView, AdminDiscountsView, DiscountCodeRow, CompanyFinanceView, OrderView, OrderQuote, AdminOrdersPage, AdminOrderView, AdminPaymentsPage, FinanceReport, CompanyTicketsView, CompanyTicketView, AdminTicketsPage, AdminTicketView, SupportReport, SupportHoursView, TicketCategoriesView, CannedResponsesView, AuditPage, ReportBuilderHome, ReportResult, DataCenterView, ImportJobView, CrmListView, CrmRecordView, AdminIssuesView, BackupCenterView, SystemStatusView, NotificationPage, NotificationAudience, NotificationSettingsView, NotificationHistoryView, AdminAnnouncementsView, CompanyAnnouncementsView } from '@radar/contracts';
import { DEFAULT_HOME_CONTENT, DEFAULT_PAGE_BLOCKS, type ArticleDetail, type ArticlePage, type ArticleType, type BrandTokens, type FaqItem, type PageBlockContent, type PageBlockKey, type PublicResource, type ResourceKind, type HomePayload, type Me, type PublicProgram, type PublicProgramDetail, type WorkspaceKey, type WorkspaceNavigation } from '@radar/contracts';
import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
export const SESSION_COOKIE = 'radar_session';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Server-side call to the API, forwarding the user's session cookie. */
async function apiGet<T>(path: string): Promise<T> {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    headers: session ? { cookie: `${SESSION_COOKIE}=${session}` } : {},
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, body?.message ?? res.statusText);
  }
  // Nest sends an empty body for a null result.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export async function getMe(): Promise<Me | null> {
  try {
    return await apiGet<Me>('/me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export function getNavigation(ws: WorkspaceKey): Promise<WorkspaceNavigation> {
  return apiGet<WorkspaceNavigation>(`/me/navigation?workspace=${ws}`);
}

export async function getBranding(): Promise<BrandTokens | null> {
  try {
    return await apiGet<BrandTokens | null>('/branding');
  } catch (e) {
    unstable_rethrow(e); // let Next's own control-flow errors through
    return null; // fall back to tokens.css defaults; never block rendering on branding
  }
}

/** Home page content. Falls back to the built-in placeholder copy so the public site never breaks. */
export async function getHomeContent(): Promise<HomePayload> {
  try {
    return await apiGet<HomePayload>('/content/home');
  } catch (e) {
    unstable_rethrow(e);
    console.error('home content unavailable, using defaults', e);
    return { content: DEFAULT_HOME_CONTENT, faq: [], version: 0 };
  }
}

/** Programs open to visitors. `null` means the API could not be reached (the page shows an error state, not an empty one). */
export async function getPublicPrograms(scope: 'current' | 'all' = 'current'): Promise<PublicProgram[] | null> {
  try {
    return await apiGet<PublicProgram[]>(`/programs/public${scope === 'all' ? '?scope=all' : ''}`);
  } catch (e) {
    unstable_rethrow(e);
    console.error('public programs unavailable', e);
    return null;
  }
}

/** One public program; `null` when it does not exist or is not public. Other failures go to the error page. */
export async function getPublicProgram(path: string): Promise<PublicProgramDetail | null> {
  try {
    return await apiGet<PublicProgramDetail>(`/programs/public/${encodeURIComponent(path)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** A page block (about, services, contact, site). Falls back to the placeholder copy so the site never breaks. */
export async function getPageBlock<K extends PageBlockKey>(key: K): Promise<PageBlockContent<K>> {
  try {
    return (await apiGet<{ content: PageBlockContent<K> }>(`/content/${key}`)).content;
  } catch (e) {
    unstable_rethrow(e);
    console.error(`content block "${key}" unavailable, using defaults`, e);
    return DEFAULT_PAGE_BLOCKS[key];
  }
}

/** `null` = the API could not be reached (pages show an error state, not an empty one). */
async function orNull<T>(what: string, run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (e) {
    unstable_rethrow(e);
    console.error(`${what} unavailable`, e);
    return null;
  }
}

export const getFaq = () => orNull('faq', () => apiGet<FaqItem[]>('/faq'));
export const getResources = (kind: ResourceKind | null) => orNull('resources', () => apiGet<PublicResource[]>(`/resources${kind ? `?kind=${kind}` : ''}`));
export const getArticles = (type: ArticleType | null, page: number) =>
  orNull('articles', () => apiGet<ArticlePage>(`/articles?page=${page}${type ? `&type=${type}` : ''}`));

/** One article; `null` when it does not exist or is not published. Other failures go to the error page. */
export async function getArticle(slug: string): Promise<ArticleDetail | null> {
  try {
    return await apiGet<ArticleDetail>(`/articles/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

// ── Admin › Users & Access ──────────────────────────────────────────────────
export function getAdminUsers(query: { q?: string; role?: string; status?: string; page?: number }): Promise<AdminUserPage> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
  return apiGet<AdminUserPage>(`/admin/users${qs.size ? `?${qs}` : ''}`);
}

/** null when the user does not exist (404). */
export async function getAdminUser(id: string): Promise<AdminUserDetail | null> {
  try {
    return await apiGet<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getPermissionProfiles(): Promise<PermissionProfileView[]> {
  return apiGet<PermissionProfileView[]>('/admin/permission-profiles');
}

export async function getPermissionProfile(id: string): Promise<PermissionProfileView | null> {
  try {
    return await apiGet<PermissionProfileView>(`/admin/permission-profiles/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getAdminPrograms(query: { q?: string; status?: string; page?: number }): Promise<AdminProgramPage> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
  return apiGet<AdminProgramPage>(`/admin/programs${qs.size ? `?${qs}` : ''}`);
}

/** null when the program does not exist (404). */
export async function getAdminProgram(id: string): Promise<AdminProgramDetail | null> {
  try {
    return await apiGet<AdminProgramDetail>(`/admin/programs/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getStaffCandidates(): Promise<StaffCandidate[]> {
  return apiGet<StaffCandidate[]>('/admin/programs/staff-candidates');
}

export function getFormTemplates(query: { q?: string; purpose?: string; status?: string }): Promise<{ items: FormTemplateRow[]; counts: Record<FormTemplateStatus, number> }> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') qs.set(k, String(v));
  return apiGet(`/admin/templates${qs.size ? `?${qs}` : ''}`);
}

/** null when the template does not exist (404) or the id is malformed (400). */
export async function getFormTemplate(id: string): Promise<FormTemplateDetail | null> {
  try {
    return await apiGet<FormTemplateDetail>(`/admin/templates/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export async function getFormVersion(id: string, n: number): Promise<FormVersionView | null> {
  try {
    return await apiGet<FormVersionView>(`/admin/templates/${encodeURIComponent(id)}/versions/${n}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export async function getAdmissionSetup(programId: string): Promise<AdmissionSetupView | null> {
  try {
    return await apiGet<AdmissionSetupView>(`/admin/programs/${encodeURIComponent(programId)}/admission`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getAdminCompanies(query: { q?: string; program?: string; page?: number }): Promise<AdminCompanyPage> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== 'all' && !(k === 'page' && v === 1)) qs.set(k, String(v));
  return apiGet<AdminCompanyPage>(`/admin/companies${qs.size ? `?${qs}` : ''}`);
}

export async function getAdminCompany(id: string): Promise<AdminCompanyDetail | null> {
  try {
    return await apiGet<AdminCompanyDetail>(`/admin/companies/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

// ── Admin › Website & Content (3.5) ────────────────────────────────────────────
const qs = (query: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== 'all' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return sp.size ? `?${sp}` : '';
};

export function getContentBlocks(): Promise<ContentBlockRow[]> {
  return apiGet<ContentBlockRow[]>('/admin/content/blocks');
}

export async function getContentBlock(key: ContentBlockKey, version?: number): Promise<ContentBlockDetail | null> {
  try {
    return await apiGet<ContentBlockDetail>(`/admin/content/blocks/${key}${version ? `?version=${version}` : ''}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getAdminArticles(query: { q?: string; type?: string; status?: string; page?: number }): Promise<AdminArticlePage> {
  return apiGet<AdminArticlePage>(`/admin/content/articles${qs(query)}`);
}

export async function getAdminArticle(id: string): Promise<AdminArticle | null> {
  try {
    return await apiGet<AdminArticle>(`/admin/content/articles/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getAdminResources(): Promise<AdminResource[]> {
  return apiGet<AdminResource[]>('/admin/content/resources');
}

export function getAdminFaq(): Promise<AdminFaqItem[]> {
  return apiGet<AdminFaqItem[]>('/admin/content/faq');
}

export function getAdminMessages(query: { q?: string; status?: string; page?: number }): Promise<AdminMessagePage> {
  // 'open' is the server default; 'all' must be sent explicitly.
  const { status, ...rest } = query;
  const s = status && status !== 'open' ? `${qs(rest) ? '&' : '?'}status=${encodeURIComponent(status)}` : '';
  return apiGet<AdminMessagePage>(`/admin/content/messages${qs(rest)}${s}`);
}

export function getBrandSettings(): Promise<BrandSettingsView> {
  return apiGet<BrandSettingsView>('/admin/content/brand');
}

export function getCompanyPerformance(): Promise<CompanyPerformanceView> {
  return apiGet<CompanyPerformanceView>('/workspace/company/performance');
}

export function getCompanyDashboard(): Promise<CompanyDashboard> {
  return apiGet<CompanyDashboard>('/workspace/company/dashboard');
}

export function getCompanyProfile(): Promise<CompanyProfileView> {
  return apiGet<CompanyProfileView>('/workspace/company/profile');
}

export function getCompanyApplication(): Promise<ApplicationPage> {
  return apiGet<ApplicationPage>('/workspace/company/application');
}

export function getCompanyDocuments(): Promise<CompanyDocumentsView> {
  return apiGet<CompanyDocumentsView>('/workspace/company/documents');
}

export function getCompanyTeam(): Promise<TeamView> {
  return apiGet<TeamView>('/workspace/company/team');
}

export function getAdminDashboard(): Promise<AdminDashboardView> {
  return apiGet<AdminDashboardView>('/admin/dashboard');
}

export function getCoachDashboard(): Promise<CoachDashboard> {
  return apiGet<CoachDashboard>('/coach/dashboard');
}

export function getCoachCompanies(query: { q?: string; status?: string; program?: string; mine?: string; sort?: string; page?: number }): Promise<CoachCompanyPage> {
  return apiGet<CoachCompanyPage>(`/coach/companies${qs(query)}`);
}

export function getCoachCompany(id: string): Promise<CoachCompanyDetail> {
  return apiGet<CoachCompanyDetail>(`/coach/companies/${encodeURIComponent(id)}`);
}

export function getCoachAdmission(query: { filter?: string; mine?: string; program?: string; q?: string }): Promise<CoachAdmissionPage> {
  return apiGet<CoachAdmissionPage>(`/coach/admission${qs(query)}`);
}

export function getCoachEvaluation(id: string): Promise<EvaluationDetail> {
  return apiGet<EvaluationDetail>(`/coach/admission/evaluations/${encodeURIComponent(id)}`);
}

export function getMentorDashboard(): Promise<MentorDashboard> {
  return apiGet<MentorDashboard>('/mentor/dashboard');
}

export function getMentorEvaluations(query: { filter?: string; program?: string; q?: string }): Promise<MentorEvaluationsPage> {
  return apiGet<MentorEvaluationsPage>(`/mentor/evaluations${qs(query)}`);
}

export function getMentorEvaluation(id: string): Promise<EvaluationDetail> {
  return apiGet<EvaluationDetail>(`/mentor/evaluations/${encodeURIComponent(id)}`);
}

export function getCouncilDashboard(): Promise<CouncilDashboard> {
  return apiGet<CouncilDashboard>('/council/dashboard');
}

export function getCouncilAdmission(query: { filter?: string; program?: string; q?: string }): Promise<CouncilAdmissionPage> {
  return apiGet<CouncilAdmissionPage>(`/council/admission${qs(query)}`);
}

export function getCouncilApplicant(id: string): Promise<CouncilApplicantDetail> {
  return apiGet<CouncilApplicantDetail>(`/council/admission/applications/${encodeURIComponent(id)}`);
}

export function getCouncilEvaluation(id: string): Promise<EvaluationDetail> {
  return apiGet<EvaluationDetail>(`/council/admission/evaluations/${encodeURIComponent(id)}`);
}

export function getProgramApplicants(programId: string, q: { filter?: string; q?: string }): Promise<AdminApplicantsPage> {
  const sp = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1]));
  return apiGet<AdminApplicantsPage>(`/admin/programs/${encodeURIComponent(programId)}/applicants${sp.size ? `?${sp}` : ''}`);
}

export function getProgramApplicant(programId: string, applicationId: string): Promise<AdminApplicantDetail> {
  return apiGet<AdminApplicantDetail>(`/admin/programs/${encodeURIComponent(programId)}/applicants/${encodeURIComponent(applicationId)}`);
}

export function getProgramRoadmap(programId: string): Promise<ProgramRoadmapView> {
  return apiGet<ProgramRoadmapView>(`/admin/programs/${encodeURIComponent(programId)}/roadmap`);
}

export function getCoachMonitoring(q: { q?: string; program?: string }): Promise<MonitoringPage> {
  return apiGet<MonitoringPage>(`/coach/monitoring${qs(q)}`);
}

export function getCoachRoadmap(companyId: string): Promise<StaffRoadmapView> {
  return apiGet<StaffRoadmapView>(`/coach/monitoring/${encodeURIComponent(companyId)}`);
}

export function getCompanyProgram(): Promise<CompanyProgramView> {
  return apiGet<CompanyProgramView>('/workspace/company/program');
}

export function getProgramTasks(programId: string): Promise<ProgramTasksView> {
  return apiGet<ProgramTasksView>(`/admin/programs/${encodeURIComponent(programId)}/tasks`);
}

export function getCoachTasks(companyId: string): Promise<StaffTasksView> {
  return apiGet<StaffTasksView>(`/coach/monitoring/${encodeURIComponent(companyId)}/tasks`);
}

export function getCoachLearning(companyId: string): Promise<StaffLearningView> {
  return apiGet<StaffLearningView>(`/coach/monitoring/${encodeURIComponent(companyId)}/learning`);
}

export function getCoachTask(companyId: string, taskId: string): Promise<StaffTaskDetail> {
  return apiGet<StaffTaskDetail>(`/coach/monitoring/${encodeURIComponent(companyId)}/tasks/${encodeURIComponent(taskId)}`);
}

export function getCompanyTasks(): Promise<CompanyTasksView> {
  return apiGet<CompanyTasksView>('/workspace/company/tasks');
}

export function getCompanyTask(id: string): Promise<CompanyTaskDetail> {
  return apiGet<CompanyTaskDetail>(`/workspace/company/tasks/${encodeURIComponent(id)}`);
}

export function getProgramReports(programId: string): Promise<ProgramReportsView> {
  return apiGet<ProgramReportsView>(`/admin/programs/${encodeURIComponent(programId)}/reports`);
}

export function getCoachReports(companyId: string): Promise<StaffReportsView> {
  return apiGet<StaffReportsView>(`/coach/monitoring/${encodeURIComponent(companyId)}/reports`);
}

export function getCoachReport(companyId: string, key: string): Promise<StaffReportDetail> {
  return apiGet<StaffReportDetail>(`/coach/monitoring/${encodeURIComponent(companyId)}/reports/${encodeURIComponent(key)}`);
}

export function getCompanyReports(): Promise<CompanyReportsView> {
  return apiGet<CompanyReportsView>('/workspace/company/reports');
}

export function getCompanyReport(key: string): Promise<CompanyReportDetail> {
  return apiGet<CompanyReportDetail>(`/workspace/company/reports/${encodeURIComponent(key)}`);
}

// ── Learning (6.2a, P-45) ────────────────────────────────────────────────────

export function getLearningLibrary(): Promise<LibraryView> {
  return apiGet<LibraryView>('/admin/learning/library');
}

export function getAdminCourses(): Promise<AdminCoursesView> {
  return apiGet<AdminCoursesView>('/admin/learning/courses');
}

/** null when the course does not exist (404). */
export async function getAdminCourse(id: string): Promise<AdminCourseView | null> {
  try {
    return await apiGet<AdminCourseView>(`/admin/learning/courses/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getCompanyLearning(): Promise<CompanyLearningView> {
  return apiGet<CompanyLearningView>('/workspace/company/learning');
}

export function getCompanyResources(): Promise<CompanyResourcesView> {
  return apiGet<CompanyResourcesView>('/workspace/company/learning/resources');
}

/** null when the course or lesson is not visible to the company (404/400). */
export async function getCompanyCourse(id: string): Promise<CompanyCourseView | null> {
  try {
    return await apiGet<CompanyCourseView>(`/workspace/company/learning/courses/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export async function getCompanyLesson(courseId: string, lessonId: string): Promise<CompanyLessonView | null> {
  try {
    return await apiGet<CompanyLessonView>(`/workspace/company/learning/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

// ─── Calendar (6.3, P-47) ─────────────────────────────────────────────────────

/** `api` is the workspace's calendar base, e.g. `/admin/calendar` or `/coach/calendar`. */
/** The viewer's next scheduled events, for dashboard cards. */
export function getUpcomingEvents(api: string): Promise<CalendarEventItem[]> {
  return apiGet<CalendarEventItem[]>(`${api}/upcoming`);
}

export function getCalendar(api: string, query: Record<string, string | undefined>): Promise<CalendarView> {
  const qs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
  return apiGet<CalendarView>(`${api}?${qs}`);
}

export function getCalendarOptions(api: string): Promise<EventFormOptions> {
  return apiGet<EventFormOptions>(`${api}/options`);
}

/** null when the event does not exist or is not visible (404). */
/** Meeting record of one event (6.4d); null when the event is not visible. */
export async function getMeetingRecord(api: string, id: string): Promise<MeetingRecordState | null> {
  try {
    return await apiGet<MeetingRecordState>(`${api}/events/${encodeURIComponent(id)}/record`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getMeetingRecords(api: string): Promise<MeetingRecordsView> {
  return apiGet<MeetingRecordsView>(`${api}/records`);
}

export async function getCalendarEvent(api: string, id: string): Promise<CalendarEventDetail | null> {
  try {
    return await apiGet<CalendarEventDetail>(`${api}/events/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getEventTypes(): Promise<EventTypeView[]> {
  return apiGet<EventTypeView[]>('/admin/calendar/types');
}

// ─── Mentorship (6.4a, P-49) ──────────────────────────────────────────────────

async function orNullOn404<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export function getCompanyMentorship(): Promise<CompanyMentorshipView> {
  return apiGet<CompanyMentorshipView>('/workspace/company/mentorship');
}

/** `api` is the workspace's mentorship base; null when the request is not visible. Mentors get the company context too. */
export function getMentorshipRequest<T extends MentorshipRequestView = MentorshipRequestView>(api: string, id: string): Promise<T | null> {
  return orNullOn404(apiGet<T>(`${api}/requests/${encodeURIComponent(id)}`));
}

export function getMentorshipRequests(api: string, status?: string): Promise<MentorshipRequestRow[]> {
  return apiGet<MentorshipRequestRow[]>(`${api}/requests${status ? `?status=${encodeURIComponent(status)}` : ''}`);
}

export function getMentorProfile(): Promise<MentorProfileView | null> {
  return apiGet<MentorProfileView | null>('/mentor/mentorship/profile');
}

export function getMentorshipSummary(): Promise<MentorshipSummary> {
  return apiGet<MentorshipSummary>('/mentor/mentorship/summary');
}

export function getMentorCompanies(): Promise<MentorshipRequestRow[]> {
  return apiGet<MentorshipRequestRow[]>('/mentor/mentorship/companies');
}

export function getCoachMentors(): Promise<MentorCard[]> {
  return apiGet<MentorCard[]>('/coach/mentorship/mentors');
}

export function getCoachMentorshipCompanies(): Promise<{ id: string; name: string; programId: string }[]> {
  return apiGet<{ id: string; name: string; programId: string }[]>('/coach/mentorship/companies');
}

// ─── Partners (6.4b, P-50) ────────────────────────────────────────────────────

export function getCompanyPartners(q: { q?: string; category?: string; country?: string }): Promise<CompanyPartnersView> {
  const qs = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1]));
  return apiGet<CompanyPartnersView>(`/workspace/company/partners${qs.size ? `?${qs}` : ''}`);
}

export function getCompanyPartner(id: string): Promise<(PartnerView & { requests: PartnerRequestRow[] }) | null> {
  return orNullOn404(apiGet<PartnerView & { requests: PartnerRequestRow[] }>(`/workspace/company/partners/${encodeURIComponent(id)}`));
}

/** `base` is `/workspace/company/partners` or `/admin/partners`. */
export function getPartnerRequest(base: string, id: string): Promise<PartnerRequestView | null> {
  return orNullOn404(apiGet<PartnerRequestView>(`${base}/requests/${encodeURIComponent(id)}`));
}

export function getAdminPartners(): Promise<AdminPartnersView> {
  return apiGet<AdminPartnersView>('/admin/partners');
}

export function getAdminPartner(id: string): Promise<AdminPartnerView | null> {
  return orNullOn404(apiGet<AdminPartnerView>(`/admin/partners/${encodeURIComponent(id)}`));
}

export function getAdminPartnerRequests(status?: string): Promise<PartnerRequestRow[]> {
  return apiGet<PartnerRequestRow[]>(`/admin/partners/requests${status ? `?status=${encodeURIComponent(status)}` : ''}`);
}

// ─── Backup and recovery (7.3e, P-67) ─────────────────────────────────────────

export function getBackupCenter(): Promise<BackupCenterView> {
  return apiGet<BackupCenterView>('/admin/backup');
}

export function getNotifications(audience: NotificationAudience, q: { page: number; unread: boolean }): Promise<NotificationPage> {
  const sp = new URLSearchParams({ audience, page: String(q.page) });
  if (q.unread) sp.set('unread', '1');
  return apiGet<NotificationPage>(`/me/notifications?${sp}`);
}

export function getNotificationSettings(): Promise<NotificationSettingsView> {
  return apiGet<NotificationSettingsView>('/admin/notifications/settings');
}

export function getNotificationHistory(q: { type?: string; page: number }): Promise<NotificationHistoryView> {
  const sp = new URLSearchParams({ page: String(q.page) });
  if (q.type) sp.set('type', q.type);
  return apiGet<NotificationHistoryView>(`/admin/notifications/history?${sp}`);
}

export function getAdminAnnouncements(): Promise<AdminAnnouncementsView> {
  return apiGet<AdminAnnouncementsView>('/admin/announcements');
}

export function getCompanyAnnouncements(): Promise<CompanyAnnouncementsView> {
  return apiGet<CompanyAnnouncementsView>('/workspace/company/announcements');
}

export function getSystemStatus(): Promise<SystemStatusView> {
  return apiGet<SystemStatusView>('/admin/reports/system');
}

// ─── Admin issues overview (7.3d2, P-66) ──────────────────────────────────────

export function getAdminIssues(query: URLSearchParams): Promise<AdminIssuesView> {
  const qs = query.toString();
  return apiGet<AdminIssuesView>(`/admin/issues${qs ? `?${qs}` : ''}`);
}

// ─── Internal CRM (7.3d, P-65) ────────────────────────────────────────────────

export function getCrmList(ws: 'admin' | 'coach', query: URLSearchParams): Promise<CrmListView> {
  const qs = query.toString();
  return apiGet<CrmListView>(`${ws === 'admin' ? '/admin/crm' : '/coach/crm'}${qs ? `?${qs}` : ''}`);
}

export function getCrmRecord(ws: 'admin' | 'coach', id: string): Promise<CrmRecordView | null> {
  return orNullOn404(apiGet<CrmRecordView>(`${ws === 'admin' ? '/admin/crm' : '/coach/crm'}/${encodeURIComponent(id)}`));
}

// ─── Coach information and conversations (6.4c, P-51) ─────────────────────────

export function getCompanyCoach(): Promise<CompanyCoachView> {
  return apiGet<CompanyCoachView>('/workspace/company/coach');
}

/** `base` is `/workspace/company/coach/conversations` or `/coach/conversations`. */
export function getConversation(base: string, id: string): Promise<ConversationView | null> {
  return orNullOn404(apiGet<ConversationView>(`${base}/${encodeURIComponent(id)}`));
}

export function getCoachConversations(filter?: string): Promise<ConversationRow[]> {
  return apiGet<ConversationRow[]>(`/coach/conversations${filter ? `?filter=${encodeURIComponent(filter)}` : ''}`);
}

export function getCoachAwaiting(): Promise<{ count: number }> {
  return apiGet<{ count: number }>('/coach/conversations/awaiting');
}

export function getCoachProfile(): Promise<MentorProfileView | null> {
  return apiGet<MentorProfileView | null>('/coach/conversations/profile');
}

export function getProgramProjectEvaluations(programId: string): Promise<ProgramProjectEvaluationsView> {
  return apiGet<ProgramProjectEvaluationsView>(`/admin/programs/${encodeURIComponent(programId)}/evaluations`);
}

export function getAdminProjectEvaluation(programId: string, id: string): Promise<ProjectEvaluationDetail> {
  return apiGet<ProjectEvaluationDetail>(`/admin/programs/${encodeURIComponent(programId)}/evaluations/${encodeURIComponent(id)}`);
}

export function getCoachProjectEvaluations(companyId: string): Promise<CoachProjectEvaluationsView> {
  return apiGet<CoachProjectEvaluationsView>(`/coach/monitoring/${encodeURIComponent(companyId)}/evaluations`);
}

export function getCoachProjectEvaluation(companyId: string, id: string): Promise<ProjectEvaluationDetail> {
  return apiGet<ProjectEvaluationDetail>(`/coach/monitoring/${encodeURIComponent(companyId)}/evaluations/${encodeURIComponent(id)}`);
}

export function getCouncilProjects(query: { filter?: string; program?: string; q?: string }): Promise<ProjectEvaluationsPage> {
  return apiGet<ProjectEvaluationsPage>(`/council/projects${qs(query)}`);
}

export function getCouncilProject(id: string): Promise<ProjectEvaluationDetail> {
  return apiGet<ProjectEvaluationDetail>(`/council/projects/${encodeURIComponent(id)}`);
}

export function getCouncilProjectReview(id: string): Promise<ProjectReviewView> {
  return apiGet<ProjectReviewView>(`/council/projects/reviews/${encodeURIComponent(id)}`);
}

export function getCoachIssues(companyId: string): Promise<CoachIssuesView> {
  return apiGet<CoachIssuesView>(`/coach/monitoring/${encodeURIComponent(companyId)}/issues`);
}

export function getFinanceOverview(): Promise<FinanceOverview> {
  return apiGet<FinanceOverview>('/admin/finance');
}

export function getFinancePricing(): Promise<FinancePricingView> {
  return apiGet<FinancePricingView>('/admin/finance/pricing');
}

export function getFinanceSettings(): Promise<FinanceSettingsView> {
  return apiGet<FinanceSettingsView>('/admin/finance/settings');
}

export function getFinanceDiscounts(): Promise<AdminDiscountsView> {
  return apiGet<AdminDiscountsView>('/admin/finance/discounts');
}

export function getFinanceDiscount(id: string): Promise<DiscountCodeRow | null> {
  return orNullOn404(apiGet<DiscountCodeRow>(`/admin/finance/discounts/${encodeURIComponent(id)}`));
}

export function getCompanyFinance(): Promise<CompanyFinanceView> {
  return apiGet<CompanyFinanceView>('/workspace/company/finance');
}

export function getCompanyOrder(id: string): Promise<OrderView | null> {
  return orNullOn404(apiGet<OrderView>(`/workspace/company/finance/orders/${encodeURIComponent(id)}`));
}

/** The buy page's first quote; null when the course is not for sale to this company (with the reason). */
export async function getOrderQuote(courseId: string): Promise<OrderQuote | { blocked: string } | null> {
  try {
    return await apiGet<OrderQuote>(`/workspace/company/finance/quote/${encodeURIComponent(courseId)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { blocked: e.message };
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

export async function getTestBank(authority: string): Promise<{ authority: string; amountIrr: number; status: string; description: string; callbackUrl: string } | null> {
  return orNullOn404(apiGet(`/payments/test-gateway/${encodeURIComponent(authority)}`));
}

const financeQs = (q: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && v !== 'all' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return sp.size ? `?${sp}` : '';
};

export function getFinanceOrders(q: { q?: string; status?: string; company?: string; page?: number }): Promise<AdminOrdersPage> {
  return apiGet<AdminOrdersPage>(`/admin/finance/orders${financeQs(q)}`);
}

export function getFinanceOrder(id: string): Promise<AdminOrderView | null> {
  return orNullOn404(apiGet<AdminOrderView>(`/admin/finance/orders/${encodeURIComponent(id)}`));
}

export function getFinancePayments(q: { q?: string; status?: string; page?: number }): Promise<AdminPaymentsPage> {
  return apiGet<AdminPaymentsPage>(`/admin/finance/payments${financeQs(q)}`);
}

export function getFinanceReport(q: { from?: string; to?: string; course?: string; company?: string }): Promise<FinanceReport> {
  return apiGet<FinanceReport>(`/admin/finance/reports${financeQs(q)}`);
}

// ─── Support & ticketing (7.2a, P-60) ─────────────────────────────────────────

export function getCompanyTickets(): Promise<CompanyTicketsView> {
  return apiGet<CompanyTicketsView>('/workspace/company/support');
}

export function getCompanyTicket(id: string): Promise<CompanyTicketView | null> {
  return orNullOn404(apiGet<CompanyTicketView>(`/workspace/company/support/${encodeURIComponent(id)}`));
}

export function getAdminTickets(q: Record<string, string | number | undefined>): Promise<AdminTicketsPage> {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return apiGet<AdminTicketsPage>(`/admin/support/tickets${sp.size ? `?${sp}` : ''}`);
}

export function getAdminTicket(id: string): Promise<AdminTicketView | null> {
  return orNullOn404(apiGet<AdminTicketView>(`/admin/support/tickets/${encodeURIComponent(id)}`));
}

export function getSupportReport(q: { from?: string; to?: string }): Promise<SupportReport> {
  const sp = new URLSearchParams();
  if (q.from) sp.set('from', q.from);
  if (q.to) sp.set('to', q.to);
  return apiGet<SupportReport>(`/admin/support/report${sp.size ? `?${sp}` : ''}`);
}

export function getSupportHours(): Promise<SupportHoursView> {
  return apiGet<SupportHoursView>('/admin/support/hours');
}

export function getSupportCategories(): Promise<TicketCategoriesView> {
  return apiGet<TicketCategoriesView>('/admin/support/categories');
}

export function getCannedResponses(): Promise<CannedResponsesView> {
  return apiGet<CannedResponsesView>('/admin/support/responses');
}

// ─── Reports & system (7.3) ───────────────────────────────────────────────────

export function getActivity(q: Record<string, string | number | undefined>): Promise<AuditPage> {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return apiGet<AuditPage>(`/admin/reports/activity${sp.size ? `?${sp}` : ''}`);
}

export function getReportBuilder(): Promise<ReportBuilderHome> {
  return apiGet<ReportBuilderHome>('/admin/reports/builder');
}

/** Runs a report; a refused definition comes back as its Persian reason instead of throwing. */
export async function runReport(r: string, page: number): Promise<{ ok: true; result: ReportResult } | { ok: false; status: number; message: string }> {
  try {
    return { ok: true, result: await apiGet<ReportResult>(`/admin/reports/builder/run?${new URLSearchParams({ r, page: String(page) })}`) };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ApiError && (e.status === 400 || e.status === 403 || e.status === 404)) return { ok: false, status: e.status, message: e.message };
    throw e;
  }
}

export function getDataCenter(): Promise<DataCenterView> {
  return apiGet<DataCenterView>('/admin/reports/data');
}

export function getImportJob(id: string): Promise<ImportJobView> {
  return apiGet<ImportJobView>(`/admin/reports/imports/${id}`);
}
