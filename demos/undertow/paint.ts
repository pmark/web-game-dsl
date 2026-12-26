import { isSoftware } from '../../src/gamespec/software.js';
import { type Palette, palettes } from './palettes.js';
import type { Sea } from './sea.js';

const SCREEN = `#version 300 es
out vec2 at;
void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    at = corner;
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Each grain is a short streak from where it was to where it is. */
const GRAIN = `#version 300 es
layout(location = 0) in float x;
layout(location = 1) in float y;
layout(location = 2) in float vx;
layout(location = 3) in float vy;
layout(location = 4) in float charge;
uniform vec2 size;
uniform float seconds, thickness, strength;
out float across;
out vec3 ink;
void main() {
    // Four corners a grain, whether drawn as copies or as one long list.
    int at = gl_VertexID & 3;
    vec2 corner = vec2(at & 1, at >> 1) * 2.0 - 1.0;
    vec2 velocity = vec2(vx, vy);
    float speed = length(velocity);
    vec2 along = speed > 0.01 ? velocity / speed : vec2(1.0, 0.0);
    float reach = speed * seconds * 0.5 + thickness;
    vec2 place = vec2(x, y) - velocity * seconds * 0.5
        + along * corner.x * reach
        + vec2(-along.y, along.x) * corner.y * thickness;
    across = corner.y;
    float amount = strength * sqrt(thickness / reach);
    ink = amount * vec3(1.0, min(1.0, speed / 330.0), charge * 0.5 + 0.5);
    gl_Position = vec4(place / size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const GRAIN_INK = `#version 300 es
precision highp float;
in float across;
in vec3 ink;
out vec4 color;
void main() { color = vec4(ink * (1.0 - across * across), 1.0); }`;

const FADE = `#version 300 es
precision highp float;
uniform float keep;
out vec4 color;
void main() { color = vec4(0.0, 0.0, 0.0, keep); }`;

const BLUR = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D source;
uniform vec2 stride;
out vec4 color;
void main() {
    color = texture(source, at) * 0.227
        + (texture(source, at + stride * 1.385) + texture(source, at - stride * 1.385)) * 0.316
        + (texture(source, at + stride * 3.231) + texture(source, at - stride * 3.231)) * 0.0705;
}`;

/** Trails hold how much, how fast and which charge. Color comes last, so a new palette repaints it all. */
const DEVELOP = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D trails, haze;
uniform vec3 ground[2], plus[4], minus[4];
out vec4 color;
vec3 run(vec3 stops[4], float t) {
    t = clamp(t, 0.0, 1.0) * 3.0;
    return t < 1.0 ? mix(stops[0], stops[1], t)
        : t < 2.0 ? mix(stops[1], stops[2], t - 1.0)
        : mix(stops[2], stops[3], t - 2.0);
}
vec3 dye(vec4 ink, float t) {
    float side = smoothstep(0.3, 0.7, ink.b / max(ink.r, 1e-4));
    return mix(run(minus, t), run(plus, t), side);
}
void main() {
    vec4 ink = texture(trails, at);
    vec4 soft = texture(haze, at);
    float amount = 1.0 - exp(-ink.r);
    float cloud = 1.0 - exp(-soft.r * 0.55);
    float heat = ink.g / max(ink.r, 1e-4);
    float softHeat = soft.g / max(soft.r, 1e-4);
    vec3 back = mix(ground[1], ground[0], at.y);
    vec2 off = at - 0.5;
    back *= 1.0 - dot(off, off) * 0.22;
    back = mix(back, dye(soft, softHeat * 0.75 + cloud * 0.1), cloud * 0.42);
    vec3 paint = dye(ink, heat * 0.72 + 0.5 * (1.0 - exp(-ink.r * 0.3)));
    vec3 result = sqrt(mix(back, paint, amount));
    float grit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    color = vec4(result + (grit - 0.5) / 190.0, 1.0);
}`;

/** Squared, so that colors mix as light does. */
const light = (hex: string) =>
    [1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2);
const numbers = ({ ground, plus, minus }: Palette) =>
    Float32Array.from([...ground, ...plus, ...minus].flatMap(light));

/** How long a trail lasts, in seconds, until about a third is left. */
const TRAIL_SECONDS = 0.42;
const HAZE_SHRINK = 6;

/** Draws a sea, or returns nothing where the browser can't. */
export function createPainter(canvas: HTMLCanvasElement) {
    const found = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'high-performance',
    });
    if (
        !found ||
        !(
            found.getExtension('EXT_color_buffer_float') ??
            found.getExtension('EXT_color_buffer_half_float')
        )
    )
        return undefined;
    const gl = found;

    function program(vertex: string, fragment: string) {
        const made = gl.createProgram() as WebGLProgram;
        for (const [type, source] of [
            [gl.VERTEX_SHADER, vertex],
            [gl.FRAGMENT_SHADER, fragment],
        ] as const) {
            const shader = gl.createShader(type) as WebGLShader;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(made, shader);
        }
        gl.linkProgram(made);
        if (
            !gl.getProgramParameter(made, gl.LINK_STATUS) &&
            !gl.isContextLost()
        )
            throw new Error(gl.getProgramInfoLog(made) ?? 'A shader is broken');
        return {
            use: () => gl.useProgram(made),
            at: (name: string) => gl.getUniformLocation(made, name),
        };
    }

    const grain = program(GRAIN, GRAIN_INK);
    const grainAt = {
        size: grain.at('size'),
        seconds: grain.at('seconds'),
        thickness: grain.at('thickness'),
        strength: grain.at('strength'),
    };
    const fade = program(SCREEN, FADE);
    const keepAt = fade.at('keep');
    const blur = program(SCREEN, BLUR);
    const strideAt = blur.at('stride');
    const develop = program(SCREEN, DEVELOP);
    const paletteAt = ['ground', 'plus', 'minus'].map(develop.at);
    develop.use();
    gl.uniform1i(develop.at('haze'), 1);

    /**
     * Software drawing takes each copy of a shape as a draw of its own, so a
     * thousand grains held GitHub's runner under 40 frames per second. There,
     * every grain sends its four corners and they are drawn all at once.
     */
    const software = isSoftware(gl);
    const nothing = gl.createVertexArray();
    const grains = gl.createVertexArray();
    gl.bindVertexArray(grains);
    const lists = [0, 1, 2, 3, 4].map((place) => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, 1, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(place, software ? 0 : 1);
        return buffer;
    });
    const corners = software ? gl.createBuffer() : null;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners);
    let sentCharges = false;
    /** In software, each list with every number four times, one for each corner. */
    let spread: Float32Array[] = [];

    /** Sends each grain once for each corner. The grains vertex array must be bound. */
    function sendCorners(numbers: readonly Float32Array[], count: number) {
        if (!spread.length || spread[0].length < count * 4) {
            spread = numbers.map(() => new Float32Array(count * 4));
            // Two triangles a grain, in the same order as the strip of four.
            const order = new Uint32Array(count * 6);
            for (let i = 0; i < count; i++)
                order.set(
                    [0, 1, 2, 2, 1, 3].map((corner) => i * 4 + corner),
                    i * 6,
                );
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
        }
        for (const [n, list] of numbers.entries()) {
            const out = spread[n];
            for (let i = 0; i < count; i++) out.fill(list[i], i * 4, i * 4 + 4);
            gl.bindBuffer(gl.ARRAY_BUFFER, lists[n]);
            gl.bufferData(
                gl.ARRAY_BUFFER,
                out.subarray(0, count * 4),
                gl.STREAM_DRAW,
            );
        }
    }

    type Layer = {
        texture: WebGLTexture | null;
        frame: WebGLFramebuffer | null;
        width: number;
        height: number;
    };
    function layer(width: number, height: number): Layer {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
        for (const [name, value] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
            gl.texParameteri(gl.TEXTURE_2D, name, value);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            texture,
            0,
        );
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { texture, frame, width, height };
    }
    let trails: Layer | undefined;
    let haze: Layer[] = [];

    function resize(width: number, height: number) {
        canvas.width = width;
        canvas.height = height;
        for (const old of [trails, ...haze]) {
            gl.deleteTexture(old?.texture ?? null);
            gl.deleteFramebuffer(old?.frame ?? null);
        }
        const small = [width, height].map((n) => Math.ceil(n / HAZE_SHRINK));
        trails = layer(width, height);
        haze = [layer(small[0], small[1]), layer(small[0], small[1])];
    }

    function into(target?: Layer) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target?.frame ?? null);
        gl.viewport(
            0,
            0,
            target?.width ?? canvas.width,
            target?.height ?? canvas.height,
        );
    }
    const fill = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    let shown: Float32Array | undefined;
    const mixed = new Map(palettes.map((each) => [each, numbers(each)]));

    function draw(
        sea: Sea,
        count: number,
        seconds: number,
        palette: Palette,
        hazy: boolean,
    ) {
        if (!trails) return;
        const wanted = mixed.get(palette) ?? numbers(palette);
        shown ??= wanted.slice();
        const change = 1 - Math.exp(-seconds * 5);
        for (let i = 0; i < shown.length; i++)
            shown[i] += (wanted[i] - shown[i]) * change;

        into(trails);
        gl.enable(gl.BLEND);
        gl.bindVertexArray(nothing);
        gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
        fade.use();
        gl.uniform1f(keepAt, Math.exp(-seconds / TRAIL_SECONDS));
        fill();

        gl.bindVertexArray(grains);
        const { x, y, vx, vy, charge } = sea.grains;
        if (software) sendCorners([x, y, vx, vy, charge], count);
        else
            for (const [i, list] of [x, y, vx, vy, charge].entries()) {
                if (list === charge && sentCharges) continue;
                gl.bindBuffer(gl.ARRAY_BUFFER, lists[i]);
                gl.bufferData(
                    gl.ARRAY_BUFFER,
                    list === charge ? list : list.subarray(0, count),
                    gl.STREAM_DRAW,
                );
            }
        sentCharges = true;
        gl.blendFunc(gl.ONE, gl.ONE);
        grain.use();
        const pixel = sea.width / canvas.width;
        const thickness = Math.max(0.62, pixel * 0.75);
        // The same light however many grains, pixels and frames share it.
        const crowd =
            (count * thickness * thickness) / (sea.width * sea.height);
        gl.uniform2f(grainAt.size, sea.width, sea.height);
        gl.uniform1f(grainAt.seconds, seconds);
        gl.uniform1f(grainAt.thickness, thickness);
        gl.uniform1f(grainAt.strength, (seconds * 0.36) / crowd);
        if (software)
            gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_INT, 0);
        else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

        gl.disable(gl.BLEND);
        gl.bindVertexArray(nothing);
        gl.activeTexture(gl.TEXTURE0);
        // Without these passes the haze stays empty, as `resize` left it.
        if (hazy) {
            blur.use();
            for (const [from, to, across, down] of [
                [trails, haze[0], 1, 0],
                [haze[0], haze[1], 0, 1],
            ] as const) {
                into(to);
                gl.bindTexture(gl.TEXTURE_2D, from.texture);
                gl.uniform2f(strideAt, across / to.width, down / to.height);
                fill();
            }
        }

        into();
        develop.use();
        gl.bindTexture(gl.TEXTURE_2D, trails.texture);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, haze[1].texture);
        gl.uniform3fv(paletteAt[0], shown.subarray(0, 6));
        gl.uniform3fv(paletteAt[1], shown.subarray(6, 18));
        gl.uniform3fv(paletteAt[2], shown.subarray(18, 30));
        fill();
        gl.activeTexture(gl.TEXTURE0);
    }

    return { resize, draw, software };
}
