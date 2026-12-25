/** Lets Jest load a package that ships only as ES modules, such as ThreeJS. */
const { transformSync } = require('esbuild');

module.exports = {
    process: (source, path) => ({
        code: transformSync(source, {
            format: 'cjs',
            sourcefile: path,
            target: 'es2022',
        }).code,
    }),
};
