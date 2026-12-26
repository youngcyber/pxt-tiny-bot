// Line following with the Tiny:bit's two digital sensors, which are 30 mm
// apart: an 18 mm line fits between them.
// Convention: side +1 = left, -1 = right.
//
// Centre mode keeps the line between the sensors: a sensor that touches the
// line steers the robot back, and between touches it drives straight. Gaps
// do not disturb it. A sensor touches the line all the time, though, so this
// mode cannot tell a side branch from a touch. For a corner where the line
// ends, the mission announces the side: after a long touch on that side the
// robot keeps turning until it finds the line again.
//
// Edge mode keeps one sensor on its edge of the line. The other, free sensor
// then stays about 12 mm clear of the line: when it turns black for longer
// than a thin cross line takes, there is a branch on its side. Edge mode
// needs a line without gaps.

namespace tinyCore {
    /** Turns the two on/off readings into a steering side and events. No hardware access. */
    export class LineTracker {
        /** 0 = centre, +1 = left sensor on the left edge, -1 = right sensor on the right edge. */
        mode: number
        /** Free sensor black for this long = branch; shorter = thin cross line. */
        branchMs: number
        /** The edge sensor must have seen the line this recently for a branch to count. */
        recentMs: number
        crossLockMs: number
        /** Centre mode: two short touches, one per side, this close together are a cross line. */
        skewMs: number
        /** Centre mode: the side of the corner that the mission announced, 0 = none. */
        prefer: number

        /** Steering direction now: +1 left, -1 right, 0 straight. */
        side: number
        /** When the current steering direction began. */
        sinceMs: number
        /** The free sensor says the robot is far off the line: steer at once. */
        urgent: boolean
        inCross: boolean
        crosses: number
        branches: number
        private lastCrossMs: number
        private endMs: number
        private endSide: number
        private announcedStart: number
        private wasAnnounced: boolean
        private wasLeft: boolean
        private wasRight: boolean
        private freeStart: number
        private freeBlack: boolean
        private freeCounted: boolean
        private edgeDuringFree: boolean
        private edgeBlackMs: number

        constructor() {
            this.mode = 0
            this.branchMs = 60
            this.recentMs = 80
            this.crossLockMs = 100
            this.skewMs = 12
            this.prefer = 0
            this.reset(0)
        }

        reset(now: number) {
            this.lastCrossMs = now - 100000
            this.crosses = 0
            this.branches = 0
            this.restart(now)
        }

        /** Forget the line history, for a new mode or after a turn. Counts stay. */
        restart(now: number) {
            this.side = 0
            this.sinceMs = now
            this.urgent = false
            this.inCross = false
            this.endMs = now - 100000
            this.endSide = 0
            this.announcedStart = now
            this.wasAnnounced = false
            this.wasLeft = false
            this.wasRight = false
            this.freeStart = now
            this.freeBlack = false
            this.freeCounted = false
            this.edgeDuringFree = false
            this.edgeBlackMs = now - 100000
        }

        setMode(mode: number, now: number) {
            if (mode == this.mode) return
            this.mode = mode
            this.restart(now)
        }

        private turnTo(side: number, now: number) {
            if (side == this.side) return
            this.side = side
            this.sinceMs = now
        }

        private cross(now: number): number {
            if (now - this.lastCrossMs < this.crossLockMs) return 0
            this.lastCrossMs = now
            this.crosses++
            return 1
        }

        /**
         * Returns 1 for a cross line; 2 for a branch on the left, 3 on the right
         * (edge mode); 4 when a long touch on the announced side ends (centre mode); else 0.
         */
        update(left: boolean, right: boolean, now: number): number {
            return this.mode == 0 ? this.centre(left, right, now) : this.edge(left, right, now)
        }

