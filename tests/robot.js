// Runs the real extension sources on a simulated micro:bit, Tiny:bit board,
// motors, robot and track. It checks logic, not hardware.
const fs = require("fs"), path = require("path"), vm = require("vm"), ts = require("typescript")

const root = path.join(__dirname, "..")
const own = JSON.parse(fs.readFileSync(path.join(root, "pxt.json"), "utf8")).files.filter(f => /\.ts$/.test(f))
// One source text, so names shared between namespace blocks resolve as in PXT.
const source = own.map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n")
const code = ts.transpile(source, { target: ts.ScriptTarget.ES2020 })
const script = new vm.Script(code + "\n;globalThis.api = { tinyBot: typeof tinyBot == 'undefined' ? null : tinyBot, tinyCore }")

const line = (x1, y1, x2, y2, w = 18) => ({ d: (x, y) => {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy)
    const along = ((x - x1) * dx + (y - y1) * dy) / len, across = Math.abs((x - x1) * dy - (y - y1) * dx) / len
    return Math.min(w / 2 - across, along, len - along)          // >0 inside
} })
const arc = (cx, cy, r, a0, a1, w = 18) => ({ d: (x, y) => {
    let a = Math.atan2(y - cy, x - cx)
    while (a < a0) a += 2 * Math.PI
    return a <= a1 ? w / 2 - Math.abs(Math.hypot(x - cx, y - cy) - r) : -1e3
} })
/** A line through many points, given as [x, y]. */
const path2d = (pts, w = 18) => ({ d: (x, y) => {
    let best = Infinity
    for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy))
    }
    return w / 2 - best
} })

