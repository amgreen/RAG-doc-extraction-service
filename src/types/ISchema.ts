export interface Schema {
    docType: string,
    description: string,
    fields: Record<string, string>,
    version?: number // TODO: future work to allow schema upgrades on prev processed doc chunks.
}