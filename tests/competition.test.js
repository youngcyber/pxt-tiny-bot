// Runs the competition program and the practice programs, as written, on the
// competition track with simulated robots that match what was measured on
// the real Tiny:bit (see measured.js). The simulator checks the logic and
// the tuning against those measurements; it is not the real robot.
const test = require("node:test"), assert = require("node:assert")
const { Robot } = require("./robot"), field = require("./field"), measured = require("./measured")

let seed = 42
const rnd = (a, b) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return a + (b - a) * seed / 0x7fffffff }
/** One robot that fits the measurements, with the tolerances of a ruler and of two sensors. */
function variant() {
    return {
        ...measured.robot(measured.models[Math.floor(rnd(0, measured.models.length - 0.001))]),
        stick: [rnd(0.2, 0.22), rnd(0.22, 0.24), rnd(0.22, 0.24)],
        offset: rnd(14.3, 15.7), ahead: rnd(38, 42), wheelBase: rnd(73, 77), spot: rnd(2, 4),
        switchAt: [rnd(0.35, 0.65), rnd(0.35, 0.65)], gain: [rnd(0.95, 1.05), rnd(0.95, 1.05)],
        y: field.start[1] + rnd(-2, 2), heading: rnd(-0.04, 0.04), tickMs: rnd(0, 1) < 0.3 ? 6 : 4,
        blackLevel: rnd(0, 1) < 0.5 ? 0 : 1,
    }
}
function race(opt, presses = []) {
    const r = new Robot({ track: field.track, x: field.start[0], y: field.start[1], limitMs: 100000, ...opt })
    // no button: the rules allow one switch only, so the program starts the robot itself
    r.example("06-competition.ts", [...presses])
    return { r, ...field.judge(r.path, 100) }
}
function many(n, change = v => v) {
    let ok = 0, time = 0
    const points = {}
    for (let i = 0; i < n; i++) {
        const res = race(change(variant()))
        if (res.score == 100 && res.finished && res.r.stopped) { ok++; time += res.seconds }
        points[res.score] = (points[res.score] || 0) + 1
    }
    return { ok, text: `full points, finish and stop: ${ok}/${n}, average ${(time / Math.max(1, ok)).toFixed(1)} s, points: ${JSON.stringify(points)}` }
}

test("the measured robot finishes the competition track with full points", () => {
    const res = race(measured.robot())
    assert.equal(res.score, 100)
    assert.ok(res.finished)
    assert.ok(res.r.stopped)
    // one dot for each of the 3 cross lines and 6 corners: the bottom row, then 4 in the row above
    assert.deepEqual(res.r.dots, [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [0, 3], [1, 3], [2, 3], [3, 3]])
    // it stops by itself after the finish gate, before the curves
    const [fx] = field.P(485, 692), [cx] = field.P(886, 692)
    assert.ok(res.r.x > fx && res.r.x < cx, `stopped at x = ${Math.round(res.r.x)}`)
    console.log(`measured robot: ${res.seconds.toFixed(1)} s to the finish gate`)
})

test("the robot starts by itself; A during the run changes nothing, A afterwards drives again", () => {
    const [x0, y0] = field.start
    // after the first run a hand puts the robot back at the start; then A
    const again = r => { r.x = x0; r.y = y0; r.heading = 0; r.v = [0, 0]; r.handlers.A() }
    const r = new Robot({ track: field.track, x: x0, y: y0, limitMs: 140000, ...measured.robot() })
    r.at(5000, () => r.handlers.A())
    r.at(60000, () => again(r))
    r.example("06-competition.ts")
    const first = r.path.filter(p => p[2] < 60000), second = r.path.filter(p => p[2] >= 60000)
    assert.equal(field.judge(first, 100).score, 100)
    assert.equal(field.judge(second, 100).score, 100)
    assert.equal(r.dots.length, 9)
    assert.ok(r.stopped)
})

test("B stops the robot at once", () => {
    const r = new Robot({ track: field.track, x: field.start[0], y: field.start[1], limitMs: 20000, ...measured.robot() })
    r.at(4000, () => r.handlers.B())
    r.example("06-competition.ts")
    assert.ok(r.stopped)
    assert.ok(field.judge(r.path, 100).score < 100)
    const at = r.path.find(p => p[2] >= 4300), end = r.path[r.path.length - 1]
    assert.ok(Math.hypot(end[0] - at[0], end[1] - at[1]) < 30, "it rolled on after B")
})

test("nearly all of 60 robots that fit the measurements finish with full points", () => {
    seed = 42
    const res = many(60)
    console.log(res.text)
    assert.ok(res.ok >= 56, `only ${res.ok}/60`)
})

test("most robots still finish when the motors answer 1.5 times slower than measured", () => {
    seed = 42
    const res = many(60, v => ({ ...v, tauMs: v.tauMs * 1.5 }))
    console.log(res.text)
    assert.ok(res.ok >= 42, `only ${res.ok}/60`)
})

// the practice programs, on the parts of the track they are made for
function practice(file, at, heading, edit = t => t) {
    const [x, y] = field.P(...at)
    const r = new Robot({ track: field.track, x, y, heading, limitMs: 100000, ...measured.robot() })
    r.example(file, [[100, "A"]], edit)
    return r
}

test("curve practice stops at the third cross line and shows the time", () => {
    const r = practice("07-curve-practice.ts", [538, 692], 0)
    assert.equal(r.shown[0], "yes")
    assert.ok(r.shown[1] > 5 && r.shown[1] < 40)
    assert.ok(r.stopped)
    const [x] = field.P(543.5, 112)
    assert.ok(Math.abs(r.x - x) < 120, `stopped ${Math.round(r.x - x)} mm from the third cross line`)
})

test("corner practice drives from the cross lines to the finish", () => {
    const r = practice("08-corner-practice.ts", [520, 112], Math.PI)
    assert.deepEqual(r.shown, ["yes"])
    assert.ok(r.stopped)
    const [fx, fy] = field.P(485, 692)
    assert.ok(r.x > fx && Math.abs(r.y - fy) < 40, "stopped past the finish gate, on the line")
})

test("corner practice can start at a later corner", () => {
    const r = practice("08-corner-practice.ts", [203, 300], -Math.PI / 2, t => t.replace('corners = "LRLLRL"', 'corners = "LRL"'))
    assert.deepEqual(r.shown, ["yes"])
    assert.ok(r.stopped)
})

test("on a line without corners the corner practice shows a cross", () => {
    const { line } = require("./robot")
    const r = new Robot({ track: [line(0, 0, 20000, 0)], limitMs: 100000, ...measured.robot() })
    r.example("08-corner-practice.ts", [[100, "A"]])
    assert.deepEqual(r.shown, ["no"])
    assert.ok(r.stopped)
})
