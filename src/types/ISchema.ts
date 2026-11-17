export interface Schema {
    docType: string,
    description: string,
    fields: Record<string, string>,
    version?: number
}