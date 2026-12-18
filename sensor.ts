// The Tiny:bit's two line sensors are digital: each pin only says "dark" or
// "bright". Left is P13, right is P14. The ultrasonic sensor uses P16 and P15.

namespace tinyCore {
    /** Pin value that means black. Yahboom's own blocks use 1. */
    export let blackLevel = 1
    /** Latest sample pair, refreshed by sample(): true = on the line. */
    export let onLeft = false
    export let onRight = false
    let pullsSet = false

    function preparePins() {
        if (pullsSet) return
        pullsSet = true
        pins.setPull(DigitalPin.P13, PinPullMode.PullNone)
        pins.setPull(DigitalPin.P14, PinPullMode.PullNone)
    }

    export function setBlackLevel(v: number) { blackLevel = v ? 1 : 0 }

    /** Read both sensors once so every decision uses the same pair. */
    export function sample() {
        preparePins()
        onLeft = pins.digitalReadPin(DigitalPin.P13) == blackLevel
        onRight = pins.digitalReadPin(DigitalPin.P14) == blackLevel
    }

    /**
     * Learn which pin value is white. Both sensors must be over white, as they
     * are when the robot stands over the line with the line between them.
     * Returns false, and changes nothing, when the readings disagree.
     */
    export function learnWhite(): boolean {
        preparePins()
        const first = pins.digitalReadPin(DigitalPin.P13)
        for (let i = 0; i < 5; i++) {
            if (pins.digitalReadPin(DigitalPin.P13) != first) return false
            if (pins.digitalReadPin(DigitalPin.P14) != first) return false
            basic.pause(5)
        }
        blackLevel = first ? 0 : 1
        return true
    }

    /** Distance in cm, or 0 when nothing answers within about 5 m. */
    export function ultrasonicCm(): number {
        pins.setPull(DigitalPin.P16, PinPullMode.PullNone)
        pins.digitalWritePin(DigitalPin.P16, 0)
        control.waitMicros(4)
        pins.digitalWritePin(DigitalPin.P16, 1)
        control.waitMicros(10)
        pins.digitalWritePin(DigitalPin.P16, 0)
        const us = pins.pulseIn(DigitalPin.P15, PulseValue.High, 500 * 58)
        return Math.floor(us / 58)
    }
}
