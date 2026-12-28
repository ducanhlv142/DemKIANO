/** The kinds of file homr-web reads, told from their first bytes: names and types given with a file can't be trusted. */
export type FileKind = 'pdf' | 'png' | 'jpeg' | 'webp';
export declare function kindOf(head: Uint8Array): FileKind | null;
