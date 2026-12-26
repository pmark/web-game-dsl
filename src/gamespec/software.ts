/**
 * Whether the browser draws WebGL without a graphics processor, which is many
 * times slower. Browsers don't say so themselves. Draw much less there.
 */
export function isSoftware(context: WebGL2RenderingContext): boolean {
    const names = context.getExtension('WEBGL_debug_renderer_info');
    const name = names
        ? context.getParameter(names.UNMASKED_RENDERER_WEBGL)
        : context.getParameter(context.RENDERER);
    return /swiftshader|llvmpipe|basic render/i.test(String(name));
}
