/** Paints skin, fruit and wood once, on the graphics processor. Afterwards each is one cheap picture. */
import {
    BackSide,
    CubeCamera,
    LinearFilter,
    LinearMipmapLinearFilter,
    Mesh,
    OrthographicCamera,
    PlaneGeometry,
    Scene,
    ShaderMaterial,
    SphereGeometry,
    Vector3,
    WebGLCubeRenderTarget,
    WebGLRenderTarget,
    type WebGLRenderer,
} from 'three';
import type { Vector } from './peel';

/** Where the stem is, from the middle of the fruit. The segments run from there to the other end. */
export const STEM: Vector = [0.12, -0.62, -0.775];
export const SEGMENTS = 10;
const MOST_SPOTS = 12;

const NOISE = `
vec3 scatter(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}
float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    #define G(a, b, c) scatter(i + vec3(a, b, c)).x
    return mix(mix(mix(G(0,0,0), G(1,0,0), f.x), mix(G(0,1,0), G(1,1,0), f.x), f.y),
               mix(mix(G(0,0,1), G(1,0,1), f.x), mix(G(0,1,1), G(1,1,1), f.x), f.y), f.z);
}
float cloud(vec3 p) { return grain(p) * .5 + grain(p * 2.1 + 7.) * .3 + grain(p * 4.3 + 3.) * .2; }
/** Distances to the nearest and the second nearest of many scattered dots. */
vec2 dots(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec2 near = vec2(9.);
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
        vec3 o = vec3(x, y, z);
        vec3 d = o + scatter(i + o) - f;
        float far = dot(d, d);
        near = far < near.x ? vec2(far, near.x) : vec2(near.x, min(near.y, far));
    }
    return sqrt(near);
}`;

const SKIN = `
uniform vec4 spots[${MOST_SPOTS}];
uniform vec3 stem;
void main() {
    vec3 at = normalize(vAt);
    vec2 pore = dots(at * 25.), fine = dots(at * 44.);
    float dent = 1. - smoothstep(0., .42, pore.x);
    float small = 1. - smoothstep(0., .4, fine.x);
    float tone = cloud(at * 3.);
    vec3 color = mix(vec3(.93, .27, .01), vec3(1., .44, .035), smoothstep(.25, .75, tone));
    color = mix(color, vec3(.72, .15, .004), dent * .45 + small * .16);
    float high = 1. - dent * .7 - small * .25;
    // The stem: a green star in a small dip.
    float far = acos(clamp(dot(at, stem), -1., 1.));
    vec3 side = normalize(cross(stem, vec3(0., 0., 1.)));
    float turn = atan(dot(at, cross(stem, side)), dot(at, side));
    color = mix(color, vec3(.62, .4, .03), .6 * smoothstep(.4, .1, far));
    float star = smoothstep(.02, -.01, far - .085 - .028 * cos(turn * 5.));
    color = mix(color, vec3(.12, .19, .035), star);
    high -= star * .6;
    // Weak spots: dry, pale and cracked.
    for (int n = 0; n < ${MOST_SPOTS}; n++) {
        if (spots[n].w <= 0.) continue;
        float away = acos(clamp(dot(at, spots[n].xyz), -1., 1.)) / spots[n].w + (cloud(at * 9.) - .5) * .5;
        float dry = smoothstep(.95, .5, away);
        vec2 crack = dots(at * 15. + 5.);
        float line = smoothstep(.13, .03, crack.y - crack.x) * smoothstep(.85, .5, away);
        color = mix(color, mix(vec3(.80, .52, .22), vec3(.93, .74, .43), tone), dry * .9);
        color = mix(color, vec3(.25, .075, .015), line * .9);
        high = mix(high, .8 - line * .8, dry);
    }
    gl_FragColor = vec4(sqrt(color), high);
}`;

