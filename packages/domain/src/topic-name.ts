const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function inspectTopicName(input: string) {
  const name = input.trim();
  let count = 0;
  for (const _part of segmenter.segment(name)) {
    count++;
  }
  const problem = /[\r\n\u0085\u2028\u2029]/u.test(input)
    ? "multiline"
    : !name
      ? "empty"
      : count > 100
        ? "too-long"
        : null;
  return { name, count, problem } as const;
}
