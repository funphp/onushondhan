/**
 * Pictures inside a report body are uploaded to our API and referenced by this URL shape only;
 * images from any other address are never loaded (no third-party requests, no tracking pixels).
 */
const OWN_IMAGE = /^\/api\/v1\/investigations\/INV-\d{4}-[A-Z0-9]{4,16}\/images\/[0-9a-z]{26}$/;

export function isReportImage(src: unknown): src is string {
  return typeof src === "string" && OWN_IMAGE.test(src);
}

export const REPORT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const REPORT_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
