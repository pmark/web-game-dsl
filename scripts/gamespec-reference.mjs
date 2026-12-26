/**
 * Writes docs/gamespec-reference.md from the comments in src/gamespec.
 *
 *   node scripts/gamespec-reference.mjs           write it
 *   node scripts/gamespec-reference.mjs --check   fail if it is out of date
 *
 * Either way it fails, and names the place, when something exported has no
 * comment, an option isn't described, or an `@example` doesn't fit its type.
 * Pass another source directory last to check that instead, without writing.
 *
 * A mechanic's comment needs two tags. `@ideas` lists game ideas, separated by
 * semicolons, for the index. `@example` holds one value of the type. `@plain`
 * marks an object type that isn't a mechanic. A kind of export or type that the
 * reference can't show is an error, so nothing is left out in silence.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'docs/gamespec-reference.md');
const args = process.argv.slice(2);
const check = args.includes('--check');
const other = args.find((arg) => !arg.startsWith('--'));
const source = resolve(other ?? join(root, 'src/gamespec'));

const OPTIONS = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
    types: [],
    strict: true,
    noEmit: true,
};

const problems = [];
const ideas = [];
const examples = [];
/** The program that holds the source files, once `build` has made it. */
let program;
let checker;
/** Exported names, which get a section of their own. */
const exported = new Set();

