// The competition course, measured from the organiser's drawing:
// 2000 x 1400 mm, 18 mm line, 5 mm cross lines. x to the right, y up.
const { path2d, line } = require("./robot")
const K = 2000 / 1175
const P = (x, y) => [(x - 3) * K, (807 - y) * K]
const L = (x1, y1, x2, y2, w = 18) => line(...P(x1, y1), ...P(x2, y2), w)
const curve = (cx, cy, rx, ry, a0, a1) => Array.from({ length: 25 }, (_, i) => {
    const a = (a0 + (a1 - a0) * i / 24) * Math.PI / 180
    return P(cx + rx * Math.cos(a), cy - ry * Math.sin(a))
})
const half = 5.3                                   // half a line width, in drawing units
const track = [
    L(300, 692, 933, 692),                         // start and finish straight
    path2d([P(930, 692), ...curve(933, 595, 95, 97, -90, 90), ...curve(918, 402, 108, 96, -90, -270), ...curve(915, 209, 96, 97, -90, 90), P(905, 112)], 18),
    L(485, 112, 915, 112),
    ...[543.5, 659, 768.5].map(x => L(x, 64, x, 168, 5)),
    L(460, 112, 474, 112), L(436, 112, 448, 112),  // dashes
    L(379 - half, 112, 425, 112),
    L(379, 112, 379, 277 + half),
    L(203 - half, 277, 379, 277),
    L(203, 277, 203, 460),                         // ends in a dead end below checkpoint 5
    L(203, 402, 305 + half, 402),
    L(305, 402, 305, 692 + half),
]
// The real competition field turned out to have no cross lines and no gap in
// the line: the same course with one solid line where the dashes were.
const realTrack = [...track.filter((_, i) => i < 3 || i > 7), L(379 - half, 112, 486, 112)]
// Gates in driving order: each is a segment the robot's axle must cross.
const gate = (x1, y1, x2, y2) => [P(x1, y1), P(x2, y2)]
const checkpoints = [
    gate(886, 645, 886, 740), gate(760, 394, 860, 394), gate(894, 65, 894, 160),
    gate(426, 65, 426, 160), gate(155, 347, 250, 347), gate(401, 645, 401, 740),
]
const finish = gate(485, 640, 485, 745)
const points = [10, 10, 20, 20, 20, 20]
const start = P(538, 692)

const crosses = ([ax, ay], [bx, by], [[cx, cy], [dx, dy]]) => {
    const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px))
    return o(ax, ay, bx, by, cx, cy) != o(ax, ay, bx, by, dx, dy) && o(cx, cy, dx, dy, ax, ay) != o(cx, cy, dx, dy, bx, by)
}
/** Score one run from the recorded path (one point per 10 ms). */
function judge(path, releasedMs) {
    const gates = [...checkpoints, finish]
    let next = 0, score = 0, seconds = 0
    for (let i = 1; i < path.length && next < gates.length; i++) {
        if (!crosses(path[i - 1], path[i], gates[next])) continue
        if (next < 6) score += points[next]
        else seconds = (path[i][2] - releasedMs) / 1000
        next++
    }
    return { score, passed: Math.min(next, 6), finished: next == 7, seconds }
}
module.exports = { track, realTrack, start, judge, P }
