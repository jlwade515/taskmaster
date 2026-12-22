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
    .replace(/\bwin (?:the Host|The Taskmaster)\b/g, 'win the game')
    .replace(/(?<!win )\bthe Taskmaster\b(?! theme)/gi, 'the Host')
    // The judge by name or role, where the show's name or brand is not meant.
    .replace(/\b(portrait|image|picture) (of|for) Taskmaster\b/g, '$1 $2 the Host')
    .replace(/\b(blindfolded|grand|cardboard|median) Taskmaster\b/g, '$1 Host')
    .replace(/\bMr Taskmaster\b/g, 'Mr Host')
    // Greg Davies, the show's judge, is the Host too.
    .replace(/'Greg says, the Host says'/g, "'Host says'")
    .replace(/'Greg says'/g, "'Host says'")
    .replace(/'the Host says'/g, "'Host says'")
    .replace(/\bGreg Davies merchandise\b/g, 'Host merchandise')
    .replace(/\bthe Host and Greg\b/g, 'the Host')
    .replace(/\bGreg(?: Davies)?(?=['’]s\b)/g, 'the Host')
    .replace(/\bGreg(?: Davies)?\b/g, 'the Host')
    .replace(/(^|[.!?:]\s+|[\n"“‘(]\s*)the Host/g, (m, a) => `${a}The Host`);
}
