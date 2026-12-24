    // The whole competition track with one block. Stand the robot at the start,
    // over the line, with the line between the two sensors. A: go. B: stop.
    //
    // Track: S-curves, three thin cross lines, a dashed line, then six corners:
    // left, right, left, left (the T-junction), right, left. Then the finish.
    // The screen shows one dot for every cross line and every corner: 9 dots.
    //
    // 22 is the weakest power that moves this robot. Change it to the number
    // found with example 01.
    tinyBot.setStartPower(22)
    tinyBot.setSignals(true)
    input.onButtonPressed(Button.B, function () {
        tinyBot.emergencyStop()
    })
    input.onButtonPressed(Button.A, function () {
        // Time for the finger to leave the button
        basic.pause(500)
        tinyBot.learnWhite()
        if (!(tinyBot.whiteLearned())) {
            basic.showIcon(IconNames.No)
            return
        }
        tinyBot.startMission(90)
        tinyBot.driveCourse(3, "LRLLRL")
        tinyBot.finishMission()
    })
