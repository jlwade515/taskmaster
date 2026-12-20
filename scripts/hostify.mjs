// Alex Horne (the show's assistant) is called the Host here, since your own host plays that part.
export function hostify(v) {
  if (!v) return v;
  return v
    .replace(/\bAlex Pale Ale\b/g, 'Host Pale Ale')
    .replace(/\blittle Alex Horne\b/g, 'little Host')
    .replace(/\b(?:the )?Alex(?: Horne)?(?=['’]s\b)/g, 'the Host')
    .replace(/\b(?:the )?Alex(?: Horne)?\b/g, 'the Host')
    .replace(/(^|[.!?:]\s+|[\n"“‘(]\s*)the Host/g, (m, a) => `${a}The Host`);
}
