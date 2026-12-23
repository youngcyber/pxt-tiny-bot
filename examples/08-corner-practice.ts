// Practise the corners: the competition track from after the three cross
// lines to the finish. Stand the robot over the line after the last cross
// line, facing the dashes. A: go. B: stop.
// The six turns are: 1 left, 2 right, 3 left, 4 left into the side line at
// the T-junction, 5 right, 6 left.
// To start at a later turn, set firstTurn and stand the robot on the
// straight before it. For a small practice track, set lastTurn: the robot
// stops shortly after that turn.
// A tick means everything worked. A number is the turn where the robot
// failed (7 = the last straight).
// Change the start power and the top speed to the numbers found with
// examples 01 and 02.
let firstTurn = 1
let lastTurn = 6
let step = 0
let ok = false
tinyBot.setStartPower(22)
tinyBot.setTopSpeed(2000)
tinyBot.setSignals(true)
input.onButtonPressed(Button.B, function () {
    tinyBot.emergencyStop()
})
input.onButtonPressed(Button.A, function () {
    // Time for the finger to leave the button
    basic.pause(500)
    basic.clearScreen()
    tinyBot.reset()
    tinyBot.learnWhite()
    if (!(tinyBot.whiteLearned())) {
        basic.showIcon(IconNames.No)
        return
    }
    ok = true
    tinyBot.startMission(60)
    tinyBot.useProfile(tinyBot.Profile.Careful)
    // Turn 1: after the dashes
    if (ok && firstTurn <= 1 && lastTurn >= 1) {
        step = 1
        tinyBot.turnAtCorner(tinyBot.Turn.Left)
        ok = tinyBot.lastMoveSucceeded()
    }
    if (ok && firstTurn <= 2 && lastTurn >= 2) {
        step = 2
        tinyBot.turnAtCorner(tinyBot.Turn.Right)
        ok = tinyBot.lastMoveSucceeded()
    }
    if (ok && firstTurn <= 3 && lastTurn >= 3) {
        step = 3
        tinyBot.turnAtCorner(tinyBot.Turn.Left)
        ok = tinyBot.lastMoveSucceeded()
    }
    // Turn 4: the line goes on to a dead end, the track turns left
    if (ok && firstTurn <= 4 && lastTurn >= 4) {
        step = 4
        tinyBot.useProfile(tinyBot.Profile.Junction)
        tinyBot.turnAtSideLine(tinyBot.Turn.Left)
        ok = tinyBot.lastMoveSucceeded()
        tinyBot.useProfile(tinyBot.Profile.Careful)
    }
    if (ok && firstTurn <= 5 && lastTurn >= 5) {
        step = 5
        tinyBot.turnAtCorner(tinyBot.Turn.Right)
        ok = tinyBot.lastMoveSucceeded()
    }
    if (ok && firstTurn <= 6 && lastTurn >= 6) {
        step = 6
        tinyBot.turnAtCorner(tinyBot.Turn.Left)
        ok = tinyBot.lastMoveSucceeded()
    }
    if (ok && lastTurn >= 6) {
        // into the finish, as in the competition program
        step = 7
        tinyBot.useProfile(tinyBot.Profile.Straight)
        tinyBot.followFor(2200)
    } else if (ok) {
        tinyBot.followFor(600)
    }
    if (ok) {
        tinyBot.finishMission()
        basic.showIcon(IconNames.Yes)
    } else {
        tinyBot.emergencyStop()
        basic.showNumber(step)
    }
})
