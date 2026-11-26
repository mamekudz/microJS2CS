import { Meter } from "./Meter.mjs";

Meter.prototype.Offset = function (/*#double*/_value)/*#double*/ {
    return _value + 1;
};
