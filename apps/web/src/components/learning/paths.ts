/** Learning routes (6.2a, P-45); plain functions so server components can use them. */
export const ADMIN_COURSES = '/admin/programs/learning';
export const ADMIN_LIBRARY = '/admin/programs/library';
export const adminCourseHref = (id: string) => `${ADMIN_COURSES}/${id}`;
export const libraryFileHref = (id: string) => `/api/admin/learning/library/${id}/file`;

export const COMPANY_PROGRAM = '/workspace/program';
export const COMPANY_RESOURCES = `${COMPANY_PROGRAM}/resources`;
export const companyCourseHref = (id: string) => `${COMPANY_PROGRAM}/courses/${id}`;
export const companyLessonHref = (courseId: string, lessonId: string) => `${companyCourseHref(courseId)}/${lessonId}`;
export const learningFileHref = (resourceId: string) => `/api/workspace/company/learning/resources/${resourceId}/file`;