        private centre(left: boolean, right: boolean, now: number): number {
            let ev = 0
            const newLeft = left && !this.wasLeft
            const newRight = right && !this.wasRight
            if (this.wasLeft && !left && !right) {
                this.endMs = now
                this.endSide = 1
            }
            if (this.wasRight && !right && !left) {
                this.endMs = now
                this.endSide = -1
            }
            this.wasLeft = left
            this.wasRight = right
            // The sensor on the side of the announced corner leaves the black
            // after more than a thin cross line takes. Either a long touch
            // has ended, or the side line of the corner has been crossed.
            const announced = this.prefer != 0 && (this.prefer > 0 ? left : right)
            if (announced && !this.wasAnnounced) this.announcedStart = now
            if (!announced && this.wasAnnounced && now - this.announcedStart >= this.branchMs) ev = 4
            this.wasAnnounced = announced
            if (left && right) {
                if (!this.inCross) {
                    this.inCross = true
                    const c = this.cross(now)
                    if (ev == 0) ev = c
                }
                return ev
            }
            if (!left && !right) {
                this.inCross = false
                this.turnTo(0, now)
                return ev
            }
            // One sensor only. While a cross line passes, that is its tail.
            if (this.inCross) return 0
            const s = left ? 1 : -1
            if ((s > 0 ? newLeft : newRight) && this.endSide == -s && now - this.endMs <= this.skewMs) {
                // A thin line crossed at an angle: one sensor, then the other.
                const c = this.cross(now)
                if (ev == 0) ev = c
                this.endSide = 0
            }
            this.turnTo(s, now)
            return ev
        }

        private edge(left: boolean, right: boolean, now: number): number {
            const e = this.mode
            const onEdge = e > 0 ? left : right
            const free = e > 0 ? right : left
            let ev = 0
            if (onEdge) this.edgeBlackMs = now
            if (free && !this.freeBlack) {
                this.freeBlack = true
                this.freeStart = now
                this.freeCounted = false
                this.edgeDuringFree = now - this.edgeBlackMs <= this.recentMs
            }
            if (free) {
                if (onEdge) this.edgeDuringFree = true
                if (!this.freeCounted && this.edgeDuringFree && now - this.freeStart >= this.branchMs) {
                    this.freeCounted = true
                    this.branches++
                    ev = e > 0 ? 3 : 2
                }
            } else if (this.freeBlack) {
                this.freeBlack = false
                if (!this.freeCounted && this.edgeDuringFree) ev = this.cross(now)
            }
            // Black: the sensor is over the line, so move it outwards. White: back in.
            this.turnTo(onEdge ? e : -e, now)
            this.urgent = free && !onEdge
            return ev
        }
    }

    export const tracker = new LineTracker()

    // Steering after the direction changes: a short pulse of `kick` that fades
    // within pulseMs, to stop the robot's swing; and a level that starts at
    // `hold` and grows to a full sharp turn within rampMs. While the sensor
    // is over the line the robot may be about to cross it, so the level
    // grows `overLineGain` times faster.
    export let kick = 1
    export let pulseMs = 60
    export let hold = 0.1
    export let rampMs = 600
    export let overLineGain = 4
    let level = 0
    /** Wheel speeds of a full sharp turn. */
    export let sharpOuter = 40
    export let sharpInner = 0
    // Speed: slow when steering is busy, faster again when it is calm.
    export let speedMin = 30
    export let speedMax = 40
    /** % per second */
    export let speedAccel = 80
    export let intervalMs = 5
    export let keepRolling = false
    export let turnSpeed = 20
    /** Longest roll past a side line before the turn starts. */
    export let rollMs = 250
    /** A guessed turn that finds no line within this time is given up. */
    export let probeMs = 350
    /** Branches are ignored for this long, while the robot settles on the edge. */
    export let settleMs = 150
    export let signals = false
    /** Progress dots on the screen. Signals switch them on too. */
    export let showDots = false
    export let lastNavOk = true

    /** -1..1, positive steers left. */
    export let steer = 0
    export let speedNow = 30
    let lastStepUs = -1
    let lastTickUs = -1
    let beepUntil = 0
    export let loopLastMs = 0
    export let loopAvgMs = 0
    export let loopMaxMs = 0

