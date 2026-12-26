/**
 * Competition line-following blocks for the Yahboom Tiny:bit robot car.
 */
//% color=#C2410C icon="\uf1b9" block="Tiny Bot" weight=90
//% groups='["Setup", "Motors", "Sensors", "Line Following", "Navigation", "Mission", "Tuning"]'
namespace tinyBot {

    // ---------------------------------------------------------------- Setup

    /**
     * Reverse one motor if it turns the wrong way.
     * @param side which motor
     * @param direction normal or reversed
     */
    //% blockId=tinybot_set_direction block="set %side motor direction %direction"
    //% group="Setup" weight=100
    export function setMotorDirection(side: Side, direction: MotorDirection): void {
        tinyCore.setDirection(side, direction)
    }

    /**
     * The weakest power that still moves the robot. With it, speed 1 is the
     * slowest real movement and all speeds mean the same on every robot.
     * @param percent weakest power that turns the wheels, eg: 22
     */
    //% blockId=tinybot_set_start_power block="set start power %percent \\%"
    //% percent.min=0 percent.max=60
    //% group="Setup" weight=95
    export function setStartPower(percent: number): void {
        tinyCore.setStartPower(percent)
    }

    /**
     * The robot's speed at full power, measured with example 02. The
     * ready-made settings then run at the speeds they were made for.
     * @param mm speed at 100 in millimetres per second, eg: 2500
     */
    //% blockId=tinybot_set_top_speed block="set top speed %mm mm/s"
    //% mm.min=300 mm.max=3000
    //% group="Setup" weight=93
    export function setTopSpeed(mm: number): void {
        scale = 1000 / tinyCore.clamp(mm, 300, 3000)
        tinyCore.setTurnSpeed(20 * scale)
        if (current >= 0) useProfile(current)
    }

    /**
     * Make the robot drive straight. Positive slows the left wheel,
     * negative slows the right wheel.
     * @param percent correction, eg: 0
     */
    //% blockId=tinybot_set_trim block="set trim %percent \\%"
    //% percent.min=-30 percent.max=30
    //% group="Setup" weight=90
    export function setTrim(percent: number): void {
        tinyCore.setTrim(percent)
    }

    let whiteKnown = false

    /**
     * Learn what the sensors read on white. Both sensors must be over white:
     * stand the robot over the line, with the line between the sensors.
     */
    //% blockId=tinybot_learn_white block="learn white floor"
    //% group="Setup" weight=85
    export function learnWhite(): void {
        whiteKnown = tinyCore.learnWhite()
    }

    /**
     * True when "learn white floor" worked: both sensors read the same.
     */
    //% blockId=tinybot_white_learned block="white floor learned"
    //% group="Setup" weight=84
    export function whiteLearned(): boolean {
        return whiteKnown
    }

    /**
     * Say what the sensor pins read on black, instead of learning it.
     * @param value pin value on the black line
     */
    //% blockId=tinybot_set_black block="line sensors read %value on black"
    //% group="Setup" weight=80
    export function setBlackReads(value: BlackReads): void {
        tinyCore.setBlackLevel(value)
    }

    /**
     * Beep and flash the headlights at every cross line and side line, and
     * show progress on the screen: one dot for every cross line counted and
     * every turn made, starting bottom left.
     * @param on true to switch the signals on
     */
    //% blockId=tinybot_set_signals block="signal track events %on"
    //% on.shadow=toggleOnOff on.defl=true
    //% group="Setup" weight=75
    export function setSignals(on: boolean): void {
        tinyCore.setSignals(on)
    }

    /**
     * Show progress on the screen only, with no beeps and no headlights: one
     * dot for every cross line counted and every turn made, starting bottom
     * left. Use it instead of "signal track events".
     * @param on true to show the dots
     */
    //% blockId=tinybot_set_dots block="show progress dots %on"
    //% on.shadow=toggleOnOff on.defl=true
    //% group="Setup" weight=74
    export function setProgressDots(on: boolean): void {
        tinyCore.setDots(on)
    }

