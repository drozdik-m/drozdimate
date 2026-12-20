/** Leaves the app for `url` with a full-page navigation, for example to the identity provider */
export function navigateTo(url: string): void {
  window.location.assign(url);
}