    export function setSteering(kickPercent: number, pulse: number, holdPercent: number, ramp: number) {
        kick = clamp(kickPercent, 0, 100) / 100
        pulseMs = clamp(pulse, 0, 1000)
        hold = clamp(holdPercent, 0, 100) / 100
        rampMs = clamp(ramp, 0, 5000)
    }

    export function setOverLineGain(v: number) { overLineGain = clamp(v, 1, 20) }
    export function setSharpTurn(outer: number, inner: number) {
        sharpOuter = clamp(outer, 0, 100)
        sharpInner = clamp(inner, -100, 100)
    }
    export function setSpeed(min: number, max: number) {
        speedMin = clamp(Math.min(min, max), 0, 100)
        speedMax = clamp(Math.max(min, max), 0, 100)
        speedNow = clamp(speedNow, speedMin, speedMax)
    }
    export function setSpeedAccel(v: number) { speedAccel = clamp(v, 1, 2000) }
    export function setIntervalMs(v: number) { intervalMs = clamp(v, 2, 100) }
    export function setKeepRolling(v: boolean) { keepRolling = v }
    export function setTurnSpeed(v: number) { turnSpeed = clamp(v, 10, 100) }
    export function setSignals(v: boolean) { signals = v; showDots = v }
    export function setDots(v: boolean) { showDots = v }
    export function setBranch(branchTime: number, settle: number) {
        tracker.branchMs = clamp(branchTime, 5, 2000)
        settleMs = clamp(settle, 0, 5000)
    }
    export function setMode(mode: number) {
        tracker.setMode(mode, input.runningTime())
    }

    export function resetFollower() {
        tracker.restart(input.runningTime())
        steer = 0
        lastStepUs = -1
    }

    export function resetTiming() {
        loopLastMs = 0
        loopAvgMs = 0
        loopMaxMs = 0
        lastStepUs = -1
    }

    /** Microseconds between two clock readings; the clock wraps at 2^30. */
    export function elapsedUs(from: number, to: number): number {
        return (to - from) & 0x3fffffff
    }

    /** Sleep until the next control tick. Always yields to other code. */
    export function waitTick() {
        let remaining = intervalMs
        if (lastTickUs >= 0) {
            remaining = intervalMs - elapsedUs(lastTickUs, input.runningTimeMicros()) / 1000
        }
        basic.pause(clamp(Math.round(remaining), 1, intervalMs))
        lastTickUs = input.runningTimeMicros()
    }

    /** Measured seconds since the previous control step; 0 for the first one. */
    function measureDt(): number {
        const now = input.runningTimeMicros()
        const us = lastStepUs < 0 ? 0 : elapsedUs(lastStepUs, now)
        lastStepUs = now
        if (us > 0 && us < 1000000) {
            loopLastMs = us / 1000
            loopAvgMs = loopAvgMs == 0 ? loopLastMs : loopAvgMs * 0.95 + loopLastMs * 0.05
            loopMaxMs = Math.max(loopMaxMs, loopLastMs)
        }
        return us / 1000000
    }

    /** Wheel speeds for a steering amount. Returns [left, right]. */
    export function mixSteer(speed: number, steering: number): number[] {
        const u = Math.min(1, Math.abs(steering))
        const inner = speed + (sharpInner - speed) * u
        const outer = speed + (Math.min(speed, sharpOuter) - speed) * u
        return steering > 0 ? [inner, outer] : [outer, inner]
    }

    function signal(ev: number, now: number) {
        if (beepUntil > 0 && now >= beepUntil) {
            beepUntil = 0
            music.ringTone(0)
            headlights(0, 0, 0)
        }
        if (ev == 0) return
        beepUntil = now + 60
        if (ev == 1) {
            music.ringTone(880)
            headlights(0, 0, 255)
        } else {
            music.ringTone(440)
            headlights(255, 0, 0)
        }
    }

