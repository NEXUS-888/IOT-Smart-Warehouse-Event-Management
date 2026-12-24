/**
 * Test scenarios: task, badge and shelf movement in the order they would happen on the floor.
 * They only use the public API, so they work against Node-RED and in the demo.
 *
 * ui: { act(payload) -> { ok }, data() -> latest dashboard snapshot, wait(ms) }
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Scenarios = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LIST = {
        authorized: { label: 'Authorized pick', shelf: 'SHELF_1', assigned: 'W-104', arrives: 'W-104' },
        late: { label: 'Late badge', shelf: 'SHELF_1', assigned: 'W-104', arrives: 'W-104', late: true },
        mismatch: { label: 'Wrong worker', shelf: 'SHELF_1', assigned: 'W-104', arrives: 'W-101' },
        unplanned: { label: 'No task', shelf: 'SHELF_1', arrives: 'W-104' },
        access: { label: 'No access', shelf: 'SHELF_2', arrives: 'W-105' },
        theft: { label: 'Nobody nearby', shelf: 'SHELF_2' },
        lockdown: { label: 'During lockdown', shelf: 'SHELF_2', assigned: 'W-101', arrives: 'W-101', mode: 'LOCKDOWN' }
    };
    const shelfOf = (ui, shelf) => ui.data().inventory[shelf === 'SHELF_1' ? 'shelf1' : 'shelf2'];

    /** Resolves to true when every step was accepted. Always leaves the shelf full and the mode as it was. */
    async function movement(ui, { shelf, assigned, arrives, late, mode, pace = 900 }) {
        const full = Math.min(3, shelfOf(ui, shelf).minDepth);
        const empty = Math.max(full + 10, shelfOf(ui, shelf).maxDepth - 2);
        const before = ui.data().operatingMode;
        const step = async (payload) => { if (!(await ui.act(payload)).ok) throw new Error('refused'); };
        const stock = (distance) => ({ action: 'simulate_distance', shelf, distance });
        let ok = true;
        try {
            await step({ action: 'clear_pick', targetShelf: shelf });
            await step({ action: 'set_sim_presence', active: false });
            await step(stock(full));
            if (mode) await step({ action: 'set_mode', mode });
            if (assigned) await step({ action: 'assign_task', workerId: assigned, targetShelf: shelf, expectedCount: 1 });
            const scan = arrives ? { action: 'set_sim_presence', workerId: arrives } : { action: 'set_sim_presence', active: false };
            if (!late) await step(scan);
            await ui.wait(pace);
            await step(stock(empty));
            await ui.wait(pace * (late ? 4 : 2));
            await step(scan); // the first badge scan after the movement completes the evidence
            await ui.wait(pace * 2);
        } catch {
            ok = false;
        }
        await ui.act({ action: 'set_sim_presence', active: false });
        if (mode && mode !== before) await ui.act({ action: 'set_mode', mode: before });
        await ui.act({ action: 'clear_pick', targetShelf: shelf });
        await ui.act(stock(full));
        return ok;
    }

    const play = (name, ui) => movement(ui, LIST[name]);

    /** Ten quick picks, the seventh by the wrong worker. */
    async function shift(ui) {
        const crew = ['W-104', 'W-105', 'W-101'];
        for (let i = 0; i < 10; i++) {
            const assigned = crew[i % 3];
            const arrives = i === 6 ? crew[(i + 1) % 3] : assigned;
            const shelf = i % 2 && assigned !== 'W-105' ? 'SHELF_2' : 'SHELF_1'; // W-105 may only use shelf 1
            if (!(await movement(ui, { shelf, assigned, arrives, pace: 150 }))) return false;
        }
        return true;
    }

    return { LIST, play, shift };
});
