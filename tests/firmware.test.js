'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FOLDER = path.join(__dirname, '..', 'firmware', 'smart_warehouse_node');
const read = (name) => fs.readFileSync(path.join(FOLDER, name), 'utf8');
const hasCompiler = spawnSync('g++', ['--version']).status === 0;

describe('Wi-Fi setup', () => {
    test('network list, limits and failure texts', { skip: !hasCompiler && 'needs g++' }, () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'warehouse-'));
        try {
            const program = path.join(folder, 'networks_test.exe');
            const build = spawnSync('g++', ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-static', path.join(__dirname, 'networks_test.cpp'), '-o', program], { encoding: 'utf8' });
            assert.equal(build.status, 0, build.stderr);
            const run = spawnSync(program, { encoding: 'utf8' });
            assert.equal(run.status, 0, run.stdout);
        } finally {
            fs.rmSync(folder, { recursive: true, force: true });
        }
    });

    const page = read('setup_page.h').split('R"HTML(')[1].split(')HTML"')[0];

    test('the page needs no internet, because the phone has none while it is connected to the board', () => {
        assert.doesNotMatch(page, /https?:|\/\/[a-z]|@import|<link/i);
    });
    test('names of nearby networks are shown as text only, because anyone can choose one', () => {
        assert.doesNotMatch(page, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    });
    test('the page and the board use the same addresses', () => {
        const server = read('wifi_setup.cpp');
        const used = [...page.matchAll(/'(\/\w+)(?:\?[^']*)?'/g)].map((m) => m[1]);
        assert.deepEqual([...new Set(used)].sort(), ['/connect', '/networks', '/status']);
        for (const address of used) assert.ok(server.includes(`server.on("${address}"`), address);
    });
    test('the page script is valid', () => {
        new Function(page.split('<script>')[1].split('</script>')[0]);
    });
});

describe('settings', () => {
    test('the template holds the setup password and no Wi-Fi network', () => {
        const template = read('secrets.example.h');
        assert.match(template, /#define SETUP_PASSWORD "[^"]{8,63}"/);
        assert.doesNotMatch(template, /WIFI_/);
    });
    test('passwords are never printed', () => {
        for (const file of ['smart_warehouse_node.ino', 'wifi_setup.cpp']) {
            for (const line of read(file).split('\n').filter((l) => /Serial\.print/.test(l))) assert.doesNotMatch(line, /password/i, line);
        }
    });
});

test('the board understands every LED command the engine sends', () => {
    const flows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'node-red', 'flows.json'), 'utf8'));
    const commands = [...flows.find((n) => n.name === 'LED Controller').func.matchAll(/\w+: \["(\w+)", "\w+"\]/g)].map((m) => m[1]);
    assert.equal(commands.length, 3);
    for (const command of commands) assert.ok(read('smart_warehouse_node.ino').includes(`command == "${command}"`), command);
});
