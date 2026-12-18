// Runs examples/06-competition.ts, as written, on the competition track with
// many different simulated robots. The real Tiny:bit has not been measured:
// the ranges below are guesses around what its photos and parts suggest.
const test = require("node:test"), assert = require("node:assert")
const { Robot } = require("./robot"), field = require("./field")

let seed = 42
const rnd = (a, b) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return a + (b - a) * seed / 0x7fffffff }
function variant() {
    return {
        friction: rnd(0.08, 0.2),
        topSpeed: rnd(500, 2000), tauMs: rnd(40, 110), coastMs: rnd(60, 200),
        offset: rnd(11.5, 14), ahead: rnd(36, 45), wheelBase: rnd(80, 92), spot: rnd(2, 4),
        switchAt: [rnd(0.35, 0.65), rnd(0.35, 0.65)], gain: [rnd(0.95, 1.05), rnd(0.95, 1.05)],
        y: field.start[1] + rnd(-2, 2), heading: rnd(-0.04, 0.04), tickMs: rnd(0, 1) < 0.3 ? 6 : 4,
        blackLevel: rnd(0, 1) < 0.5 ? 0 : 1,
    }
}
function race(opt) {
    const r = new Robot({ track: field.track, x: field.start[0], y: field.start[1], limitMs: 70000, ...opt })
    // the student has measured the start power and the top speed with examples 01 and 02
    const power = Math.round(r.friction * 100), top = Math.round(r.topSpeed / 50) * 50
    r.example("06-competition.ts", [[100, "A"]], t => t.replace("setStartPower(12)", `setStartPower(${power})`)
        .replace("setTopSpeed(1000)", `setTopSpeed(${top})`))
    return { r, ...field.judge(r.path, 100) }
}

test("the plain robot finishes the competition track with full points", () => {
    const res = race({})
    assert.equal(res.score, 100)
    assert.ok(res.finished)
    assert.ok(res.r.stopped)
    console.log(`plain robot: ${res.seconds.toFixed(1)} s`)
})

test("most of 60 different robots finish with full points", () => {
    seed = 42
    let ok = 0, time = 0
    const points = {}
    for (let i = 0; i < 60; i++) {
        const res = race(variant())
        if (res.score == 100 && res.finished) { ok++; time += res.seconds }
        points[res.score] = (points[res.score] || 0) + 1
    }
    console.log(`full points and finish: ${ok}/60, average ${(time / Math.max(1, ok)).toFixed(1)} s, points: ${JSON.stringify(points)}`)
    assert.ok(ok >= 42, `only ${ok}/60`)
})