/** Splits the last comment in `text` into its description and tags. */
function parseComment(text) {
    const raw = text.match(/\/\*\*(?:(?!\*\/)[\s\S])*\*\//g)?.at(-1);
    if (!raw) return { text: '' };
    const lines = raw
        .slice(3, -2)
        .split('\n')
        .map((line) => line.replace(/^\s*\* ?/, '').trim());
    const [description, ...tags] = lines.join('\n').split(/^@(?=\w)/m);
    const result = { text: description.replace(/\s+/g, ' ').trim() };
    for (const tag of tags) {
        const [, name, body] = tag.match(/^(\w+)\s*([\s\S]*)$/);
        result[name] = body.replace(/\s+/g, ' ').trim();
    }
    return result;
}

const commentOf = (node, file) =>
    parseComment(
        file.text.slice(node.getFullStart(), node.getStart(file, false)),
    );
const clean = (text) => text.replace(/\s+/g, ' ').trim();
const cell = (text) => text.replaceAll('|', '\\|');
const anchor = (heading) =>
    heading
        .toLowerCase()
        .replace(/[^\w\- ]/g, '')
        .replaceAll(' ', '-');

function where(node, file) {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
    return `${relative(root, file.fileName)}:${line + 1}`;
}

const BUILT_IN = ['Readonly', 'ReadonlyArray', 'Array', 'Record'];
const PLAIN_TYPES = [
    ts.SyntaxKind.StringKeyword,
    ts.SyntaxKind.NumberKeyword,
    ts.SyntaxKind.BooleanKeyword,
    ts.SyntaxKind.UndefinedKeyword,
    ts.SyntaxKind.UnknownKeyword,
    ts.SyntaxKind.VoidKeyword,
    ts.SyntaxKind.NeverKeyword,
];

/**
 * Whether a type comes from the browser, JavaScript or a package such as
 * React. Readers can look those up elsewhere.
 */
function isFromElsewhere(type, file) {
    const [first] = type.typeName.getText(file).split('.');
    const isImported = file.statements.some(
        (node) =>
            ts.isImportDeclaration(node) &&
            !node.moduleSpecifier.text.startsWith('.') &&
            [
                node.importClause?.name,
                node.importClause?.namedBindings?.name,
                ...(node.importClause?.namedBindings?.elements ?? []).map(
                    ({ name }) => name,
                ),
            ].some((name) => name?.text === first),
    );
    if (isImported) return true;
    const places = checker.getSymbolAtLocation(type.typeName)?.declarations;
    return (
        // React's types also declare some of the browser's.
        places?.every((node) =>
            node.getSourceFile().fileName.includes('/node_modules/'),
        ) ?? false
    );
}

/** Whether `name` is a type parameter, such as T, of something around `node`. */
function isTypeParameter(name, node) {
    for (let outer = node.parent; outer; outer = outer.parent)
        if (outer.typeParameters?.some((own) => own.name.text === name))
            return true;
    return false;
}

/**
 * Every `{ … }` in a type, with the path to it. Reports a type that a reader
 * couldn't look up, such as one that isn't exported.
 */
function literalsIn(type, file, suffix = '') {
    const inside = (types, more = '') =>
        types.flatMap((inner) => literalsIn(inner, file, `${suffix}${more}`));
    if (ts.isTypeLiteralNode(type)) return [{ literal: type, suffix }];
    if (ts.isArrayTypeNode(type)) return inside([type.elementType], '[]');
    if (ts.isTupleTypeNode(type)) return inside([...type.elements], '[]');
    if (
        ts.isNamedTupleMember(type) ||
        ts.isRestTypeNode(type) ||
        ts.isOptionalTypeNode(type)
    )
        return inside([type.type]);
    if (ts.isParenthesizedTypeNode(type) || ts.isTypeOperatorNode(type))
        return inside([type.type]);
    if (ts.isUnionTypeNode(type)) return inside(type.types);
    if (ts.isIndexedAccessTypeNode(type)) return inside([type.objectType]);
    if (ts.isFunctionTypeNode(type)) {
        const types = type.parameters.flatMap((own) => own.type ?? []);
        // An option inside one would look like an option of the callback.
        if (inside([...types, type.type]).length > 0)
            problems.push(
                `${where(
                    type,
                    file,
                )}: give the objects in this function type an exported type`,
            );
        return [];
    }
    if (ts.isTypeQueryNode(type) && exported.has(type.exprName.getText(file)))
        return [];
    if (ts.isTypeReferenceNode(type)) {
        const name = type.typeName.getText(file);
        if (exported.has(name) || isTypeParameter(name, type)) return [];
        if (BUILT_IN.includes(name)) {
            const more = { Record: '.*', Readonly: '' }[name] ?? '[]';
            return inside(type.typeArguments ?? [], more);
        }
        if (isFromElsewhere(type, file))
            return inside(type.typeArguments ?? []);
    }
    if (ts.isLiteralTypeNode(type) || PLAIN_TYPES.includes(type.kind))
        return [];
    problems.push(
        `${where(type, file)}: the reference can't show the type ${clean(
            type.getText(file),
        )}. Export and describe it, or write it out`,
    );
    return [];
}

/** One row per option, including options inside options. */
function optionRows(literal, file, parent, inUnion = false, prefix = '') {
    return literal.members.flatMap((member) => {
        if (!ts.isPropertySignature(member) || !member.type) {
            problems.push(
                `${where(
                    member,
                    file,
                )}: the reference can only show options with a type`,
            );
            return [];
        }
        const name = member.name.getText(file);
        const path = `${prefix}${name}`;
        const own = commentOf(member, file).text;
        const mentioned = (word) => `${own} ${parent}`.includes(`\`${word}\``);
        const values = literalNames(member.type);
        // Says which member of a union this is, so its heading explains it.
        const isTag =
            name === 'type' && values.length > 0 && (inUnion || !values[1]);
        if (!isTag) {
            if (!own && !mentioned(name))
                problems.push(
                    `${where(member, file)}: describe \`${path}\` in a comment`,
                );
            for (const value of values)
                if (!mentioned(value))
                    problems.push(
                        `${where(
                            member,
                            file,
                        )}: describe \`${value}\` in \`${path}\`'s comment`,
                    );
        }
        const nested = literalsIn(member.type, file);
        const whole = clean(member.type.getText(file));
        const row = {
            path,
            isTag,
            optional: member.questionToken !== undefined,
            type:
                nested.length === 0 || ts.isUnionTypeNode(member.type)
                    ? whole
                    : nested[0].suffix
                      ? 'list'
                      : 'object',
            text: own,
        };
        return [
            row,
            ...nested.flatMap(({ literal, suffix }) =>
                optionRows(
                    literal,
                    file,
                    own,
                    nested.length > 1,
                    `${path}${suffix}.`,
                ),
            ),
        ];
    });
}

/** A table, or one line when the text above already explains every option. */
function optionTable(allRows) {
    const rows = allRows.filter(({ isTag }) => !isTag);
    if (rows.length === 0) return [];
    if (rows.every(({ text }) => !text))
        return [
            `Options: ${rows
                .map(({ path, type }) => `\`${path}: ${type}\``)
                .join(', ')}`,
            '',
        ];
    return [
        '| Option | Type | Needed | What it does |',
        '| --- | --- | --- | --- |',
        ...rows.map(
            ({ path, type, optional, text }) =>
                `| \`${path}\` | \`${cell(type)}\` | ${
                    optional ? 'no' : 'yes'
                } | ${cell(text) || 'Described above.'} |`,
        ),
        '',
    ];
}

