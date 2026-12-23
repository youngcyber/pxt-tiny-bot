// Motors and headlights of the Yahboom Tiny:bit. Both are driven by the
// board's own controller over I2C, so no other extension is needed.
// All motor output in this extension goes through this file.

namespace tinyCore {
    const I2C_ADDR = 0x01
    const REG_RGB = 0x01
    const REG_MOTOR = 0x02
    /** A sign change larger than this (in % points) passes through zero first. */
    const REVERSAL_LIMIT = 100

    export function clamp(v: number, lo: number, hi: number): number {
        return v < lo ? lo : (v > hi ? hi : v)
    }

    /**
     * Signed percent to signed PWM (-255..255). With a start power, 1% is the
     * weakest command that still turns the wheel, so percent follows speed.
     */
    export function percentToPwm(percent: number, startPower: number): number {
        const a = Math.abs(clamp(percent, -100, 100))
        if (a < 1) return 0
        const pwm = Math.round((startPower + a * (100 - startPower) / 100) * 2.55)
        return percent < 0 ? -pwm : pwm
    }

    /**
     * Next output on the way from `last` to `target`.
     * Slowing down is immediate; speeding up is limited to maxDelta (0 = unlimited).
     */
    export function limitStep(last: number, target: number, maxDelta: number): number {
        const signChange = last * target < 0
        if (signChange && Math.abs(target - last) > REVERSAL_LIMIT) return 0
        if (maxDelta <= 0) return target
        if (!signChange && Math.abs(target) <= Math.abs(last)) return target
        const from = signChange ? 0 : last
        return from + clamp(target - from, -maxDelta, maxDelta)
    }

    export let leftDirection = 1
    export let rightDirection = 1
    /** Positive trim slows the left wheel, negative trim slows the right wheel. */
    export let trim = 0
    /** Percent per second; 0 = off. */
    export let accelLimit = 0
    /** Weakest power in % that turns the wheels. The default is a guess for a Tiny:bit; measure it with example 01. */
    export let startPower = 22
    /** Last commanded percent of each wheel, before trim. */
    export let leftPercent = 0
    export let rightPercent = 0
    // Last PWM pair sent; -999 = unknown, forces a write.
    let sentLeft = -999
    let sentRight = -999

    // Motor ownership. Every new command gets a new token; a running
    // navigation stops as soon as it no longer holds the current one.
    export let owner = 0
    export let navActive = false
    export let emergency = false

    export function setTrim(v: number) { trim = clamp(v, -30, 30) }
    export function setAccelLimit(v: number) { accelLimit = Math.max(0, v) }
    export function setStartPower(v: number) { startPower = clamp(v, 0, 60) }

    export function setDirection(side: number, direction: number) {
        stopNow()
        if (side == 0) leftDirection = direction < 0 ? -1 : 1
        else rightDirection = direction < 0 ? -1 : 1
    }

    /** Register 2: left forward, left backward, right forward, right backward. */
    function send(left: number, right: number, force: boolean) {
        if (!force && left == sentLeft && right == sentRight) return
        sentLeft = left
        sentRight = right
        const b = pins.createBuffer(5)
        b[0] = REG_MOTOR
        b[1] = left > 0 ? left : 0
        b[2] = left < 0 ? -left : 0
        b[3] = right > 0 ? right : 0
        b[4] = right < 0 ? -right : 0
        pins.i2cWriteBuffer(I2C_ADDR, b)
    }

    /** Send one update. Returns true once both wheels are at their targets. */
    export function writeDrive(left: number, right: number, dtMs: number): boolean {
        if (emergency) return true
        const l = clamp(left, -100, 100)
        const r = clamp(right, -100, 100)
        const maxDelta = accelLimit > 0 ? Math.max(1, accelLimit * clamp(dtMs, 1, 50) / 1000) : 0
        leftPercent = limitStep(leftPercent, l, maxDelta)
        rightPercent = limitStep(rightPercent, r, maxDelta)
        const scaleL = 1 - Math.max(0, trim) / 100
        const scaleR = 1 - Math.max(0, -trim) / 100
        send(percentToPwm(leftPercent * scaleL, startPower) * leftDirection,
            percentToPwm(rightPercent * scaleR, startPower) * rightDirection, false)
        return leftPercent == l && rightPercent == r
    }

    /** Always written, even when the cache says the wheels are stopped. */
    function stopNow() {
        leftPercent = 0
        rightPercent = 0
        send(0, 0, true)
    }

    /** Take the motors from whatever is running, and stop them. */
    export function stopMotors() {
        owner++
        navActive = false
        stopNow()
    }

    export function emergencyStop() {
        emergency = true
        stopMotors()
    }

    export function clearEmergency() {
        emergency = false
    }

    /** Direct drive command: takes over from any running navigation. */
    export function drive(left: number, right: number) {
        if (emergency) return
        owner++
        navActive = false
        const token = owner
        while (!writeDrive(left, right, 10)) {
            basic.pause(10)
            if (owner != token) return
        }
    }

    /** Start a blocking movement. Returns 0 when the robot is emergency-stopped. */
    export function beginNav(): number {
        if (emergency) return 0
        owner++
        navActive = true
        return owner
    }

    export function ownsNav(token: number): boolean {
        return !emergency && token != 0 && owner == token
    }

    /** Finish a blocking movement that still owns the motors. */
    export function endNav(token: number, keepRolling: boolean) {
        if (!ownsNav(token)) return
        navActive = false
        if (!keepRolling) {
            stopNow()
            return
        }
        // Rolling with nobody steering is only allowed briefly.
        control.inBackground(function () {
            basic.pause(250)
            if (owner == token) stopMotors()
        })
    }

    export function driveFor(left: number, right: number, ms: number) {
        const token = beginNav()
        const start = input.runningTime()
        while (ownsNav(token) && input.runningTime() - start < ms) {
            writeDrive(left, right, 10)
            basic.pause(clamp(ms - (input.runningTime() - start), 1, 10))
        }
        endNav(token, false)
    }

    // ---- headlights ----

    let sentRgb = -1

    export function headlights(red: number, green: number, blue: number) {
        const r = clamp(Math.round(red), 0, 255)
        const g = clamp(Math.round(green), 0, 255)
        const bl = clamp(Math.round(blue), 0, 255)
        const packed = (r << 16) | (g << 8) | bl
        if (packed == sentRgb) return
        sentRgb = packed
        const b = pins.createBuffer(4)
        b[0] = REG_RGB
        b[1] = r
        b[2] = g
        b[3] = bl
        pins.i2cWriteBuffer(I2C_ADDR, b)
    }
}
