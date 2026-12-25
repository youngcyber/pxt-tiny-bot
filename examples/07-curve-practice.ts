// Practise the first part of the competition track: the S-curves and the
// three thin cross lines. Stand the robot at the start. A: go. B: stop.
// The robot stops at the third cross line. Three dots and a tick mean that
// it counted all three; then the screen shows the time in seconds.
tinyBot.setStartPower(22)
tinyBot.setCoursePower(10, 9)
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
    tinyBot.startMission(40)
    tinyBot.driveCourse(3, "")
    if (tinyBot.lastMoveSucceeded()) {
        tinyBot.finishMission()
        basic.pause(1500)
        basic.showIcon(IconNames.Yes)
        basic.showNumber(tinyBot.missionSeconds())
    } else {
        tinyBot.emergencyStop()
        basic.showIcon(IconNames.No)
    }
})
