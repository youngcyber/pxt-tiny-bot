// Practise the S-curves: the first part of the competition track.
// Stand the robot over the line before the curves. A: go. B: stop.
// The robot follows the curves and stops at the first thin cross line.
// A tick means it got there; then the screen shows the time in seconds.
// Change the start power and the top speed to the numbers found with
// examples 01 and 02. Robot leaves the line in a curve: raise the top speed
// number by 200. The robot then drives slower.
tinyBot.setStartPower(12)
tinyBot.setTopSpeed(1000)
tinyBot.setSignals(true)
input.onButtonPressed(Button.B, function () {
    tinyBot.emergencyStop()
})
input.onButtonPressed(Button.A, function () {
    // Time for the finger to leave the button
    basic.pause(500)
    tinyBot.reset()
    tinyBot.learnWhite()
    if (!(tinyBot.whiteLearned())) {
        basic.showIcon(IconNames.No)
        return
    }
    tinyBot.startMission(30)
    tinyBot.useProfile(tinyBot.Profile.Curves)
    tinyBot.followPastCrossLines(1)
    if (tinyBot.lastMoveSucceeded()) {
        tinyBot.finishMission()
        basic.showIcon(IconNames.Yes)
        basic.showNumber(tinyBot.missionSeconds())
    } else {
        tinyBot.emergencyStop()
        basic.showIcon(IconNames.No)
    }
})