/** Notes a comment's ideas and example, and returns its opening lines. */
function introduce(comment, node, file, heading, typeName) {
    if (!comment.text)
        problems.push(`${where(node, file)}: describe ${heading} in a comment`);
    for (const idea of comment.ideas?.split(';') ?? [])
        if (idea.trim()) ideas.push({ idea: idea.trim(), heading });
    const lines = [comment.text, ''];
    if (comment.example && !comment.ideas)
        problems.push(`${where(node, file)}: add @ideas to ${heading}`);
    if (comment.example) {
        examples.push({
            typeName,
            text: comment.example,
            at: where(node, file),
            module: file.fileName,
        });
        lines.push('```ts', comment.example, '```', '');
    }
    return lines;
}

/** String literals such as `'nearest' | 'first'`, which the comment must name. */
function literalNames(type) {
    if (ts.isUnionTypeNode(type)) return type.types.flatMap(literalNames);
    return ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)
        ? [type.literal.text]
        : [];
}

/** What sets a union's member apart: its `type`, or a cue's `on`. */
function labelOf(literal, file) {
    const tag = ['type', 'on']
        .map((wanted) =>
            literal.members.find(({ name }) => name.getText(file) === wanted),
        )
        .find((member) => member?.type);
    /** Like `literalNames`, but looks inside named types such as RemovalCause. */
    const names = (type) => {
        if (ts.isUnionTypeNode(type)) return type.types.flatMap(names);
        const symbol =
            ts.isTypeReferenceNode(type) &&
            checker.getSymbolAtLocation(type.typeName);
        if (!symbol) return literalNames(type);
        const real =
            symbol.flags & ts.SymbolFlags.Alias
                ? checker.getAliasedSymbol(symbol)
                : symbol;
        const alias = real.declarations?.find(ts.isTypeAliasDeclaration);
        return alias ? names(alias.type) : [];
    };
    return (tag ? names(tag.type) : [])
        .join(', ')
        .replace(/, ([^,]*)$/, ' and $1');
}

function memberSection(name, member, comment, file) {
    const [found, ...rest] = literalsIn(member, file);
    if (!found || rest.length > 0 || found.suffix) {
        // A named type, such as Push, has a section of its own.
        const target = clean(member.getText(file));
        if (!exported.has(target))
            problems.push(
                `${where(
                    member,
                    file,
                )}: the reference can't show ${target} in ${name}. Export and describe it`,
            );
        if (!comment.text)
            problems.push(
                `${where(member, file)}: describe ${target} in a comment`,
            );
        return [`- [${target}](#${anchor(target)}): ${comment.text}`, ''];
    }
    const label = labelOf(found.literal, file);
    if (!label)
        problems.push(
            `${where(
                member,
                file,
            )}: give this member of ${name} a \`type\` or \`on\`, or a name of its own`,
        );
    const heading = `${name}: ${label}`;
    const lines = introduce(comment, member, file, heading, name);
    if (!comment.example)
        problems.push(`${where(member, file)}: add an @example to ${heading}`);
    const rows = optionRows(found.literal, file, comment.text, true);
    return [`#### ${heading}`, '', ...lines, ...optionTable(rows)];
}

function typeSection(node, file) {
    const name = node.name.text;
    const comment = commentOf(node, file);
    const lines = [
        `### ${name}`,
        '',
        ...introduce(comment, node, file, name, name),
    ];
    const isUnion = ts.isUnionTypeNode(node.type);
    const [found, ...rest] = isUnion ? [] : literalsIn(node.type, file);
    if (rest.length > 0 || found?.suffix)
        problems.push(
            `${where(
                node,
                file,
            )}: the reference can't show ${name}. Give its object type a name`,
        );
    if (found && !comment.example && comment.plain === undefined)
        problems.push(
            `${where(
                node,
                file,
            )}: add @ideas and an @example to ${name}, or @plain if it isn't a mechanic`,
        );
    if (found)
        return [
            ...lines,
            ...optionTable(optionRows(found.literal, file, comment.text)),
        ];
    const names = literalNames(node.type);
    if (isUnion && names.length < node.type.types.length) {
        // A member's comment comes before its `|`, so look from the last one's end.
        let from = node.type.getFullStart();
        for (const member of node.type.types) {
            const before = file.text.slice(from, member.getStart(file, false));
            lines.push(
                ...memberSection(name, member, parseComment(before), file),
            );
            from = member.end;
        }
        return lines;
    }
    for (const literal of names)
        if (!comment.text.includes(`\`${literal}\``))
            problems.push(
                `${where(
                    node,
                    file,
                )}: describe \`${literal}\` in ${name}'s comment`,
            );
    return [
        ...lines,
        '```ts',
        `type ${name} = ${clean(node.type.getText(file))}`,
        '```',
        '',
    ];
}

