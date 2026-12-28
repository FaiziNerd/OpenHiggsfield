/** A canvas is a set of boxes and the lines between them. */
export type Port = 'text' | 'image' | 'video' | 'audio';
export interface FlowNode { id: string; type: string; x: number; y: number; data: Record<string, string> }
export interface FlowEdge { id: string; from: string; to: string; /** Input name on the receiving box. */ input: string }
export interface Flow { id: string; name: string; nodes: FlowNode[]; edges: FlowEdge[]; updatedAt: number }
