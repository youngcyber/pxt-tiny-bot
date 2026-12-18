// Smoke test: A follows the line for three seconds, B stops.
input.onButtonPressed(Button.A, function () {
    tinyBot.learnWhite()
    tinyBot.useProfile(tinyBot.Profile.Careful)
    tinyBot.followFor(3000)
})
input.onButtonPressed(Button.B, function () {
    tinyBot.stop()
})
