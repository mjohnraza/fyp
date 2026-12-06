export function stripDecorativeEmoji(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line.replace(
        /[ \t]*(?:\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*[ \t]*)+/gu,
        (match: string, start: number) => {
          const next = line[start + match.length];
          return start > 0 && next && !/[.,!?;:)]/.test(next) ? " " : "";
        },
      ),
    )
    .join("\n");
}
