/**
 * Placeholder shown while a product render loads.
 *
 * Base64, not percent-encoded: next/image interpolates this straight into an
 * href='...' attribute, so a payload containing single quotes (as the SVG
 * source does) would terminate the attribute early and break the placeholder.
 */
export const imageBlurDataUrl =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScyNCcgaGVpZ2h0PSczMCcgdmlld0JveD0nMCAwIDI0IDMwJz48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9J2cnIHgxPScwJyB5MT0nMCcgeDI9JzEnIHkyPScxJz48c3RvcCBzdG9wLWNvbG9yPScjMWIxODE0Jy8+PHN0b3Agb2Zmc2V0PScuNScgc3RvcC1jb2xvcj0nIzMxMjgyMCcvPjxzdG9wIG9mZnNldD0nMScgc3RvcC1jb2xvcj0nIzEzMTAwZCcvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxwYXRoIGZpbGw9J3VybCgjZyknIGQ9J00wIDBoMjR2MzBIMHonLz48L3N2Zz4=";
