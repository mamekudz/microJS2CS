namespace MuJs {
    public static class Runtime {
        public static int ToInt32(double value) {
            if (double.IsNaN(value) || double.IsInfinity(value) || value == 0.0) return 0;
            double integer = System.Math.Truncate(value) % 4294967296.0;
            if (integer < 0.0) integer += 4294967296.0;
            if (integer >= 2147483648.0) integer -= 4294967296.0;
            return (int)integer;
        }
        public static int CheckedInt32(double value) {
            if (double.IsNaN(value) || double.IsInfinity(value) || value < -2147483648.0 || value > 2147483647.0 || System.Math.Truncate(value) != value) throw new System.OverflowException("Annotated int requires an exact int32 value");
            return (int)value;
        }
        public static double UnsignedShift(double value, double count) {
            return unchecked((uint)ToInt32(value)) >> (ToInt32(count) & 31);
        }
        public static double Sign(double value) {
            return double.IsNaN(value) || value == 0.0 ? value : value < 0.0 ? -1.0 : 1.0;
        }
        public static double Max(params double[] values) {
            double result = double.NegativeInfinity;
            foreach (double value in values) {
                if (double.IsNaN(value)) return value;
                if (value > result || (value == 0.0 && result == 0.0 && System.BitConverter.DoubleToInt64Bits(value) >= 0)) result = value;
            }
            return result;
        }
        public static double Min(params double[] values) {
            double result = double.PositiveInfinity;
            foreach (double value in values) {
                if (double.IsNaN(value)) return value;
                if (value < result || (value == 0.0 && result == 0.0 && System.BitConverter.DoubleToInt64Bits(value) < 0)) result = value;
            }
            return result;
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
