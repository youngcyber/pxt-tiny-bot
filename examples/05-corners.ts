// Practise the pieces of the track one at a time.
// A: follow past one cross line, then turn left at the next corner.
// B: turn left into a side line of a line that goes on (T-junction).
// Change the start power and the top speed to the numbers found with
// examples 01 and 02.
tinyBot.setStartPower(22)
tinyBot.setTopSpeed(2000)
tinyBot.setSignals(true)
input.onButtonPressed(Button.A, function () {
    tinyBot.reset()
    tinyBot.learnWhite()
    tinyBot.useProfile(tinyBot.Profile.Careful)
    tinyBot.followPastCrossLines(1)
    tinyBot.turnAtCorner(tinyBot.Turn.Left)
    tinyBot.followFor(500)
    if (tinyBot.lastMoveSucceeded()) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.No)
    }
})
input.onButtonPressed(Button.B, function () {
    tinyBot.reset()
    tinyBot.learnWhite()
    tinyBot.useProfile(tinyBot.Profile.Junction)
    tinyBot.turnAtSideLine(tinyBot.Turn.Left)
    tinyBot.useProfile(tinyBot.Profile.Careful)
    tinyBot.followFor(500)
    if (tinyBot.lastMoveSucceeded()) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.No)
    }
})
