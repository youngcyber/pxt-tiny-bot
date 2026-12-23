// Find the start power and check the motor directions.
// A: one step more power, forwards for half a second. The screen shows the power.
// B: one step less.
// The start power is the first number at which the robot really rolls.
// If a wheel turns backwards, use "set motor direction" in your programs.
// Start power 0: the numbers on the screen are then the real motor power.
tinyBot.setStartPower(0)
let power = 0
input.onButtonPressed(Button.A, function () {
    power += 2
    basic.showNumber(power)
    tinyBot.driveFor(power, power, 500)
})
input.onButtonPressed(Button.B, function () {
    power = Math.max(0, power - 2)
    basic.showNumber(power)
})
basic.showNumber(power)
