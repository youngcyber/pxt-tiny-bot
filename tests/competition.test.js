// Runs examples/06-competition.ts, as written, on the competition track with
// many different simulated robots. The real Tiny:bit has not been measured:
// the ranges below are guesses around what its photos and parts suggest.
const test = require("node:test"), assert = require("node:assert")
const { Robot, line } = require("./robot"), field = require("./field")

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
/** Puts the robot's own start power and top speed into an example, as the student does. */
const mine = r => t => t.replace("setStartPower(22)", `setStartPower(${Math.round(r.friction * 100)})`)
    .replace("setTopSpeed(2000)", `setTopSpeed(${Math.round(r.topSpeed / 50) * 50})`)
function race(opt) {
    const r = new Robot({ track: field.track, x: field.start[0], y: field.start[1], limitMs: 70000, ...opt })
    // the student has measured the start power and the top speed with examples 01 and 02
    r.example("06-competition.ts", [[100, "A"]], t => mine(r)(t))
    return { r, ...field.judge(r.path, 100) }
}

test("the plain robot finishes the competition track with full points", () => {
    const res = race({})
    assert.equal(res.score, 100)
    assert.ok(res.finished)
    assert.ok(res.r.stopped)
    // one dot for each of the 3 cross lines and 6 turns: the bottom row, then 4 in the row above
    assert.deepEqual(res.r.dots, [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [0, 3], [1, 3], [2, 3], [3, 3]])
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

// the practice programs, on the parts of the track they are made for
function practice(file, at, heading, edit = t => t) {
    const [x, y] = field.P(...at)
    const r = new Robot({ track: field.track, x, y, heading, limitMs: 70000 })
    r.example(file, [[100, "A"]], t => edit(mine(r)(t)))
    return r
}

test("curve practice stops at the first cross line and shows the time", () => {
    const r = practice("07-curve-practice.ts", [538, 692], 0)
    assert.equal(r.shown[0], "yes")
    assert.ok(r.shown[1] > 3 && r.shown[1] < 30)
    assert.ok(r.stopped)
    const [x] = field.P(768.5, 112)
    assert.ok(Math.abs(r.x - x) < 120, `stopped ${Math.round(r.x - x)} mm from the first cross line`)
})

test("corner practice drives from the cross lines to the finish", () => {
    const r = practice("08-corner-practice.ts", [520, 112], Math.PI)
    assert.deepEqual(r.shown, ["yes"])
    assert.ok(r.stopped)
    assert.ok(field.judge(r.path, 100).passed == 0)
    const [fx, fy] = field.P(485, 692)
    assert.ok(r.x > fx && Math.abs(r.y - fy) < 40, "stopped past the finish gate, on the line")
})

test("corner practice shows the number of the turn that was not found", () => {
    // a long straight line: the first corner never comes
    const r = new Robot({ track: [line(0, 0, 5000, 0)], limitMs: 70000 })
    r.example("08-corner-practice.ts", [[100, "A"]], mine(r))
    assert.deepEqual(r.shown, [1])
    assert.ok(r.stopped)
})

test("corner practice can start at a later turn and stop early", () => {
    const r = practice("08-corner-practice.ts", [203, 300], -Math.PI / 2, t => t.replace("firstTurn = 1", "firstTurn = 4").replace("lastTurn = 6", "lastTurn = 5"))
    assert.deepEqual(r.shown, ["yes"])
    assert.ok(r.stopped)
})
