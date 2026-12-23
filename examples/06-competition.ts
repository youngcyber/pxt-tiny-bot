// The whole competition track. Stand the robot at the start, over the line,
// with the line between the two sensors. A: go. B: emergency stop.
// Change the start power and the top speed to the numbers found with
// examples 01 and 02.
//
// Track: S-curves, three thin cross lines, a dashed line, then corners
// left, right, left, a T-junction (left), corners right, left, and the finish.
tinyBot.setStartPower(22)
tinyBot.setTopSpeed(2000)
// One dot on the screen for every cross line counted and every turn made,
// from the bottom left: 3 cross lines and 6 turns make 9 dots.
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
    tinyBot.startMission(60)
    // S-curves, up to the first cross line
    tinyBot.useProfile(tinyBot.Profile.Curves)
    tinyBot.followPastCrossLines(1)
    // the other two cross lines, the dashes, and three corners
    tinyBot.useProfile(tinyBot.Profile.Careful)
    tinyBot.followPastCrossLines(2)
    tinyBot.turnAtCorner(tinyBot.Turn.Left)
    tinyBot.turnAtCorner(tinyBot.Turn.Right)
    tinyBot.turnAtCorner(tinyBot.Turn.Left)
    // T-junction: the line goes on, the track turns left
    tinyBot.useProfile(tinyBot.Profile.Junction)
    tinyBot.turnAtSideLine(tinyBot.Turn.Left)
    // the last two corners
    tinyBot.useProfile(tinyBot.Profile.Careful)
    tinyBot.turnAtCorner(tinyBot.Turn.Right)
    tinyBot.turnAtCorner(tinyBot.Turn.Left)
    // into the finish: change the time so the robot stops inside the gate
    tinyBot.useProfile(tinyBot.Profile.Straight)
    tinyBot.followFor(2200)
    tinyBot.finishMission()
    basic.showNumber(tinyBot.missionSeconds())
})