    // --------------------------------------------------------------- Motors

    /**
     * Drive both wheels, -100 to 100. Negative is backwards.
     * @param left left wheel speed, eg: 30
     * @param right right wheel speed, eg: 30
     */
    //% blockId=tinybot_drive block="drive left %left right %right"
    //% left.min=-100 left.max=100 right.min=-100 right.max=100
    //% group="Motors" weight=100
    export function drive(left: number, right: number): void {
        tinyCore.drive(left, right)
    }

    /**
     * Drive both wheels for a time, then stop.
     * @param left left wheel speed, eg: 30
     * @param right right wheel speed, eg: 30
     * @param ms time in milliseconds, eg: 500
     */
    //% blockId=tinybot_drive_for block="drive left %left right %right for %ms ms"
    //% left.min=-100 left.max=100 right.min=-100 right.max=100
    //% group="Motors" weight=95
    export function driveFor(left: number, right: number, ms: number): void {
        tinyCore.driveFor(left, right, ms)
    }

    /**
     * Stop both motors.
     */
    //% blockId=tinybot_stop block="stop"
    //% group="Motors" weight=90
    export function stop(): void {
        tinyCore.owner++
        tinyCore.navActive = false
        tinyCore.stopMotors()
    }

    /**
     * Colour of the two headlights.
     * @param colour the colour
     */
    //% blockId=tinybot_headlights block="headlights %colour"
    //% group="Motors" weight=80
    export function headlights(colour: Light): void {
        tinyCore.headlights((colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff)
    }

    // -------------------------------------------------------------- Sensors

    /**
     * True while a line sensor is over the black line.
     * @param side which sensor
     */
    //% blockId=tinybot_on_line block="%side sensor on line"
    //% group="Sensors" weight=100
    export function onLine(side: Side): boolean {
        tinyCore.sample()
        return side == Side.Left ? tinyCore.onLeft : tinyCore.onRight
    }

    /**
     * Distance to an obstacle in cm; 0 when there is none.
     */
    //% blockId=tinybot_distance block="distance (cm)"
    //% group="Sensors" weight=90
    export function distance(): number {
        return tinyCore.ultrasonicCm()
    }

    /**
     * Cross lines counted since the mission started.
     */
    //% blockId=tinybot_cross_lines block="cross lines seen"
    //% group="Sensors" weight=80
    export function crossLines(): number {
        return tinyCore.tracker.crosses
    }

    // ------------------------------------------------------- Line Following

    /**
     * Choose ready-made settings for the next part of the track.
     * curves: fast, turns hard. careful: slow and calm, for gaps, cross lines
     * and corners. junction: slowest, for a side line off a line that goes on.
     * straight: calm and quicker.
     * @param profile the kind of track
     */
    //% blockId=tinybot_use_profile block="use %profile settings"
    //% group="Line Following" weight=100
    export function useProfile(profile: Profile): void {
        current = profile
        if (profile == Profile.Curves) apply(120, 40, 12, 40, -15, 30, 38)
        else if (profile == Profile.Careful) apply(120, 8, 4, 30, 0, 20, 24)
        else if (profile == Profile.Junction) apply(60, 10, 4, 30, 0, 14, 18)
        else apply(120, 8, 4, 30, 0, 24, 30)
    }

    // The ready-made speeds were found for a robot that does 1000 mm/s at
    // full power. For another robot they are scaled to give the same mm/s.
    // Until "set top speed" is used, the robot is taken to do 2500 mm/s: a
    // guess for a Tiny:bit, whose real speed has not been measured.
    let scale = 0.4
    let current = -1

    function apply(pulse: number, hold: number, gain: number, outer: number, inner: number,
        slow: number, fast: number) {
        tinyCore.setSteering(100, pulse, hold, 600)
        tinyCore.setOverLineGain(gain)
        tinyCore.setSharpTurn(outer * scale, inner * scale)
        tinyCore.setSpeed(slow * scale, fast * scale)
    }

    /**
     * Speed range: slow while steering, fast when the line is calm.
     * Put it after "use settings", which sets the speed too.
     * @param slow speed while steering, eg: 20
     * @param fast speed on a calm line, eg: 24
     */
    //% blockId=tinybot_set_speed block="set speed from %slow to %fast"
    //% slow.min=1 slow.max=100 fast.min=1 fast.max=100
    //% group="Line Following" weight=95
    export function setSpeed(slow: number, fast: number): void {
        tinyCore.setSpeed(slow, fast)
    }

    /**
     * Follow the line for a time. The line stays between the two sensors.
     * @param ms time in milliseconds, eg: 2500
     */
    //% blockId=tinybot_follow_for block="follow line for %ms ms"
    //% group="Line Following" weight=90
    export function followFor(ms: number): void {
        tinyCore.setMode(0)
        tinyCore.follow(0, 0, ms)
    }

    /**
     * Follow the line until thin lines across it have been passed.
     * @param count number of cross lines, eg: 1
     * @param timeout give up after this many milliseconds, eg: 25000
     */
    //% blockId=tinybot_follow_cross block="follow line past %count cross line(s) || give up after %timeout ms"
    //% count.min=1 count.max=20
    //% expandableArgumentMode="toggle"
    //% group="Line Following" weight=85
    export function followPastCrossLines(count: number, timeout: number = 20000): void {
        tinyCore.setMode(0)
        tinyCore.follow(1, count, timeout)
    }

    /**
     * One step of line following, for your own loop. Call it again and again.
     */
    //% blockId=tinybot_follow_step block="follow line one step"
    //% group="Line Following" weight=80
    export function followStep(): void {
        tinyCore.followStep()
    }

    // ----------------------------------------------------------- Navigation

    /**
     * Follow the line to a corner, where it ends and goes on to one side, and
     * turn there. Gaps in the line before the corner do no harm.
     * @param turn the side the line goes on to
     * @param timeout give up after this many milliseconds, eg: 8000
     */
    //% blockId=tinybot_turn_corner block="follow line and turn %turn at the corner || give up after %timeout ms"
    //% expandableArgumentMode="toggle"
    //% group="Navigation" weight=100
    export function turnAtCorner(turn: Turn, timeout: number = 8000): void {
        tinyCore.passCorner(turn, timeout)
    }

    /**
     * Follow the line to a side line and turn into it, where the old line goes
     * on, as at a T-junction. The robot follows one edge of the line, so the
     * line must have no gaps here. Use the "junction" settings.
     * @param turn the side of the side line
     * @param timeout give up after this many milliseconds, eg: 8000
     */
    //% blockId=tinybot_turn_branch block="follow line and turn %turn into the side line || give up after %timeout ms"
    //% expandableArgumentMode="toggle"
    //% group="Navigation" weight=95
    export function turnAtSideLine(turn: Turn, timeout: number = 8000): void {
        tinyCore.turnAtBranch(turn, timeout)
    }

    /**
     * Drive a whole track with one block: curves and thin cross lines first,
     * then corners, then stop. Write the corners in driving order, L for
     * left and R for right. A T-junction is a corner too. Every cross line
     * and every corner lights one dot on the screen when signals or progress
     * dots are on.
     * @param count number of cross lines before the first corner, eg: 3
     * @param turns the corners in order, eg: "LRLLRL"
     * @param after run on for this long after the last corner; 0 = automatic, eg: 0
     */
    //% blockId=tinybot_drive_course block="drive the course: %count cross lines, then corners %turns || then run on %after ms"
    //% count.min=0 count.max=20
    //% expandableArgumentMode="toggle"
    //% group="Navigation" weight=110
    export function driveCourse(count: number, turns: string, after: number = 0): void {
        const sides: number[] = []
        for (let i = 0; i < turns.length; i++) {
            const c = turns.charAt(i)
            if (c == "L" || c == "l") sides.push(1)
            else if (c == "R" || c == "r") sides.push(-1)
        }
        tinyCore.course(count, sides, after, 120000)
    }

    /**
     * Power for "drive the course": in the curves, and among the corners.
     * Lower is safer. 1 is the weakest power that moves the robot.
     * @param curve power in the curves and over the cross lines, eg: 5
     * @param corner power among the corners, eg: 3
     */
    //% blockId=tinybot_course_power block="set course power: curves %curve corners %corner"
    //% curve.min=1 curve.max=100 corner.min=1 corner.max=100
    //% group="Navigation" weight=105
    export function setCoursePower(curve: number, corner: number): void {
        tinyCore.setCoursePower(curve, corner)
    }

    /**
     * For "drive the course": when a turn begins, the inner wheel is driven
     * backwards for a moment so it stops at once. The robot runs straight on
     * past the corners: make the time longer, in steps of 15. It swings from
     * side to side on a straight line: make the time shorter.
     * @param power brake power, eg: 10
     * @param ms brake time in milliseconds, eg: 35
     */
    //% blockId=tinybot_course_brake block="set course brake: power %power for %ms ms"
    //% power.min=0 power.max=100 ms.min=0 ms.max=500
    //% group="Tuning" weight=45
    export function setCourseBrake(power: number, ms: number): void {
        tinyCore.setCourseBrake(power, ms)
    }

    /**
     * For "drive the course" with 0 cross lines: nothing on such a track marks
     * the end of the curves, so a clock does. The robot drives the first part
     * with this power, then goes on with the corner power. Time it from the
     * start to half way along the straight before the first corner.
     * @param power power for the first part, eg: 14
     * @param ms how long the first part lasts in milliseconds, eg: 10000
     */
    //% blockId=tinybot_course_start block="set course start: power %power for the first %ms ms"
    //% power.min=1 power.max=100 ms.min=0 ms.max=60000
    //% group="Tuning" weight=44
    export function setCourseStart(power: number, ms: number): void {
        tinyCore.setCourseStart(power, ms)
    }

    /**
     * Spin on the spot until the sensor on that side finds a line.
     * @param turn the side to turn to
     */
    //% blockId=tinybot_spin_to_line block="spin %turn to the line"
    //% group="Navigation" weight=90
    export function spinToLine(turn: Turn): void {
        const keep = tinyCore.keepRolling
        tinyCore.lastNavOk = tinyCore.turnToLine(turn, 0, 3000) == 1
        if (!keep) stop()
    }

    /**
     * True when the last follow or turn block reached its goal.
     */
    //% blockId=tinybot_last_ok block="last move succeeded"
    //% group="Navigation" weight=80
    export function lastMoveSucceeded(): boolean {
        return tinyCore.lastNavOk
    }

    // -------------------------------------------------------------- Mission

    /**
     * Start a mission: clear the counters and start the clock. During a
     * mission the robot does not stop between blocks.
     * @param seconds stop the robot after this many seconds; 0 = no limit, eg: 60
     */
    //% blockId=tinybot_mission_start block="start mission, time limit %seconds s"
    //% seconds.min=0 seconds.max=600
    //% group="Mission" weight=100
    export function startMission(seconds: number): void {
        tinyCore.missionStart(seconds * 1000)
        tinyCore.resetTiming()
        tinyCore.setKeepRolling(true)
    }

    /**
     * Stop at the end of the mission and stop the clock.
     */
    //% blockId=tinybot_mission_finish block="finish mission"
    //% group="Mission" weight=95
    export function finishMission(): void {
        tinyCore.setKeepRolling(false)
        tinyCore.missionFinish()
    }

    /**
     * Stop now. Blocks that move the robot do nothing until the next mission
     * starts or the robot is reset.
     */
    //% blockId=tinybot_emergency_stop block="emergency stop"
    //% group="Mission" weight=90
    export function emergencyStop(): void {
        tinyCore.setKeepRolling(false)
        tinyCore.requestEmergencyStop()
    }

    /**
     * Stop and clear everything, ready for a new start. Settings are kept.
     */
    //% blockId=tinybot_reset block="reset robot"
    //% group="Mission" weight=85
    export function reset(): void {
        tinyCore.setKeepRolling(false)
        tinyCore.missionReset()
        tinyCore.resetTiming()
    }

    /**
     * Mission time in seconds.
     */
    //% blockId=tinybot_mission_seconds block="mission time (s)"
    //% group="Mission" weight=80
    export function missionSeconds(): number {
        return Math.round(tinyCore.missionElapsed() / 100) / 10
    }

    /**
     * True when the mission ran to "finish mission".
     */
    //% blockId=tinybot_mission_done block="mission finished"
    //% group="Mission" weight=75
    export function missionFinished(): boolean {
        return tinyCore.missionState == 2
    }

    // --------------------------------------------------------------- Tuning

    /**
     * How the robot steers back when a sensor touches the line: a short kick
     * against the swing, then a gentle turn that grows to a full sharp turn.
     * @param kickMs length of the kick in milliseconds, eg: 120
     * @param gentle strength of the gentle turn at first, eg: 8
     * @param growMs time until the turn is fully sharp, eg: 600
     */
    //% blockId=tinybot_set_steering block="set steering kick %kickMs ms gentle %gentle \\% grow %growMs ms"
    //% gentle.min=0 gentle.max=100
    //% group="Tuning" weight=100 advanced=true
    export function setSteering(kickMs: number, gentle: number, growMs: number): void {
        tinyCore.setSteering(100, kickMs, gentle, growMs)
    }

    /**
     * Wheel speeds of a full sharp turn. A negative inner speed turns tighter.
     * @param outer outer wheel speed, eg: 30
     * @param inner inner wheel speed, eg: 0
     */
    //% blockId=tinybot_set_sharp block="set sharp turn outer %outer inner %inner"
    //% outer.min=0 outer.max=100 inner.min=-100 inner.max=100
    //% group="Tuning" weight=95 advanced=true
    export function setSharpTurn(outer: number, inner: number): void {
        tinyCore.setSharpTurn(outer, inner)
    }

    /**
     * How much faster the turn grows while the sensor is still on the line.
     * @param times 1 to 20, eg: 4
     */
    //% blockId=tinybot_set_urgency block="set on-line urgency %times"
    //% times.min=1 times.max=20
    //% group="Tuning" weight=90 advanced=true
    export function setUrgency(times: number): void {
        tinyCore.setOverLineGain(times)
    }

    /**
     * Speed of the spin at corners and side lines. Slower stops more exactly.
     * @param speed wheel speed, eg: 20
     */
    //% blockId=tinybot_set_turn_speed block="set turn speed %speed"
    //% speed.min=10 speed.max=100
    //% group="Tuning" weight=85 advanced=true
    export function setTurnSpeed(speed: number): void {
        tinyCore.setTurnSpeed(speed)
    }

    /**
     * A sensor that stays black for longer than this has met a real line, not
     * a thin cross line. Raise it for a slow robot, lower it for a fast one.
     * @param ms time in milliseconds, eg: 60
     */
    //% blockId=tinybot_set_line_time block="set long touch time %ms ms"
    //% ms.min=5 ms.max=2000
    //% group="Tuning" weight=80 advanced=true
    export function setLongTouchTime(ms: number): void {
        tinyCore.setBranch(ms, tinyCore.settleMs)
    }

    /**
     * Time of one control loop in milliseconds, averaged.
     */
    //% blockId=tinybot_loop_time block="loop time (ms)"
    //% group="Tuning" weight=70 advanced=true
    export function loopTime(): number {
        return Math.round(tinyCore.loopAvgMs * 10) / 10
    }

    // Before any "use settings" block: the careful settings, at the default top speed.
    tinyCore.setTurnSpeed(20 * scale)
    useProfile(Profile.Careful)
}
