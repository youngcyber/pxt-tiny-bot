// Practise the corners: the competition track from after the three cross
// lines to the finish. Stand the robot over the line after the last cross
// line, facing the dashes. A: go. B: stop.
// The six corners are: left, right, left, left (the T-junction), right, left.
// The screen shows one dot for every corner. Six dots and a tick mean that
// everything worked.
// To start at a later corner, shorten the list: "LRL" are the last three.
let corners = "LRLLRL"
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
    tinyBot.startMission(60)
    tinyBot.driveCourse(0, corners)
    if (tinyBot.lastMoveSucceeded()) {
        tinyBot.finishMission()
        basic.pause(1500)
        basic.showIcon(IconNames.Yes)
    } else {
        tinyBot.emergencyStop()
        basic.showIcon(IconNames.No)
    }
})