function functionSection(node, file) {
    const name = node.name.text;
    const signature = checker.getSignatureFromDeclaration(node);
    const parameters = node.parameters
        .map((parameter) => clean(parameter.getText(file)))
        .join(', ');
    const returned = signature.getReturnType();
    // An object of methods is listed below, but a function has nothing to list.
    const inferred =
        !node.type && returned.getCallSignatures().length > 0
            ? checker.typeToString(returned, node)
            : '';
    const result = node.type ? clean(node.type.getText(file)) : inferred;
    const generics = node.typeParameters?.map((own) => own.getText(file));
    const lines = [
        `### ${name}`,
        '',
        '```ts',
        `${name}${generics ? `<${generics.join(', ')}>` : ''}(${parameters})${
            result && `: ${result}`
        }`,
        '```',
        '',
        ...introduce(commentOf(node, file), node, file, name, name),
    ];
    for (const { type } of node.parameters) if (type) literalsIn(type, file);
    if (node.type) {
        if (literalsIn(node.type, file).length > 0)
            problems.push(
                `${where(
                    node,
                    file,
                )}: give what ${name} returns an exported type`,
            );
        return lines;
    }
    // No declared return type: it returns an object of methods.
    for (const property of returned.getProperties()) {
        const declaration = property.valueDeclaration;
        const target = ts.isShorthandPropertyAssignment(declaration)
            ? checker.getShorthandAssignmentValueSymbol(declaration)
                  .valueDeclaration
            : declaration;
        // A variable's comment comes before its `const`.
        const commented = ts.isVariableDeclaration(target)
            ? target.parent.parent
            : target;
        const { text } = commentOf(commented, file);
        const call = `${name}().${property.name}`;
        if (!text)
            problems.push(
                `${where(target, file)}: describe ${call} in a comment`,
            );
        const type = checker.typeToString(
            checker.getTypeOfSymbolAtLocation(property, node),
            node,
            ts.TypeFormatFlags.NoTruncation,
        );
        // TypeScript writes a type this file doesn't import as a path on this computer.
        if (type.includes('import('))
            problems.push(
                `${where(target, file)}: write out the type of ${call}`,
            );
        lines.push(`- \`${property.name}: ${type}\` ${text}`);
    }
    return [...lines, ''];
}

const isExported = (node) =>
    ts.canHaveModifiers(node) &&
    ts
        .getModifiers(node)
        ?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);

function fileSections(file) {
    const lines = [];
    const shown = new Set();
    for (const node of file.statements) {
        if (!isExported(node)) continue;
        for (const { name } of node.declarationList?.declarations ?? [node])
            shown.add(name?.getText(file));
        if (ts.isTypeAliasDeclaration(node))
            lines.push(...typeSection(node, file));
        else if (ts.isFunctionDeclaration(node))
            lines.push(...functionSection(node, file));
        else if (ts.isVariableStatement(node)) {
            const { text } = commentOf(node, file);
            for (const { name, initializer } of node.declarationList
                .declarations) {
                if (!initializer || !ts.isSatisfiesExpression(initializer))
                    problems.push(
                        `${where(
                            node,
                            file,
                        )}: the reference can only show a const that \`satisfies\` a type`,
                    );
                if (!text)
                    problems.push(
                        `${where(node, file)}: describe ${name.getText(
                            file,
                        )} in a comment`,
                    );
                lines.push(`- \`${name.getText(file)}\`: ${text}`);
            }
        } else
            problems.push(
                `${where(
                    node,
                    file,
                )}: the reference can't show this kind of export yet`,
            );
    }
    // Finds `export { x }`, `export *` and default exports too.
    const symbol = checker.getSymbolAtLocation(file);
    for (const { name } of symbol ? checker.getExportsOfModule(symbol) : [])
        if (!shown.has(name))
            problems.push(
                `${relative(
                    root,
                    file.fileName,
                )}: export ${name} where it is declared, so the reference can show it`,
            );
    return lines.at(-1) === '' ? lines : [...lines, ''];
}

