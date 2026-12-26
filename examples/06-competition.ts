// The whole competition track with one block.
// The rules allow one switch only, so the robot starts by itself. Stand it
// at the start, over the line, with the line between the two sensors, and
// switch it on. It learns the white floor, beeps, and drives.
// While a sensor stands on the line it cannot learn the floor: the middle
// light blinks and it keeps trying. Move the robot until it beeps.
// B: stop. A: drive again without switching off, for practice.
// Switch the robot off before you download a program: it drives as soon as
// the program starts.
//
// Track: S-curves, then six corners: left, right, left, left (the
// T-junction), right, left. Then the finish. The real competition field has
// no cross lines and no gap in the line, so the block counts 0 cross lines.
// The screen shows one dot for every corner: 6 dots.
// There are no beeps and no headlights on the way, only the dots. For those,
// use "signal track events" in place of "show progress dots".
//
// 22 is the weakest power that moves this robot. Change it to the number
// found with example 01. Course power 10 and 9 was tuned on the real robot
// with a full battery. Without cross lines the whole track runs on the
// second number.
function run() {
    if (running) {
        return
    }
    running = true
    // Time for the hand to leave the switch
    basic.pause(500)
    basic.clearScreen()
    tinyBot.learnWhite()
    while (!(tinyBot.whiteLearned())) {
        led.toggle(2, 2)
        basic.pause(100)
        tinyBot.learnWhite()
        if (tinyBot.whiteLearned()) {
            // The robot was moved: let the hand leave, then check again
            basic.pause(500)
            tinyBot.learnWhite()
        }
    }
    basic.clearScreen()
    // Ready
    music.playTone(880, music.beat(BeatFraction.Half))
    tinyBot.startMission(90)
    tinyBot.driveCourse(0, "LRLLRL")
    tinyBot.finishMission()
    running = false
}
input.onButtonPressed(Button.A, function () {
    run()
})
input.onButtonPressed(Button.B, function () {
    tinyBot.emergencyStop()
})
let running = false
tinyBot.setStartPower(22)
tinyBot.setCoursePower(10, 9)
tinyBot.setProgressDots(true)
run()
