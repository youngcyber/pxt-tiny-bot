// Logic checks of the extension on a simulated Tiny:bit.
const test = require("node:test"), assert = require("node:assert")
const { Robot: Sim, line } = require("./robot")
/** A robot whose start power and top speed have been set, as examples 01 and 02 teach. */
class Robot extends Sim {
    constructor(o) { super(o); this.bot.setStartPower(Math.round(this.friction * 100)); this.bot.setTopSpeed(this.topSpeed) }
}

test("start power rescales percent so 1% already moves", () => {
    const c = new Sim().core
    assert.equal(c.percentToPwm(0, 20), 0)
    assert.equal(c.percentToPwm(1, 20), Math.round(20.8 * 2.55))
    assert.equal(c.percentToPwm(100, 20), 255)
    assert.equal(c.percentToPwm(-100, 20), -255)
    assert.equal(c.percentToPwm(50, 0), 127)
})

test("without any setup the defaults are start power 22, top speed 2500 and the careful settings", () => {
    const c = new Sim().core
    assert.equal(c.startPower, 22)
    // the careful settings are made for 1000 mm/s: 20 to 24; the turn speed is never below 10
    assert.deepEqual([c.speedMin, Math.round(c.speedMax * 10) / 10, c.turnSpeed], [8, 9.6, 10])
})

test("drive writes the Tiny:bit motor register", () => {
    const r = new Robot()
    r.bot.drive(100, -100)
    assert.deepEqual(r.cmd, [1, -1])
    r.bot.stop()
    assert.ok(r.stopped)
})

test("learn white floor finds the polarity of the sensors", () => {
    for (const blackLevel of [0, 1]) {
        const r = new Robot({ blackLevel, track: [line(-100, 0, 2000, 0)] })
        r.bot.learnWhite()
        assert.ok(r.bot.whiteLearned())
        assert.equal(r.core.blackLevel, blackLevel)
        assert.equal(r.bot.onLine(0), false)
    }
    // one sensor on the line: nothing is learned
    const r = new Robot({ track: [line(-100, 12.5, 2000, 12.5)] })
    r.bot.learnWhite()
    assert.equal(r.bot.whiteLearned(), false)
})

test("follows a straight line calmly and stops after the time", () => {
    const r = new Robot({ track: [line(-100, 0, 5000, 0)], y: 3, heading: 0.03 })
    r.bot.useProfile(1)
    r.bot.followFor(3000)
    assert.ok(r.stopped)
    assert.ok(r.x > 400, `moved ${r.x}`)
    assert.ok(Math.abs(r.y) < 10, `off the line by ${r.y}`)
})

test("counts thin cross lines and ignores a touch of the line", () => {
    const track = [line(-100, 0, 3000, 0)]
    for (const x of [300, 400, 500]) track.push(line(x, -40, x, 40, 5))
    const r = new Robot({ track })
    r.bot.useProfile(1)
    r.bot.followPastCrossLines(3, 8000)
    assert.ok(r.bot.lastMoveSucceeded())
    assert.equal(r.bot.crossLines(), 3)
    assert.ok(r.x + r.ahead > 490 && r.x + r.ahead < 560, `stopped at ${r.x}`)
})

test("turns at a corner after a dashed line", () => {
    for (const turn of [1, -1]) {
        const track = [line(-100, 0, 300, 0), line(1000, -9, 1000, turn * 600)]
        for (let x = 320; x < 900; x += 60) track.push(line(x, 0, x + 40, 0))
        track.push(line(900, 0, 1009, 0))
        const r = new Robot({ track })
        r.bot.useProfile(1)
        r.bot.turnAtCorner(turn, 8000)
        assert.ok(r.bot.lastMoveSucceeded(), `turn ${turn}`)
        r.bot.followFor(1200)
        assert.ok(Math.abs(r.x - 1000) < 15 && turn * r.y > 150, `turn ${turn}: at ${r.x},${r.y}`)
    }
})

test("turns into a side line where the old line goes on", () => {
    for (const turn of [1, -1]) {
        const track = [line(-100, 0, 2000, 0), line(600, 0, 600, turn * 600)]
        const r = new Robot({ track })
        r.bot.useProfile(2)
        r.bot.turnAtSideLine(turn, 8000)
        assert.ok(r.bot.lastMoveSucceeded(), `turn ${turn}`)
        r.bot.useProfile(1)
        r.bot.followFor(1200)
        assert.ok(Math.abs(r.x - 600) < 15 && turn * r.y > 100, `turn ${turn}: at ${r.x},${r.y}`)
    }
})

test("a goal that never comes gives up and reports it", () => {
    const r = new Robot({ track: [line(-100, 0, 5000, 0)] })
    r.bot.useProfile(1)
    r.bot.followPastCrossLines(1, 1000)
    assert.equal(r.bot.lastMoveSucceeded(), false)
    assert.ok(r.stopped)
})

test("emergency stop ends the movement and blocks the next ones", () => {
    const r = new Robot({ track: [line(-100, 0, 5000, 0)] })
    r.at(500, () => r.bot.emergencyStop())
    r.bot.startMission(0)
    r.bot.followFor(3000)
    assert.ok(r.stopped)
    assert.ok(r.ms < 700)
    r.bot.followFor(500)
    assert.ok(r.stopped)
    r.bot.reset()
    r.bot.followFor(200)
    assert.ok(r.x > 0)
})

test("the mission time limit stops the robot", () => {
    const r = new Robot({ track: [line(-100, 0, 9000, 0)] })
    r.bot.startMission(1)
    r.bot.followFor(5000)
    r.bot.followFor(5000)
    assert.ok(r.stopped)
    assert.ok(r.ms < 1300, `ran ${r.ms} ms`)
    assert.equal(r.bot.missionFinished(), false)
})

test("during a mission the robot does not stop between blocks", () => {
    const r = new Robot({ track: [line(-100, 0, 9000, 0)] })
    r.bot.startMission(0)
    r.bot.useProfile(1)
    r.bot.followFor(500)
    assert.ok(!r.stopped)
    r.bot.followFor(500)
    r.bot.finishMission()
    assert.ok(r.stopped)
    assert.ok(r.bot.missionFinished())
})