const FRUIT = `
uniform vec3 stem;
void main() {
    vec3 at = normalize(vAt);
    vec3 side = normalize(cross(stem, vec3(0., 0., 1.)));
    vec3 up = cross(stem, side);
    float along = dot(at, stem);
    vec3 bent = at + (vec3(cloud(at * 5.), cloud(at * 5. + 9.), cloud(at * 5. + 21.)) - .5) * .12;
    float turn = atan(dot(bent, up), dot(bent, side)) / 6.2832 * ${SEGMENTS}.;
    float edge = abs(fract(turn) - .5);
    float round = sqrt(max(0., 1. - along * along));
    // How far the nearest gap between two segments is.
    float gap = (.5 - edge) * round / ${SEGMENTS / 6.2832};
    // Little sacks of juice, long ones, across each segment.
    vec2 sack = dots(vec3(turn * 2.4, along * 13., 2.) + cloud(at * 6.) * 1.5);
    float tone = cloud(at * 4. + 3.);
    vec3 color = mix(vec3(.88, .22, .008), vec3(1., .42, .045), tone * .8 + (sack.y - sack.x) * .35);
    color *= .72 + .28 * smoothstep(0., .1, gap);
    // White strings: thick in the gaps, and a thin net that branches off.
    float thick = smoothstep(.035, .008, gap - .02 * cloud(at * 14.)) * smoothstep(.3, .55, cloud(at * 7. + 11.) + .12);
    vec2 net = dots(bent * 4.6);
    float thin = smoothstep(.075, .015, net.y - net.x) * smoothstep(.46, .6, cloud(at * 3.3 + 31.));
    vec2 finer = dots(bent * 9. + 4.);
    float hair = smoothstep(.09, .02, finer.y - finer.x) * smoothstep(.5, .64, cloud(at * 4. + 17.));
    float ends = smoothstep(.86, .98, abs(along) + cloud(at * 11.) * .09);
    float white = clamp(max(max(thick, thin * .85), max(hair * .55, ends * .9)), 0., 1.);
    float film = .16 * smoothstep(.4, .7, cloud(at * 5. + 40.));
    color = mix(color, vec3(.96, .8, .55), max(film, white * .92));
    gl_FragColor = vec4(sqrt(color), clamp(.45 * smoothstep(0., .12, gap) + white * .4 + sack.x * .12, 0., 1.));
}`;

const WOOD = `
void main() {
    vec2 at = vAt.xy * 3.2;
    at = mat2(.94, .34, -.34, .94) * at;
    float bend = cloud(vec3(at * vec2(.35, 1.1), 1.)) * 2.2;
    float rings = sin((at.y * 2.6 + bend * 3.2) * 3.1416) * .5 + .5;
    float fine = grain(vec3(at.x * 5., at.y * 95., 3.)) * .6 + grain(vec3(at.x * 14., at.y * 190., 5.)) * .4;
    float broad = cloud(vec3(at * vec2(.5, 2.4), 9.));
    vec3 color = mix(vec3(.105, .045, .024), vec3(.27, .135, .075), broad * .7 + rings * .22);
    color *= .74 + .5 * fine;
    gl_FragColor = vec4(sqrt(color), fine);
}`;

const material = (body: string, uniforms: ShaderMaterial['uniforms'] = {}) =>
    new ShaderMaterial({
        side: BackSide,
        depthTest: false,
        uniforms,
        vertexShader: `varying vec3 vAt;
void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `precision highp float;
varying vec3 vAt;
${NOISE}
${body}`,
    });

/** A picture for every direction from the middle of a ball. Colors are square roots, and alpha is height. */
function ball(renderer: WebGLRenderer, size: number, shader: ShaderMaterial) {
    const target = new WebGLCubeRenderTarget(size, {
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
    });
    const scene = new Scene();
    const shape = new SphereGeometry(2, 48, 32);
    scene.add(new Mesh(shape, shader));
    new CubeCamera(0.1, 10, target).update(renderer, scene);
    shape.dispose();
    shader.dispose();
    return target;
}

export const paintSkin = (
    renderer: WebGLRenderer,
    size: number,
    spots: readonly Vector[],
    radius: number,
) =>
    ball(
        renderer,
        size,
        material(SKIN, {
            stem: { value: new Vector3(...STEM).normalize() },
            spots: {
                value: Array.from({ length: MOST_SPOTS }, (_, n) =>
                    spots[n] ? [...spots[n], radius] : [0, 0, 1, 0],
                ).flat(),
            },
        }),
    );

export const paintFruit = (renderer: WebGLRenderer, size: number) =>
    ball(
        renderer,
        size,
        material(FRUIT, { stem: { value: new Vector3(...STEM).normalize() } }),
    );

export function paintWood(renderer: WebGLRenderer, size: number) {
    const target = new WebGLRenderTarget(size, size, {
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
    });
    const scene = new Scene();
    const shader = material(WOOD);
    const shape = new PlaneGeometry(2, 2);
    const sheet = new Mesh(shape, shader);
    sheet.rotation.y = Math.PI;
    scene.add(sheet);
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
    camera.position.z = 1;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    shape.dispose();
    shader.dispose();
    return target.texture;
}
