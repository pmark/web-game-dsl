/** Writes rules as code, for the pages that show them. */

/** Writes data the way a person would type it, breaking only what is too long. */
export function print(value: unknown, wide = 62, indent = ''): string {
    if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
    if (typeof value !== 'object' || value === null) return String(value);
    const list = Array.isArray(value);
    const parts = Object.entries(value).map(
        ([key, part]) => [list ? '' : `${key}: `, part] as const,
    );
    const [open, close] = list ? ['[', ']'] : ['{ ', ' }'];
    const line = `${open}${parts
        .map(([key, part]) => key + print(part, Number.POSITIVE_INFINITY))
        .join(', ')}${close}`;
    if (line.length + indent.length <= wide) return line;
    const deeper = `${indent}    `;
    return `${open.trim()}\n${parts
        .map(([key, part]) => `${deeper}${key}${print(part, wide, deeper)},\n`)
        .join('')}${indent}${close.trim()}`;
}

/** The lines inside the outer braces of a printed object. */
export const printInside = (value: object, wide?: number) =>
    Object.entries(value)
        .map(([key, part]) => `${key}: ${print(part, wide)},`)
        .join('\n');