    // Progress on the screen, when the dots are on: one dot for every cross
    // line counted and every turn made. The first dot is bottom left; they
    // fill the bottom row to the right, then the row above.
    let dots = 0
    export function clearDots() {
        dots = 0
        if (showDots) basic.clearScreen()
    }
    export function addDot() {
        if (!showDots) return
        if (dots < 25) led.plot(dots % 5, 4 - Math.floor(dots / 5))
        dots++
    }

    /** One control update. Returns the tracker event. */
    function controlStep(): number {
        const dt = measureDt()
        sample()
        const now = input.runningTime()
        const before = tracker.side
        const ev = tracker.update(onLeft, onRight, now)
        if (tracker.side == 0) {
            steer = 0
        } else {
            if (tracker.side != before) level = hold
            const overLine = tracker.side > 0 ? onLeft : onRight
            // Over the line the robot may be about to cross it: turn harder
            // quickly. While looking for the line: more slowly.
            const ramp = overLine && tracker.mode != -tracker.side ? rampMs / overLineGain : rampMs
            level = ramp > 0 ? Math.min(1, level + (1 - hold) * dt * 1000 / ramp) : 1
            const ms = now - tracker.sinceMs
            const pulse = pulseMs > 0 ? kick * Math.max(0, 1 - ms / pulseMs) : 0
            steer = tracker.side * (tracker.urgent ? 1 : Math.min(1, Math.max(pulse, level)))
        }
        const target = speedMax - (speedMax - speedMin) * Math.min(1, Math.abs(steer))
        if (target <= speedNow) speedNow = target
        else speedNow = Math.min(target, speedNow + speedAccel * clamp(dt, 0, 0.05))
        const out = mixSteer(speedNow, steer)
        writeDrive(out[0], out[1], dt * 1000)
        if (signals) signal(ev, now)
        if (ev == 1) addDot()
        return ev
    }

    /** One non-blocking update, for use in the student's own loop. */
    export function followStep() {
        if (navActive || emergency) return
        owner++
        controlStep()
    }

    function finish(token: number, ok: boolean): boolean {
        lastNavOk = ok && ownsNav(token)
        // The time limit of the mission is the only thing that stops the robot here.
        if (missionTimedOut()) missionFailed()
        else endNav(token, keepRolling)
        return lastNavOk
    }

    /** One pass of a blocking loop: false when it must end. */
    function alive(token: number, startMs: number, timeoutMs: number): boolean {
        return ownsNav(token) && !missionTimedOut()
            && input.runningTime() - startMs < timeoutMs
    }

    /**
     * Follow the line until something happens.
     * goal: 0 = time elapsed, 1 = n cross lines,
     *       2 = branch on the left, 3 = on the right (edge mode),
     *       4 = end of a long touch on the announced side (centre mode).
     * A goal that does not come within timeoutMs returns false, but the
     * robot keeps going so the next block can take over.
     */
    export function follow(goal: number, n: number, timeoutMs: number): boolean {
        const token = beginNav()
        if (token == 0) {
            lastNavOk = false
            return false
        }
        lastStepUs = -1
        const t0 = input.runningTime()
        let seen = 0
        while (alive(token, t0, timeoutMs)) {
            const ev = controlStep()
            if (goal == 1 && ev == 1) {
                seen++
                if (seen >= n) return finish(token, true)
            }
            if (goal == 4 && ev == 4) return finish(token, true)
            if ((goal == 2 || goal == 3) && ev == goal && input.runningTime() - t0 >= settleMs) {
                return finish(token, true)
            }
            waitTick()
        }
        return finish(token, goal == 0)
    }

