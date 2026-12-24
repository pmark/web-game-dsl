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
 * Comments use two tags. `@ideas` lists game ideas, separated by semicolons,
 * for the index. `@example` holds one value of the type.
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
    lib: ['lib.es2023.d.ts'],
    types: [],
    strict: true,
    noEmit: true,
};

const problems = [];
const ideas = [];
const examples = [];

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

/** The `{ … }` inside `Readonly<…>`, `readonly …[]` and parentheses, if any. */
function literalIn(type) {
    if (ts.isTypeLiteralNode(type)) return { literal: type, suffix: '' };
    if (ts.isArrayTypeNode(type)) {
        const inner = literalIn(type.elementType);
        return inner && { ...inner, suffix: `[]${inner.suffix}` };
    }
    if (ts.isParenthesizedTypeNode(type) || ts.isTypeOperatorNode(type))
        return literalIn(type.type);
    if (
        ts.isTypeReferenceNode(type) &&
        type.typeName.getText() === 'Readonly' &&
        type.typeArguments
    )
        return literalIn(type.typeArguments[0]);
    return undefined;
}

/** One row per option, including options inside options. */
function optionRows(literal, file, parent, prefix = '') {
    return literal.members.flatMap((member) => {
        const name = member.name.getText(file);
        const path = `${prefix}${name}`;
        const own = commentOf(member, file).text;
        if (!own && !parent.includes(`\`${name}\``) && name !== 'type')
            problems.push(
                `${where(member, file)}: describe \`${path}\` in a comment`,
            );
        const nested = literalIn(member.type);
        const row = {
            path,
            optional: member.questionToken !== undefined,
            type: nested
                ? nested.suffix
                    ? 'list'
                    : 'object'
                : clean(member.type.getText(file)),
            text: own,
        };
        if (!nested) return [row];
        return [
            row,
            ...optionRows(
                nested.literal,
                file,
                own,
                `${path}${nested.suffix}.`,
            ),
        ];
    });
}

/** A table, or one line when the text above already explains every option. */
function optionTable(allRows) {
    const rows = allRows.filter(({ path }) => path !== 'type');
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

function memberSection(name, member, comment, file) {
    const found = literalIn(member);
    if (!found) {
        // A named type, such as CounterEffect, has a section of its own.
        const target = member.getText(file);
        if (!comment.text)
            problems.push(
                `${where(member, file)}: describe ${target} in a comment`,
            );
        return [`- [${target}](#${anchor(target)}): ${comment.text}`, ''];
    }
    const type = found.literal.members.find(
        ({ name }) => name.getText(file) === 'type',
    );
    const label = type
        ? literalNames(type.type).join(' and ')
        : where(member, file);
    const heading = `${name}: ${label}`;
    const lines = introduce(comment, member, file, heading, name);
    if (!comment.example)
        problems.push(`${where(member, file)}: add an @example to ${heading}`);
    const rows = optionRows(found.literal, file, comment.text);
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
    const found = literalIn(node.type);
    if (found)
        return [
            ...lines,
            ...optionTable(optionRows(found.literal, file, comment.text)),
        ];
    const names = literalNames(node.type);
    if (ts.isUnionTypeNode(node.type) && names.length === 0) {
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

function functionSection(node, file, checker) {
    const name = node.name.text;
    const signature = checker.getSignatureFromDeclaration(node);
    const parameters = node.parameters
        .map((parameter) => clean(parameter.getText(file)))
        .join(', ');
    const lines = [
        `### ${name}`,
        '',
        '```ts',
        `${name}(${parameters})${
            node.type ? `: ${clean(node.type.getText(file))}` : ''
        }`,
        '```',
        '',
        ...introduce(commentOf(node, file), node, file, name, name),
    ];
    if (node.type) return lines;
    // No declared return type: it returns an object of methods.
    for (const property of signature.getReturnType().getProperties()) {
        const declaration = property.valueDeclaration;
        const target = ts.isShorthandPropertyAssignment(declaration)
            ? checker.getShorthandAssignmentValueSymbol(declaration)
                  .valueDeclaration
            : declaration;
        const { text } = commentOf(target, file);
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
        lines.push(`- \`${property.name}: ${type}\` ${text}`);
    }
    return [...lines, ''];
}

const isExported = (node) =>
    ts.canHaveModifiers(node) &&
    ts
        .getModifiers(node)
        ?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);

function fileSections(file, checker) {
    const lines = [];
    for (const node of file.statements) {
        if (!isExported(node)) continue;
        if (ts.isTypeAliasDeclaration(node))
            lines.push(...typeSection(node, file));
        else if (ts.isFunctionDeclaration(node))
            lines.push(...functionSection(node, file, checker));
        else if (ts.isVariableStatement(node)) {
            const { text } = commentOf(node, file);
            for (const { name } of node.declarationList.declarations) {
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
    const names = readdirSync(source)
        .filter((name) => name.endsWith('.ts'))
        .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    const program = ts.createProgram(
        names.map((name) => join(source, name)),
        OPTIONS,
    );
    const checker = program.getTypeChecker();
    const sections = names.flatMap((name) => [
        `## ${name}`,
        '',
        `Source: [\`src/gamespec/${name}\`](../src/gamespec/${name})`,
        '',
        ...fileSections(program.getSourceFile(join(source, name)), checker),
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
        'The [engine README](../src/gamespec/README.md) explains the order things happen',
        'in and shows worked examples.',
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
