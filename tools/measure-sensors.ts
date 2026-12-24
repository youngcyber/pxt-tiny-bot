// Do the two line sensors see the line equally well? Paste into MakeCode.
// Stand the robot on white, about 10 cm before a straight part of the black
// line, facing it squarely, so that both sensors cross the line. Press A:
// the robot drives across the line and stops.
// The screen then shows for how long each sensor saw black, one dot for
// every 10 ms:
//   the two top rows    : the left sensor
//   the two bottom rows : the right sensor
// The two counts should be nearly the same. Do it three times.
// raw power
tinyBot.setStartPower(0)
input.onButtonPressed(Button.A, function () {
    // time for the finger to leave the button
    basic.pause(700)
    basic.clearScreen()
    // both sensors are over white now
    tinyBot.learnWhite()
    if (!(tinyBot.whiteLearned())) {
        basic.showIcon(IconNames.No)
        return
    }
    let left = 0
    let right = 0
    let start = input.runningTime()
    let last = start
    tinyBot.drive(30, 30)
    while (input.runningTime() - start < 1200) {
        let now = input.runningTime()
        if (tinyBot.onLine(tinyBot.Side.Left)) {
            left += now - last
        }
        if (tinyBot.onLine(tinyBot.Side.Right)) {
            right += now - last
        }
        last = now
        control.waitMicros(1000)
    }
    tinyBot.stop()
    for (let i = 0; i < Math.min(10, Math.round(left / 10)); i++) {
        led.plot(i % 5, Math.floor(i / 5))
    }
    for (let j = 0; j < Math.min(10, Math.round(right / 10)); j++) {
        led.plot(j % 5, 3 + Math.floor(j / 5))
    }
})
basic.showString("A")
