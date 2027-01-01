import { describe, expect, it } from "vitest";
import { parseCues } from "@/lib/cues";

const words = (file: string) => parseCues(file)?.map((c) => [c.start, c.end, c.text]);

describe("importing subtitle files", () => {
  it("ends a cue at a separator line that holds spaces", () => {
    const srt = "1\r\n00:00:01,000 --> 00:00:02,000\r\nHello\r\n \t\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nBye\r\n";
    expect(words(srt)).toEqual([[1, 2, "Hello"], [3, 4, "Bye"]]);
  });

  it("leaves formatting tags out of the words and reads escaped characters", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,000\n{\\an8}<i>Tom &amp; Jerry</i>\n<font color=\"#fff\">&lt;3</font>\n";
    expect(words(srt)).toEqual([[1, 2, "Tom & Jerry\n<3"]]);
    const vtt = "WEBVTT\n\n00:01.000 --> 00:02.000\n<v Anna>Hi <00:01.500><c.loud>there</c>\n";
    expect(words(vtt)).toEqual([[1, 2, "Hi there"]]);
  });

  it("keeps a less-than sign that is not a tag, and drops a cue that is only tags", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,000\n2 < 3 > 1\n\n2\n00:00:03,000 --> 00:00:04,000\n<i></i>\n";
    expect(words(srt)).toEqual([[1, 2, "2 < 3 > 1"]]);
  });
});
