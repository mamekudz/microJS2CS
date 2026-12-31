package generated

import "math"

func muInfinity() float64 { return math.Inf(1) }
// Force Number64 runtime arithmetic rather than Go's arbitrary-precision constants.
func muNumber(x float64) float64 { return x }
func muDiv(a, b float64) float64 { return a / b }
func muSqrt(x float64) float64 { return math.Sqrt(x) }
func muFloor(x float64) float64 { return math.Floor(x) }
func muCeil(x float64) float64 { return math.Ceil(x) }
func muTrunc(x float64) float64 { return math.Trunc(x) }
func muAbs(x float64) float64 { return math.Abs(x) }
func muSign(x float64) float64 {
    if x == 0 || math.IsNaN(x) { return x }
    return math.Copysign(1, x)
}
func muRound(x float64) float64 {
    if x == 0 || math.IsNaN(x) || math.IsInf(x, 0) { return x }
    if x >= -0.5 && x < 0 { return math.Copysign(0, -1) }
    base := math.Floor(x)
    if x - base >= 0.5 { return base + 1 }
    return base
}
func muMin(values ...float64) float64 {
    result := math.Inf(1)
    for _, x := range values { if math.IsNaN(x) { return x }; result = math.Min(result, x) }
    return result
}
func muMax(values ...float64) float64 {
    result := math.Inf(-1)
    for _, x := range values { if math.IsNaN(x) { return x }; result = math.Max(result, x) }
    return result
}
