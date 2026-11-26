export function Scale(/*#int*/_value)/*#int*/ {
    /*@ONLY_ANY_OF:UCS
    return checked(_value * 2);
    //@END*/
    //@ONLY_ANY_OF:WJS
    return _value * 2;
    //@END
}
