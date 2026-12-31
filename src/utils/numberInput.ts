/** UI-only zero suppression. Numeric state and persisted data stay numeric. */
export function blankZero<T>(value:T):T|'' {
 return value===0 || typeof value==='string'&&value.trim()!==''&&Number(value)===0?'':value;
}
