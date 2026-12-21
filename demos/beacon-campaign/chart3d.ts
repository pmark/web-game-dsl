import {
    BoxGeometry,
    Color,
    CylinderGeometry,
    Mesh,
    MeshBasicMaterial,
    OrthographicCamera,
    Scene,
    WebGLRenderer,
} from 'three';

/** Draws the campaign's two islands. Area navigation stays in HTML. */
export function mountChart(container: HTMLElement, onLost: () => void) {
    const renderer = new WebGLRenderer({
        alpha: false,
        antialias: true,
        powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    const canvas = renderer.domElement;
    const scene = new Scene();
    scene.background = new Color('#153d4b');
    const camera = new OrthographicCamera(-5, 5, 2.8, -2.8, 0.1, 50);
    camera.position.set(0, 9, 9);
    camera.lookAt(0, 0, 0);

    function shape(
        geometry: BoxGeometry | CylinderGeometry,
        color: string,
        x: number,
        y: number,
        z: number,
    ) {
        const mesh = new Mesh(geometry, new MeshBasicMaterial({ color }));
        mesh.position.set(x, y, z);
        scene.add(mesh);
        return mesh;
    }

    shape(new BoxGeometry(4.8, 0.06, 0.08), '#8ccdc0', 0, 0, 0);
    const islands = [-2.4, 2.4].map((x) =>
        shape(new CylinderGeometry(1.05, 1.35, 0.48, 7), '#488d76', x, 0, 0),
    );
    shape(new BoxGeometry(0.95, 0.52, 0.46), '#a7ad8d', -2.4, 0.5, 0);
    shape(new CylinderGeometry(0.22, 0.36, 1.15, 8), '#e5e6c8', 2.4, 0.72, 0);
    shape(new CylinderGeometry(0.27, 0.27, 0.22, 8), '#ffcf72', 2.4, 1.38, 0);

    function render() {
        const { clientWidth: width, clientHeight: height } = container;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        const halfHeight = Math.max(2.5, (5 * height) / width);
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.left = -halfHeight * (width / height);
        camera.right = -camera.left;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
    }

    const resize = new ResizeObserver(render);
    resize.observe(container);
    canvas.addEventListener('webglcontextlost', onLost, { once: true });
    container.append(canvas);
    return {
        update(states: readonly string[]) {
            islands.forEach((island, index) => {
                const status = states[index];
                island.material.color.set(
                    status === 'Ready'
                        ? '#76cf9e'
                        : status === 'Visited'
                          ? '#d5ac65'
                          : '#599289',
                );
            });
            render();
        },
        dispose() {
            resize.disconnect();
            canvas.removeEventListener('webglcontextlost', onLost);
            canvas.remove();
            scene.traverse((object) => {
                if (object instanceof Mesh) {
                    object.geometry.dispose();
                    object.material.dispose();
                }
            });
            renderer.dispose();
        },
    };
}
