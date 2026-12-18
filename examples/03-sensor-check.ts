// Check the two line sensors. Stand the robot over the line, with the line
// between the sensors, and press A: the robot learns what white looks like.
// Then slide the robot sideways by hand: the left headlight colour is
// red = left sensor on the line, blue = right sensor, purple = both.
input.onButtonPressed(Button.A, function () {
    tinyBot.learnWhite()
    if (tinyBot.whiteLearned()) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.No)
    }
})
basic.forever(function () {
    if (tinyBot.onLine(tinyBot.Side.Left) && tinyBot.onLine(tinyBot.Side.Right)) {
        tinyBot.headlights(tinyBot.Light.Purple)
    } else if (tinyBot.onLine(tinyBot.Side.Left)) {
        tinyBot.headlights(tinyBot.Light.Red)
    } else if (tinyBot.onLine(tinyBot.Side.Right)) {
        tinyBot.headlights(tinyBot.Light.Blue)
    } else {
        tinyBot.headlights(tinyBot.Light.Off)
    }
    basic.pause(20)
})
