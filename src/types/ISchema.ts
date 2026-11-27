export interface Schema {
    docType: string,
    description: string,
    fields: Record<string, string>,
    version?: number // TODO: Future Improvements - allow schema upgrades on previous processed doc chunks.
}