class Robot {
    constructor(o = {}) {
        Object.assign(this, {
            track: [], x: 0, y: 0, heading: 0, us: 1000,
            // A plain robot for the logic tests. The real Tiny:bit, as measured,
            // is in measured.js.
            wheelBase: 86, ahead: 40, offset: 12.5, spot: 3,
            // Motors: top speed at 100%, friction as a share of full power,
            // time constants for speeding up and for coasting.
            topSpeed: 1000, friction: 0.12, tauMs: 70, coastMs: 110, gain: [1, 1],
            // Stiction: the share of full power that a robot at rest needs before
            // it starts, for [both wheels the same way, one wheel alone, the wheels
            // in opposite ways]. Once it rolls, only "friction" holds it back.
            stick: [0, 0, 0],
            // With drag, friction is a constant force against the motion, as in a
            // real gear motor: power below "friction" then slows the robot down
            // faster than it coasts, and tauMs is used both ways. A robot at rest
            // hesitates: it starts once (power - stick) x seconds reaches startLag.
            drag: false, startLag: 0,
            // One wheel unlike the other, as [left, right] factors on the friction,
            // on the stiction and on the response time of each motor.
            frictionOf: [1, 1], stickOf: [1, 1], tauOf: [1, 1],
            // Comparators: the share of the spot on black that switches the output.
            switchAt: [0.5, 0.5], hysteresis: 0.06, blackLevel: 1,
            tickMs: 4, limitMs: 120000, held: "",
        }, o)
        this.v = [0, 0]; this.urge = [0, 0]; this.cmd = [0, 0]; this.rgb = [0, 0, 0]; this.out = [false, false]
        this.writes = 0; this.later = []; this.path = []; this.raw = null; this.tones = []; this.rgbLog = []
        const self = this
        const ctx = {
            console, Math,
            DigitalPin: { P13: 13, P14: 14, P15: 15, P16: 16 },
            PinPullMode: { PullNone: 0 }, PulseValue: { High: 1 },
            pins: {
                setPull: () => {},
                digitalReadPin: p => { self.advance(15); return self.readSensor(p == 13 ? 0 : 1) },
                digitalWritePin: () => {},
                pulseIn: () => self.echoUs || 0,
                createBuffer: n => new Uint8Array(n),
                i2cWriteBuffer: (a, b) => self.i2c(a, b),
            },
            led: { plot: (x, y) => self.dots.push([x, y]), toggle: () => {} },
            BeatFraction: { Whole: 1, Half: 2, Quarter: 4 },
            music: {
                ringTone: f => self.tones.push([self.ms, f]),
                beat: fraction => 500 / fraction,
                playTone: (f, ms) => { self.tones.push([self.ms, f]); self.pause(ms); self.tones.push([self.ms, 0]) },
            },
            input: { runningTime: () => Math.floor(self.us / 1000), runningTimeMicros: () => Math.floor(self.us) & 0x3fffffff },
            basic: { pause: ms => self.pause(ms) },
            control: { waitMicros: u => self.advance(u), inBackground: f => self.background(f) },
        }
        this.shown = []; this.handlers = {}; this.dots = []
        ctx.Button = { A: "A", B: "B", AB: "AB" }; ctx.IconNames = { Yes: "yes", No: "no" }
        ctx.input.onButtonPressed = (b, f) => { self.handlers[b] = f }
        ctx.input.buttonIsPressed = b => self.held == b
        for (const f of ["showString", "showNumber", "showIcon"]) ctx.basic[f] = v => { self.shown.push(v) }
        ctx.basic.clearScreen = () => { self.dots = [] }
        vm.createContext(ctx); script.runInContext(ctx)
        vm.runInContext("var { tinyBot, tinyCore } = api", ctx); this.ctx = ctx
        this.bot = ctx.api.tinyBot; this.core = ctx.api.tinyCore
    }
    // A background fiber here is "pause, then act": its first pause defers the rest.
    background(f) { this.later.push({ at: -1, f }) }
    pause(ms) {
        if (this.replaying) return
        const fresh = this.later.filter(j => j.at < 0)
        fresh.forEach(j => {
            // learn the first pause of the fiber without running what follows
            const real = this.pause; let first = 0
            this.pause = m => { first = m; throw "defer" }
            try { j.f() } catch (e) { if (e !== "defer") throw e } finally { this.pause = real; delete this.pause }
            j.at = this.us + first * 1000
        })
        // CODAL wakes sleeping fibers on scheduler ticks
        const t = this.tickMs * 1000, until = Math.ceil((this.us + ms * 1000) / t) * t
        for (;;) {
            const j = this.later.filter(j => j.at <= until).sort((a, b) => a.at - b.at)[0]
            if (!j) break
            if (j.at > this.us) this.advance(j.at - this.us)
            this.later.splice(this.later.indexOf(j), 1)
            if (j.event) { j.f(); continue }
            this.replaying = true
            try { j.f() } finally { this.replaying = false }
        }
        if (until > this.us) this.advance(until - this.us)
    }
    /** Run a file from examples/ and press buttons at the given times (ms). */
    example(file, presses = [], edit = t => t) {
        for (const [ms, b] of presses) this.at(ms, () => this.handlers[b]())
        const js = ts.transpile(edit(fs.readFileSync(path.join(root, "examples", file), "utf8")), { target: ts.ScriptTarget.ES2020 })
        try {
            vm.runInContext(`(function () { ${js.replace(/^"use strict";$/m, "")} \n})()`, this.ctx)
            for (;;) this.pause(20)
        } catch (e) { if (!/time limit/.test(e.message)) throw e }
        return this
    }
    /** Run something at a later simulated time, like a button handler. */
    at(ms, f) { this.later.push({ at: ms * 1000, f, event: true }) }
    i2c(addr, b) {
        this.advance(100 * (b.length + 1))
        if (addr != 0x01) return
        if (b[0] == 1 && b.length == 4) { this.rgb = [b[1], b[2], b[3]]; this.rgbLog.push(this.rgb) }
        if (b[0] != 2 || b.length != 5) return
        this.writes++
        this.cmd = [(b[1] - b[2]) / 255, (b[3] - b[4]) / 255]
    }
    advance(us) {
        while (us > 0) {
            const step = Math.min(us, 500), dt = step / 1e6
            const atRest = Math.abs(this.v[0]) < 3 && Math.abs(this.v[1]) < 3
            if (!atRest) this.urge = [0, 0]
            for (const m of [0, 1]) {
                const c = this.cmd[m], other = this.cmd[1 - m]
                const way = Math.abs(other) <= this.friction ? 1 : Math.sign(other) == Math.sign(c) ? 0 : 2
                const stick = this.stick[way] * this.stickOf[m], friction = this.friction * this.frictionOf[m]
                let held = atRest && Math.abs(c) < stick
                if (atRest && !held && this.startLag > 0) {
                    this.urge[m] += (Math.abs(c) - stick) * dt
                    held = this.urge[m] < this.startLag
                } else if (held) this.urge[m] = 0
                if (this.drag) {
                    const full = this.topSpeed * this.gain[m] / (1 - this.friction)
                    const v = this.v[m], dir = Math.abs(v) >= 3 ? Math.sign(v) : Math.sign(c)
                    let next = held ? 0 : v + (full * (c - dir * friction) - v) * Math.min(1, dt * 1000 / (this.tauMs * this.tauOf[m]))
                    // friction stops the wheel; it does not push it backwards
                    if (Math.abs(v) >= 3 && next * v < 0 && Math.abs(c) < stick) next = 0
                    if (Math.abs(v) < 3 && next * c < 0) next = 0
                    this.v[m] = next
                    continue
                }
                const push = held ? 0 : Math.max(0, Math.abs(c) - this.friction) / (1 - this.friction)
                const target = Math.sign(c) * push * this.topSpeed * this.gain[m]
                const tau = Math.abs(target) < Math.abs(this.v[m]) ? this.coastMs : this.tauMs
                this.v[m] += (target - this.v[m]) * Math.min(1, dt * 1000 / tau)
            }
            const [l, r] = this.v
            this.heading += (r - l) / this.wheelBase * dt
            this.x += (l + r) / 2 * Math.cos(this.heading) * dt
            this.y += (l + r) / 2 * Math.sin(this.heading) * dt
            this.us += step; us -= step
        }
        if (this.us - (this.lastPath || 0) > 10000) { this.lastPath = this.us; this.path.push([this.x, this.y, this.ms]) }
        if (this.us / 1000 > this.limitMs) throw new Error("simulated time limit reached")
    }
    /** Share of the sensor's spot that is on black, 0..1. */
    cover(i) {
        const c = Math.cos(this.heading), s = Math.sin(this.heading), o = i == 0 ? this.offset : -this.offset
        const px = this.x + c * this.ahead - s * o, py = this.y + s * this.ahead + c * o
        let cover = 0
        for (const t of this.track) cover = Math.max(cover, Math.min(1, Math.max(0, t.d(px, py) / this.spot / 2 + 0.5)))
        return cover
    }
    readSensor(i) {
        if (this.raw) return this.raw[i]
        const c = this.cover(i)
        if (c > this.switchAt[i] + this.hysteresis) this.out[i] = true
        else if (c < this.switchAt[i] - this.hysteresis) this.out[i] = false
        return this.out[i] ? this.blackLevel : 1 - this.blackLevel
    }
    get stopped() { return this.cmd[0] == 0 && this.cmd[1] == 0 }
    get ms() { return this.us / 1000 }
}
module.exports = { Robot, line, arc, path2d }
