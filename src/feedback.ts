/**
 * The feedback link opens a separate page. Its address is one setting, `feedbackUrl` in
 * site.config.json, put in at build time. It is a plain link: no offer data is added to it.
 */
declare const __FEEDBACK_URL__: string;

/** Only a plain https page counts; anything else leaves the link off. */
export function feedbackHref(address: string): string | null {
  try {
    return new URL(address).protocol === 'https:' ? address : null;
  } catch {
    return null;
  }
}

export const FEEDBACK = feedbackHref(typeof __FEEDBACK_URL__ === 'string' ? __FEEDBACK_URL__ : '');
