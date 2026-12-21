// Alex Horne (the show's assistant) and the Taskmaster (the judge) are both the Host here,
// since your own host plays both parts. "Taskmaster" as the show's name stays.
export function hostify(v) {
  if (!v) return v;
  return v
    .replace(/\bAlex Pale Ale\b/g, 'Host Pale Ale')
    .replace(/\blittle Alex Horne\b/g, 'little Host')
    .replace(/\b(?:the )?Alex(?: Horne)?(?=['’]s\b)/g, 'the Host')
    .replace(/\b(?:the )?Alex(?: Horne)?\b/g, 'the Host')
    .replace(/\bthe Taskmaster (house|retreat)\b/gi, "the Host's $1")
    .replace(/\bthe Taskmaster\b(?! theme)/gi, 'the Host')
    .replace(/(^|[.!?:]\s+|[\n"“‘(]\s*)the Host/g, (m, a) => `${a}The Host`);
}
