import { resolve } from 'node:path';
import ts from 'typescript';

/**
 * Compares specs with the `GameSpec` type itself, so there is no list of
 * options to keep up to date. Returns the options that none of the specs use,
 * such as `contacts[].effects[].push.share` or `kinds[].drops[].on = expire`,
 * and the names of the fields that take a `Selector`.
 */
export function compareWithGameSpec(specs: readonly unknown[]) {
    const file = resolve('src/gamespec/spec.ts');
    const program = ts.createProgram([file], {
        strict: true,
        target: ts.ScriptTarget.ES2022,
        types: [],
    });
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(file);
    const declared = source?.statements.find(
        (node): node is ts.TypeAliasDeclaration =>
            ts.isTypeAliasDeclaration(node) && node.name.text === 'GameSpec',
    );
    if (!declared) throw new Error(`No GameSpec type in ${file}`);

    const unused = new Set<string>();
    const selectors = new Set<string>();
    const isObject = (value: unknown): value is Record<string, unknown> =>
        typeof value === 'object' && value !== null;
    const typeOf = (field: ts.Symbol) => checker.getTypeOfSymbol(field);
    const optional = (field: ts.Symbol) =>
        (field.flags & ts.SymbolFlags.Optional) !== 0;

    /** The values a type allows, if it is one literal or a choice of them. */
    function literals(type: ts.Type): unknown[] | undefined {
        const members = type.isUnion() ? type.types : [type];
        const values = members.map((member) => {
            if (member.isStringLiteral() || member.isNumberLiteral())
                return member.value;
            if (member.flags & ts.TypeFlags.BooleanLiteral)
                return checker.typeToString(member) === 'true';
            return undefined;
        });
        return values.includes(undefined) ? undefined : values;
    }

    /** Whether a value is this member of a choice between shapes. */
    function matches(value: unknown, type: ts.Type): boolean {
        const choices = literals(type);
        if (choices) return choices.includes(value);
        if (type.flags & ts.TypeFlags.StringLike)
            return typeof value === 'string';
        if (type.flags & ts.TypeFlags.NumberLike)
            return typeof value === 'number';
        if (Array.isArray(value) || checker.isArrayType(type))
            return Array.isArray(value) && checker.isArrayType(type);
        if (!isObject(value)) return false;
        const fields = checker.getPropertiesOfType(type);
        const names = new Set(fields.map(({ name }) => name));
        return (
            Object.keys(value).every((name) => names.has(name)) &&
            fields.every((field) => {
                if (value[field.name] === undefined) return optional(field);
                const choices = literals(typeOf(field));
                return !choices || choices.includes(value[field.name]);
            })
        );
    }

    /** Whether a field is a `Selector`, or a list or choice with one. */
    function namesSelector(node: ts.Node): boolean {
        // The fields of a shape written in place are visited by themselves.
        if (ts.isTypeLiteralNode(node)) return false;
        if (ts.isTypeReferenceNode(node) && node.getText() === 'Selector')
            return true;
        return ts.forEachChild(node, namesSelector) ?? false;
    }

    /** What to call one shape in a choice: its `type`, or the fields it needs. */
    function label(type: ts.Type): string {
        if (!(type.flags & ts.TypeFlags.Object) || checker.isArrayType(type))
            return checker.typeToString(type);
        const fields = checker.getPropertiesOfType(type);
        const kind = fields.find(({ name }) => name === 'type');
        const choices = kind && literals(typeOf(kind));
        if (choices) return choices.join('|');
        const needed = fields.filter((field) => !optional(field));
        return needed.map(({ name }) => name).join('+');
    }

    function visit(declaredType: ts.Type, values: unknown[], path: string) {
        const type = checker.getNonNullableType(declaredType);
        if (values.length === 0) {
            unused.add(path);
            return;
        }
        const choices = literals(type);
        if (choices) {
            for (const choice of choices)
                if (!values.includes(choice)) unused.add(`${path} = ${choice}`);
            return;
        }
        if (type.isUnion()) {
            for (const member of type.types)
                visit(
                    member,
                    values.filter((value) => matches(value, member)),
                    `${path}.${label(member)}`,
                );
            return;
        }
        if (checker.isArrayType(type)) {
            const [item] = checker.getTypeArguments(type as ts.TypeReference);
            visit(item, values.flat(), `${path}[]`);
            return;
        }
        if (type.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike))
            return;
        const shape = ts.TypeFlags.Object | ts.TypeFlags.Intersection;
        if (!(type.flags & shape) || checker.isTupleType(type))
            throw new Error(
                `Teach compareWithGameSpec about ${checker.typeToString(
                    type,
                )} at ${path}`,
            );
        const records = values.filter(isObject);
        // A record with free names, such as `counters`.
        const entry = type.getStringIndexType();
        if (entry) visit(entry, records.flatMap(Object.values), `${path}{}`);
        for (const field of checker.getPropertiesOfType(type)) {
            const { name, declarations } = field;
            if (
                declarations?.some(
                    (node) =>
                        ts.isPropertySignature(node) &&
                        node.type &&
                        namesSelector(node.type),
                )
            )
                selectors.add(name);
            visit(
                typeOf(field),
                records
                    .map((record) => record[name])
                    .filter((value) => value !== undefined),
                path ? `${path}.${name}` : name,
            );
        }
    }

    visit(checker.getTypeAtLocation(declared), [...specs], '');
    return { unused: [...unused].sort(), selectors: [...selectors].sort() };
}
