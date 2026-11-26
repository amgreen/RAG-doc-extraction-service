const formats = ["txt", "md"] as const;
export type AllowedFileFormats = typeof formats[number];

export function isAllowedFileFormat(value: string): value is AllowedFileFormats {
    console.log("file format:", value);
    return formats.some(x => x === value);
}
