import kotlin.math.*

private fun muDiv(a: Double, b: Double): Double = a / b
private fun muSqrt(x: Double): Double = sqrt(x)
private fun muFloor(x: Double): Double = floor(x)
private fun muCeil(x: Double): Double = ceil(x)
private fun muTrunc(x: Double): Double = if (x < 0.0) ceil(x) else floor(x)
private fun muAbs(x: Double): Double = abs(x)
private fun muSign(x: Double): Double = if (x.isNaN() || x == 0.0) x else if (x < 0.0) -1.0 else 1.0
private fun muRound(x: Double): Double {
    if (!x.isFinite() || x == 0.0) return x
    if (x >= -0.5 && x < 0.0) return -0.0
    val base = floor(x)
    return base + if (x - base >= 0.5) 1.0 else 0.0
}
private fun muMin(vararg values: Double): Double {
    var result = Double.POSITIVE_INFINITY
    for (x in values) {
        if (x.isNaN()) return Double.NaN
        if (x < result || (x == 0.0 && result == 0.0 && x.toRawBits() < 0L)) result = x
    }
    return result
}
private fun muMax(vararg values: Double): Double {
    var result = Double.NEGATIVE_INFINITY
    for (x in values) {
        if (x.isNaN()) return Double.NaN
        if (x > result || (x == 0.0 && result == 0.0 && x.toRawBits() >= 0L)) result = x
    }
    return result
}
