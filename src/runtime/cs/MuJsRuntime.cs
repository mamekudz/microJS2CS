namespace MuJs {
    public static class Runtime {
        public static int ToInt32(double value) {
            if (double.IsNaN(value) || double.IsInfinity(value) || value == 0.0) return 0;
            double integer = System.Math.Truncate(value) % 4294967296.0;
            if (integer < 0.0) integer += 4294967296.0;
            if (integer >= 2147483648.0) integer -= 4294967296.0;
            return (int)integer;
        }
        // JavaScript ties go towards positive infinity; preserve negative zero.
        public static double Round(double value) {
            if (double.IsNaN(value) || double.IsInfinity(value) || value == 0.0 || System.Math.Abs(value) >= 4503599627370496.0) return value;
            if (value >= -0.5 && value < 0.0) return -0.0;
            double lower = System.Math.Floor(value);
            return value - lower < 0.5 ? lower : lower + 1.0;
        }
    }
}
