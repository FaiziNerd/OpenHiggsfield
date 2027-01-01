import type { Edit, SourceFile, SourceUse } from '@openhiggsfield/studio-core';

/** A same-origin editor document owns all renderer and timeline state. */
export interface RoomSummary {
  id: string;
  title: string;
  width: number;
  height: number;
  clips: number;
  duration: number;
  updatedAt: number;
}
export interface RoomSource extends Omit<SourceFile, 'notes'> { full: number; uses: SourceUse[] }
export interface RoomHost {
  file(assetId: string, name: string): Promise<File | undefined>;
  saved(project: RoomSummary): Promise<void>;
  rendered(blob: Blob): Promise<void>;
  close(): void;
  error(message: string): void;
  status(message: string): void;
}
export interface Room {
  list(): Promise<RoomSummary[]>;
  open(edit: Edit, host: RoomHost): Promise<void>;
  save(): Promise<void>;
  add(file: File): Promise<void>;
  rename(name: string): Promise<void>;
  /** Every file that archive() packs, with the parts each timeline plays. */
  sources(): Promise<RoomSource[]>;
  archive(): Promise<Blob>;
  restore(file: File): Promise<RoomSummary>;
}
