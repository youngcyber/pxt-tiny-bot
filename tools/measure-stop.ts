// How far does the real robot roll after the power is cut? Paste into MakeCode.
// Stand the robot on white, about 50 cm before a black line that lies across
// its way. Press a button: it drives to the line and cuts the power when a
// sensor sees it. Then measure from the near edge of the line to the front
// of the robot with a ruler.
//   A : drive at power 36
//   B : drive at power 50
function run(power: number) {
    // time for the finger to leave the button
    basic.pause(700)
    // both sensors are over white now
    tinyBot.learnWhite()
    if (!(tinyBot.whiteLearned())) {
        basic.showIcon(IconNames.No)
        return
    }
    basic.clearScreen()
    let start = input.runningTime()
    tinyBot.drive(power, power)
    while (!(tinyBot.onLine(tinyBot.Side.Left)) && !(tinyBot.onLine(tinyBot.Side.Right)) && input.runningTime() - start < 3000) {
    }
    tinyBot.stop()
}
// raw power
tinyBot.setStartPower(0)
input.onButtonPressed(Button.A, function () {
    run(36)
})
input.onButtonPressed(Button.B, function () {
    run(50)
})
basic.showString("A")