    /**
     * Turn into a side line. The sensor on that side must be on, or just
     * past, the side line. The robot rolls on until that sensor has left the
     * line, then spins until the sensor finds the line again. From there the
     * follower takes over in centre mode, still steering into the turn.
     * dir: +1 left, -1 right.
     *
     * With `probe`, the turn is only a guess. Where the line really ends, the
     * sensor on the turning side meets the side line first. On a straight
     * line the other sensor meets the line first, and the robot steers back.
     * In a gap nothing is found within probeMs, and the robot spins back.
     * Returns 1 = turned, 2 = it was only a touch, 0 = no line found in time.
     */
    export function turnToLine(dir: number, probe: number, timeoutMs: number): number {
        const token = beginNav()
        if (token == 0) {
            lastNavOk = false
            return 0
        }
        const t0 = input.runningTime()
        // 0 = roll on until the sensor is off the line, 1 = spin until it finds
        // the line, 2 = a guess that found nothing: spin back
        let phase = 0
        let streak = 0
        let otherStreak = 0
        let whiteStreak = 0
        let seenWhite = false
        let spinStart = t0
        let backUntil = 0
        while (alive(token, t0, timeoutMs)) {
            if (phase == 0) writeDrive(turnSpeed, turnSpeed, intervalMs)
            else if (phase == 1) writeDrive(-dir * turnSpeed, dir * turnSpeed, intervalMs)
            else writeDrive(dir * turnSpeed, -dir * turnSpeed, intervalMs)
            waitTick()
            sample()
            const now = input.runningTime()
            const inner = dir > 0 ? onLeft : onRight
            const other = dir > 0 ? onRight : onLeft
            // The sensor must be off the line before it can find the side line.
            if (!inner) whiteStreak++
            else whiteStreak = 0
            if (whiteStreak >= 2) seenWhite = true
            streak = inner && seenWhite && phase == 1 ? streak + 1 : 0
            otherStreak = other && !inner && phase == 1 ? otherStreak + 1 : 0
            let result = 0
            if (phase == 0) {
                if (seenWhite) {
                    phase = 1
                    spinStart = now
                } else if (now - t0 >= rollMs) {
                    // Still black after a whole line width: the sensor runs
                    // along a line, it did not cross one.
                    if (probe > 0) result = 2
                    else {
                        phase = 1
                        spinStart = now
                    }
                }
            } else if (phase == 1) {
                if (streak >= 2) result = 1
                else if (probe == 1 && otherStreak >= 2) result = 2
                else if (probe > 0 && now - spinStart >= probeMs) {
                    // Nothing there, as in a gap: spin back for as long.
                    phase = 2
                    backUntil = now + (now - spinStart)
                }
            } else if (inner || other || now >= backUntil) {
                result = 2
            }
            if (result != 0) {
                tracker.setMode(0, now)
                tracker.restart(now)
                // Turned: keep steering into the turn. A touch only: steer back,
                // or towards the line that is still under the sensor.
                tracker.side = result == 1 || inner ? dir : -dir
                steer = 0
                lastStepUs = -1
                finish(token, true)
                return result
            }
        }
        finish(token, false)
        return 0
    }

    /**
     * Follow the line round the next corner, where the line ends and goes on
     * to one side. Uses centre mode, so gaps before the corner do no harm.
     * Every long touch on that side is tried as the corner.
     */
    export function passCorner(dir: number, timeoutMs: number): boolean {
        return tryCorners(dir, 1, timeoutMs)
    }

    function tryCorners(dir: number, probe: number, timeoutMs: number): boolean {
        const t0 = input.runningTime()
        tracker.setMode(0, t0)
        const keep = keepRolling
        keepRolling = true
        let result = 0
        while (result != 1) {
            const left = timeoutMs - (input.runningTime() - t0)
            tracker.prefer = dir
            const found = left > 0 && follow(4, 1, left)
            tracker.prefer = 0
            if (!found) break
            result = turnToLine(dir, probe, 2000)
            if (result == 0) break
        }
        keepRolling = keep
        if (!keep) stopIfIdle()
        lastNavOk = result == 1
        if (lastNavOk) addDot()
        return lastNavOk
    }

