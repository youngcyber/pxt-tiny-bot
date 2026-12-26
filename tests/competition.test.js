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
// The example carries the power chosen for the real robot (14, then 9 in the
// corners). The modelled robots are livelier than the real one at low power, so
// the many-robot tests run on the extension's own corner power (3): they check
// the driving rule.
const ownPower = t => t.replace(/^tinyBot\.setCoursePower\(.*\)\n/m, "").replace(/^tinyBot\.setCourseStart\(.*\)\n/m, "")
function race(opt, presses = [], edit = t => t) {
    // the competition program runs on the real field: no cross lines, no gap
    const r = new Robot({ track: field.realTrack, x: field.start[0], y: field.start[1], limitMs: 100000, ...opt })
    // no button: the rules allow one switch only, so the program starts the robot itself
    r.example("06-competition.ts", [...presses], edit)
    return { r, ...field.judge(r.path, 100) }
}
function many(n, change = v => v) {
    let ok = 0, time = 0
    const points = {}
    for (let i = 0; i < n; i++) {
        const res = race(change(variant()), [], ownPower)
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
    // one dot for each of the 6 corners: the bottom row, then 1 in the row above
    assert.deepEqual(res.r.dots, [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [0, 3]])
    // it stops by itself after the finish gate, before the curves
    const [fx] = field.P(485, 692), [cx] = field.P(886, 692)
    assert.ok(res.r.x > fx && res.r.x < cx, `stopped at x = ${Math.round(res.r.x)}`)
    console.log(`measured robot: ${res.seconds.toFixed(1)} s to the finish gate`)
})

test("the robot starts by itself; A during the run changes nothing, A afterwards drives again", () => {
    const [x0, y0] = field.start
    // after the first run a hand puts the robot back at the start; then A
    const again = r => { r.x = x0; r.y = y0; r.heading = 0; r.v = [0, 0]; r.handlers.A() }
    const r = new Robot({ track: field.realTrack, x: x0, y: y0, limitMs: 140000, ...measured.robot() })
    r.at(5000, () => r.handlers.A())
    r.at(60000, () => again(r))
    r.example("06-competition.ts")
    const first = r.path.filter(p => p[2] < 60000), second = r.path.filter(p => p[2] >= 60000)
    assert.equal(field.judge(first, 100).score, 100)
    assert.equal(field.judge(second, 100).score, 100)
    assert.equal(r.dots.length, 6)
    assert.ok(r.stopped)
})

test("with a sensor on the line the robot waits, and starts with a beep once it is moved", () => {
    for (const side of [-1, 1]) {
        // 8 mm to one side: that sensor stands on the line, so the white floor cannot be learned
        const r = new Robot({ track: field.realTrack, x: field.start[0], y: field.start[1] + side * 8, limitMs: 110000, ...measured.robot() })
        // after 5 seconds a hand moves the robot over the line
        r.at(5000, () => { r.y = field.start[1] })
        r.example("06-competition.ts")
        assert.deepEqual(r.shown, [], "no cross on the screen")
        const beep = r.tones.find(t => t[1] == 880)
        assert.ok(beep && beep[0] >= 5000 && beep[0] < 6500, `beep at ${beep && beep[0]} ms`)
        const moved = r.path.find(p => p[2] > 100 && p[2] < 5000 && Math.hypot(p[0] - field.start[0], p[1] - field.start[1] - side * 8) > 1)
        assert.ok(!moved, "it drove before it had learned the floor")
        const firstMove = r.path.find(p => p[2] > 5000 && Math.abs(p[0] - field.start[0]) > 2)
        assert.ok(firstMove[2] > beep[0], "it drove before the beep")
        assert.equal(field.judge(r.path, 100).score, 100)
        assert.ok(r.stopped)
    }
})

test("on the way only the screen dots show: no beeps and no headlights", () => {
    const res = race(measured.robot())
    assert.equal(res.score, 100)
    assert.equal(res.r.dots.length, 6)
    // the only sound is the ready beep before the start
    assert.deepEqual(res.r.tones.map(t => t[1]), [880, 0])
    assert.ok(res.r.tones[1][0] < 1000)
    assert.deepEqual(res.r.rgbLog.filter(c => c.some(v => v > 0)), [], "the headlights came on")
})

// distance driven up to a time, in mm
const driven = (r, ms) => {
    const p = r.path.filter(q => q[2] <= ms)
    let d = 0
    for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
    return d
}
const noFastStart = t => t.replace(/^tinyBot\.setCourseStart\(.*\)\n/m, "")

test("the robot drives fast first and slows down for the corners after the set time", () => {
    const run = edit => {
        const r = new Robot({ track: field.realTrack, x: field.start[0], y: field.start[1], limitMs: 100000, ...measured.robot() })
        r.example("06-competition.ts", [], edit)
        assert.equal(field.judge(r.path, 100).score, 100)
        assert.equal(r.dots.length, 6)
        return r
    }
    const fast = run(t => t), slow = run(noFastStart)
    // in the first 9 seconds the fast start covers more ground
    assert.ok(driven(fast, 9000) > driven(slow, 9000) * 1.05, `fast ${Math.round(driven(fast, 9000))} mm, slow ${Math.round(driven(slow, 9000))} mm after 9 s`)
    // after the set time (10 s from the start of the block) both drive with the corner power
    const late = r => driven(r, 14000) - driven(r, 12000)
    assert.ok(Math.abs(late(fast) - late(slow)) < late(slow) * 0.25, `12 to 14 s: fast ${Math.round(late(fast))} mm, slow ${Math.round(late(slow))} mm`)
    console.log(`after 9 s: ${Math.round(driven(fast, 9000))} mm with the fast start, ${Math.round(driven(slow, 9000))} mm without`)
})

test("the fast start is used only on a track without cross lines", () => {
    const go = (track, count) => {
        const r = new Robot({ track, x: field.start[0], y: field.start[1], limitMs: 3000, ...measured.robot() })
        r.bot.setStartPower(22)
        r.bot.setCourseStart(60, 60000)
        r.bot.learnWhite()
        r.at(1500, () => { r.reached = r.x - field.start[0] })
        try { r.bot.driveCourse(count, "LRLLRL") } catch (e) { if (!/time limit/.test(e.message)) throw e }
        return r.reached
    }
    const withLines = go(field.track, 3), without = go(field.realTrack, 0)
    assert.ok(withLines > 50, `it drove ${Math.round(withLines)} mm in 1.5 s`)
    assert.ok(without > withLines * 1.5, `without cross lines ${Math.round(without)} mm, with ${Math.round(withLines)} mm in 1.5 s`)
})

test("the ready beep comes before the robot moves", () => {
    const r = new Robot({ track: field.realTrack, x: field.start[0], y: field.start[1], limitMs: 5000, ...measured.robot() })
    r.example("06-competition.ts")
    const beep = r.tones.find(t => t[1] == 880)
    assert.ok(beep && beep[0] >= 500 && beep[0] < 700, `beep at ${beep && beep[0]} ms`)
    const firstMove = r.path.find(p => Math.abs(p[0] - field.start[0]) > 2)
    assert.ok(firstMove && firstMove[2] > beep[0] + 200)
})

test("B stops the robot at once", () => {
    const r = new Robot({ track: field.realTrack, x: field.start[0], y: field.start[1], limitMs: 20000, ...measured.robot() })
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
