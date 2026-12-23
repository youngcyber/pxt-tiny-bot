// Measure the top speed. First set the start power found with example 01.
// Put the robot on the floor beside a tape measure and press A: it drives
// at speed 30 for two seconds. Measure how far it went, in millimetres.
//   top speed (mm/s) = distance x 1.7
// Use that number in "set top speed" in your programs.
tinyBot.setStartPower(22)
input.onButtonPressed(Button.A, function () {
    tinyBot.driveFor(30, 30, 2000)
})
