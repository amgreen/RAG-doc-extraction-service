export function ensureOneItem(obj:unknown){
    return Array.isArray(obj) ? obj[0] : obj;
}