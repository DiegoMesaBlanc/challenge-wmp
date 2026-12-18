// A segment made only of dots would climb out of its place in the path, and
// encodeURIComponent leaves dots alone, so they are encoded here.
const encodeSegment = (segment: string): string =>
  /^\.+$/.test(segment)
    ? segment.replaceAll('.', '%2E')
    : encodeURIComponent(segment);

export const buildPath = (segments: readonly string[]): string =>
  `/${segments.map(encodeSegment).join('/')}`;
