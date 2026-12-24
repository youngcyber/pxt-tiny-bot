// How fast is the real robot at low power? Paste into MakeCode.
// Put the robot on the field with a mark at its front. Press a button, wait
// until it has stopped, and measure from the mark to its front with a ruler.
//   A   : drive straight for half a second, then cut the power
//   B   : drive straight for one second, then cut the power
//   A+B : change the power between 28 and 36 (the screen shows it)
let power = 28
function run(ms: number) {
    // time for the finger to leave the button
    basic.pause(700)
    tinyBot.drive(power, power)
    basic.pause(ms)
    tinyBot.stop()
}
// the screen shows raw power
tinyBot.setStartPower(0)
input.onButtonPressed(Button.A, function () {
    run(500)
})
input.onButtonPressed(Button.B, function () {
    run(1000)
})
input.onButtonPressed(Button.AB, function () {
    power = power == 28 ? 36 : 28
    basic.showNumber(power)
})
basic.showNumber(power)
