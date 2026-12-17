/** Review pages (/review/*) exist on local and staging only. */
export function reviewEnabled() {
  return process.env.APP_ENV !== 'production';
}