/** Type-checks every `@example` as a value of the type it belongs to. */
function checkExamples() {
    const path = join(source, '__examples__.ts');
    const lines = examples.map(
        ({ typeName, text, module }) =>
            `(${text}) satisfies import('./${relative(source, module).replace(
                /\.ts$/,
                '.js',
            )}').${typeName};`,
    );
    const host = ts.createCompilerHost(OPTIONS);
    const { getSourceFile, fileExists } = host;
    host.fileExists = (name) => name === path || fileExists(name);
    host.getSourceFile = (name, ...rest) =>
        name === path
            ? ts.createSourceFile(name, lines.join('\n'), OPTIONS.target, true)
            : getSourceFile(name, ...rest);
    const program = ts.createProgram([path], OPTIONS, host);
    const file = program.getSourceFile(path);
    for (const issue of [
        ...program.getSyntacticDiagnostics(file),
        ...program.getSemanticDiagnostics(file),
    ]) {
        const { line } = file.getLineAndCharacterOfPosition(issue.start ?? 0);
        problems.push(
            `${examples[line].at}: @example doesn't fit ${
                examples[line].typeName
            }: ${ts.flattenDiagnosticMessageText(issue.messageText, ' ')}`,
        );
    }
}

function build() {
    // The rules come first, then how to run them, then everything else.
    const order = ['spec.ts', 'simulation.ts'];
    const rank = (name) => order.indexOf(name) + 1 || 99;
    const entries = readdirSync(source, { withFileTypes: true });
    for (const entry of entries)
        if (entry.isDirectory())
            problems.push(
                `${relative(
                    root,
                    join(source, entry.name),
                )}: the reference doesn't read subdirectories`,
            );
    const names = entries
        .map(({ name }) => name)
        .filter((name) => name.endsWith('.ts'))
        .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    program = ts.createProgram(
        names.map((name) => join(source, name)),
        OPTIONS,
    );
    checker = program.getTypeChecker();
    for (const name of names)
        for (const node of program.getSourceFile(join(source, name)).statements)
            if (
                isExported(node) &&
                (ts.isTypeAliasDeclaration(node) ||
                    ts.isFunctionDeclaration(node))
            )
                exported.add(node.name?.text);
    const sections = names.flatMap((name) => [
        `## ${name}`,
        '',
        `Source: [\`src/gamespec/${name}\`](../src/gamespec/${name})`,
        '',
        ...fileSections(program.getSourceFile(join(source, name))),
    ]);
    checkExamples();
    const index = ideas
        .sort((a, b) => a.idea.localeCompare(b.idea, 'en'))
        .map(
            ({ idea, heading }) =>
                `| ${idea} | [${heading}](#${anchor(heading)}) |`,
        );
    return [
        '# GameSpec reference',
        '',
        '<!-- Generated by `npm run docs:reference` from the comments in src/gamespec. Edit those instead. -->',
        '',
        "Every option and function the engine has. If something isn't here, the engine",
        "can't do it. The [authoring guide](gamespec-authoring.md) shows how to build a",
        "game and lists [what isn't supported](gamespec-authoring.md#what-gamespec-cant-do-yet).",
        'The [trigger recipes](gamespec-triggers.md) show rules to copy, and the',
        '[engine README](../src/gamespec/README.md) explains the order things happen in.',
        '',
        '## Find a feature by idea',
        '',
        '| Idea | Feature |',
        '| --- | --- |',
        ...index,
        '',
        ...sections,
    ]
        .join('\n')
        .replace(/\n+$/, '\n');
}

const text = build();
if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
}
if (check) {
    if (!other && readFileSync(output, 'utf8') !== text) {
        console.error(
            'docs/gamespec-reference.md is out of date. Run `npm run docs:reference`.',
        );
        process.exit(1);
    }
} else if (!other) writeFileSync(output, text);
