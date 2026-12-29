import "server-only";

/**
 * The containers a person's clip or sound may be in: the worker's INPUT_FORMATS (bin/lib/worker/media.mjs), kept the same
 * by tests/ffmpeg-input.test.ts.
 */
export const INPUT_FORMATS = ["mov", "matroska", "avi", "gif", "mpegts", "mpeg", "flv", "asf", "wav", "mp3", "flac", "ogg", "aac", "aiff"];

/**
 * ffmpeg's arguments to read a file someone sent. ffmpeg goes by a file's content, not its name, and a playlist or
 * manifest names other files to open: only the containers above are read, and only from this disk.
 */
export const ffmpegInput = (file: string): string[] => ["-protocol_whitelist", "file", "-format_whitelist", INPUT_FORMATS.join(","), "-i", `file:${file}`];
