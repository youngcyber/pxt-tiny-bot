// Follow a line. A: start, B: stop.
// Change the start power and the top speed to the numbers found with
// examples 01 and 02.
tinyBot.setStartPower(22)
tinyBot.setTopSpeed(2000)
tinyBot.useProfile(tinyBot.Profile.Careful)
let running = false
input.onButtonPressed(Button.A, function () {
    tinyBot.learnWhite()
    running = true
})
input.onButtonPressed(Button.B, function () {
    running = false
    tinyBot.stop()
})
basic.forever(function () {
    if (running) {
        tinyBot.followStep()
    }
    basic.pause(5)
})