    /**
     * Follow the line to the next side line on one side and turn into it,
     * also where the old line continues (T-junction). The robot follows the
     * opposite edge, so the sensor on the turning side is free to see the
     * side line. The line must have no gaps here.
     */
    export function turnAtBranch(dir: number, timeoutMs: number): boolean {
        tracker.setMode(-dir, input.runningTime())
        // Roll from the branch into the turn without stopping in between.
        const keep = keepRolling
        keepRolling = true
        const found = follow(dir > 0 ? 2 : 3, 1, timeoutMs)
        const ok = found && turnToLine(dir, 0, 2000) == 1
        keepRolling = keep
        if (!keep) stopIfIdle()
        lastNavOk = ok
        if (ok) addDot()
        return ok
    }

    // ---- course: one rule for a whole track ----
    //
    // For a robot that cannot drive slowly. The Tiny:bit's geared motors only
    // start at about 22% power and then already do 150 mm/s, and they take
    // 0.1 s to answer. So this mode never asks for a slow or a fine movement:
    // a wheel is driven, cut, or braked for a moment.
    //
    // The line stays between the sensors. A sensor that sees black owns the
    // turn: the robot turns to that side until that sensor is white again.
    // - Among the curves and cross lines (zone 1), both sensors black is a
    //   cross line: drive straight on.
    // - Among the corners (zone 2) there are no cross lines. The sensor that
    //   saw black first keeps the turn while the other one sweeps over the
    //   old line, so a corner and a T-junction are turned the same way.
    // A touch of the line lasts well under 0.1 s; a corner keeps one sensor
    // on black for 0.3 s and more. That is how the turns are counted.

    /** Power among the curves and cross lines, and among the corners. */
    export let courseCurve = 5
    export let courseCorner = 3
    /**
     * A track without cross lines has nothing that marks the end of the curves,
     * so a clock does: this power for the first courseStartMs. 0 ms = not used.
     */
    export let courseStart = 0
    export let courseStartMs = 0
    /** The inner wheel is braked with this power for this long when a turn begins. */
    export let courseBrake = 10
    export let courseBrakeMs = 35

    export function setCoursePower(curve: number, corner: number) {
        courseCurve = clamp(curve, 1, 100)
        courseCorner = clamp(corner, 1, 100)
    }
    export function setCourseBrake(power: number, ms: number) {
        courseBrake = clamp(power, 0, 100)
        courseBrakeMs = clamp(ms, 0, 500)
    }
    export function setCourseStart(power: number, ms: number) {
        courseStart = clamp(power, 1, 100)
        courseStartMs = clamp(ms, 0, 600000)
    }

