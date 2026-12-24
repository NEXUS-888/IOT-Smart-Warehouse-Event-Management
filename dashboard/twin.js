/**
 * 3D view of the warehouse. Everything drawn here comes from the engine's snapshot:
 * stock height and beam length from the distance sensors, workers from nearby badges,
 * the light from the LED state.
 */
(function () {
    'use strict';
    const { html, shelfName, sentence, nearbyWorkers } = Core;
    const $ = (id) => document.getElementById(id);
    const POLL_MS = 1000;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const COLOR = { canvas: 0x09090b, floor: 0x18181b, line: 0x2b2b31, steel: 0x71717a, box: 0xd4d4d8, tape: 0xa1a1aa, accent: 0xd97706, good: 0x4ade80, bad: 0xef4444, off: 0x27272a };
    const LEVEL = { INFO: 'good', WARNING: 'warn', CRITICAL: 'bad' };
    const BAY = 1.7;      // inner height of a shelf bay in scene units
    const LAYERS = 5;

    const state = { data: null, running: null };

    // ------------------------------------------------------------ scene
    let scene, camera, renderer, controls;
    const bays = {}, people = new Map(), lamps = {};
    const material = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.1, ...extra });

    function box(w, h, d, mat, x, y, z, parent = scene) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function build() {
        const host = $('stage');
        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        host.append(renderer.domElement);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(COLOR.canvas);
        scene.fog = new THREE.Fog(COLOR.canvas, 14, 30);
        camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = !calm;
        controls.enablePan = false;
        controls.minDistance = 5;
        controls.maxDistance = 18;
        controls.maxPolarAngle = Math.PI / 2 - 0.05;
        setView('corner');

        scene.add(new THREE.HemisphereLight(0xffffff, 0x3f3f46, 0.75));
        const sun = new THREE.DirectionalLight(0xffffff, 0.85);
        sun.position.set(5, 9, 6);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
        scene.add(sun);

        const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), material(COLOR.floor));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);
        const grid = new THREE.GridHelper(60, 60, COLOR.line, COLOR.line);
        grid.position.y = 0.005;
        scene.add(grid);

        const steel = material(COLOR.steel, { metalness: 0.5, roughness: 0.4 });
        for (const x of [-2, 2]) for (const z of [-0.8, 0.8]) box(0.12, 4.9, 0.12, steel, x, 2.45, z);
        box(4.12, 0.08, 1.72, steel, 0, 4.86, 0);
        bays.SHELF_1 = bay(0.6, steel);
        bays.SHELF_2 = bay(2.7, steel);
        lights();
        addEventListener('resize', resize);
        resize();
    }

    /** One shelf: deck, sensor under the bay's ceiling, beam and the stack of boxes. */
    function bay(y, steel) {
        box(4.12, 0.1, 1.72, steel, 0, y, 0);
        box(4.12, 0.1, 0.05, material(COLOR.accent), 0, y, 0.88);
        const ceiling = y + 0.05 + BAY;
        box(0.5, 0.1, 0.26, material(0x3f3f46), 0, ceiling + 0.05, 0);
        for (const x of [-0.13, 0.13]) {
            const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), steel);
            eye.position.set(x, ceiling - 0.03, 0);
            scene.add(eye);
        }
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: COLOR.accent, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
        scene.add(beam);

        const layers = [];
        const h = (BAY * 0.88) / LAYERS;
        const boxMat = material(COLOR.box), tapeMat = material(COLOR.tape);
        for (let n = 0; n < LAYERS; n++) {
            const layer = new THREE.Group();
            for (const x of [-1.2, 0, 1.2]) for (const z of [-0.4, 0.4]) {
                box(1.1, h * 0.94, 0.72, boxMat, x, 0, z, layer);
                box(0.12, h * 0.95, 0.725, tapeMat, x, 0, z, layer);
            }
            layer.position.y = y + 0.05 + h * (n + 0.5);
            scene.add(layer);
            layers.push(layer);
        }
        return { y, ceiling, beam, layers, length: 0.2, target: 0.2, labelAt: new THREE.Vector3(-2.1, y + BAY / 2, 0.9) };
    }

    function lights() {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35), material(COLOR.steel));
        pole.position.set(1.7, 5.05, 0);
        scene.add(pole);
        [['SAFE', COLOR.good, 5.35], ['ALERT', COLOR.bad, 5.62]].forEach(([name, color, y]) => {
            const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 24), material(COLOR.off));
            lamp.position.set(1.7, y, 0);
            scene.add(lamp);
            lamps[name] = { lamp, color };
        });
    }

    function person(workerId) {
        const group = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.75, 24), material(COLOR.accent));
        body.position.y = 1.05;
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.7, 24), material(0x3f3f46));
        legs.position.y = 0.35;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), material(COLOR.box));
        head.position.y = 1.66;
        [body, legs, head].forEach((m) => { m.castShadow = true; group.add(m); });
        group.position.set(4.6, 0, 5.5);
        scene.add(group);
        people.set(workerId, { group, near: false, labelAt: new THREE.Vector3() });
        return people.get(workerId);
    }

    const VIEWS = { corner: [6.6, 5.2, 9.4], front: [0, 3.2, 11], top: [0, 13.5, 3.2] };
    function setView(name) {
        const narrow = innerWidth < innerHeight ? 1.35 : 1;
        camera.position.set(...VIEWS[name]).multiplyScalar(narrow);
        controls.maxDistance = 18 * narrow;
        controls.target.set(0, 2.3, 0);
        controls.update();
    }
    function resize() {
        const { clientWidth: w, clientHeight: h } = $('stage');
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }

    // ------------------------------------------------------------ engine state to scene
    function apply(d) {
        [['SHELF_1', 'shelf1'], ['SHELF_2', 'shelf2']].forEach(([id, key]) => {
            const s = d.inventory[key], b = bays[id];
            const distance = s.distance === null ? s.minDepth : s.distance;
            b.target = Math.min(1, Math.max(0.08, distance / s.maxDepth)) * BAY;
            const visible = s.distance === null ? 0 : Math.round((s.pct / 100) * LAYERS);
            b.layers.forEach((layer, n) => { layer.visible = n < visible; });
        });
        const near = nearbyWorkers(d);
        [...near.keys()].forEach((id) => { if (!people.has(id)) person(id); });
        let slot = 0;
        people.forEach((p, id) => {
            p.near = near.has(id);
            if (p.near) p.slot = slot++;
        });
        Object.entries(lamps).forEach(([name, { lamp, color }]) => {
            const on = d.led === name || d.led === 'CHECK'; // both lamps while badges are checked
            lamp.material.color.setHex(on ? 0x000000 : COLOR.off);
            lamp.material.emissive.setHex(on ? color : 0x000000);
        });
    }

    function overlay(d) {
        const near = nearbyWorkers(d);
        const shelf = (id, key, n) => {
            const s = d.inventory[key];
            return html`<div class="label" data-for="${id}"><b>Shelf ${n}</b><span class="mono">${s.distance === null ? 'No reading' : `${s.pct} %, ${s.distance.toFixed(1)} cm`}</span></div>`;
        };
        put('labels', html`${shelf('SHELF_1', 'shelf1', 1)}${shelf('SHELF_2', 'shelf2', 2)}${[...near.keys()].map((id) => html`<div class="label" data-for="${id}"><b class="mono">${id}</b></div>`)}`);
        const last = d.lastDecision;
        const waiting = (d.pendingMovements || [])[0];
        const checking = waiting && html`<p class="checking">Stock left ${shelfName(waiting.shelf)}. Checking badges.</p>`;
        put('verdict', last ? html`
            <h2>Latest decision</h2>${checking}
            <p class="verdict-title ${LEVEL[last.severity]}">${sentence(last.result)}</p>
            <p>${last.details}</p>
            <dl class="facts">
                <div><dt>Mode</dt><dd>${sentence(d.operatingMode)}</dd></div>
                <div><dt>Task</dt><dd>${last.task ? `${last.task.workerId}, ${shelfName(last.shelf)}` : 'None'}</dd></div>
                <div><dt>Badge</dt><dd>${last.worker || (last.presenceKnown === false ? 'Not checked' : 'None nearby')}</dd></div>
                <div><dt>Status LED</dt><dd>${{ ALERT: 'Red', CHECK: 'Both' }[d.led] || 'Green'}</dd></div>
            </dl>` : html`<h2>Latest decision</h2>${checking || html`<p>No stock has moved yet. Run a scenario below.</p>`}`);
    }
    const cache = new Map();
    function put(id, markup) {
        const text = String(markup);
        if (cache.get(id) === text) return;
        cache.set(id, text);
        $(id).innerHTML = text;
    }

    // ------------------------------------------------------------ frame
    let previous = 0;
    const spot = new THREE.Vector3();
    function placeLabel(id, position, beside = false) {
        const el = document.querySelector(`.label[data-for="${CSS.escape(id)}"]`);
        if (!el) return;
        spot.copy(position).project(camera);
        const { clientWidth: w, clientHeight: h } = $('stage');
        const x = ((spot.x + 1) / 2) * w;
        el.style.transform = `translate(${beside ? Math.max(8, x - el.offsetWidth - 10) : x - el.offsetWidth / 2}px, ${((1 - spot.y) / 2) * h}px)`;
    }
    function frame(time) {
        requestAnimationFrame(frame);
        const k = calm ? 1 : 1 - Math.exp(-(time - previous) / 160);
        previous = time;
        Object.entries(bays).forEach(([id, b]) => {
            b.length += (b.target - b.length) * k;
            b.beam.scale.y = b.length;
            b.beam.position.set(0, b.ceiling - b.length / 2, 0);
            placeLabel(id, b.labelAt, true);
        });
        people.forEach((p, id) => {
            const at = p.group.position;
            at.x += ((p.near ? (p.slot || 0) * 0.9 + 0.3 : 4.6) - at.x) * k * 0.7;
            at.z += ((p.near ? 1.75 : 5.5) - at.z) * k * 0.7;
            p.group.visible = p.near || at.z < 5.2;
            placeLabel(id, p.labelAt.set(at.x, 2.4, at.z));
        });
        controls.update();
        renderer.render(scene, camera);
    }

    // ------------------------------------------------------------ data
    async function refresh() {
        const el = $('connection');
        try {
            state.data = await Client.snapshot();
            apply(state.data);
            overlay(state.data);
            el.textContent = Client.isDemo ? 'Demo data' : 'Connected';
            el.className = `status ${Client.isDemo ? 'demo' : 'good'}`;
        } catch (error) {
            el.textContent = error.message;
            el.className = 'status bad';
        }
    }
    const ui = {
        data: () => state.data,
        wait: Client.wait,
        act: async (payload) => { const result = await Client.send(payload); await refresh(); return result; }
    };
    function renderButtons() {
        $('scenario-buttons').innerHTML = html`${Object.entries(Scenarios.LIST).map(([name, s]) => html`<button type="button" class="btn ${state.running === name ? 'running' : ''}" data-do="scenario" data-name="${name}" ${state.running ? new Core.SafeHtml('disabled') : ''}>${s.label}</button>`)}`;
    }
    const handlers = {
        view: (el) => setView(el.dataset.view),
        scenario: async (el) => {
            if (state.running || !state.data) return;
            state.running = el.dataset.name;
            renderButtons();
            try { await Scenarios.play(state.running, ui); } finally { state.running = null; renderButtons(); }
        }
    };
    document.addEventListener('click', (event) => {
        const el = event.target.closest('[data-do]');
        if (el && !el.disabled) handlers[el.dataset.do](el);
    });

    if (new URL(location.href).searchParams.has('demo')) $('dashboard-link').href = 'index.html?demo';
    try {
        build();
    } catch {
        $('stage').innerHTML = html`<p class="stage-error">This browser cannot show 3D graphics. The dashboard has the same data.</p>`;
        return;
    }
    renderButtons();
    refresh();
    Client.onChange(refresh);
    setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    requestAnimationFrame(frame);
})();
