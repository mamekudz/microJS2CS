export function Scale(/*#int*/_value)/*#int*/ {
    /*@ONLY_ANY_OF:CS
    return checked(_value * 2);
    //@END*/
    //@ONLY_ANY_OF:JS
    return _value * 2;
    //@END
}