    /**
     * Drive a track that begins with curves and `crossLines` thin lines across
     * it, and goes on with the corners in `turns` (+1 left, -1 right), then
     * stop. With afterMs = 0 the robot runs on after the last turn for as
     * long as three cross lines are apart (or 3 s without cross lines).
     * Without turns it stops at the last cross line.
     * Returns true when every cross line or turn asked for was counted.
     */
    export function course(crossLines: number, turns: number[], afterMs: number, timeoutMs: number): boolean {
        const token = beginNav()
        if (token == 0) {
            lastNavOk = false
            return false
        }
        const t0 = input.runningTime()
        // 0 = no sensor on black, 1 = the left one owns the turn, -1 = the right one, 2 = cross line
        let own = 0
        let since = t0
        let both = t0
        let zone = crossLines > 0 ? 1 : 2
        let crosses = 0
        let lastCross = t0
        // time from one cross line to the next: the robot's own measure of its speed
        let gap = 0
        let done = 0
        let stopAt = 0
        while (alive(token, t0, timeoutMs)) {
            sample()
            const now = input.runningTime()
            if (stopAt > 0 && now >= stopAt) break
            const l = onLeft
            const r = onRight
            const before = own
            let ev = 0
            if (!l && !r) own = 0
            else if (l && r) {
                if (zone == 1) own = 2
                // both at once among the corners: the side line of the next turn
                else if (own == 0) own = done < turns.length ? turns[done] : 2
                both = now
            } else if (own == 2) {
                // The tail of a cross line is short. Longer: the sensor is on the main line.
                if (now - both > 40) own = l ? 1 : -1
            } else if (own == 0) own = l ? 1 : -1
            else if (own == 1 && !l) own = -1
            else if (own == -1 && !r) own = 1
            if (own != before) {
                const long = gap > 0 ? clamp(gap / 4, 200, 400) : 250
                if (zone == 2 && (before == 1 || before == -1) && now - since >= long) {
                    done++
                    ev = 4
                    addDot()
                    // A turn counted by mistake must not stop the robot early:
                    // the time to the stop starts again with every turn.
                    if (done >= turns.length) stopAt = now + (afterMs > 0 ? afterMs : gap > 0 ? 3 * gap : 3000)
                }
                since = now
                if (own == 2 && zone == 1) {
                    if (crosses > 0) gap = gap > 0 ? Math.min(gap, now - lastCross) : now - lastCross
                    crosses++
                    lastCross = now
                    ev = 1
                    addDot()
                }
            }
            // no corners asked for: the last cross line is the end
            if (turns.length == 0 && crossLines > 0 && crosses >= crossLines) break
            // The corners begin after the last cross line. A cross line that was
            // missed must not keep the robot waiting for it.
            if (zone == 1 && (crosses >= crossLines || crosses > 0 && now - lastCross > 1.5 * (gap > 0 ? gap : 2000))) {
                zone = 2
            }
            const early = crossLines == 0 && now - t0 < courseStartMs
            const power = zone == 1 ? courseCurve : early ? courseStart : courseCorner
            let outer = power
            // A turn that lasts this long has stalled: push harder.
            if (own != 0 && own != 2 && now - since > 1200) outer = Math.min(power + 24, power + 4 * Math.floor((now - since - 900) / 300))
            const inner = now - since < courseBrakeMs ? -courseBrake : 0
            if (own == 1) writeDrive(inner, outer, intervalMs)
            else if (own == -1) writeDrive(outer, inner, intervalMs)
            else writeDrive(power, power, intervalMs)
            if (signals) signal(ev, now)
            waitTick()
        }
        return finish(token, done >= turns.length && (turns.length > 0 || crosses >= crossLines))
    }

    /** After a movement made of several parts: stop unless something else drives. */
    function stopIfIdle() {
        if (!navActive && !emergency) stopMotors()
    }

    // ---- mission ----

    /** 0 idle, 1 running, 2 finished, 3 error */
    export let missionState = 0
    let missionStartMs = 0
    let missionEndMs = 0
    /** 0 = no limit */
    let missionLimitMs = 0

    export function missionStart(timeLimitMs: number) {
        stopMotors()
        clearEmergency()
        tracker.reset(input.runningTime())
        resetFollower()
        clearDots()
        missionLimitMs = Math.max(0, timeLimitMs)
        missionStartMs = input.runningTime()
        missionEndMs = 0
        lastNavOk = true
        missionState = 1
    }

    function missionEnd(finalState: number) {
        if (missionState == 1) missionEndMs = input.runningTime()
        missionState = finalState
    }

    export function missionFinish() {
        stopMotors()
        if (missionState == 1) missionEnd(2)
    }

    export function missionFailed() {
        lastNavOk = false
        if (missionState == 1) {
            missionEnd(3)
            emergencyStop()
        } else stopMotors()
    }

    export function missionReset() {
        stopMotors()
        clearEmergency()
        tracker.reset(input.runningTime())
        resetFollower()
        clearDots()
        missionStartMs = 0
        missionEndMs = 0
        lastNavOk = true
        missionState = 0
    }

    export function missionTimedOut(): boolean {
        return missionState == 1 && missionLimitMs > 0
            && input.runningTime() - missionStartMs >= missionLimitMs
    }

    export function missionElapsed(): number {
        if (missionState == 1) return input.runningTime() - missionStartMs
        return missionEndMs > 0 ? missionEndMs - missionStartMs : 0
    }

    export function requestEmergencyStop() {
        emergencyStop()
        if (missionState == 1) missionEnd(3)
        lastNavOk = false
    }
}
