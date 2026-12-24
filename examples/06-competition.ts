// The whole competition track with one block.
// The rules allow one switch only, so the robot starts by itself. Stand it
// at the start, over the line, with the line between the two sensors, and
// switch it on: half a second later it drives.
// B: stop. A: drive again without switching off, for practice.
// Switch the robot off before you download a program: it drives as soon as
// the program starts.
//
// Track: S-curves, three thin cross lines, a dashed line, then six corners:
// left, right, left, left (the T-junction), right, left. Then the finish.
// The screen shows one dot for every cross line and every corner: 9 dots.
//
// 22 is the weakest power that moves this robot. Change it to the number
// found with example 01.
function run() {
    if (running) {
        return
    }
    running = true
    // Time for the hand to leave the switch
    basic.pause(500)
    basic.clearScreen()
    tinyBot.learnWhite()
    if (tinyBot.whiteLearned()) {
        tinyBot.startMission(90)
        tinyBot.driveCourse(3, "LRLLRL")
        tinyBot.finishMission()
    } else {
        basic.showIcon(IconNames.No)
    }
    running = false
}
let running = false
tinyBot.setStartPower(22)
tinyBot.setSignals(true)
input.onButtonPressed(Button.B, function () {
    tinyBot.emergencyStop()
})
input.onButtonPressed(Button.A, function () {
    run()
})
run()
